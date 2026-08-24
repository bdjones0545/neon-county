import assert from "node:assert/strict";
import test from "node:test";
import {
  buyEquip,
  canAttack,
  canFight,
  canSwitch,
  clampHealth,
  defeatCashCut,
  emptyCombat,
  fillAmmo,
  heatForHit,
  loadCombat,
  reloadPack,
  spendShot,
  EQUIP,
} from "./combat.ts";

test("health clamp never NaN or negative", () => {
  assert.equal(clampHealth(Number.NaN), 100);
  assert.equal(clampHealth(-40), 0);
  assert.equal(clampHealth(140), 100);
  assert.equal(clampHealth(55.2), 55.2);
});

test("purchase is atomic and once-only", () => {
  const a = buyEquip(["fists"], 200, "harbor-bat", 0);
  assert.equal(a.ok, true);
  if (a.ok) {
    assert.equal(a.money, 20);
    assert.ok(a.owned.includes("harbor-bat"));
  }
  const b = buyEquip(["fists", "harbor-bat"], 200, "harbor-bat", 0);
  assert.equal(b.ok, false);
  assert.equal(b.money, 200);
  const c = buyEquip(["fists"], 100, "harbor-bat", 0);
  assert.equal(c.ok, false);
  assert.equal(c.money, 100);
  const d = buyEquip(["fists"], 4000, "neon-c", 0);
  assert.equal(d.ok, false);
  assert.equal(d.reason.includes("REP"), true);
  assert.equal(d.money, 4000);
});

test("ammo spend and reload never go negative", () => {
  const def = EQUIP["spark-9"];
  let pack = fillAmmo(def, undefined);
  assert.equal(pack.mag, def.capacity);
  const shot = spendShot(pack, 1);
  assert.ok(shot);
  assert.equal(shot!.mag, def.capacity - 1);
  pack = { mag: 0, reserve: 10 };
  assert.equal(spendShot(pack, 1), null);
  const re = reloadPack(def, pack);
  assert.ok(re);
  assert.equal(re!.mag + re!.reserve, 10);
  assert.equal(reloadPack(def, { mag: def.capacity, reserve: 4 }), null);
});

test("combat state forbids drive+aim and attack+enter", () => {
  assert.equal(canFight({ driving: true, entering: false, drone: false, sport: false, defeated: false }), false);
  assert.equal(canFight({ driving: false, entering: true, drone: false, sport: false, defeated: false }), false);
  assert.equal(canFight({ driving: false, entering: false, drone: false, sport: true, defeated: false }), false);
  assert.equal(canFight({ driving: false, entering: false, drone: false, sport: false, defeated: false }), true);
  const c = emptyCombat();
  c.action = "attacking";
  c.attackT = 0.2;
  assert.equal(canSwitch(c), false);
  c.action = "idle";
  c.attackT = 0;
  assert.equal(canAttack(c), true);
});

test("heat scales by target and equipment class", () => {
  assert.ok(heatForHit({ kind: "unarmed", cop: false, civilian: true, publicShot: false }) <
    heatForHit({ kind: "ranged", cop: false, civilian: true, publicShot: true }));
  assert.ok(heatForHit({ kind: "ranged", cop: true, civilian: false, publicShot: true }) > 1.5);
});

test("defeat cash cut does not wipe savings", () => {
  const r = defeatCashCut(2000, 400);
  assert.equal(r.next, 2000 - 80 - 128);
  assert.ok(r.next > 1500);
  const zero = defeatCashCut(0, 0);
  assert.equal(zero.next, 0);
});

test("v4 save without combat still loads", () => {
  const c = loadCombat(undefined);
  assert.deepEqual(c.owned, ["fists"]);
  assert.equal(c.equipped, "fists");
  const junk = loadCombat({ owned: ["spark-9", "nope"], equipped: "spark-9" });
  assert.ok(junk.owned.includes("spark-9"));
  assert.ok(!junk.owned.includes("nope" as never));
});
