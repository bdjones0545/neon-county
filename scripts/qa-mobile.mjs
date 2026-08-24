#!/usr/bin/env node
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.QA_URL || "http://127.0.0.1:8080/?qa=1";
const TOUCH = "http://127.0.0.1:8080/?qa=1&touch=1";
const OUT = "/workspace/screenshots";
mkdirSync(OUT, { recursive: true });

function wrap(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

async function waitForProbe(page, timeout = 25000) {
  await page.waitForFunction(() => Boolean(window.__controlsTest), { timeout });
}

async function startPlay(page) {
  const btn = page.getByRole("button", { name: /enter the city/i });
  if (await btn.count()) {
    await btn.click({ force: true }).catch(() => {});
  }
  await waitForProbe(page);
  await page.evaluate(() => window.__controlsTest?.start?.());
  await page.waitForTimeout(250);
}

async function measureOverflow(page) {
  return page.evaluate(() => ({
    w: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    h: document.documentElement.scrollHeight,
    ch: document.documentElement.clientHeight,
  }));
}

async function main() {
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--ignore-gpu-blacklist"] });
  const results = { checks: {}, viewports: {}, errors: [] };

  async function runViewport(name, width, height, hasTouch) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch,
      isMobile: hasTouch,
    });
    const errs = [];
    page.on("pageerror", (e) => errs.push(String(e)));
    await page.goto(hasTouch ? TOUCH : BASE, { waitUntil: "networkidle", timeout: 45000 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT}/mobile-${name}-title.png` });
    await startPlay(page);
    await page.waitForTimeout(400);
    const overflow = await measureOverflow(page);
    const controls = await page.evaluate(() => {
      const labels = [...document.querySelectorAll("button")].map((b) => (b.textContent || "").trim());
      return {
        enter: labels.some((l) => /enter|action|jump/i.test(l)),
        buttons: labels.slice(0, 20),
      };
    });
    await page.screenshot({ path: `${OUT}/mobile-${name}-play.png` });

    // Walk via touch stick
    await page.evaluate(() => window.__controlsTest.setTouch?.({ x: 0, y: 1, sprint: true }));
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__controlsTest.setTouch?.({ x: 0, y: 0, sprint: false }));
    const entered = await page.evaluate(() => window.__controlsTest.enterNearestVehicle());
    await page.waitForTimeout(200);
    const inCar = await page.evaluate(() => window.__controlsTest.isInVehicle());

    if (inCar) {
      await page.evaluate(() => {
        window.__controlsTest.setTouch?.({ gas: 1, x: 0.2, y: 0 });
      });
      await page.waitForTimeout(700);
      const spd = await page.evaluate(() => window.__controlsTest.getSpeed());
      await page.screenshot({ path: `${OUT}/mobile-${name}-drive.png` });
      await page.evaluate(() => window.__controlsTest.setTouch?.({ gas: 0, x: 0, brake: true }));
      await page.waitForTimeout(200);
      await page.evaluate(() => window.__controlsTest.setTouch?.({ brake: false }));
      results.checks[`${name}_driveSpeed`] = spd;
      await page.evaluate(() => window.__controlsTest.enterNearestVehicle());
    }

    results.viewports[name] = { width, height, overflow, controls, entered, inCar, errs };
    results.checks[`${name}_overflow`] = overflow.overflow <= 1;
    results.checks[`${name}_controls`] = hasTouch ? controls.enter : true;
    await page.close();
  }

  await runViewport("360", 360, 800, true);
  await runViewport("390", 390, 844, true);
  await runViewport("land", 844, 390, true);
  await runViewport("tablet", 768, 1024, true);
  await runViewport("tabletLand", 1024, 768, true);

  // Desktop regression: A/D
  const desk = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  desk.on("pageerror", (e) => results.errors.push(String(e)));
  await desk.goto(BASE, { waitUntil: "networkidle", timeout: 45000 });
  await startPlay(desk);
  await desk.evaluate(() => window.__controlsTest.enterNearestVehicle());
  await desk.evaluate(() => window.__controlsTest.setKeys(["KeyW"]));
  await desk.waitForTimeout(800);
  const y0 = await desk.evaluate(() => window.__controlsTest.getYaw());
  await desk.evaluate(() => {
    window.__controlsTest.setKeys(["KeyW"]);
    window.__controlsTest.setSteer(1);
  });
  await desk.waitForTimeout(400);
  const yA = await desk.evaluate(() => window.__controlsTest.getYaw());
  await desk.evaluate(() => window.__controlsTest.setSteer(-1));
  await desk.waitForTimeout(400);
  const yD = await desk.evaluate(() => window.__controlsTest.getYaw());
  results.checks.aLeft = wrap(yA - y0) > 0.05;
  results.checks.dRight = wrap(yD - yA) < -0.05;
  await desk.screenshot({ path: `${OUT}/mobile-desktop-drive.png` });

  // Background resume
  await desk.evaluate(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await desk.waitForTimeout(100);
  results.checks.probeAfterVis = await desk.evaluate(() => Boolean(window.__controlsTest.getPos()));
  await desk.close();

  writeFileSync(`${OUT}/mobile-qa.json`, JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
  const failed = Object.entries(results.checks).filter(([, v]) => v === false);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
