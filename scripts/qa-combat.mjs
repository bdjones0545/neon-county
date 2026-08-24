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
await page.getByRole("button", { name: /enter the city/i }).click();
await page.waitForTimeout(400);

const probe = async (fn, arg) => page.evaluate(fn, arg);
await probe(() => {
  window.__controlsTest?.start?.();
  return Boolean(window.__controlsTest);
});

const report = { ok: true, steps: [] };
const fail = (s) => {
  report.ok = false;
  report.steps.push("FAIL " + s);
  console.error("FAIL", s);
};

await probe(() => window.__controlsTest.setKeys(["KeyW"]));
await page.waitForTimeout(500);
await probe(() => window.__controlsTest.setKeys([]));
const entered = await probe(() => window.__controlsTest.enterNearestVehicle());
const inCar = await probe(() => window.__controlsTest.isInVehicle());
if (!inCar) fail(`enter vehicle ${entered}`);
else report.steps.push("enter vehicle");

await probe(() => window.__controlsTest.setKeys(["KeyW"]));
await page.waitForTimeout(300);
const y0 = await probe(() => window.__controlsTest.getYaw());
await probe(() => {
  window.__controlsTest.setSteer(1);
  window.__controlsTest.setKeys(["KeyW"]);
});
await page.waitForTimeout(400);
const yA = await probe(() => window.__controlsTest.getYaw());
await probe(() => {
  window.__controlsTest.setSteer(null);
  window.__controlsTest.setKeys([]);
});
if (wrap(yA - y0) <= 0.05) fail(`A not left ${wrap(yA - y0)}`);
else report.steps.push("steer left");

await probe(() => {
  window.__controlsTest.warp(104, -60);
  window.__controlsTest.enterNearestVehicle();
});
await page.waitForTimeout(250);
if (await probe(() => window.__controlsTest.isInVehicle())) {
  await probe(() => window.__controlsTest.enterNearestVehicle());
  await page.waitForTimeout(200);
}
await probe(() => window.__controlsTest.warp(104, -60));
await page.waitForTimeout(200);
const opened = await probe(() => window.__controlsTest.openSupply());
const deal = await probe(() => window.__controlsTest.getDeal());
if (!opened || !deal) fail("neon supply deal");
else report.steps.push("neon supply " + deal.title);

const money0 = await probe(() => window.__controlsTest.getMoney());
await probe((n) => window.__controlsTest.setMoney(Math.max(n, 2500)), money0);
const bought = await probe(() => window.__controlsTest.buyEquip("harbor-bat"));
const eq = await probe(() => window.__controlsTest.getEquip());
if (!bought || !String(eq).includes("Bat")) fail(`buy bat bought=${bought} eq=${eq}`);
else report.steps.push("bought Harbor Bat");

const money1 = await probe(() => window.__controlsTest.getMoney());
const bought2 = await probe(() => window.__controlsTest.buyEquip("harbor-bat"));
const money2 = await probe(() => window.__controlsTest.getMoney());
if (bought2) fail("duplicate purchase");
if (money2 !== money1) fail(`duplicate deducted ${money1} -> ${money2}`);
else report.steps.push("purchase once-only");

await probe((n) => window.__controlsTest.setMoney(Math.max(n, 4000)), money2);
const spark = await probe(() => window.__controlsTest.buyEquip("spark-9"));
if (!spark) {
  const given = await probe(() => window.__controlsTest.giveEquip("spark-9"));
  if (!given) fail("spark-9");
  else report.steps.push("spark-9 via cache/give (rep gate)");
} else report.steps.push("bought Spark-9");

await probe(() => window.__controlsTest.equipSlot(3));
await page.waitForTimeout(100);
const eq2 = await probe(() => window.__controlsTest.getEquip());
report.steps.push("equipped " + eq2);

await probe(() => window.__controlsTest.setAim(true));
const fired = await probe(() => window.__controlsTest.fire());
const ammo = await probe(() => window.__controlsTest.getAmmo());
if (!fired) fail("fire");
else report.steps.push(`fired mag=${ammo.mag}`);

const h0 = await probe(() => window.__controlsTest.getHealth());
await probe(() => window.__controlsTest.setHealth(0));
await page.waitForTimeout(400);
const wasted = await probe(() => document.body.innerText.includes("Knocked Out") || document.body.innerText.includes("KNOCKED"));
await page.getByRole("button", { name: /get up/i }).click().catch(() => {});
await page.waitForTimeout(400);
const h1 = await probe(() => window.__controlsTest.getHealth());
if (h1 < 90) fail(`respawn health ${h1} from ${h0} wastedUI=${wasted}`);
else report.steps.push("knocked out respawn");

await probe(() => window.__controlsTest.giveEquip("spark-9"));
await probe(() => window.__controlsTest.spawnEvent("street"));
await page.waitForTimeout(200);
const host = await probe(() => window.__controlsTest.getHostiles());
if (!(host > 0)) fail("world event hostiles " + host);
else report.steps.push("event hostiles " + host);

await probe(() => window.__controlsTest.warp(84, -84));
await page.waitForTimeout(100);
for (let i = 0; i < 8; i++) {
  await probe(() => window.__controlsTest.fire());
  await page.waitForTimeout(80);
}
const heat = await probe(() => window.__controlsTest.getHeat());
report.steps.push(`heat after fire ${heat.wanted} ${heat.status}`);

await probe(() => window.__controlsTest.warp(-42, 42));
await page.waitForTimeout(150);
const sport = await probe(() => window.__controlsTest.startSport("soccer"));
report.steps.push("sport start " + sport);
if (sport) {
  await page.waitForTimeout(200);
  await probe(() => window.__controlsTest.leaveSport());
  await page.waitForTimeout(150);
  const eq3 = await probe(() => window.__controlsTest.getEquip());
  report.steps.push("equip after sport " + eq3);
}

const moneyEnd = await probe(() => window.__controlsTest.getMoney());
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(500);
await page.getByRole("button", { name: /enter the city/i }).click();
await page.waitForTimeout(400);
await probe(() => window.__controlsTest?.start?.());
const moneyReload = await probe(() => window.__controlsTest.getMoney());
const eqReload = await probe(() => window.__controlsTest.getEquip());
if (Math.abs(moneyReload - moneyEnd) > 1) fail(`save money ${moneyEnd} -> ${moneyReload}`);
else report.steps.push(`persist money ${moneyReload} equip ${eqReload}`);

if (errors.length) {
  fail("console " + errors.slice(0, 4).join(" | "));
}

console.log(JSON.stringify(report, null, 2));
await browser.close();
if (!report.ok) process.exit(1);
