import assert from "node:assert/strict";
import test from "node:test";
import { CLIMATE, REGIONS, emptyRegionRep, isRegionId, tractionFor } from "./catalog.ts";

test("region ids", () => {
  assert.equal(isRegionId("neon"), true);
  assert.equal(isRegionId("vostra"), true);
  assert.equal(isRegionId("kavir"), true);
  assert.equal(isRegionId("koryo"), true);
  assert.equal(isRegionId("los-santos"), false);
});

test("vostra traction is icy", () => {
  const c = CLIMATE.snow;
  assert.ok(c.traction < 0.7);
  const sedan = tractionFor(c, "sedan", false);
  const suv = tractionFor(c, "suv", false);
  const ice = tractionFor(c, "sedan", true);
  const bike = tractionFor(c, "motorcycle", false);
  assert.ok(suv > sedan);
  assert.ok(ice < sedan);
  assert.ok(bike < sedan);
});

test("region catalog identity", () => {
  assert.equal(REGIONS.vostra.city, "Nova Vostra");
  assert.equal(REGIONS.kavir.city, "Azadiya");
  assert.equal(REGIONS.koryo.city, "Haneul City");
  assert.ok(REGIONS.vostra.fee > 400);
  const rep = emptyRegionRep();
  assert.equal(rep.neon, 0);
  assert.equal(rep.vostra, 0);
});
