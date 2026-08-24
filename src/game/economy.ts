import type { VehicleType } from "./types";
import { SAVE_KEY, SAVE_VERSION } from "./types";
import {
  defaultLiving,
  loadLiving,
  type Inventory,
  type HotMap,
  type LivingSave,
} from "./living";
import { defaultAthlete, loadAthlete, type AthleteSave } from "./sports/athlete";
import { defaultCombat, loadCombat, type CombatSave } from "./combat";
import { emptyRegionRep, isRegionId, type RegionId } from "./regions/catalog";


export const VEHICLE_VALUE: Record<VehicleType, number> = {
  sedan: 4200,
  sports: 38000,
  pickup: 12500,
  suv: 16800,
  motorcycle: 9200,
  police: 24000,
};

export const FENCE_BASE: Record<VehicleType, number> = {
  sedan: 420,
  sports: 3400,
  pickup: 780,
  suv: 960,
  motorcycle: 640,
  police: 1450,
};

export const DRONE_COST = 750;
export const DRONE_RANGE = 82;
export const DRONE_RANGE_UP = 112;
export const TOKEN_TOTAL = 20;

const KNOWN_MISSIONS = new Set([
  "delivery",
  "getaway",
  "race",
  "pickup",
  "hotcar",
  "timetrial",
]);

export type SaveData = {
  version: number;
  money: number;
  completed: string[];
  drone: boolean;
  tokens: string[];
  stunts: Record<string, number>;
  athlete: AthleteSave;
  combat: CombatSave;
  region: RegionId;
  regionRep: Record<RegionId, number>;
  arriveAirport: boolean;
  visited: RegionId[];
} & LivingSave;

const defaults = (): SaveData => ({
  version: SAVE_VERSION,
  money: 850,
  completed: [],
  drone: false,
  tokens: [],
  stunts: {},
  athlete: defaultAthlete(),
  combat: defaultCombat(),
  region: "neon",
  regionRep: emptyRegionRep(),
  arriveAirport: false,
  visited: ["neon"],
  ...defaultLiving(),
});


function clampMoney(n: unknown): number {
  const v = typeof n === "number" ? n : Number(n);
  if (!Number.isFinite(v)) return 850;
  return Math.max(0, Math.min(9_999_999, Math.round(v)));
}

export function loadSave(): SaveData {
  const d = defaults();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return d;
    const data = JSON.parse(raw) as Partial<SaveData> & { money?: number };
    d.money = clampMoney(data.money);
    if (Array.isArray(data.completed)) {
      d.completed = data.completed.filter(
        (x) => typeof x === "string" && KNOWN_MISSIONS.has(x),
      );
    }
    if (data.drone === true) d.drone = true;
    if (Array.isArray(data.tokens)) {
      d.tokens = [...new Set(data.tokens.filter((x) => typeof x === "string"))].slice(0, 40);
    }
    if (data.stunts && typeof data.stunts === "object") {
      const next: Record<string, number> = {};
      for (const [k, v] of Object.entries(data.stunts)) {
        if (typeof v === "number" && Number.isFinite(v) && v >= 0) next[k] = Math.round(v);
      }
      d.stunts = next;
    }
    const living = loadLiving(data);
    d.streetRep = living.streetRep;
    d.inventory = living.inventory;
    d.hotItems = living.hotItems;
    d.droneUp = living.droneUp;
    d.vendorFam = living.vendorFam;
    d.finds = living.finds;
    d.lastHoldup = living.lastHoldup;
    d.lastRob = living.lastRob;
    d.demandType = living.demandType;
    d.demandBonus = living.demandBonus;
    d.athlete = loadAthlete((data as { athlete?: unknown }).athlete);
    d.combat = loadCombat((data as { combat?: unknown }).combat);
    if (typeof data.region === "string" && isRegionId(data.region)) d.region = data.region;
    if (data.regionRep && typeof data.regionRep === "object") {
      const next = emptyRegionRep();
      for (const k of Object.keys(next) as RegionId[]) {
        const v = (data.regionRep as Record<string, unknown>)[k];
        if (typeof v === "number" && Number.isFinite(v)) next[k] = Math.max(0, Math.min(9999, Math.round(v)));
      }
      d.regionRep = next;
    }
    d.arriveAirport = data.arriveAirport === true;
    if (Array.isArray(data.visited)) {
      d.visited = [...new Set(data.visited.filter((x): x is RegionId => typeof x === "string" && isRegionId(x)))];
      if (!d.visited.includes("neon")) d.visited.unshift("neon");
    }
    d.version = SAVE_VERSION;

  } catch {
    return defaults();
  }
  return d;
}

export function writeSave(data: SaveData) {
  try {
    const living = loadLiving(data);
    const payload: SaveData = {
      version: SAVE_VERSION,
      money: clampMoney(data.money),
      completed: Array.isArray(data.completed)
        ? data.completed.filter((x) => typeof x === "string")
        : [],
      drone: data.drone === true,
      tokens: Array.isArray(data.tokens) ? data.tokens.filter((x) => typeof x === "string") : [],
      stunts: data.stunts && typeof data.stunts === "object" ? data.stunts : {},
      streetRep: living.streetRep,
      inventory: living.inventory,
      hotItems: living.hotItems,
      droneUp: living.droneUp,
      vendorFam: living.vendorFam,
      finds: living.finds,
      lastHoldup: living.lastHoldup,
      lastRob: living.lastRob,
      demandType: living.demandType,
      demandBonus: living.demandBonus,
      athlete: loadAthlete(data.athlete),
      combat: loadCombat(data.combat),
      region: isRegionId(data.region) ? data.region : "neon",
      regionRep: data.regionRep ?? emptyRegionRep(),
      arriveAirport: data.arriveAirport === true,
      visited: Array.isArray(data.visited)
        ? data.visited.filter((x): x is RegionId => typeof x === "string" && isRegionId(x))
        : ["neon"],
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    /* ignore quota / private mode */
  }
}

export function fencePayout(
  type: VehicleType,
  condition: number,
  hot: boolean,
  farmCount: number,
) {
  const cond = Math.max(0.12, Math.min(1, (Number.isFinite(condition) ? condition : 0) / 100));
  let mult = 0.5 + 0.5 * cond;
  if (hot) mult *= 1.28;
  if (farmCount >= 2) mult *= 0.38;
  else if (farmCount === 1) mult *= 0.62;
  return Math.max(80, Math.round(FENCE_BASE[type] * mult));
}

export function formatCash(n: number) {
  const v = Number.isFinite(n) ? n : 0;
  return `$${v.toLocaleString()}`;
}

export function safeMoney(n: number) {
  return clampMoney(n);
}

export type { Inventory, HotMap };
