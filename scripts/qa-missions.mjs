#!/usr/bin/env node
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.QA_URL || "http://127.0.0.1:8080/?qa=1";
mkdirSync("/workspace/screenshots", { recursive: true });

async function boot(page) {
  await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.getByRole("button", { name: /enter the city/i }).click();
  await page.waitForFunction(() => Boolean(window.__controlsTest), { timeout: 15000 });
  await page.evaluate(() => window.__controlsTest.start());
  await page.waitForTimeout(100);
  await page.evaluate(() => window.__controlsTest.enterNearestVehicle());
}

async function main() {
  const browser = await chromium.launch({ args: ["--use-gl=angle"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  await boot(page);

  const hubs = [
    { id: "delivery", x: -84, z: -12 },
    { id: "getaway", x: 20, z: 20 },
    { id: "race", x: -84, z: -84 },
    { id: "pickup", x: 42, z: -24 },
    { id: "hotcar", x: -126, z: -126 },
    { id: "timetrial", x: 84, z: 0 },
  ];
  const started = [];
  for (const h of hubs) {
    await page.evaluate(({ x, z }) => {
      window.__controlsTest.warp(x, z);
      window.__controlsTest.interact();
    }, h);
    await page.waitForTimeout(180);
    const title = await page.evaluate(() => window.__controlsTest.getMission());
    started.push({ id: h.id, title, ok: Boolean(title) });
    // reload to clear mission
    await page.reload({ waitUntil: "domcontentloaded" });
    await boot(page);
  }

  const money0 = await page.evaluate(() => window.__controlsTest.getMoney());
  await page.evaluate(() => {
    window.__controlsTest.warp(42, -24);
    window.__controlsTest.interact();
  });
  await page.waitForTimeout(200);
  const boxes = [
    [126, -42],
    [-126, 126],
    [42, 126],
    [168, -168],
  ];
  for (const [x, z] of boxes) {
    for (let i = 0; i < 6; i++) {
      await page.evaluate(({ x, z }) => window.__controlsTest.warp(x, z), { x, z });
      await page.waitForTimeout(80);
    }
  }
  await page.waitForTimeout(250);
  const money1 = await page.evaluate(() => window.__controlsTest.getMoney());
  const after = await page.evaluate(() => ({
    m: window.__controlsTest.getMission(),
    o: window.__controlsTest.getObjective?.(),
  }));

  for (const [x, z] of boxes) {
    await page.evaluate(({ x, z }) => window.__controlsTest.warp(x, z), { x, z });
    await page.waitForTimeout(80);
  }
  const money2 = await page.evaluate(() => window.__controlsTest.getMoney());

  await page.evaluate(() => window.__controlsTest.warp(-90, 48));
  for (let i = 0; i < 10; i++) {
    await page.evaluate(() => window.__controlsTest.enterNearestVehicle());
  }
  const stillAlive = await page.evaluate(() => Number.isFinite(window.__controlsTest.getPos().x));

  const report = {
    started,
    allMissionsStart: started.every((s) => s.ok),
    money0,
    money1,
    money2,
    after,
    pickupPaid: money1 >= money0 + 800,
    noDoublePay: money2 === money1,
    spamEnterExitOk: stillAlive,
    consoleErrors: errors,
  };
  report.ok =
    report.allMissionsStart &&
    report.pickupPaid &&
    report.noDoublePay &&
    report.spamEnterExitOk &&
    errors.length === 0;
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  process.exit(report.ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
