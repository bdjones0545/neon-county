import { chromium } from "playwright";

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});

const url = process.argv[2] || "http://127.0.0.1:8080/?qa=1";
await page.goto(url, { waitUntil: "networkidle" });
await page.waitForTimeout(700);

const play = page.getByRole("button", { name: /enter the city/i });
await play.click();
await page.waitForTimeout(500);

const probe = async (fn) => page.evaluate(fn);

const started = await probe(() => {
  window.__controlsTest?.start?.();
  return Boolean(window.__controlsTest);
});
if (!started) throw new Error("controls probe missing");

await probe(() => window.__controlsTest.setKeys(["KeyW"]));
await page.waitForTimeout(800);
await probe(() => window.__controlsTest.setKeys([]));

const entered = await probe(() => window.__controlsTest.enterNearestVehicle());
const inCar = await probe(() => window.__controlsTest.isInVehicle());
if (!inCar) throw new Error(`failed to enter vehicle entered=${entered}`);

await probe(() => window.__controlsTest.setKeys(["KeyW"]));
await page.waitForTimeout(350);
const y0 = await probe(() => window.__controlsTest.getYaw());
await probe(() => {
  window.__controlsTest.setSteer(1);
  window.__controlsTest.setKeys(["KeyW"]);
});
await page.waitForTimeout(450);
const yA = await probe(() => window.__controlsTest.getYaw());
await probe(() => {
  window.__controlsTest.setSteer(-1);
  window.__controlsTest.setKeys(["KeyW"]);
});
await page.waitForTimeout(450);
const yD = await probe(() => window.__controlsTest.getYaw());
await probe(() => {
  window.__controlsTest.setSteer(null);
  window.__controlsTest.setKeys([]);
});
const dA = wrap(yA - y0);
const dD = wrap(yD - yA);
if (dA <= 0.05) throw new Error(`A did not turn left (dA=${dA})`);
if (dD >= -0.05) throw new Error(`D did not turn right (dD=${dD})`);

const money0 = await probe(() => window.__controlsTest.getMoney());
await probe(() => window.__controlsTest.warp(20, 8));
await page.waitForTimeout(200);
await probe(() => window.__controlsTest.interact());
await page.waitForTimeout(350);
const money1 = await probe(() => window.__controlsTest.getMoney());
if (!(money1 > money0)) throw new Error(`garage did not pay ${money0} -> ${money1}`);

await probe(() => window.__controlsTest.warp(-84, 40));
await page.waitForTimeout(200);
await probe(() => window.__controlsTest.spawnJob("courier"));
await page.waitForTimeout(200);
await probe(() => window.__controlsTest.interact());
await page.waitForTimeout(250);
const deal1 = await probe(() => window.__controlsTest.getDeal());
if (!deal1) throw new Error("courier deal missing");
const money2 = await probe(() => window.__controlsTest.getMoney());
await probe(() => window.__controlsTest.deal("ask"));
await page.waitForTimeout(200);
await probe(() => window.__controlsTest.deal("accept"));
await page.waitForTimeout(250);
const mission = await probe(() => window.__controlsTest.getMission());
if (!/COURIER/i.test(String(mission))) throw new Error(`expected courier job, got ${mission}`);

const given = await probe(() => window.__controlsTest.giveItem("electronics", 1, false));
if (!given) throw new Error("giveItem failed");
const inv1 = await probe(() => window.__controlsTest.getInv());
await probe(() => window.__controlsTest.warp(162, 50));
await page.waitForTimeout(200);
await probe(() => window.__controlsTest.interact());
await page.waitForTimeout(200);
await probe(() => window.__controlsTest.deal("sell-electronics"));
await page.waitForTimeout(150);
const money3 = await probe(() => window.__controlsTest.getMoney());
await probe(() => window.__controlsTest.deal("accept"));
await page.waitForTimeout(250);
const money4 = await probe(() => window.__controlsTest.getMoney());
const inv2 = await probe(() => window.__controlsTest.getInv());
if (!(money4 > money3)) throw new Error(`sell did not pay ${money3} -> ${money4}`);
if ((inv2.Electronics ?? inv2.electronics ?? 0) >= (inv1.Electronics ?? 1)) {
  throw new Error(`inventory did not decrease ${JSON.stringify(inv2)}`);
}

await probe(() => window.__controlsTest.deal("leave"));
const money5 = await probe(() => window.__controlsTest.getMoney());
await probe(() => window.__controlsTest.deal("accept"));
await page.waitForTimeout(150);
const money6 = await probe(() => window.__controlsTest.getMoney());
if (money6 !== money5) throw new Error("double sell after close");

await probe(() => window.__controlsTest.giveItem("parts", 2, false));
await probe(() => window.__controlsTest.warp(20, 8));
await page.waitForTimeout(200);
await probe(() => window.__controlsTest.interact());
await page.waitForTimeout(150);
await probe(() => window.__controlsTest.deal("barter"));
await page.waitForTimeout(200);

const beforeRob = await probe(() => window.__controlsTest.getMoney());
await probe(() => window.__controlsTest.warp(-84, 84));
await page.waitForTimeout(300);
const robbed = await probe(() => window.__controlsTest.robNearest());
const heat1 = await probe(() => window.__controlsTest.getHeat());
const afterRob = await probe(() => window.__controlsTest.getMoney());
const robAgain = await probe(() => window.__controlsTest.robNearest());

await probe(() => window.__controlsTest.warp(42, -24));
await page.waitForTimeout(200);
const hold = await probe(() => window.__controlsTest.startHoldup());
const heat2 = await probe(() => window.__controlsTest.getHeat());

await page.screenshot({ path: "/workspace/screenshots/qa-economy.png" });

const report = {
  ok: errors.length === 0,
  steerLeft: dA,
  steerRight: dD,
  fence: { money0, money1 },
  courierDeal: deal1?.title ?? null,
  mission,
  trader: { given, money3, money4, inv1, inv2 },
  abuse: { money5, money6, robAgain },
  crime: { robbed, beforeRob, afterRob, heat1, hold, heat2 },
  errors,
};
console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exit(1);
await browser.close();
