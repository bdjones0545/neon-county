import type { VehicleType } from "./types";

export const ITEM_IDS = [
  "parts",
  "electronics",
  "sneakers",
  "watch",
  "phone",
  "camera",
  "tools",
  "sports",
  "collectible",
  "luxury",
  "droneparts",
  "scrap",
] as const;

export type ItemId = (typeof ITEM_IDS)[number];

export type ItemDef = {
  id: ItemId;
  name: string;
  value: number;
  stack: number;
};

export const ITEMS: Record<ItemId, ItemDef> = {
  parts: { id: "parts", name: "Car Parts", value: 350, stack: 5 },
  electronics: { id: "electronics", name: "Electronics", value: 600, stack: 4 },
  sneakers: { id: "sneakers", name: "Sneakers", value: 180, stack: 4 },
  watch: { id: "watch", name: "Watch", value: 420, stack: 3 },
  phone: { id: "phone", name: "Phone", value: 280, stack: 3 },
  camera: { id: "camera", name: "Camera", value: 520, stack: 3 },
  tools: { id: "tools", name: "Tools", value: 220, stack: 4 },
  sports: { id: "sports", name: "Sports Gear", value: 160, stack: 5 },
  collectible: { id: "collectible", name: "Collectible", value: 740, stack: 3 },
  luxury: { id: "luxury", name: "Luxury Goods", value: 1100, stack: 2 },
  droneparts: { id: "droneparts", name: "Drone Parts", value: 480, stack: 4 },
  scrap: { id: "scrap", name: "Scrap", value: 60, stack: 8 },
};

export const INV_CAP = 18;
export const REPAIR_CASH = 900;
export const REPAIR_BARTER_CASH = 300;
export const REPAIR_BARTER_PARTS = 2;
export const DRONE_UP_CASH = 1500;
export const DRONE_UP_BARTER_CASH = 600;
export const HOLDUP_CD_MS = 120_000;
export const ROB_CD_MS = 12_000;

export type Inventory = Record<ItemId, number>;
export type HotMap = Record<ItemId, number>;

export type VendorId = "garage" | "tech" | "market";

export const VENDORS: Record<
  VendorId,
  { id: VendorId; name: string; x: number; z: number; r: number }
> = {
  garage: { id: "garage", name: "Solara Garage", x: 20, z: 8, r: 9 },
  tech: { id: "tech", name: "Neon Tech", x: 82, z: -18, r: 7.5 },
  market: { id: "market", name: "Boardwalk Market", x: 162, z: 50, r: 8 },
};

export const STORES = [
  { id: "strip", name: "Strip Mart", x: 42, z: -24, r: 6.5 },
  { id: "fuel", name: "Palm Fuel", x: -126, z: -28, r: 6.5 },
  { id: "pearl", name: "Pearl Lobby", x: 112, z: -42, r: 7 },
] as const;

export type StoreId = (typeof STORES)[number]["id"];

export const FINDS: { id: string; item: ItemId; qty: number; x: number; z: number }[] = [
  { id: "scrap-cinder", item: "scrap", qty: 2, x: -118, z: -146 },
  { id: "parts-lot", item: "parts", qty: 1, x: -140, z: -138 },
  { id: "collect-pier", item: "collectible", qty: 1, x: 196, z: 48 },
  { id: "elec-alley", item: "electronics", qty: 1, x: 52, z: -16 },
];

export type NegBand = "good" | "risky" | "longshot";

export type NegResult =
  | { kind: "success"; price: number }
  | { kind: "counter"; price: number }
  | { kind: "fail" };

export function emptyInv(): Inventory {
  return {
    parts: 0,
    electronics: 0,
    sneakers: 0,
    watch: 0,
    phone: 0,
    camera: 0,
    tools: 0,
    sports: 0,
    collectible: 0,
    luxury: 0,
    droneparts: 0,
    scrap: 0,
  };
}

export function emptyHot(): HotMap {
  return emptyInv();
}

export function isItemId(s: string): s is ItemId {
  return (ITEM_IDS as readonly string[]).includes(s);
}

export function invTotal(inv: Inventory): number {
  let n = 0;
  for (const id of ITEM_IDS) n += Math.max(0, inv[id] | 0);
  return n;
}

export function invLines(inv: Inventory, hot: HotMap) {
  const lines: { id: ItemId; name: string; qty: number; hot: number }[] = [];
  for (const id of ITEM_IDS) {
    const qty = Math.max(0, inv[id] | 0);
    if (!qty) continue;
    lines.push({
      id,
      name: ITEMS[id].name,
      qty,
      hot: Math.min(qty, Math.max(0, hot[id] | 0)),
    });
  }
  return lines;
}

function clampQty(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(99, Math.round(n)));
}

export function sanitizeInv(raw: unknown): Inventory {
  const inv = emptyInv();
  if (!raw || typeof raw !== "object") return inv;
  const o = raw as Record<string, unknown>;
  for (const id of ITEM_IDS) {
    inv[id] = clampQty(typeof o[id] === "number" ? (o[id] as number) : 0);
  }
  trimToCap(inv, emptyHot());
  return inv;
}

export function sanitizeHot(raw: unknown, inv: Inventory): HotMap {
  const hot = emptyHot();
  if (!raw || typeof raw !== "object") return hot;
  const o = raw as Record<string, unknown>;
  for (const id of ITEM_IDS) {
    hot[id] = Math.min(inv[id], clampQty(typeof o[id] === "number" ? (o[id] as number) : 0));
  }
  return hot;
}

function trimToCap(inv: Inventory, hot: HotMap) {
  let extra = invTotal(inv) - INV_CAP;
  if (extra <= 0) return;
  for (let i = ITEM_IDS.length - 1; i >= 0 && extra > 0; i--) {
    const id = ITEM_IDS[i]!;
    const cut = Math.min(inv[id], extra);
    inv[id] -= cut;
    hot[id] = Math.min(hot[id], inv[id]);
    extra -= cut;
  }
}

export type InvTx = { ok: true } | { ok: false; reason: string };

export function addItem(
  inv: Inventory,
  hot: HotMap,
  id: ItemId,
  qty: number,
  asHot: boolean,
): InvTx {
  const n = clampQty(qty);
  if (n <= 0) return { ok: false, reason: "none" };
  const roomStack = ITEMS[id].stack - inv[id];
  const roomCap = INV_CAP - invTotal(inv);
  const room = Math.min(n, roomStack, roomCap);
  if (room <= 0) return { ok: false, reason: "full" };
  inv[id] += room;
  if (asHot) hot[id] += room;
  return { ok: true };
}

export function takeItem(
  inv: Inventory,
  hot: HotMap,
  id: ItemId,
  qty: number,
  preferHot = false,
): InvTx & { tookHot?: number } {
  const n = clampQty(qty);
  if (n <= 0) return { ok: false, reason: "none" };
  if (inv[id] < n) return { ok: false, reason: "missing" };
  inv[id] -= n;
  let tookHot = 0;
  if (preferHot) {
    tookHot = Math.min(hot[id], n);
  } else {
    const clean = inv[id] + n - hot[id];
    const fromClean = Math.min(n, Math.max(0, clean));
    tookHot = n - fromClean;
  }
  hot[id] = Math.max(0, hot[id] - tookHot);
  hot[id] = Math.min(hot[id], inv[id]);
  return { ok: true, tookHot };
}

export function clampRep(n: unknown): number {
  const v = typeof n === "number" ? n : Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(9999, Math.round(v)));
}

export function jobOffer(base: number, rep: number): number {
  const b = Math.max(80, Number.isFinite(base) ? base : 80);
  const scale = 1 + Math.min(0.4, clampRep(rep) / 1800);
  return Math.max(80, Math.round((b * scale) / 10) * 10);
}

export function askPrice(offer: number, tier: "ask" | "push"): number {
  const o = Math.max(10, offer);
  const m = tier === "ask" ? 1.22 : 1.55;
  return Math.max(o + 10, Math.round((o * m) / 10) * 10);
}

export function bandFor(offer: number, ask: number): NegBand {
  const ratio = ask / Math.max(1, offer);
  if (ratio <= 1.28) return "good";
  if (ratio <= 1.6) return "risky";
  return "longshot";
}

export function bandLabel(b: NegBand): string {
  if (b === "good") return "GOOD CHANCE";
  if (b === "risky") return "RISKY";
  return "LONG SHOT";
}

/** Deterministic roll from integer salt — same inputs always same result. */
export function roll01(salt: number): number {
  let x = (salt | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x21f0aaad);
  x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
  x = (x ^ (x >>> 15)) >>> 0;
  return x / 4294967296;
}

export function negotiate(
  offer: number,
  ask: number,
  rep: number,
  salt: number,
  pushes: number,
): NegResult {
  const o = Math.max(1, Math.round(offer));
  const a = Math.max(o, Math.round(ask));
  const band = bandFor(o, a);
  const boost = Math.min(0.28, clampRep(rep) / 1400);
  let p =
    band === "good" ? 0.7 + boost : band === "risky" ? 0.36 + boost * 0.7 : 0.12 + boost * 0.45;
  if (pushes >= 1) p *= 0.72;
  if (pushes >= 2) p *= 0.45;
  const r = roll01(salt + Math.round(o * 13 + a * 7 + pushes * 97));
  if (r < p) return { kind: "success", price: a };
  if (r < p + 0.3 && pushes < 2) {
    const mid = Math.round((o + a) / 2 / 10) * 10;
    return { kind: "counter", price: Math.max(o, Math.min(a - 10, mid)) };
  }
  return { kind: "fail" };
}

export function vendorSellOffer(
  vendor: VendorId | "street",
  item: ItemId,
  rep: number,
  hot: boolean,
): number | null {
  const retail = ITEMS[item].value;
  const fam = 1 + Math.min(0.12, clampRep(rep) / 2500);
  if (vendor === "street") {
    const base = hot ? 0.52 : 0.62;
    return Math.max(20, Math.round((retail * base * fam) / 10) * 10);
  }
  if (hot) return null;
  if (vendor === "garage") {
    if (item !== "parts" && item !== "tools" && item !== "scrap") return null;
    const cut = item === "parts" ? 0.72 : item === "tools" ? 0.7 : 0.8;
    return Math.max(15, Math.round((retail * cut * fam) / 10) * 10);
  }
  if (vendor === "tech") {
    if (item !== "electronics" && item !== "camera" && item !== "droneparts" && item !== "phone") {
      return null;
    }
    return Math.max(40, Math.round((retail * 0.78 * fam) / 10) * 10);
  }
  return Math.max(20, Math.round((retail * 0.8 * fam) / 10) * 10);
}

export function vendorBuyPrice(vendor: VendorId, item: ItemId, rep: number): number | null {
  const retail = ITEMS[item].value;
  const fam = 1 - Math.min(0.08, clampRep(rep) / 3000);
  if (vendor === "garage") {
    if (item !== "parts" && item !== "tools") return null;
    return Math.max(40, Math.round((retail * 1.05 * fam) / 10) * 10);
  }
  if (vendor === "tech") {
    if (item !== "electronics" && item !== "camera" && item !== "droneparts") return null;
    return Math.max(50, Math.round((retail * 1.08 * fam) / 10) * 10);
  }
  if (item === "luxury" || item === "droneparts") return null;
  return Math.max(30, Math.round((retail * 1.12 * fam) / 10) * 10);
}

export function demandFor(rep: number, salt: number): { type: VehicleType; bonus: number } {
  const pool: VehicleType[] = ["suv", "sports", "pickup", "sedan", "motorcycle"];
  const type = pool[Math.floor(roll01(salt) * pool.length)]!;
  const base = type === "sports" ? 1500 : type === "suv" ? 750 : type === "pickup" ? 520 : 380;
  return { type, bonus: jobOffer(base, rep) };
}

export const VEHICLE_LABEL: Record<VehicleType, string> = {
  sedan: "SEDAN",
  sports: "SOLARA GT",
  pickup: "PICKUP",
  suv: "SUV",
  motorcycle: "MOTORCYCLE",
  police: "INTERCEPTOR",
};

export function robPayout(salt: number): { cash: number; item: ItemId | null } {
  const r = roll01(salt);
  if (r < 0.12) return { cash: 0, item: r < 0.06 ? "watch" : "phone" };
  if (r < 0.45) return { cash: 20, item: null };
  if (r < 0.82) return { cash: 45, item: null };
  return { cash: 80, item: null };
}

export function holdupPayout(salt: number, rep: number): number {
  const span = 500 + Math.round(roll01(salt) * 1000);
  return jobOffer(span, rep);
}

export function robSuccess(rep: number, wanted: number, salt: number): boolean {
  const p = 0.55 + Math.min(0.16, clampRep(rep) / 2000) - (wanted > 0 ? 0.12 : 0);
  return roll01(salt) < p;
}

export type LivingSave = {
  streetRep: number;
  inventory: Inventory;
  hotItems: HotMap;
  droneUp: boolean;
  vendorFam: Record<string, number>;
  finds: string[];
  lastHoldup: Record<string, number>;
  lastRob: number;
  demandType: VehicleType | null;
  demandBonus: number;
};

export function defaultLiving(): LivingSave {
  return {
    streetRep: 0,
    inventory: emptyInv(),
    hotItems: emptyHot(),
    droneUp: false,
    vendorFam: {},
    finds: [],
    lastHoldup: {},
    lastRob: 0,
    demandType: null,
    demandBonus: 0,
  };
}

export function loadLiving(raw: unknown): LivingSave {
  const d = defaultLiving();
  if (!raw || typeof raw !== "object") return d;
  const o = raw as Record<string, unknown>;
  d.streetRep = clampRep(o.streetRep);
  d.inventory = sanitizeInv(o.inventory);
  d.hotItems = sanitizeHot(o.hotItems, d.inventory);
  d.droneUp = o.droneUp === true;
  if (o.vendorFam && typeof o.vendorFam === "object") {
    for (const [k, v] of Object.entries(o.vendorFam as Record<string, unknown>)) {
      if (typeof v === "number" && Number.isFinite(v)) d.vendorFam[k] = Math.max(0, Math.round(v));
    }
  }
  if (Array.isArray(o.finds)) {
    d.finds = [...new Set(o.finds.filter((x) => typeof x === "string"))].slice(0, 24);
  }
  if (o.lastHoldup && typeof o.lastHoldup === "object") {
    for (const [k, v] of Object.entries(o.lastHoldup as Record<string, unknown>)) {
      if (typeof v === "number" && Number.isFinite(v)) d.lastHoldup[k] = v;
    }
  }
  if (typeof o.lastRob === "number" && Number.isFinite(o.lastRob)) d.lastRob = o.lastRob;
  if (typeof o.demandType === "string" && o.demandType in VEHICLE_LABEL) {
    d.demandType = o.demandType as VehicleType;
  }
  if (typeof o.demandBonus === "number" && Number.isFinite(o.demandBonus)) {
    d.demandBonus = Math.max(0, Math.round(o.demandBonus));
  }
  return d;
}

export function storeReady(last: number, now = Date.now()): boolean {
  if (!last) return true;
  return now - last >= HOLDUP_CD_MS;
}

export function robReady(last: number, now = Date.now()): boolean {
  if (!last) return true;
  return now - last >= ROB_CD_MS;
}
