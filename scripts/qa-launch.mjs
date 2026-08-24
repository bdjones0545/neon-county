import { chromium } from "playwright";

const BASE = process.env.BASE_URL || "http://127.0.0.1:8080";
const url = `${BASE}/?qa=1`;

const V5_SAVE = {
  version: 5,
  money: 4242,
  completed: ["delivery"],
  drone: true,
  tokens: ["t1"],
  stunts: { jump: 12 },
  streetRep: 180,
  inventory: { watch: 2 },
  hotItems: {},
  droneUp: false,
  vendorFam: {},
  finds: [],
  lastHoldup: {},
  lastRob: 0,
  demandType: null,
  demandBonus: 0,
  athlete: { athleteRep: 55, speed: 4, power: 3, agility: 3, endurance: 3 },
  combat: {
    owned: ["harbor-bat"],
    equipped: "harbor-bat",
    ammo: {},
    caches: ["bat-harbor"],
    rangeBest: 3,
  },
};

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function probe(page, fn) {
  return page.evaluate(fn);
}

async function boot(page, { injectV5 = false } = {}) {
  if (injectV5) {
    await page.addInitScript((save) => {
      localStorage.setItem("neon-county-v1", JSON.stringify(save));
    }, V5_SAVE);
  }
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.goto(url, { waitUntil: "networkidle", timeout: 90000 });
  await page.waitForFunction(() => Boolean(window.__controlsTest), { timeout: 20000 });
  await probe(page, () => window.__controlsTest.start());
  await sleep(350);
  return errors;
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = await boot(page, { injectV5: true });

const report = {
  base: BASE,
  errors,
  migration: null,
  neon: null,
  charter: null,
  vostra: null,
  hockey: null,
  cache: null,
  returnNeon: null,
  heatGuard: null,
  missionGuard: null,
  doubleCharge: null,
  kavir: null,
  koryo: null,
  loop: null,
  isolation: null,
  persist: null,
  mobile360: null,
  mobile390: null,
  landscape: null,
};

report.migration = await probe(page, () => {
  const t = window.__controlsTest;
  const save = t.getSave();
  return {
    version: save.version,
    money: t.getMoney(),
    region: t.getRegion(),
    athleteRep: t.getAthlete().rep,
    equip: t.getEquip(),
    streetRep: t.getRep(),
    inv: t.getInv(),
    droneHint: save,
  };
});

report.neon = await probe(page, async () => {
  const t = window.__controlsTest;
  t.warp(-90, 48);
  await new Promise((r) => setTimeout(r, 80));
  const entered = t.enterNearestVehicle();
  t.setKeys(["KeyW"]);
  await new Promise((r) => setTimeout(r, 400));
  const yaw0 = t.getYaw();
  t.setKeys(["KeyW", "KeyA"]);
  await new Promise((r) => setTimeout(r, 350));
  const yawA = t.getYaw();
  t.setKeys([]);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  return {
    region: t.getRegion(),
    climate: t.getClimate(),
    entered,
    inVehicle: t.isInVehicle(),
    left: wrap(yawA - yaw0) > 0.02,
    scene: t.getSceneCount(),
    money: t.getMoney(),
  };
});

report.charter = await probe(page, async () => {
  const t = window.__controlsTest;
  if (t.isInVehicle()) t.enterNearestVehicle();
  t.setMoney(Math.max(t.getMoney(), 2000));
  const money0 = t.getMoney();
  t.warp(-84, -210);
  await new Promise((r) => setTimeout(r, 120));
  t.interact();
  await new Promise((r) => setTimeout(r, 180));
  const deal = t.getDeal();
  t.deal("travel-vostra");
  t.deal("travel-vostra");
  await new Promise((r) => setTimeout(r, 700));
  return {
    promptBefore: deal?.title ?? null,
    buttons: deal?.buttons?.map((b) => b.label) ?? [],
    region: t.getRegion(),
    money0,
    money1: t.getMoney(),
    charged: money0 - t.getMoney(),
    climate: t.getClimate(),
    pos: t.getPos(),
    scene: t.getSceneCount(),
  };
});

report.vostra = await probe(page, async () => {
  const t = window.__controlsTest;
  t.warp(-72, -202);
  await new Promise((r) => setTimeout(r, 80));
  if (t.isInVehicle()) t.enterNearestVehicle();
  const entered = t.enterNearestVehicle();
  const name = t.getVehicleName();
  t.setKeys(["KeyW"]);
  await new Promise((r) => setTimeout(r, 700));
  const slip = t.getSlip();
  const speed = t.getSpeed();
  const yaw0 = t.getYaw();
  t.setKeys(["KeyW", "KeyA"]);
  await new Promise((r) => setTimeout(r, 400));
  const yawA = t.getYaw();
  t.setKeys([]);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  return {
    entered,
    name,
    slip,
    speed,
    left: wrap(yawA - yaw0) > 0.015,
    climate: t.getClimate(),
    region: t.getRegion(),
    inVehicle: t.isInVehicle(),
  };
});

report.hockey = await probe(page, async () => {
  const t = window.__controlsTest;
  if (t.isInVehicle()) t.enterNearestVehicle();
  const money0 = t.getMoney();
  const rep0 = t.getAthlete().rep;
  t.warp(-126, 88);
  const started = t.startSport("hockey");
  await new Promise((r) => setTimeout(r, 280));
  const sport = t.getSport();
  t.endSport(true);
  await new Promise((r) => setTimeout(r, 250));
  t.endSport(true);
  await new Promise((r) => setTimeout(r, 200));
  const money1 = t.getMoney();
  t.leaveSport();
  await new Promise((r) => setTimeout(r, 150));
  t.flushSave();
  const athlete = t.getAthlete();
  return {
    started,
    sport,
    money0,
    money1,
    payout: money1 - money0,
    rep0,
    rep1: athlete.rep,
    region: t.getRegion(),
  };
});

report.cache = await probe(page, async () => {
  const t = window.__controlsTest;
  t.warp(-200, -40);
  await new Promise((r) => setTimeout(r, 120));
  const prompt = t.getPrompt();
  const label = t.getInteract();
  t.interact();
  await new Promise((r) => setTimeout(r, 150));
  return {
    prompt,
    label,
    equip: t.getEquip(),
    region: t.getRegion(),
  };
});

report.returnNeon = await probe(page, async () => {
  const t = window.__controlsTest;
  t.setWanted(0);
  const money0 = t.getMoney();
  const rep0 = t.getAthlete().rep;
  const inv0 = t.getInv();
  const equip0 = t.getEquip();
  t.warp(-84, -210);
  await new Promise((r) => setTimeout(r, 100));
  t.interact();
  await new Promise((r) => setTimeout(r, 180));
  t.deal("travel-neon");
  await new Promise((r) => setTimeout(r, 700));
  t.flushSave();
  const save = t.getSave();
  return {
    region: t.getRegion(),
    climate: t.getClimate(),
    charged: money0 - t.getMoney(),
    money: t.getMoney(),
    athleteRep: t.getAthlete().rep,
    athleteKept: t.getAthlete().rep === rep0,
    inv: t.getInv(),
    invKept: JSON.stringify(t.getInv()) === JSON.stringify(inv0),
    equip: t.getEquip(),
    equipKept: t.getEquip() === equip0,
    saveVersion: save.version,
    saveRegion: save.region,
    scene: t.getSceneCount(),
  };
});

report.heatGuard = await probe(page, async () => {
  const t = window.__controlsTest;
  const money0 = t.getMoney();
  t.setWanted(2.2);
  t.warp(-84, -210);
  await new Promise((r) => setTimeout(r, 100));
  t.interact();
  await new Promise((r) => setTimeout(r, 180));
  const dealOpen = Boolean(t.getDeal());
  t.deal("travel-vostra");
  await new Promise((r) => setTimeout(r, 500));
  const blocked = t.getRegion() === "neon" && t.getMoney() === money0;
  t.setWanted(0);
  return {
    dealOpen,
    region: t.getRegion(),
    moneyUnchanged: t.getMoney() === money0,
    blocked,
  };
});

report.missionGuard = await probe(page, async () => {
  const t = window.__controlsTest;
  const money0 = t.getMoney();
  t.setWanted(0);
  t.warp(-84, 40);
  const started = t.startSport("soccer");
  await new Promise((r) => setTimeout(r, 200));
  t.warp(-84, -210);
  t.interact();
  await new Promise((r) => setTimeout(r, 180));
  t.deal("travel-kavir");
  await new Promise((r) => setTimeout(r, 400));
  const blocked = t.getRegion() === "neon" && t.getMoney() === money0;
  t.leaveSport();
  await new Promise((r) => setTimeout(r, 120));
  return { started, blocked, region: t.getRegion(), sport: t.getSport() };
});

const counts = [];
report.loop = await probe(page, async () => {
  const t = window.__controlsTest;
  t.setWanted(0);
  t.setMoney(Math.max(t.getMoney(), 4000));
  const hops = ["vostra", "neon", "kavir", "neon", "koryo", "neon"];
  const log = [];
  for (const id of hops) {
    const ok = t.travelTo(id);
    await new Promise((r) => setTimeout(r, 220));
    log.push({
      dest: id,
      ok,
      region: t.getRegion(),
      climate: t.getClimate(),
      scene: t.getSceneCount(),
      money: t.getMoney(),
    });
  }
  return log;
});
counts.push(...(report.loop ?? []).map((x) => x.scene));
const byRegion = {};
let grew = false;
for (const hop of report.loop ?? []) {
  if (byRegion[hop.region] == null) byRegion[hop.region] = hop.scene;
  else if (Math.abs(byRegion[hop.region] - hop.scene) > 12) grew = true;
}
report.isolation = {
  scenes: counts,
  byRegion,
  grewUnbounded: grew,
  finalRegion: report.loop?.at?.(-1)?.region ?? null,
};

report.kavir = await probe(page, async () => {
  const t = window.__controlsTest;
  t.travelTo("kavir");
  await new Promise((r) => setTimeout(r, 250));
  t.warp(-84, -210);
  await new Promise((r) => setTimeout(r, 150));
  t.interact();
  await new Promise((r) => setTimeout(r, 180));
  const airport = t.getPrompt() ?? t.getDeal()?.title ?? null;
  t.warp(26, 4);
  if (t.isInVehicle()) t.enterNearestVehicle();
  const entered = t.enterNearestVehicle();
  t.setKeys(["KeyW"]);
  await new Promise((r) => setTimeout(r, 400));
  t.setKeys([]);
  t.enterNearestVehicle();
  t.warp(190, -90);
  const track = t.startSport("track");
  await new Promise((r) => setTimeout(r, 200));
  const sport = t.getSport();
  t.leaveSport();
  return {
    region: t.getRegion(),
    climate: t.getClimate(),
    airport,
    entered,
    track,
    sport,
    vehicle: t.getVehicleName(),
  };
});

report.koryo = await probe(page, async () => {
  const t = window.__controlsTest;
  t.travelTo("koryo");
  await new Promise((r) => setTimeout(r, 250));
  t.warp(-84, -210);
  await new Promise((r) => setTimeout(r, 150));
  t.interact();
  await new Promise((r) => setTimeout(r, 180));
  const airport = t.getPrompt() ?? t.getDeal()?.title ?? null;
  t.warp(26, 4);
  if (!t.isInVehicle()) t.enterNearestVehicle();
  const driving = t.isInVehicle();
  if (t.isInVehicle()) t.enterNearestVehicle();
  t.warp(190, -90);
  const track = t.startSport("track");
  await new Promise((r) => setTimeout(r, 200));
  const sport = t.getSport();
  const climate = t.getClimate();
  t.leaveSport();
  t.travelTo("neon");
  await new Promise((r) => setTimeout(r, 250));
  return {
    regionBeforeReturn: "koryo",
    climate,
    airport,
    driving,
    track,
    sport,
    region: t.getRegion(),
  };
});

report.persist = await probe(page, () => {
  const t = window.__controlsTest;
  t.flushSave();
  const s = t.getSave();
  return {
    version: s.version,
    money: t.getMoney(),
    finite: Number.isFinite(t.getMoney()) && t.getMoney() >= 0,
    athleteRep: t.getAthlete().rep,
    streetRep: t.getRep(),
    region: t.getRegion(),
    equip: t.getEquip(),
  };
});

async function mobileCheck(w, h, label) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e)));
  await p.goto(url, { waitUntil: "networkidle", timeout: 90000 });
  await p.waitForFunction(() => Boolean(window.__controlsTest), { timeout: 20000 });
  await p.evaluate(() => window.__controlsTest.start());
  await sleep(300);
  const body = await p.evaluate(() => ({
    region: window.__controlsTest.getRegion(),
    canvas: !!document.querySelector("canvas"),
    overflowX: document.documentElement.scrollWidth - window.innerWidth,
  }));
  await p.evaluate(() => {
    const t = window.__controlsTest;
    t.warp(-84, -210);
    t.interact();
  });
  await sleep(200);
  const charter = await p.evaluate(() => window.__controlsTest.getDeal()?.title ?? window.__controlsTest.getPrompt());
  await p.screenshot({ path: `/workspace/screenshots/launch-${label}.png` });
  await p.close();
  return { ...body, charter, errors: errs };
}

report.mobile360 = await mobileCheck(360, 800, "360");
report.mobile390 = await mobileCheck(390, 844, "390");
report.landscape = await mobileCheck(844, 390, "land");

await page.screenshot({ path: "/workspace/screenshots/launch-desktop.png" });

const failReasons = [];
if (errors.length) failReasons.push("console");
if (report.migration?.version !== 6) failReasons.push("migration");
if (report.neon?.left === false) failReasons.push("neon-steer");
if (report.charter?.region !== "vostra") failReasons.push("charter-region");
if (report.charter?.charged !== 520) failReasons.push("charter-fee");
if (report.vostra?.climate !== "snow") failReasons.push("vostra-climate");
if (report.vostra?.entered !== true) failReasons.push("tundra");
if (!report.hockey?.sport) failReasons.push("hockey");
if (!(report.hockey?.payout > 0)) failReasons.push("hockey-pay");
if (report.returnNeon?.region !== "neon") failReasons.push("return");
if (report.heatGuard?.blocked !== true) failReasons.push("heat-guard");
if (report.missionGuard?.blocked !== true) failReasons.push("mission-guard");
if (report.kavir?.climate !== "desert") failReasons.push("kavir");
if (report.koryo?.climate !== "mountain") failReasons.push("koryo");
if (report.isolation?.grewUnbounded) failReasons.push("isolation");
if (report.persist?.finite !== true) failReasons.push("money");
if (report.mobile360?.canvas !== true) failReasons.push("360");
if (report.mobile390?.canvas !== true) failReasons.push("390");

report.ok = failReasons.length === 0;
report.failReasons = failReasons;
console.log(JSON.stringify(report, null, 2));
await browser.close();
process.exit(report.ok ? 0 : 1);
