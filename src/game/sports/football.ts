import * as THREE from "three";
import type { GameAudio } from "../audio";
import { attrMul, skillOf, type AthleteSave } from "./athlete";
import { ballScale, createAthleteVisual, createBallMesh, poseAthlete, type AthleteVisual } from "./render";
import type { MatchResult, MatchRuntime, SportHud, SportInput, SportPhase, Venue } from "./types";

type Unit = {
  id: number;
  team: 0 | 1;
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  vis: AthleteVisual;
};

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

export function createFootballMatch(
  scene: THREE.Scene,
  venue: Venue,
  athlete: AthleteSave,
  audio: GameAudio,
  featured: boolean,
): MatchRuntime {
  const cx = venue.x;
  const cz = venue.z;
  const halfW = 9;
  const halfL = 20;
  const skill = skillOf(athlete, "football");
  const spdMul = attrMul(athlete.speed) * attrMul(skill, 0.4);
  const pwrMul = attrMul(athlete.power, 1.2);
  const agiMul = attrMul(athlete.agility);

  const units: Unit[] = [];
  let uid = 0;
  function add(team: 0 | 1, x: number, z: number, player = false) {
    const vis = createAthleteVisual(team, uid, "football", player);
    scene.add(vis.group);
    const u: Unit = { id: uid++, team, x, z, yaw: team === 0 ? Math.PI : 0, vx: 0, vz: 0, vis };
    units.push(u);
    return u;
  }

  const qb = add(0, 0, -6, true);
  add(0, -4.5, -3);
  add(0, 4.5, -3);
  add(0, -2.2, -8);
  add(0, 2.2, -8);
  add(1, 0, 4);
  add(1, -3.5, 2);
  add(1, 3.5, 2);
  add(1, -2, 7);
  add(1, 2, 7);

  const ballMesh = createBallMesh("football");
  const sc = ballScale("football");
  ballMesh.scale.set(sc.x, sc.y, sc.z);
  scene.add(ballMesh);

  let offense: 0 | 1 = 0;
  let carrier = qb.id;
  let down = 1;
  let los = -6;
  let firstAt = 4;
  let playClock = 8;
  let snapped = false;
  let live = false;
  let clock = 90;
  let scoreH = 0;
  let scoreA = 0;
  let phase: SportPhase = "intro";
  let whistle = 2.4;
  let t = 0;
  let hint = "SNAP THE BALL";
  let result: MatchResult | null = null;
  let paid = false;
  let passing = false;
  let ball = { x: 0, y: 0.3, z: 0, vx: 0, vy: 0, vz: 0, air: false };

  function wpos(p: { x: number; z: number }) {
    return { x: cx + p.x, z: cz + p.z };
  }

  function lineup() {
    snapped = false;
    live = false;
    passing = false;
    ball.air = false;
    playClock = 8;
    const dir = offense === 0 ? 1 : -1;
    const o = units.filter((u) => u.team === offense);
    const d = units.filter((u) => u.team !== offense);
    o.forEach((u, i) => {
      u.x = i === 0 ? 0 : (i % 2 === 0 ? 4.2 : -4.2);
      u.z = los - dir * (i === 0 ? 1.2 : i < 3 ? -2.2 : 2.8);
      u.vx = 0;
      u.vz = 0;
      u.yaw = offense === 0 ? Math.PI : 0;
    });
    d.forEach((u, i) => {
      u.x = (i - 2) * 2.4;
      u.z = los + dir * (2.4 + (i % 2) * 2);
      u.vx = 0;
      u.vz = 0;
      u.yaw = offense === 0 ? 0 : Math.PI;
    });
    carrier = o[0]!.id;
    ball.x = o[0]!.x;
    ball.z = o[0]!.z;
    ball.y = 0.35;
    hint = offense === 0 ? "SNAP  ·  PASS  ·  RUN" : "STOP THE RUN  ·  TACKLE";
  }

  function score(team: 0 | 1) {
    if (team === 0) scoreH += 7;
    else scoreA += 7;
    audio.success();
    phase = "whistle";
    whistle = 2.2;
    hint = team === 0 ? "TOUCHDOWN" : "THEY SCORE";
    offense = team === 0 ? 1 : 0;
    los = offense === 0 ? -6 : 6;
    firstAt = los + (offense === 0 ? 10 : -10);
    down = 1;
    if (scoreH >= 14 || scoreA >= 14) {
      /* end after whistle */
    }
  }

  function whistlePlay(kind: "tackle" | "oob" | "incomplete" | "sack") {
    live = false;
    snapped = false;
    ball.air = false;
    const car = units.find((u) => u.id === carrier)!;
    const gain = offense === 0 ? car.z - los : los - car.z;
    if (kind === "incomplete") {
      down += 1;
      hint = "INCOMPLETE";
    } else {
      los = clamp(car.z, -halfL + 1, halfL - 1);
      const reached = offense === 0 ? los >= firstAt : los <= firstAt;
      if (reached) {
        down = 1;
        firstAt = los + (offense === 0 ? 10 : -10);
        hint = "FIRST DOWN";
        audio.pickup();
      } else {
        down += 1;
        hint = kind === "sack" ? "SACK" : "TACKLE";
      }
    }
    if (down > 4) {
      hint = "TURNOVER";
      offense = offense === 0 ? 1 : 0;
      down = 1;
      firstAt = los + (offense === 0 ? 10 : -10);
    }
    phase = "whistle";
    whistle = 1.4;
    audio.hit(0.45);
  }

  function endMatch() {
    if (paid) return;
    paid = true;
    phase = "end";
    const won = scoreH > scoreA;
    const draw = scoreH === scoreA;
    result = {
      won,
      draw,
      scoreHome: scoreH,
      scoreAway: scoreA,
      prize: draw ? Math.round(venue.prize * 0.4) : won ? Math.round(venue.prize * (featured ? 1.2 : 1)) : Math.round(venue.prize * 0.2),
      entry: venue.entry,
      sport: "football",
      attrGain: { power: won ? 0.7 : 0.2, speed: 0.35, agility: 0.25 },
      skillGain: won ? 2.6 : 1.2,
      athleteRep: won ? 22 : 6,
    };
    hint = won ? "YOU WIN  ·  LEAVE" : "FINAL  ·  LEAVE";
  }

  lineup();

  const api: MatchRuntime = {
    sport: "football",
    venueId: venue.id,
    get phase() {
      return phase;
    },
    result: null,
    update(dt, input) {
      t += dt;
      if (phase === "intro") {
        whistle -= dt;
        hint = "COUNTY BREAKERS  vs  HARBOR TIDE";
        if (whistle <= 0 || input.interact) {
          phase = "play";
          lineup();
          audio.enter();
        }
        sync();
        return;
      }
      if (phase === "end") {
        api.result = result;
        sync();
        return;
      }
      if (phase === "whistle") {
        whistle -= dt;
        if (whistle <= 0) {
          if (scoreH >= 14 || scoreA >= 14 || clock <= 0) endMatch();
          else {
            phase = "play";
            lineup();
          }
        }
        sync();
        return;
      }

      clock = Math.max(0, clock - dt);
      if (clock <= 0 && !live) {
        endMatch();
        sync();
        return;
      }

      const me = units.find((u) => u.team === 0 && (offense === 0 ? u.id === carrier || u === qb : true)) ?? qb;
      const ctrl = offense === 0 ? units.find((u) => u.id === carrier) ?? qb : units.filter((u) => u.team === 0).sort((a, b) => Math.hypot(a.x - ball.x, a.z - ball.z) - Math.hypot(b.x - ball.x, b.z - ball.z))[0]!;

      if (!snapped && offense === 0 && (input.shoot || input.interact)) {
        snapped = true;
        live = true;
        playClock = 8;
        audio.enter();
        hint = "GO";
      }
      if (!snapped && offense === 1) {
        snapped = true;
        live = true;
        playClock = 8;
      }

      if (live) playClock -= dt;
      if (live && playClock <= 0) {
        whistlePlay("sack");
        sync();
        return;
      }

      for (const u of units) {
        const isCtrl = u.id === ctrl.id;
        let wx = 0;
        let wz = 0;
        if (isCtrl) {
          const fx = -Math.sin(u.yaw);
          const fz = -Math.cos(u.yaw);
          const rx = Math.cos(u.yaw);
          const rz = -Math.sin(u.yaw);
          wx = fx * input.mz + rx * input.mx;
          wz = fz * input.mz + rz * input.mx;
        } else if (live) {
          if (u.team === offense && u.id !== carrier) {
            const dir = offense === 0 ? 1 : -1;
            wz = dir;
            wx = u.x > 0 ? 0.25 : -0.25;
          } else if (u.team !== offense) {
            const car = units.find((c) => c.id === carrier)!;
            const dx = car.x - u.x;
            const dz = car.z - u.z;
            const d = Math.hypot(dx, dz) || 1;
            wx = dx / d;
            wz = dz / d;
          }
        }
        const max = (isCtrl ? 7.2 * spdMul : 6.4) * (input.sprint && isCtrl ? 1.25 : 1);
        const acc = 20 * (isCtrl ? agiMul : 1);
        u.vx += wx * acc * dt;
        u.vz += wz * acc * dt;
        const sp = Math.hypot(u.vx, u.vz);
        if (sp > max) {
          u.vx *= max / sp;
          u.vz *= max / sp;
        }
        if (!live) {
          u.vx = 0;
          u.vz = 0;
        }
        u.vx *= 0.84;
        u.vz *= 0.84;
        u.x = clamp(u.x + u.vx * dt, -halfW, halfW);
        u.z = clamp(u.z + u.vz * dt, -halfL, halfL);
        if (Math.hypot(u.vx, u.vz) > 0.5) u.yaw = Math.atan2(-u.vx, -u.vz);
      }

      const car = units.find((u) => u.id === carrier)!;
      if (live && !ball.air) {
        ball.x = car.x;
        ball.z = car.z;
        ball.y = 0.4;
      }

      if (live && offense === 0 && input.pass && !ball.air && car.team === 0) {
        const wrs = units.filter((u) => u.team === 0 && u.id !== carrier);
        wrs.sort((a, b) => b.z - a.z);
        const tgt = wrs[0];
        if (tgt) {
          ball.air = true;
          passing = true;
          const dx = tgt.x - ball.x;
          const dz = tgt.z - ball.z;
          const d = Math.hypot(dx, dz) || 1;
          ball.vx = (dx / d) * 16 * pwrMul;
          ball.vz = (dz / d) * 16 * pwrMul;
          ball.vy = 4.5;
          audio.hit(0.4);
        }
      }

      if (ball.air) {
        ball.x += ball.vx * dt;
        ball.z += ball.vz * dt;
        ball.y += ball.vy * dt;
        ball.vy -= 14 * dt;
        ball.vx *= 0.995;
        ball.vz *= 0.995;
        let caught = false;
        for (const u of units) {
          if (u.team !== 0) continue;
          if (Math.hypot(u.x - ball.x, u.z - ball.z) < 1.1 && ball.y < 2.2) {
            carrier = u.id;
            ball.air = false;
            passing = false;
            caught = true;
            audio.pickup();
            break;
          }
        }
        if (!caught && (ball.y < 0.2 || Math.abs(ball.x) > halfW || Math.abs(ball.z) > halfL)) {
          whistlePlay("incomplete");
        }
      }

      if (live && !ball.air) {
        const ez = offense === 0 ? halfL - 2.2 : -halfL + 2.2;
        if ((offense === 0 && car.z >= ez) || (offense === 1 && car.z <= ez)) {
          score(offense);
          sync();
          return;
        }
        for (const u of units) {
          if (u.team === car.team) continue;
          const d = Math.hypot(u.x - car.x, u.z - car.z);
          const playerHit = u.team === 0 && input.tackle && d < 1.5;
          const aiHit = u.team === 1 && d < 0.95 && Math.random() < dt * 3.2 * (2 - pwrMul);
          if (playerHit || aiHit) {
            whistlePlay("tackle");
            break;
          }
        }
      }

      void me;
      void passing;
      sync();
    },
    getView() {
      const u = units.find((x) => x.id === carrier) ?? qb;
      const w = wpos(u);
      return { x: w.x, y: 0.5, z: w.z, yaw: u.yaw, pull: 10.2, height: 7.8 };
    },
    getForward() {
      const u = units.find((x) => x.id === carrier) ?? qb;
      return { x: -Math.sin(u.yaw), z: -Math.cos(u.yaw) };
    },
    hud(): SportHud {
      return {
        title: venue.name,
        home: venue.home,
        away: venue.away,
        scoreHome: scoreH,
        scoreAway: scoreA,
        clock: `${Math.ceil(clock)}  ${down} & ${Math.max(0, Math.round(offense === 0 ? firstAt - los : los - firstAt))}`,
        hint,
        stamina: 1,
        meter: live ? playClock / 8 : null,
        meterLabel: live ? "PLAY" : null,
        phase,
        athleteRep: athlete.athleteRep,
        archetype: "",
        skill,
        featured,
      };
    },
    dispose() {
      for (const u of units) scene.remove(u.vis.group);
      scene.remove(ballMesh);
    },
    forceEnd(win) {
      if (win) scoreH = Math.max(scoreH, scoreA + 7);
      else scoreA = Math.max(scoreA, scoreH + 7);
      endMatch();
      api.result = result;
    },
  };

  function sync() {
    for (const u of units) {
      const w = wpos(u);
      u.vis.group.position.set(w.x, 0, w.z);
      u.vis.group.rotation.y = u.yaw;
      poseAthlete(u.vis, Math.hypot(u.vx, u.vz), t);
    }
    const bw = wpos(ball);
    ballMesh.position.set(bw.x, ball.y, bw.z);
  }

  return api;
}
