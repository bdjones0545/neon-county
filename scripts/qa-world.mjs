import { chromium } from "playwright";

const BASE = process.env.BASE_URL || "http://127.0.0.1:8081";
const url = `${BASE}/?qa=1`;

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});

await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
await page.waitForTimeout(1200);

const start = await page.evaluate(() => {
  const t = window.__controlsTest;
  t?.start?.();
  return {
    region: t?.getRegion?.() ?? null,
    money: t?.getMoney?.() ?? null,
    pos: t?.getPos?.() ?? null,
  };
});

await page.waitForTimeout(400);

const warped = await page.evaluate(() => {
  const t = window.__controlsTest;
  t?.warp?.(-84, -210);
  t?.interact?.();
  return {
    prompt: t?.getPrompt?.() ?? null,
    deal: t?.getDeal?.()?.title ?? null,
    pos: t?.getPos?.() ?? null,
  };
});

await page.waitForTimeout(300);

const flew = await page.evaluate(async () => {
  const t = window.__controlsTest;
  const money0 = t.getMoney();
  t.setMoney?.(Math.max(money0, 2000));
  const ok = t.travelTo?.("vostra");
  await new Promise((r) => setTimeout(r, 200));
  return {
    ok,
    region: t.getRegion?.(),
    pos: t.getPos?.(),
    money: t.getMoney?.(),
  };
});

await page.waitForTimeout(800);

const vostraDrive = await page.evaluate(async () => {
  const t = window.__controlsTest;
  const entered = t.enterNearestVehicle?.();
  t.setKeys?.(["KeyW"]);
  await new Promise((r) => setTimeout(r, 600));
  const yaw0 = t.getYaw();
  t.setKeys?.(["KeyW", "KeyA"]);
  await new Promise((r) => setTimeout(r, 400));
  const yawA = t.getYaw();
  t.setKeys?.([]);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  return {
    entered,
    inVehicle: t.isInVehicle?.(),
    speed: t.getSpeed?.(),
    left: wrap(yawA - yaw0) > 0.02,
    region: t.getRegion?.(),
  };
});

const hockey = await page.evaluate(async () => {
  const t = window.__controlsTest;
  if (t.isInVehicle?.()) {
    t.interact?.();
    await new Promise((r) => setTimeout(r, 200));
  }
  t.warp?.(-126, 88);
  const err = t.startSport?.("hockey");
  await new Promise((r) => setTimeout(r, 300));
  const sport = t.getSport?.();
  t.endSport?.(true);
  await new Promise((r) => setTimeout(r, 200));
  t.leaveSport?.();
  return { err, sport, athlete: t.getAthlete?.() };
});

const back = await page.evaluate(async () => {
  const t = window.__controlsTest;
  const money = t.getMoney();
  t.setMoney?.(Math.max(money, 2000));
  const ok = t.travelTo?.("neon");
  await new Promise((r) => setTimeout(r, 250));
  return { ok, region: t.getRegion?.(), money: t.getMoney?.() };
});

await page.screenshot({ path: "/workspace/screenshots/world-vostra.png" });

const report = { start, warped, flew, vostraDrive, hockey, back, errors };
console.log(JSON.stringify(report, null, 2));

const fail =
  errors.length > 0 ||
  flew.region !== "vostra" ||
  back.region !== "neon" ||
  vostraDrive.left === false;

await browser.close();
process.exit(fail ? 1 : 0);
