import * as THREE from "three";
import type { GameAudio } from "../audio";
import type { InputState } from "../input";
import type { MinimapBlip } from "../types";
import {
  addAthleteRep,
  archetypeOf,
  bumpAttr,
  bumpSkill,
  loadAthlete,
  skillOf,
  type AthleteSave,
} from "./athlete";
import { createBasketballMatch } from "./basketball";
import { createFootballMatch } from "./football";
import { createPitchMatch } from "./pitch";
import { createTrackMatch } from "./track";
import type { Attr, MatchResult, MatchRuntime, SportHud, SportId, SportInput, Venue } from "./types";
import { VENUES, eventLabel, featuredSport, venueById, venuesForRegion } from "./venues";
import type { RegionId } from "../regions/catalog";


export type SportsHandle = {
  active: boolean;
  citySleep: boolean;
  athlete: AthleteSave;
  update: (dt: number, input: InputState, env: { night: boolean; timeOfDay: number }) => void;
  nearest: (x: number, z: number) => Venue | null;
  discover: (x: number, z: number) => boolean;
  tryStart: (id: string, opts: StartOpts) => string | null;
  leave: () => { x: number; z: number } | null;
  getView: () => { x: number; y: number; z: number; yaw: number } | null;
  getForward: () => { x: number; z: number } | null;
  getBlips: () => MinimapBlip[];
  prompt: () => { prompt: string; sub: string | null; label: string } | null;
  hud: () => (SportHud & { archetype: string }) | null;
  resultToast: () => string | null;
  consumePayout: () => MatchResult | null;
  startBySport: (sport: SportId) => string | null;
  forceEnd: (win: boolean) => void;
  dispose: () => void;
  serialize: () => AthleteSave;
};

export type StartOpts = {
  wanted: number;
  mission: boolean;
  drone: boolean;
  money: number;
};

function toSportInput(input: InputState): SportInput {
  return {
    mx: -input.steer,
    mz: input.throttle,
    sprint: input.sprint,
    pass: input.interactPressed,
    shoot: input.jumpPressed,
    shootHeld: input.jump || input.handbrake,
    tackle: input.altPressed,
    switchP: input.switchPressed,
    interact: input.interactPressed,
  };
}

export function createSports(
  scene: THREE.Scene,
  audio: GameAudio,
  initial: AthleteSave,
  region: RegionId = "neon",
): SportsHandle {
  const athlete = loadAthlete(initial);
  const venues = venuesForRegion(region);

  let match: MatchRuntime | null = null;
  let venue: Venue | null = null;
  let night = false;
  let tod = 0.5;
  let payout: MatchResult | null = null;
  let resultToast: string | null = null;
  let applied = false;

  function spawn(v: Venue): MatchRuntime {
    const feat = featuredSport(tod) === v.sport;
    if (v.sport === "football") return createFootballMatch(scene, v, athlete, audio, feat);
    if (v.sport === "basketball") return createBasketballMatch(scene, v, athlete, audio, feat);
    if (v.sport === "track") return createTrackMatch(scene, v, athlete, audio, feat);
    return createPitchMatch(scene, v, athlete, audio, feat);
  }

  function applyResult(r: MatchResult) {
    if (applied) return;
    applied = true;
    athlete.played[r.sport] = (athlete.played[r.sport] ?? 0) + 1;
    if (r.won) athlete.wins[r.sport] = (athlete.wins[r.sport] ?? 0) + 1;
    bumpSkill(athlete, r.sport, r.skillGain);
    addAthleteRep(athlete, r.athleteRep);
    for (const [k, v] of Object.entries(r.attrGain) as [Attr, number][]) {
      if (v) bumpAttr(athlete, k, v);
    }
    if (r.record) {
      const prev = athlete.records[r.record.key];
      if (prev == null || r.record.value < prev) athlete.records[r.record.key] = r.record.value;
    }
    payout = r;
    resultToast = r.won ? `WIN  +$${r.prize}` : r.draw ? `DRAW  +$${r.prize}` : `RESULT  +$${r.prize}`;
  }

  const api: SportsHandle = {
    athlete,
    get active() {
      return !!match;
    },
    get citySleep() {
      return !!match;
    },
    update(dt, input, env) {
      night = env.night;
      tod = env.timeOfDay;
      if (!match) return;
      match.update(dt, toSportInput(input));
      if (match.result && !applied) applyResult(match.result);
    },
    nearest(x, z) {
      let best: Venue | null = null;
      let bd = 99;
      for (const v of venues) {
        const d = Math.hypot(v.x - x, v.z - z);
        if (d < v.r && d < bd) {
          bd = d;
          best = v;
        }
      }
      return best;
    },
    discover(x, z) {
      let added = false;
      for (const v of venues) {
        if (Math.hypot(v.x - x, v.z - z) < 48 && !athlete.discovered.includes(v.id)) {
          athlete.discovered.push(v.id);
          added = true;
        }
      }
      return added;
    },
    tryStart(id, opts) {
      const v = venues.find((x) => x.id === id) ?? venueById(id);

      if (!v) return "NO EVENT";
      if (match) return "ALREADY IN";
      if (opts.mission) return "FINISH YOUR JOB FIRST";
      if (opts.drone) return "RECALL THE DRONE";
      if (opts.wanted > 0.4) return "LOSE THE HEAT FIRST";
      if (v.entry > 0 && opts.money < v.entry) return `NEED $${v.entry}`;
      venue = v;
      applied = false;
      payout = null;
      resultToast = null;
      match = spawn(v);
      if (!athlete.discovered.includes(v.id)) athlete.discovered.push(v.id);
      return null;
    },
    leave() {
      if (!match || !venue) return null;
      const pos = { x: venue.x + 8, z: venue.z + (venue.sport === "track" ? 52 : 10) };
      match.dispose();
      match = null;
      venue = null;
      applied = false;
      return pos;
    },
    getView() {
      return match ? match.getView() : null;
    },
    getForward() {
      return match ? match.getForward() : null;
    },
    getBlips() {
      const blips: MinimapBlip[] = [];
      for (const v of venues) {
        if (athlete.discovered.includes(v.id)) blips.push({ x: v.x, z: v.z, kind: "sport" });
      }
      return blips;
    },
    prompt() {
      return null;
    },
    hud() {
      if (!match) return null;
      const h = match.hud();
      return { ...h, archetype: archetypeOf(athlete), skill: skillOf(athlete, match.sport), sport: match.sport };
    },
    resultToast() {
      const s = resultToast;
      resultToast = null;
      return s;
    },
    consumePayout() {
      const r = payout;
      payout = null;
      return r;
    },
    startBySport(sport) {
      const v = venues.find((x) => x.sport === sport) ?? VENUES.find((x) => x.sport === sport);

      if (!v) return "NO VENUE";
      return api.tryStart(v.id, { wanted: 0, mission: false, drone: false, money: 99999 });
    },
    forceEnd(win) {
      match?.forceEnd(win);
    },
    dispose() {
      match?.dispose();
      match = null;
    },
    serialize() {
      return {
        athleteRep: athlete.athleteRep,
        speed: athlete.speed,
        power: athlete.power,
        agility: athlete.agility,
        endurance: athlete.endurance,
        skills: { ...athlete.skills },
        discovered: [...athlete.discovered],
        records: { ...athlete.records },
        wins: { ...athlete.wins },
        played: { ...athlete.played },
      };
    },
  };

  return api;
}

export function venuePrompt(v: Venue, tod: number, night: boolean, money: number) {
  const feat = featuredSport(tod) === v.sport;
  const label = eventLabel(v, tod, night);
  const fee = v.entry > 0 ? `  ·  $${v.entry}` : "";
  return {
    prompt: `E — ${label}`,
    sub: `${v.name.toUpperCase()}  ·  ${v.short}${fee}${feat ? "  ·  FEATURED" : ""}`,
    label: "Play",
    entry: v.entry,
    need: v.entry > 0 && money < v.entry,
  };
}
