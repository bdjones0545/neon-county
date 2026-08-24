import { chromium } from "playwright";
import fs from "node:fs";

const url = process.argv[2] || "http://127.0.0.1:8080/?qa=1";
const outDir = "/workspace/screenshots";
fs.mkdirSync(outDir, { recursive: true });

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(url, { waitUntil: "networkidle", timeout: 45000 });
  await page.waitForTimeout(600);
  await page.evaluate(() => window.__controlsTest?.start?.());
  await page.waitForTimeout(500);

  await page.screenshot({ path: `${outDir}/sport-city.png` });

  await page.evaluate(() => window.__controlsTest?.startSport?.("soccer"));
  await page.waitForTimeout(700);
  await page.evaluate(() => window.__controlsTest?.setKeys?.(["KeyW"]));
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${outDir}/sport-soccer.png` });
  await page.evaluate(() => window.__controlsTest?.setKeys?.([]));
  await page.evaluate(() => {
    window.__controlsTest?.endSport?.(true);
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__controlsTest?.leaveSport?.());
  await page.waitForTimeout(200);

  await page.evaluate(() => window.__controlsTest?.startSport?.("hoops"));
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${outDir}/sport-hoops.png` });
  await page.evaluate(() => {
    window.__controlsTest?.endSport?.(true);
  });
  await page.waitForTimeout(200);
  await page.evaluate(() => window.__controlsTest?.leaveSport?.());
  await page.waitForTimeout(200);

  await page.evaluate(() => window.__controlsTest?.startSport?.("football"));
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${outDir}/sport-football.png` });
  await page.evaluate(() => {
    window.__controlsTest?.endSport?.(true);
  });
  await page.waitForTimeout(200);
  await page.evaluate(() => window.__controlsTest?.leaveSport?.());

  await page.evaluate(() => window.__controlsTest?.startSport?.("hockey"));
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${outDir}/sport-hockey.png` });
  await page.evaluate(() => window.__controlsTest?.leaveSport?.());

  await page.evaluate(() => window.__controlsTest?.warp?.(-68, 70));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${outDir}/sport-harbor-hoops.png` });

  await browser.close();
  console.log("shots ok");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
