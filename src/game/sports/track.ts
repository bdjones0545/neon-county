import * as THREE from "three";
import type { GameAudio } from "../audio";
import { attrMul, skillOf, type AthleteSave } from "./athlete";
import { createAthleteVisual, poseAthlete, type AthleteVisual } from "./render";
import type { MatchResult, MatchRuntime, SportHud, SportInput, SportPhase, Venue } from "./types";

type Runner = {
  id: number;
  lane: number;
  z: number;
  v: number;
  yaw: number;
  vis: AthleteVisual;
  ai: boolean;
  nextBeat: number;
  finished: number;
  falseStart: boolean;
};

export function createTrackMatch(
  scene: THREE.Scene,
  venue: Venue,
  athlete: AthleteSave,
  audio: GameAudio,
  featured: boolean,
): MatchRuntime {
  const startZ = venue.z - 50;
  const finishZ = venue.z + 50;
  const dist = finishZ - startZ;
  const lane0 = venue.x - 3.8;
  const skill = skillOf(athlete, "track");
  const spdMul = attrMul(athlete.speed, 1.35) * attrMul(skill, 0.45);
  const endMul = attrMul(athlete.endurance, 0.9);

  const runners: Runner[] = [];
  for (let i = 0; i < 6; i++) {
    const player = i === 3;
    const vis = createAthleteVisual(player ? 0 : 1, i + 2, "track", player);
    scene.add(vis.group);
    runners.push({
      id: i,
      lane: i,
      z: startZ,
      v: 0,
      yaw: 0,
      vis,
      ai: !player,
      nextBeat: 0,
      finished: -1,
      falseStart: false,
    });
  }
  const me = runners[3]!;

  let phase: SportPhase = "intro";
  let gun = 1.6;
  let started = false;
  let t = 0;
  let raceT = 0;
  let meter = 0.5;
  let meterDir = 1;
  let hint = "WAIT FOR THE GUN";
  let result: MatchResult | null = null;
  let paid = false;
  let lastSpace = false;

  function place() {
    for (const r of runners) {
      r.vis.group.position.set(lane0 + r.lane * 1.55, 0, r.z);
      r.vis.group.rotation.y = 0;
      poseAthlete(r.vis, r.v, t);
    }
  }

  function finishOrder() {
    const done = runners.filter((r) => r.finished >= 0).sort((a, b) => a.finished - b.finished);
    return done.findIndex((r) => r.id === me.id) + 1;
  }

  function endMatch() {
    if (paid) return;
    paid = true;
    phase = "end";
    const placeN = finishOrder() || 6;
    const won = placeN === 1;
    const prize =
      placeN === 1
        ? Math.round(venue.prize * (featured ? 1.25 : 1))
        : placeN === 2
          ? Math.round(venue.prize * 0.55)
          : placeN === 3
            ? Math.round(venue.prize * 0.3)
            : 40;
    result = {
      won,
      draw: false,
      scoreHome: placeN,
      scoreAway: 0,
      prize,
      entry: venue.entry,
      sport: "track",
      attrGain: { speed: won ? 1.1 : placeN <= 3 ? 0.55 : 0.2, endurance: 0.45 },
      skillGain: won ? 2.8 : 1.2,
      athleteRep: won ? 20 : placeN <= 3 ? 10 : 4,
      place: placeN,
      record: { key: "track100", value: me.finished > 0 ? me.finished : 99 },
    };
    hint = won ? "GOLD  ·  E LEAVE" : `P${placeN}  ·  E LEAVE`;
  }

  const api: MatchRuntime = {
    sport: "track",
    venueId: venue.id,
    get phase() {
      return phase;
    },
    result: null,
    update(dt, input) {
      t += dt;
      if (phase === "intro") {
        gun -= dt;
        hint = gun > 0.35 ? "SET..." : "WAIT";
        if (input.shoot && gun > 0.08) {
          me.falseStart = true;
          hint = "FALSE START";
          audio.fail();
        }
        if (gun <= 0) {
          phase = "play";
          started = true;
          hint = "STRIDE  ·  TAP ON THE BEAT";
          audio.enter();
          for (const r of runners) r.nextBeat = 0.28 + Math.random() * 0.05;
        }
        place();
        return;
      }
      if (phase === "end") {
        api.result = result;
        place();
        return;
      }

      raceT += dt;
      meter += meterDir * dt * (1.7 + me.v * 0.05);
      if (meter > 1) {
        meter = 1;
        meterDir = -1;
      }
      if (meter < 0) {
        meter = 0;
        meterDir = 1;
      }

      const pressed = input.shoot && !lastSpace;
      lastSpace = input.shootHeld || input.shoot;

      if (started && !me.falseStart) {
        if (pressed) {
          const err = Math.abs(meter - 0.72);
          const quality = err < 0.1 ? 1 : err < 0.22 ? 0.55 : 0.12;
          me.v += (18 * quality * spdMul - me.v * 0.3) * dt * 18;
          if (quality < 0.2) me.v *= 0.84;
        }
      } else if (me.falseStart) {
        me.v = Math.max(me.v - 8 * dt, 0);
      }

      for (const r of runners) {
        if (r.finished >= 0) continue;
        if (r.ai) {
          r.nextBeat -= dt;
          if (r.nextBeat <= 0) {
            const q = 0.55 + Math.random() * 0.4;
            r.v += (16 * q - r.v * 0.25) * dt * 16;
            r.nextBeat = 0.26 + Math.random() * 0.08;
          }
        }
        const cap = (r.ai ? 9.4 + r.lane * 0.08 : 9.8 * spdMul) * (0.82 + 0.18 * endMul);
        r.v = Math.max(0, Math.min(cap, r.v));
        r.v *= 1 - dt * 0.12;
        r.z += r.v * dt;
        if (r.z >= finishZ) {
          r.z = finishZ;
          r.v = 0;
          r.finished = raceT;
          if (r.id === me.id) audio.success();
        }
      }

      if (runners.every((r) => r.finished >= 0) || (me.finished >= 0 && raceT > me.finished + 2.5)) {
        endMatch();
      }

      if (me.finished < 0) hint = "TAP ON THE BEAT";
      else hint = `TIME ${me.finished.toFixed(2)}s`;

      place();
    },
    getView() {
      return { x: lane0 + me.lane * 1.55, y: 0.6, z: me.z, yaw: 0, pull: 7.2, height: 4.8 };
    },
    getForward() {
      return { x: 0, z: -1 };
    },
    hud(): SportHud {
      return {
        title: "100M",
        home: "YOU",
        away: "FIELD",
        scoreHome: finishOrder(),
        scoreAway: 6,
        clock: started ? `${raceT.toFixed(2)}s` : "SET",
        hint,
        stamina: 1,
        meter: started && me.finished < 0 ? meter : null,
        meterLabel: "STRIDE",
        phase,
        athleteRep: athlete.athleteRep,
        archetype: "",
        skill,
        featured,
      };
    },
    dispose() {
      for (const r of runners) scene.remove(r.vis.group);
    },
    forceEnd(win) {
      me.finished = win ? 10.4 : 12.8;
      for (const r of runners) {
        if (r.finished < 0) r.finished = 11 + r.lane * 0.3;
      }
      if (!win) me.finished = 13;
      endMatch();
      api.result = result;
    },
  };

  void dist;
  place();
  return api;
}
