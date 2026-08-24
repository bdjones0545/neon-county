import assert from "node:assert/strict";
import test from "node:test";
import {
  assaultHeat,
  assaultRep,
  canRobPed,
  fightLoot,
  lootId,
  pickCash,
  ROB_CASH,
  rollRob,
} from "./street.ts";

test("robbery cash stays on the small arcade ladder", () => {
  for (let i = 0; i < 40; i++) {
    const c = pickCash(i * 17 + 3);
    assert.ok((ROB_CASH as readonly number[]).includes(c));
  }
});

test("rollRob is deterministic for a salt", () => {
  const a = rollRob({ salt: 42, fighter: false, areaHeat: 0, wanted: 0, witnesses: 1 });
  const b = rollRob({ salt: 42, fighter: false, areaHeat: 0, wanted: 0, witnesses: 1 });
  assert.deepEqual(a, b);
});

test("fighters resist more often than civilians", () => {
  let f = 0;
  let c = 0;
  for (let i = 0; i < 80; i++) {
    if (rollRob({ salt: i * 9, fighter: true, areaHeat: 0, wanted: 0, witnesses: 0 }).outcome === "resist") f++;
    if (rollRob({ salt: i * 9, fighter: false, areaHeat: 0, wanted: 0, witnesses: 0 }).outcome === "resist") c++;
  }
  assert.ok(f > c);
});

test("area heat suppresses comply", () => {
  const hot = rollRob({ salt: 8, fighter: false, areaHeat: 4, wanted: 2, witnesses: 2 });
  assert.notEqual(hot.outcome, "comply");
});

test("knockdown loot generates once", () => {
  const first = fightLoot(21, false);
  const again = fightLoot(21, true);
  assert.equal(again, null);
  if (first) assert.ok(first.cash === 0 || (ROB_CASH as readonly number[]).includes(first.cash));
});

test("loot ids do not collide for different events", () => {
  assert.notEqual(lootId(1, 10, 10), lootId(2, 10, 10));
  assert.notEqual(lootId(1, 10, 10), lootId(1, 11, 10));
});

test("eligibility blocks robbed, down, fight, flee, and cooldown", () => {
  assert.equal(canRobPed({ robbed: false, state: "walk", areaHeat: 0, cooldownOk: true }), true);
  assert.equal(canRobPed({ robbed: true, state: "walk", areaHeat: 0, cooldownOk: true }), false);
  assert.equal(canRobPed({ robbed: false, state: "down", areaHeat: 0, cooldownOk: true }), false);
  assert.equal(canRobPed({ robbed: false, state: "fight", areaHeat: 0, cooldownOk: true }), false);
  assert.equal(canRobPed({ robbed: false, state: "flee", areaHeat: 0, cooldownOk: true }), false);
  assert.equal(canRobPed({ robbed: false, state: "walk", areaHeat: 0, cooldownOk: false }), false);
  assert.equal(canRobPed({ robbed: false, state: "walk", areaHeat: 4, cooldownOk: true }), false);
});

test("assault is not a rep farm; ranged heat is higher", () => {
  assert.equal(assaultRep("assault"), 0);
  assert.equal(assaultRep("robbery"), 0);
  assert.ok(assaultHeat("ranged", 2, true) > assaultHeat("unarmed", 0, false));
});
