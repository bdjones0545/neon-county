import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

mkdirSync("/workspace/screenshots", { recursive: true });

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
const ok = (s) => report.steps.push(s);

const tick = (ms) => page.waitForTimeout(ms);

if (await probe(() => window.__controlsTest.isInVehicle())) {
  await probe(() => window.__controlsTest.enterNearestVehicle());
  await tick(200);
}

await probe(() => window.__controlsTest.warp(-78, 22));
await tick(250);
const cachePrompt = await probe(() => window.__controlsTest.getPrompt());
const cacheLabel = await probe(() => window.__controlsTest.getInteract());
if (!String(cachePrompt || "").includes("PICK UP") && cacheLabel !== "Pick up") {
  fail(`cache prompt ${cachePrompt} label=${cacheLabel}`);
} else ok("harbor bat PICK UP prompt");

await probe(() => window.__controlsTest.interact());
await tick(250);
const eq = await probe(() => window.__controlsTest.getEquip());
if (!String(eq).includes("Bat")) fail(`bat equip ${eq}`);
else ok("picked Harbor Bat");

await page.screenshot({ path: "/workspace/screenshots/qa-street-bat.png" });

const inCarAtCache = await probe(() => window.__controlsTest.isInVehicle());
if (inCarAtCache) fail("PICK UP entered vehicle");

await probe(() => window.__controlsTest.warp(-94, 48));
await tick(100);
if (await probe(() => window.__controlsTest.isInVehicle())) {
  await probe(() => window.__controlsTest.enterNearestVehicle());
  await tick(150);
}
await probe(() => window.__controlsTest.warp(-70, 20));
await tick(150);

const placed = await probe(() => window.__controlsTest.forceResist());
if (!placed) fail("forceResist place");
await tick(200);
const robPrompt = await probe(() => window.__controlsTest.getPrompt());
const robLabel = await probe(() => window.__controlsTest.getInteract());
if (!String(robPrompt || "").includes("ROB") && robLabel !== "Rob") {
  fail(`rob prompt ${robPrompt} ${robLabel}`);
} else ok("ROB prompt");

const heat0 = await probe(() => window.__controlsTest.getHeat());
const robbed = await probe(() => window.__controlsTest.robNearest());
await tick(250);
const fights = await probe(() => window.__controlsTest.getPedFight());
const heat1 = await probe(() => window.__controlsTest.getHeat());
if (!robbed) fail("robNearest");
if (!(fights > 0)) fail(`resist fight ${fights}`);
else ok("NPC resists — street fight");
if (!(heat1.wanted > heat0.wanted) && heat1.status === "none") fail(`heat after rob ${JSON.stringify(heat1)}`);
else ok(`heat after rob wanted=${heat1.wanted} ${heat1.status}`);

const rob2 = await probe(() => window.__controlsTest.robNearest());
const fights2 = await probe(() => window.__controlsTest.getPedFight());
if (rob2 && fights2 > fights) fail("rob spam started second fight");
else ok("ROB resolves once");

const hp0 = await probe(() => window.__controlsTest.getHealth());
const rep0 = await probe(() => window.__controlsTest.getRep());
for (let i = 0; i < 6; i++) {
  await probe(() => window.__controlsTest.fire());
  await tick(420);
}
const loot = await probe(() => window.__controlsTest.getLoot());
if (!(loot > 0)) fail(`knockdown loot ${loot}`);
else ok(`world loot ${loot}`);
const rep1 = await probe(() => window.__controlsTest.getRep());
if (rep1 > rep0 + 1) fail(`assault awarded rep ${rep0} -> ${rep1}`);
else ok("assault is not a Street Rep farm");

await probe(() => window.__controlsTest.setKeys(["KeyW"]));
await tick(400);
await probe(() => window.__controlsTest.setKeys([]));
await tick(150);
const pickPrompt = await probe(() => window.__controlsTest.getPrompt());
const pickLabel = await probe(() => window.__controlsTest.getInteract());
if (!String(pickPrompt || "").includes("PICK UP") && pickLabel !== "Pick up") {
  fail(`loot prompt ${pickPrompt} ${pickLabel}`);
} else ok("PICK UP after fight");

const inv0 = await probe(() => window.__controlsTest.getInv());
const money0 = await probe(() => window.__controlsTest.getMoney());
await probe(() => window.__controlsTest.interact());
await tick(250);
const inv1 = await probe(() => window.__controlsTest.getInv());
const money1 = await probe(() => window.__controlsTest.getMoney());
const lootAfter = await probe(() => window.__controlsTest.getLoot());
const gotWatch = (inv1.Watch || 0) > (inv0.Watch || 0);
const gotCash = money1 > money0;
if (!gotWatch && !gotCash) fail(`pickup inv=${JSON.stringify(inv1)} money ${money0}->${money1}`);
else ok(gotWatch ? "picked Watch" : `picked cash ${money1 - money0}`);
if (lootAfter !== 0) fail(`loot remains ${lootAfter}`);
else ok("loot claimed once");

await probe(() => window.__controlsTest.interact());
await tick(150);
const lootAgain = await probe(() => window.__controlsTest.getLoot());
if (lootAgain > 0) fail("duplicate loot claim");
else ok("no refresh dupe");

await page.screenshot({ path: "/workspace/screenshots/qa-street-fight.png" });

if (await probe(() => window.__controlsTest.isInVehicle())) {
  await probe(() => window.__controlsTest.enterNearestVehicle());
  await tick(150);
}
await probe(() => window.__controlsTest.warp(-90, 48));
await tick(200);
const entered = await probe(() => window.__controlsTest.enterNearestVehicle());
const inCar = await probe(() => window.__controlsTest.isInVehicle());
if (!inCar) fail(`enter vehicle ${entered}`);
else ok("entered vehicle during/after fight");

const robDrive = await probe(() => window.__controlsTest.robNearest());
if (robDrive) fail("robbed while driving");
else ok("no robbery while driving");

await probe(() => window.__controlsTest.warp(168, -160));
await probe(() => window.__controlsTest.setKeys(["KeyW"]));
await tick(20000);
await probe(() => window.__controlsTest.setKeys([]));
const heat2 = await probe(() => window.__controlsTest.getHeat());
if (heat2.status === "pursuit") fail(`still pursuit ${JSON.stringify(heat2)}`);
else ok(`heat after escape ${heat2.status} wanted=${heat2.wanted}`);

if (await probe(() => window.__controlsTest.isInVehicle())) {
  await probe(() => window.__controlsTest.enterNearestVehicle());
  await tick(250);
}
if (await probe(() => window.__controlsTest.isInVehicle())) {
  await probe(() => window.__controlsTest.enterNearestVehicle());
  await tick(200);
}
await probe(() => window.__controlsTest.spawnJob("buyer"));
await probe(() => window.__controlsTest.warp(-126, -140));
await tick(300);
if (await probe(() => window.__controlsTest.isInVehicle())) {
  await probe(() => window.__controlsTest.enterNearestVehicle());
  await tick(200);
}
await probe(() => window.__controlsTest.interact());
await tick(300);
let deal = await probe(() => window.__controlsTest.getDeal());
if (!deal) {
  await probe(() => window.__controlsTest.interact());
  await tick(300);
  deal = await probe(() => window.__controlsTest.getDeal());
}
if (!deal) fail("street buyer deal");
else ok("opened street buyer");
const money2 = await probe(() => window.__controlsTest.getMoney());
await probe(() => window.__controlsTest.deal("accept"));
await tick(250);
const money3 = await probe(() => window.__controlsTest.getMoney());
const inv2 = await probe(() => window.__controlsTest.getInv());
if (gotWatch && !(money3 > money2)) fail(`sell watch ${money2} -> ${money3} deal=${deal?.title}`);
else ok(`sold through economy +$${money3 - money2}`);
if (gotWatch && (inv2.Watch || 0) >= (inv1.Watch || 0) && money3 <= money2) fail("watch still in bag");

await probe(() => window.__controlsTest.deal("leave"));
await tick(100);

const sportOn = await probe(() => window.__controlsTest.startSport("hoops"));
await tick(250);
const sport = await probe(() => window.__controlsTest.getSport());
const eqSport = await probe(() => window.__controlsTest.getEquip());
if (!sportOn && !sport) fail("harbor hoops");
else ok(`sport ${sport || "started"}`);
if (eqSport && String(eqSport).includes("Bat")) fail(`bat not stowed ${eqSport}`);
else ok("equipment stowed at venue");

await probe(() => window.__controlsTest.leaveSport());
await tick(250);
const eqBack = await probe(() => window.__controlsTest.getEquip());
if (!String(eqBack).includes("Bat")) fail(`bat did not return ${eqBack}`);
else ok("equipment returned after venue");

await probe(() => window.__controlsTest.setHealth(0));
await tick(600);
const koBtn = page.getByRole("button", { name: /get up|walk out/i });
await koBtn.click().catch(() => {});
await tick(500);
const hp1 = await probe(() => window.__controlsTest.getHealth());
if (hp1 < 90) fail(`knockout respawn ${hp1} from ${hp0}`);
else ok("player knockout respawn");

await page.screenshot({ path: "/workspace/screenshots/qa-street-end.png" });

if (errors.length) {
  fail("page errors " + errors.slice(0, 4).join(" | "));
}

console.log(JSON.stringify(report, null, 2));
await browser.close();
if (!report.ok) process.exit(1);
