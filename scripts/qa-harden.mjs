#!/usr/bin/env node
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.QA_URL || "http://127.0.0.1:8080/?qa=1";
const OUT = "/workspace/screenshots";
mkdirSync(OUT, { recursive: true });

function wrap(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

async function waitForProbe(page, timeout = 20000) {
  await page.waitForFunction(() => Boolean(window.__controlsTest), { timeout });
}

async function main() {
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--ignore-gpu-blacklist"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.goto(BASE, { waitUntil: "networkidle", timeout: 45000 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/harden-title.png` });

  await page.getByRole("button", { name: /enter the city/i }).click();
  await waitForProbe(page);
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__controlsTest?.start?.());

  const spawn = await page.evaluate(() => window.__controlsTest.getPos());
  const results = { spawn, errors: [], checks: {} };

  // Enter starter car
  await page.evaluate(() => {
    const t = window.__controlsTest;
    t.setKeys(["KeyW"]);
  });
  await page.waitForTimeout(350);
  await page.evaluate(() => window.__controlsTest.setKeys([]));
  const entered = await page.evaluate(() => window.__controlsTest.enterNearestVehicle());
  results.checks.enter = entered && (await page.evaluate(() => window.__controlsTest.isInVehicle()));

  // Speed ramp
  await page.evaluate(() => window.__controlsTest.setKeys(["KeyW"]));
  await page.waitForTimeout(900);
  const spd1 = await page.evaluate(() => window.__controlsTest.getSpeed());
  await page.waitForTimeout(900);
  const spd2 = await page.evaluate(() => window.__controlsTest.getSpeed());
  results.checks.accel = spd2 > spd1 && spd2 > 12;

  // A = left (+yaw), D = right (-yaw)
  const y0 = await page.evaluate(() => window.__controlsTest.getYaw());
  await page.evaluate(() => {
    window.__controlsTest.setKeys(["KeyW"]);
    window.__controlsTest.setSteer(1);
  });
  await page.waitForTimeout(500);
  const yA = await page.evaluate(() => window.__controlsTest.getYaw());
  await page.evaluate(() => window.__controlsTest.setSteer(-1));
  await page.waitForTimeout(500);
  const yD = await page.evaluate(() => window.__controlsTest.getYaw());
  await page.evaluate(() => {
    window.__controlsTest.setSteer(null);
    window.__controlsTest.setKeys([]);
  });
  results.checks.aLeft = wrap(yA - y0) > 0.08;
  results.checks.dRight = wrap(yD - yA) < -0.08;
  results.yaw = { y0, yA, yD, spd1, spd2 };

  await page.screenshot({ path: `${OUT}/harden-drive.png` });

  // Exit
  const exited = await page.evaluate(() => window.__controlsTest.enterNearestVehicle());
  results.checks.exit = exited && !(await page.evaluate(() => window.__controlsTest.isInVehicle()));

  // Re-enter
  await page.evaluate(() => window.__controlsTest.enterNearestVehicle());
  results.checks.reenter = await page.evaluate(() => window.__controlsTest.isInVehicle());

  // Warp to delivery hub and start
  await page.evaluate(() => {
    window.__controlsTest.warp(-84, -12);
    window.__controlsTest.interact();
  });
  await page.waitForTimeout(300);
  const mission = await page.evaluate(() => window.__controlsTest.getMission());
  results.checks.missionStart = typeof mission === "string" && mission.toLowerCase().includes("delivery");

  // Money stays finite
  const money = await page.evaluate(() => window.__controlsTest.getMoney());
  results.checks.moneyFinite = Number.isFinite(money) && money >= 0;

  // World recovery: drive off map
  await page.evaluate(() => {
    if (!window.__controlsTest.isInVehicle()) window.__controlsTest.enterNearestVehicle();
    window.__controlsTest.warp(230, 0);
  });
  await page.waitForTimeout(800);
  const afterBounds = await page.evaluate(() => window.__controlsTest.getPos());
  results.checks.boundsRecover = Math.abs(afterBounds.x) < 210 && Math.abs(afterBounds.z) < 220;

  await page.screenshot({ path: `${OUT}/harden-play.png` });

  // Mobile 360
  await page.setViewportSize({ width: 360, height: 740 });
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}/harden-360.png` });
  const overflow360 = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
  results.checks.noOverflow360 = !overflow360;

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}/harden-390.png` });
  const overflow390 = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
  results.checks.noOverflow390 = !overflow390;

  results.consoleErrors = errors;
  const failed = Object.entries(results.checks).filter(([, v]) => !v).map(([k]) => k);
  results.ok = failed.length === 0 && errors.length === 0;
  results.failed = failed;
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
  process.exit(results.ok ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
