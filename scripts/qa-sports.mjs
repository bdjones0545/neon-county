import { chromium } from "playwright";

const url = process.argv[2] || "http://127.0.0.1:8080/?qa=1";

const SPORTS = [
  { id: "soccer", name: "Coastal Park" },
  { id: "hoops", name: "Harbor Hoops" },
  { id: "hockey", name: "Neon Ice Arena" },
  { id: "football", name: "County Field" },
  { id: "fieldhockey", name: "Turf Complex" },
  { id: "track", name: "Coastal Track" },
];

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(url, { waitUntil: "networkidle", timeout: 45000 });
  await page.waitForTimeout(800);

  const report = { ok: true, errors: [], sports: [] };

  await page.evaluate(() => {
    window.__controlsTest?.start?.();
  });
  await page.waitForTimeout(400);

  const money0 = await page.evaluate(() => window.__controlsTest?.getMoney?.() ?? 0);
  const athlete0 = await page.evaluate(() => window.__controlsTest?.getAthlete?.());

  for (const s of SPORTS) {
    const row = { id: s.id, start: false, hud: null, paid: false, leave: false, money: money0 };
    const started = await page.evaluate((id) => window.__controlsTest?.startSport?.(id) === true, s.id);
    row.start = started;
    await page.waitForTimeout(300);
    row.hud = await page.evaluate(() => window.__controlsTest?.getSport?.() ?? null);
    await page.evaluate(() => window.__controlsTest?.endSport?.(true));
    await page.waitForTimeout(250);
    const money1 = await page.evaluate(() => window.__controlsTest?.getMoney?.() ?? 0);
    row.paid = money1 > money0;
    row.money = money1;
    await page.evaluate(() => {
      window.__controlsTest?.interact?.();
    });
    await page.waitForTimeout(200);
    await page.evaluate(() => window.__controlsTest?.leaveSport?.());
    await page.waitForTimeout(200);
    row.leave = (await page.evaluate(() => window.__controlsTest?.getSport?.())) == null;
    report.sports.push(row);
    if (!row.start || !row.hud || !row.paid || !row.leave) report.ok = false;
  }

  const athlete1 = await page.evaluate(() => window.__controlsTest?.getAthlete?.());
  const moneyN = await page.evaluate(() => window.__controlsTest?.getMoney?.() ?? 0);

  // Open-world still works: warp Harbor Court, enter car
  await page.evaluate(() => {
    window.__controlsTest?.warp?.(-90, 48);
  });
  await page.waitForTimeout(200);
  const entered = await page.evaluate(() => window.__controlsTest?.enterNearestVehicle?.());
  const inCar = await page.evaluate(() => window.__controlsTest?.isInVehicle?.());

  report.athlete0 = athlete0;
  report.athlete1 = athlete1;
  report.money0 = money0;
  report.moneyN = moneyN;
  report.entered = entered;
  report.inCar = inCar;
  report.errors = errors.slice(0, 12);
  if (errors.length) report.ok = false;
  if (!inCar) report.ok = false;
  if (!athlete1 || athlete1.rep <= (athlete0?.rep ?? 0)) report.ok = false;

  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  process.exit(report.ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
