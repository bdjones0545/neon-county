export type EquipSlot = "unarmed" | "melee" | "compact" | "primary" | "special";

export type EquipId =
  | "fists"
  | "harbor-bat"
  | "pulse-baton"
  | "cinder-pipe"
  | "spark-9"
  | "neon-c"
  | "harbor-spread"
  | "glassline"
  | "strip-burst"
  | "flash-tap"
  | "veil-can"
  | "grid-pop";

export type EquipKind = "unarmed" | "melee" | "ranged" | "gadget";

export type CombatAction =
  | "idle"
  | "aiming"
  | "attacking"
  | "reloading"
  | "stunned"
  | "defeated";

export type EquipDef = {
  id: EquipId;
  name: string;
  slot: EquipSlot;
  kind: EquipKind;
  damage: number;
  range: number;
  rate: number;
  capacity: number;
  reserve: number;
  spread: number;
  move: number;
  cost: number;
  rep: number;
  pellets: number;
  discover?: boolean;
};

export const EQUIP: Record<EquipId, EquipDef> = {
  fists: {
    id: "fists",
    name: "Unarmed",
    slot: "unarmed",
    kind: "unarmed",
    damage: 12,
    range: 1.7,
    rate: 3.2,
    capacity: 0,
    reserve: 0,
    spread: 0,
    move: 1,
    cost: 0,
    rep: 0,
    pellets: 1,
  },
  "harbor-bat": {
    id: "harbor-bat",
    name: "Harbor Bat",
    slot: "melee",
    kind: "melee",
    damage: 22,
    range: 2.15,
    rate: 2.1,
    capacity: 0,
    reserve: 0,
    spread: 0,
    move: 0.96,
    cost: 180,
    rep: 0,
    pellets: 1,
  },
  "pulse-baton": {
    id: "pulse-baton",
    name: "Pulse Baton",
    slot: "melee",
    kind: "melee",
    damage: 28,
    range: 2.05,
    rate: 2.4,
    capacity: 0,
    reserve: 0,
    spread: 0,
    move: 0.98,
    cost: 420,
    rep: 40,
    pellets: 1,
  },
  "cinder-pipe": {
    id: "cinder-pipe",
    name: "Cinder Pipe",
    slot: "melee",
    kind: "melee",
    damage: 26,
    range: 2.2,
    rate: 1.8,
    capacity: 0,
    reserve: 0,
    spread: 0,
    move: 0.94,
    cost: 0,
    rep: 0,
    pellets: 1,
    discover: true,
  },
  "spark-9": {
    id: "spark-9",
    name: "Spark-9",
    slot: "compact",
    kind: "ranged",
    damage: 16,
    range: 18,
    rate: 5.4,
    capacity: 12,
    reserve: 48,
    spread: 0.09,
    move: 0.97,
    cost: 1400,
    rep: 20,
    pellets: 1,
  },
  "neon-c": {
    id: "neon-c",
    name: "Neon-C",
    slot: "primary",
    kind: "ranged",
    damage: 22,
    range: 28,
    rate: 4.2,
    capacity: 24,
    reserve: 72,
    spread: 0.055,
    move: 0.9,
    cost: 3800,
    rep: 80,
    pellets: 1,
  },
  "harbor-spread": {
    id: "harbor-spread",
    name: "Harbor Spread",
    slot: "primary",
    kind: "ranged",
    damage: 11,
    range: 11,
    rate: 1.35,
    capacity: 6,
    reserve: 24,
    spread: 0.22,
    move: 0.88,
    cost: 2600,
    rep: 50,
    pellets: 5,
  },
  glassline: {
    id: "glassline",
    name: "Glassline",
    slot: "special",
    kind: "ranged",
    damage: 48,
    range: 42,
    rate: 1.05,
    capacity: 5,
    reserve: 20,
    spread: 0.012,
    move: 0.82,
    cost: 6200,
    rep: 180,
    pellets: 1,
  },
  "strip-burst": {
    id: "strip-burst",
    name: "Strip Burst",
    slot: "primary",
    kind: "ranged",
    damage: 10,
    range: 20,
    rate: 9.2,
    capacity: 32,
    reserve: 96,
    spread: 0.12,
    move: 0.86,
    cost: 5100,
    rep: 120,
    pellets: 1,
  },
  "flash-tap": {
    id: "flash-tap",
    name: "Flash Tap",
    slot: "special",
    kind: "gadget",
    damage: 4,
    range: 10,
    rate: 0.7,
    capacity: 3,
    reserve: 6,
    spread: 0,
    move: 1,
    cost: 900,
    rep: 60,
    pellets: 1,
  },
  "veil-can": {
    id: "veil-can",
    name: "Veil Can",
    slot: "special",
    kind: "gadget",
    damage: 0,
    range: 8,
    rate: 0.55,
    capacity: 2,
    reserve: 4,
    spread: 0.4,
    move: 1,
    cost: 700,
    rep: 40,
    pellets: 1,
  },
  "grid-pop": {
    id: "grid-pop",
    name: "Grid Pop",
    slot: "special",
    kind: "gadget",
    damage: 0,
    range: 12,
    rate: 0.4,
    capacity: 1,
    reserve: 3,
    spread: 0,
    move: 0.95,
    cost: 2200,
    rep: 250,
    pellets: 1,
  },
};

export const EQUIP_IDS = Object.keys(EQUIP) as EquipId[];

export const SHOP_ORDER: EquipId[] = [
  "harbor-bat",
  "pulse-baton",
  "spark-9",
  "harbor-spread",
  "neon-c",
  "strip-burst",
  "flash-tap",
  "veil-can",
  "glassline",
  "grid-pop",
];

export const AMMO_COST = 180;
export const RANGE_PAY = 220;
export const TIMEATTACK_PAY = 380;

export type AmmoPack = { mag: number; reserve: number };

export type CombatSave = {
  owned: EquipId[];
  ammo: Partial<Record<EquipId, AmmoPack>>;
  caches: string[];
  equipped: EquipId;
  rangeBest: number;
};

export type CombatState = {
  equipped: EquipId;
  action: CombatAction;
  aiming: boolean;
  wheelOpen: boolean;
  attackT: number;
  reloadT: number;
  combo: number;
  comboT: number;
  stunT: number;
  switchT: number;
  dodgeT: number;
  dodgeLock: number;
  block: boolean;
  mag: number;
  reserve: number;
  stowed: EquipId | null;
};

export function defaultCombat(): CombatSave {
  return {
    owned: ["fists"],
    ammo: {},
    caches: [],
    equipped: "fists",
    rangeBest: 0,
  };
}

function isEquipId(s: string): s is EquipId {
  return s in EQUIP;
}

export function loadCombat(raw: unknown): CombatSave {
  const d = defaultCombat();
  if (!raw || typeof raw !== "object") return d;
  const o = raw as Partial<CombatSave>;
  if (Array.isArray(o.owned)) {
    const next = new Set<EquipId>(["fists"]);
    for (const id of o.owned) {
      if (typeof id === "string" && isEquipId(id)) next.add(id);
    }
    d.owned = [...next];
  }
  if (o.ammo && typeof o.ammo === "object") {
    for (const [k, v] of Object.entries(o.ammo)) {
      if (!isEquipId(k) || !v || typeof v !== "object") continue;
      const mag = Number((v as AmmoPack).mag);
      const reserve = Number((v as AmmoPack).reserve);
      if (!Number.isFinite(mag) || !Number.isFinite(reserve)) continue;
      const def = EQUIP[k];
      d.ammo[k] = {
        mag: Math.max(0, Math.min(def.capacity, Math.round(mag))),
        reserve: Math.max(0, Math.min(def.reserve * 2, Math.round(reserve))),
      };
    }
  }
  if (Array.isArray(o.caches)) {
    d.caches = [...new Set(o.caches.filter((x) => typeof x === "string"))].slice(0, 12);
  }
  if (typeof o.equipped === "string" && isEquipId(o.equipped) && d.owned.includes(o.equipped)) {
    d.equipped = o.equipped;
  }
  if (typeof o.rangeBest === "number" && Number.isFinite(o.rangeBest)) {
    d.rangeBest = Math.max(0, Math.round(o.rangeBest));
  }
  return d;
}

export function emptyCombat(): CombatState {
  return {
    equipped: "fists",
    action: "idle",
    aiming: false,
    wheelOpen: false,
    attackT: 0,
    reloadT: 0,
    combo: 0,
    comboT: 0,
    stunT: 0,
    switchT: 0,
    dodgeT: 0,
    dodgeLock: 0,
    block: false,
    mag: 0,
    reserve: 0,
    stowed: null,
  };
}

export function clampHealth(n: number) {
  if (!Number.isFinite(n)) return 100;
  return Math.max(0, Math.min(100, n));
}

export function slotItem(owned: Iterable<EquipId>, slot: EquipSlot): EquipId {
  let best: EquipId = slot === "unarmed" ? "fists" : "fists";
  let dmg = -1;
  for (const id of owned) {
    const def = EQUIP[id];
    if (def.slot !== slot) continue;
    if (def.damage >= dmg) {
      dmg = def.damage;
      best = id;
    }
  }
  return best;
}

export const WHEEL_SLOTS: EquipSlot[] = ["unarmed", "melee", "compact", "primary", "special"];

export function canFight(opts: {
  driving: boolean;
  entering: boolean;
  drone: boolean;
  sport: boolean;
  defeated: boolean;
}) {
  return !opts.driving && !opts.entering && !opts.drone && !opts.sport && !opts.defeated;
}

export function canAttack(c: CombatState) {
  return (
    c.stunT <= 0 &&
    c.action !== "defeated" &&
    c.action !== "reloading" &&
    c.switchT <= 0 &&
    c.attackT <= 0 &&
    c.dodgeT <= 0
  );
}

export function canSwitch(c: CombatState) {
  return c.action !== "attacking" && c.action !== "reloading" && c.action !== "defeated" && c.stunT <= 0;
}

export type BuyResult =
  | { ok: true; money: number; owned: EquipId[] }
  | { ok: false; reason: string; money: number; owned: EquipId[] };

export function buyEquip(
  owned: EquipId[],
  money: number,
  id: EquipId,
  rep: number,
): BuyResult {
  const def = EQUIP[id];
  const have = [...new Set(owned)];
  const cash = Number.isFinite(money) ? Math.max(0, Math.round(money)) : 0;
  if (!def || def.discover || def.cost <= 0) {
    return { ok: false, reason: "NOT FOR SALE", money: cash, owned: have };
  }
  if (have.includes(id)) return { ok: false, reason: "ALREADY OWNED", money: cash, owned: have };
  if (rep < def.rep) return { ok: false, reason: `NEED REP ${def.rep}`, money: cash, owned: have };
  if (cash < def.cost) return { ok: false, reason: `NEED $${def.cost.toLocaleString()}`, money: cash, owned: have };
  return { ok: true, money: cash - def.cost, owned: [...have, id] };
}

export function fillAmmo(def: EquipDef, pack: AmmoPack | undefined): AmmoPack {
  const mag = pack ? Math.max(0, pack.mag) : def.capacity;
  const reserve = pack ? Math.max(0, pack.reserve) : def.reserve;
  return {
    mag: Math.min(def.capacity, mag || def.capacity),
    reserve: Math.min(def.reserve * 2, Math.max(def.reserve, reserve)),
  };
}

export function spendShot(pack: AmmoPack, pellets: number): AmmoPack | null {
  if (pack.mag < 1) return null;
  return { mag: pack.mag - 1, reserve: pack.reserve };
}

export function reloadPack(def: EquipDef, pack: AmmoPack): AmmoPack | null {
  if (pack.mag >= def.capacity) return null;
  if (pack.reserve <= 0) return null;
  const need = def.capacity - pack.mag;
  const take = Math.min(need, pack.reserve);
  return { mag: pack.mag + take, reserve: pack.reserve - take };
}

export function heatForHit(opts: { kind: EquipKind; cop: boolean; civilian: boolean; publicShot: boolean }) {
  let h = 0;
  if (opts.publicShot) h += 0.22;
  if (opts.cop) h += 1.55;
  else if (opts.civilian) {
    if (opts.kind === "ranged") h += 0.9;
    else if (opts.kind === "melee") h += 0.55;
    else h += 0.35;
  }
  return h;
}

export function shopList(owned: EquipId[], money: number, rep: number) {
  const have = new Set(owned);
  const rows: { id: EquipId; name: string; cost: number; locked: boolean; owned: boolean }[] = [];
  for (const id of SHOP_ORDER) {
    const def = EQUIP[id];
    rows.push({
      id,
      name: def.name,
      cost: def.cost,
      locked: rep < def.rep,
      owned: have.has(id),
    });
    void money;
  }
  return rows;
}

export const CACHES = [
  { id: "bat-harbor", item: "harbor-bat" as EquipId, x: -78, z: 22 },
  { id: "pipe-yard", item: "cinder-pipe" as EquipId, x: -140, z: -158 },
  { id: "tap-alley", item: "flash-tap" as EquipId, x: 58, z: -8 },
  { id: "spread-pier", item: "harbor-spread" as EquipId, x: 196, z: 56 },
];

export const KITS = [
  { id: "kit-harbor", x: -88, z: 56 },
  { id: "kit-supply", x: 104, z: -78 },
];

export const SUPPLY = { x: 104, z: -68, r: 8 };
export const RANGE_SPOTS = [
  { x: 112, z: -90 },
  { x: 118, z: -96 },
  { x: 108, z: -98 },
  { x: 122, z: -88 },
  { x: 114, z: -104 },
  { x: 124, z: -100 },
];

export const EVENTS = [
  { id: "street", name: "STREET CONFRONTATION", x: 84, z: -84, n: 3, kind: "thug" as const },
  { id: "warehouse", name: "WAREHOUSE DISTURBANCE", x: -126, z: -146, n: 2, kind: "security" as const },
  { id: "security", name: "SECURITY INCIDENT", x: 8, z: -42, n: 2, kind: "security" as const },
];

export function defeatCashCut(money: number, unsecured: number) {
  const clean = Math.max(0, money - unsecured);
  const illicit = Math.round(unsecured * 0.2);
  const cut = Math.round(clean * 0.08);
  const next = Math.max(0, money - illicit - cut);
  return { next, lost: money - next };
}

export function copFireInterval(wanted: number) {
  const w = Math.max(1, Math.min(5, wanted));
  return Math.max(0.55, 1.25 - w * 0.14);
}

export function copDamage(wanted: number, dist: number) {
  const base = 7 + Math.min(8, wanted * 1.6);
  const fall = dist > 22 ? 0.45 : dist > 14 ? 0.7 : 1;
  return Math.round(base * fall);
}
