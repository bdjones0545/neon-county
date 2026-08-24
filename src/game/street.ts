import type { ItemId } from "./living";

export type RobOutcome = "comply" | "empty" | "flee" | "resist";

export type LootSpec = {
  cash: number;
  item: ItemId | null;
};

export const ROB_CASH = [15, 30, 50, 75] as const;
export const STREET_ROB_CD_MS = 16_000;
export const LOOT_LIFE = 28;
export const MAX_LOOT = 8;
export const AREA_HEAT_DECAY = 0.12;

const ITEMS: ItemId[] = ["phone", "watch", "electronics", "collectible"];

function roll01(salt: number) {
  const x = Math.sin(salt * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

export function robCooldownReady(last: number, now = Date.now()) {
  if (!last) return true;
  return now - last >= STREET_ROB_CD_MS;
}

export function pickCash(salt: number) {
  const r = roll01(salt);
  if (r < 0.34) return ROB_CASH[0];
  if (r < 0.68) return ROB_CASH[1];
  if (r < 0.9) return ROB_CASH[2];
  return ROB_CASH[3];
}

export function pickItem(salt: number): ItemId | null {
  const r = roll01(salt + 17);
  if (r > 0.22) return null;
  return ITEMS[Math.floor(roll01(salt + 31) * ITEMS.length)]!;
}

export function makeLoot(salt: number, allowItem: boolean): LootSpec {
  const item = allowItem ? pickItem(salt) : null;
  const cash = pickCash(salt + 4);
  return { cash, item };
}

export function rollRob(opts: {
  salt: number;
  fighter: boolean;
  areaHeat: number;
  wanted: number;
  witnesses: number;
}): { outcome: RobOutcome; heat: number; loot: LootSpec | null } {
  const r = roll01(opts.salt);
  const heatBias = Math.min(0.28, opts.areaHeat * 0.08) + (opts.wanted > 0 ? 0.08 : 0);
  let outcome: RobOutcome;
  if (opts.fighter && r < 0.52 + heatBias) outcome = "resist";
  else if (r < 0.22 + heatBias) outcome = "flee";
  else if (r < 0.34 + heatBias) outcome = "empty";
  else if (r < 0.52 && opts.fighter) outcome = "resist";
  else outcome = "comply";

  if (opts.areaHeat >= 3 && outcome === "comply") outcome = "flee";

  let heat = 0.42;
  if (opts.witnesses >= 1) heat += 0.28;
  if (opts.witnesses >= 3) heat += 0.22;
  if (outcome === "resist") heat += 0.35;
  if (outcome === "flee") heat += 0.18;
  if (outcome === "comply") heat += 0.12;

  const loot =
    outcome === "comply"
      ? makeLoot(opts.salt, true)
      : outcome === "empty"
        ? { cash: 0, item: null }
        : null;
  return { outcome, heat, loot };
}

export function fightLoot(salt: number, alreadyDropped: boolean): LootSpec | null {
  if (alreadyDropped) return null;
  const r = roll01(salt);
  if (r < 0.38) return null;
  if (r < 0.78) return { cash: pickCash(salt + 9), item: null };
  return makeLoot(salt + 11, true);
}

export function assaultHeat(kind: "unarmed" | "melee" | "ranged", witnesses: number, copNear: boolean) {
  let h = kind === "ranged" ? 0.95 : kind === "melee" ? 0.5 : 0.28;
  if (witnesses >= 1) h += 0.18;
  if (witnesses >= 3) h += 0.16;
  if (copNear) h += 0.55;
  if (kind === "ranged") h += 0.35;
  return h;
}

export function assaultRep(kind: "robbery" | "assault" | "escape") {
  if (kind === "assault") return 0;
  if (kind === "robbery") return 0;
  return 3;
}

export function lootId(salt: number, x: number, z: number) {
  return `drop-${salt}-${Math.round(x * 10)}-${Math.round(z * 10)}`;
}

export function canRobPed(opts: {
  robbed: boolean;
  state: string;
  areaHeat: number;
  cooldownOk: boolean;
}) {
  if (!opts.cooldownOk) return false;
  if (opts.robbed) return false;
  if (opts.state === "down" || opts.state === "fight" || opts.state === "flee") return false;
  if (opts.areaHeat >= 4) return false;
  return true;
}
