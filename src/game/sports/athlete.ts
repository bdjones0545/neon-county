import type { AthleteSave, Attr, SportId } from "./types";

export type { AthleteSave };

export const SPORT_IDS: SportId[] = [
  "soccer",
  "hockey",
  "fieldhockey",
  "football",
  "basketball",
  "track",
];

export const SKILL_LABEL: Record<SportId, string> = {
  soccer: "Soccer",
  hockey: "Hockey",
  fieldhockey: "Field Hockey",
  football: "Football",
  basketball: "Basketball",
  track: "Track",
};

function clampAttr(n: unknown, fallback = 50) {
  const v = typeof n === "number" ? n : Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.max(20, Math.min(99, v));
}

export function defaultAthlete(): AthleteSave {
  return {
    athleteRep: 0,
    speed: 50,
    power: 50,
    agility: 50,
    endurance: 50,
    skills: {},
    discovered: [],
    records: {},
    wins: {},
    played: {},
  };
}

export function loadAthlete(raw: unknown): AthleteSave {
  const d = defaultAthlete();
  if (!raw || typeof raw !== "object") return d;
  const o = raw as Record<string, unknown>;
  d.athleteRep = Math.max(0, Math.min(9999, Math.round(Number(o.athleteRep) || 0)));
  d.speed = clampAttr(o.speed);
  d.power = clampAttr(o.power);
  d.agility = clampAttr(o.agility);
  d.endurance = clampAttr(o.endurance);
  if (o.skills && typeof o.skills === "object") {
    for (const id of SPORT_IDS) {
      const v = (o.skills as Record<string, unknown>)[id];
      if (typeof v === "number" && Number.isFinite(v)) d.skills[id] = clampAttr(v, 40);
    }
  }
  if (Array.isArray(o.discovered)) {
    d.discovered = [...new Set(o.discovered.filter((x) => typeof x === "string"))].slice(0, 24);
  }
  if (o.records && typeof o.records === "object") {
    for (const [k, v] of Object.entries(o.records as Record<string, unknown>)) {
      if (typeof v === "number" && Number.isFinite(v)) d.records[k] = v;
    }
  }
  if (o.wins && typeof o.wins === "object") {
    for (const id of SPORT_IDS) {
      const v = (o.wins as Record<string, unknown>)[id];
      if (typeof v === "number" && Number.isFinite(v)) d.wins[id] = Math.max(0, Math.round(v));
    }
  }
  if (o.played && typeof o.played === "object") {
    for (const id of SPORT_IDS) {
      const v = (o.played as Record<string, unknown>)[id];
      if (typeof v === "number" && Number.isFinite(v)) d.played[id] = Math.max(0, Math.round(v));
    }
  }
  return d;
}

export function skillOf(a: AthleteSave, sport: SportId) {
  return a.skills[sport] ?? 40;
}

export function bumpAttr(a: AthleteSave, key: Attr, amt: number) {
  a[key] = clampAttr(a[key] + amt);
}

export function bumpSkill(a: AthleteSave, sport: SportId, amt: number) {
  a.skills[sport] = clampAttr(skillOf(a, sport) + amt, 40);
}

export function addAthleteRep(a: AthleteSave, n: number) {
  a.athleteRep = Math.max(0, Math.min(9999, Math.round(a.athleteRep + n)));
}

export function archetypeOf(a: AthleteSave) {
  const entries: [string, number][] = [
    ["Speed", a.speed],
    ["Power", a.power],
    ["Agility", a.agility],
    ["Endurance", a.endurance],
  ];
  entries.sort((x, y) => y[1] - x[1]);
  const top = entries[0]!;
  const spread = top[1] - entries[3]![1];
  if (spread < 6) return "All-Around";
  if (top[0] === "Speed" && a.agility >= a.power) return "Speed Athlete";
  if (top[0] === "Power") return "Power Athlete";
  if (top[0] === "Endurance") return "Endurance Athlete";
  if (top[0] === "Agility") return "Cut Athlete";
  return `${top[0]} Athlete`;
}

/** 0.85–1.25 multiplier from an attribute. */
export function attrMul(value: number, weight = 1) {
  return 1 + ((value - 50) / 50) * 0.28 * weight;
}

export function statLine(a: AthleteSave) {
  return `SPD ${Math.round(a.speed)}  PWR ${Math.round(a.power)}  AGL ${Math.round(a.agility)}  END ${Math.round(a.endurance)}`;
}
