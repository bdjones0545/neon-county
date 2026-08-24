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

await page.goto("http://127.0.0.1:8080/?qa=1", { waitUntil: "networkidle" });
await page.waitForTimeout(800);

const play = page.getByRole("button", { name: /enter the city/i });
await play.click();
await page.waitForTimeout(600);

const probe = async (fn) => page.evaluate(fn);

const started = await probe(() => {
  window.__controlsTest?.start?.();
  return Boolean(window.__controlsTest);
});
if (!started) throw new Error("controls probe missing");

await page.screenshot({ path: "/workspace/screenshots/qa-slice-start.png" });

await probe(() => window.__controlsTest.setKeys(["KeyW"]));
await page.waitForTimeout(900);
await probe(() => window.__controlsTest.setKeys([]));

const entered = await probe(() => window.__controlsTest.enterNearestVehicle());
const inCar = await probe(() => window.__controlsTest.isInVehicle());
const prompt1 = await probe(() => window.__controlsTest.getPrompt());
const money0 = await probe(() => window.__controlsTest.getMoney());

await page.screenshot({ path: "/workspace/screenshots/qa-slice-car.png" });

if (!inCar) throw new Error(`failed to enter vehicle (entered=${entered} prompt=${prompt1})`);

await probe(() => window.__controlsTest.setKeys(["KeyW"]));
await page.waitForTimeout(400);
const y0 = await probe(() => window.__controlsTest.getYaw());
await probe(() => {
  window.__controlsTest.setSteer(1);
  window.__controlsTest.setKeys(["KeyW"]);
});
await page.waitForTimeout(500);
const yA = await probe(() => window.__controlsTest.getYaw());
await probe(() => {
  window.__controlsTest.setSteer(-1);
  window.__controlsTest.setKeys(["KeyW"]);
});
await page.waitForTimeout(500);
const yD = await probe(() => window.__controlsTest.getYaw());
await probe(() => {
  window.__controlsTest.setSteer(null);
  window.__controlsTest.setKeys([]);
});

const dA = wrap(yA - y0);
const dD = wrap(yD - yA);
if (dA <= 0.05) throw new Error(`A did not turn left (dA=${dA})`);
if (dD >= -0.05) throw new Error(`D did not turn right (dD=${dD})`);

await probe(() => window.__controlsTest.warp(20, 8));
await page.waitForTimeout(250);
const promptG = await probe(() => window.__controlsTest.getPrompt());
await probe(() => window.__controlsTest.interact());
await page.waitForTimeout(400);
const money1 = await probe(() => window.__controlsTest.getMoney());
const inCarAfter = await probe(() => window.__controlsTest.isInVehicle());

await page.screenshot({ path: "/workspace/screenshots/qa-slice-garage.png" });

if (!(money1 > money0)) throw new Error(`garage did not pay (before=${money0} after=${money1} prompt=${promptG})`);
if (inCarAfter) throw new Error("still in vehicle after fence");

await probe(() => window.__controlsTest.warp(82, -18));
await page.waitForTimeout(250);
await probe(() => window.__controlsTest.interact());
await page.waitForTimeout(400);
const promptT = await probe(() => window.__controlsTest.getPrompt());
await probe(() => window.__controlsTest.setKeys(["KeyF"]));
await page.waitForTimeout(200);
await probe(() => window.__controlsTest.setKeys([]));
await page.waitForTimeout(300);
const flying = await probe(() => window.__controlsTest.isDrone());

await page.screenshot({ path: "/workspace/screenshots/qa-slice-drone.png" });

if (!flying && !/DRONE|SCAN|DEPLOY|EYES/i.test(String(promptT))) {
  throw new Error(`drone not available (flying=${flying} prompt=${promptT})`);
}

const report = {
  ok: errors.length === 0,
  entered: inCar,
  steerLeft: dA,
  steerRight: dD,
  money0,
  money1,
  promptG,
  promptT,
  flying,
  errors,
};
console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exit(1);
await browser.close();
