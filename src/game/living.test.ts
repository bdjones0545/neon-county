import assert from "node:assert/strict";
import test from "node:test";
import {
  addItem,
  askPrice,
  bandFor,
  emptyHot,
  emptyInv,
  invTotal,
  jobOffer,
  loadLiving,
  negotiate,
  takeItem,
  vendorSellOffer,
} from "./living.ts";

test("inventory capacity and no negative qty", () => {
  const inv = emptyInv();
  const hot = emptyHot();
  assert.equal(addItem(inv, hot, "parts", 2, false).ok, true);
  assert.equal(inv.parts, 2);
  assert.equal(takeItem(inv, hot, "parts", 2).ok, true);
  assert.equal(inv.parts, 0);
  assert.equal(takeItem(inv, hot, "parts", 1).ok, false);
  assert.equal(inv.parts, 0);
});

test("hot goods tracked separately and cannot exceed qty", () => {
  const inv = emptyInv();
  const hot = emptyHot();
  addItem(inv, hot, "electronics", 2, true);
  assert.equal(hot.electronics, 2);
  const tx = takeItem(inv, hot, "electronics", 1, false);
  assert.equal(tx.ok, true);
  assert.equal(inv.electronics, 1);
  assert.ok((tx.tookHot ?? 0) <= 1);
  assert.ok(hot.electronics <= inv.electronics);
});

test("inventory cannot exceed cap", () => {
  const inv = emptyInv();
  const hot = emptyHot();
  for (let i = 0; i < 30; i++) addItem(inv, hot, "scrap", 1, false);
  assert.ok(invTotal(inv) <= 18);
});

test("legitimate vendors refuse hot goods", () => {
  assert.equal(vendorSellOffer("market", "electronics", 0, true), null);
  assert.equal(vendorSellOffer("tech", "electronics", 0, true), null);
  assert.ok((vendorSellOffer("street", "electronics", 0, true) ?? 0) > 0);
});

test("negotiation is deterministic", () => {
  const a = negotiate(450, 550, 100, 42, 0);
  const b = negotiate(450, 550, 100, 42, 0);
  assert.deepEqual(a, b);
  assert.equal(bandFor(450, 550), "good");
  assert.equal(bandFor(450, 700), "risky");
  assert.equal(bandFor(450, 1000), "longshot");
  assert.ok(askPrice(450, "ask") > 450);
});

test("save living merge does not wipe money-adjacent fields", () => {
  const s = loadLiving({ streetRep: 320, inventory: { parts: 2, electronics: 1 } });
  assert.equal(s.streetRep, 320);
  assert.equal(s.inventory.parts, 2);
  assert.equal(s.inventory.watch, 0);
});

test("job offers scale with rep but stay rounded", () => {
  const low = jobOffer(250, 0);
  const high = jobOffer(250, 900);
  assert.ok(high >= low);
  assert.equal(low % 10, 0);
});
