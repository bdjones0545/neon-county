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
  cool: number;
};

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

export function createBasketballMatch(
  scene: THREE.Scene,
  venue: Venue,
  athlete: AthleteSave,
  audio: GameAudio,
  featured: boolean,
): MatchRuntime {
  const cx = venue.x;
  const cz = venue.z;
  const hoopZ = 7.1;
  const hoopY = 3.05;
  const skill = skillOf(athlete, "basketball");
  const spdMul = attrMul(athlete.speed) * attrMul(athlete.agility, 0.6);
  const pwrMul = attrMul(athlete.power, 0.8);
  const agiMul = attrMul(athlete.agility, 1.2);

  const units: Unit[] = [];
  let uid = 0;
  function add(team: 0 | 1, x: number, z: number, player = false) {
    const vis = createAthleteVisual(team, uid + 3, "basketball", player);
    scene.add(vis.group);
    units.push({
      id: uid++,
      team,
      x,
      z,
      yaw: 0,
      vx: 0,
      vz: 0,
      vis,
      cool: 0,
    });
    return units[units.length - 1]!;
  }

  const me = add(0, 0, -2, true);
  add(0, -3.2, 0.5);
  add(0, 3.2, 0.5);
  add(1, 0, 3.4);
  add(1, -3, 2.2);
  add(1, 3, 2.2);

  const ballMesh = createBallMesh("basketball");
  const sc = ballScale("basketball");
  ballMesh.scale.set(sc.x, sc.y, sc.z);
  scene.add(ballMesh);

  let owner = me.id;
  let control = me.id;
  let scoreH = 0;
  let scoreA = 0;
  let phase: SportPhase = "intro";
  let whistle = 2.0;
  let t = 0;
  let hint = "FIRST TO 11";
  let result: MatchResult | null = null;
  let paid = false;
  let shooting = false;
  let lastShot: 0 | 1 = 0;
  let meter = 0;
  let meterDir = 1;
  const ball = { x: 0, y: 0.9, z: 0, vx: 0, vy: 0, vz: 0, air: false };

  function wpos(p: { x: number; z: number }) {
    return { x: cx + p.x, z: cz + p.z };
  }

  function reset(toTeam: 0 | 1) {
    shooting = false;
    ball.air = false;
    units[0]!.x = 0;
    units[0]!.z = -2.5;
    units[1]!.x = -3.2;
    units[1]!.z = -1;
    units[2]!.x = 3.2;
    units[2]!.z = -1;
    units[3]!.x = 0;
    units[3]!.z = 3.2;
    units[4]!.x = -3;
    units[4]!.z = 2.2;
    units[5]!.x = 3;
    units[5]!.z = 2.2;
    for (const u of units) {
      u.vx = 0;
      u.vz = 0;
    }
    const starter = units.find((u) => u.team === toTeam) ?? me;
    owner = starter.id;
    control = starter.team === 0 ? starter.id : me.id;
    ball.x = starter.x;
    ball.z = starter.z;
    ball.y = 0.9;
  }

  function bucket(team: 0 | 1, pts: number) {
    if (team === 0) scoreH += pts;
    else scoreA += pts;
    audio.success();
    phase = "whistle";
    whistle = 1.5;
    hint = pts === 2 ? "TWO" : "BUCKET";
    if (scoreH >= 11 || scoreA >= 11) hint = "GAME";
  }

  function endMatch() {
    if (paid) return;
    paid = true;
    phase = "end";
    const won = scoreH >= 11 && scoreH > scoreA;
    const draw = false;
    result = {
      won,
      draw,
      scoreHome: scoreH,
      scoreAway: scoreA,
      prize: won ? Math.round(venue.prize * (featured ? 1.25 : 1)) : Math.round(venue.prize * 0.18),
      entry: venue.entry,
      sport: "basketball",
      attrGain: { agility: won ? 0.7 : 0.2, speed: 0.35, power: 0.2 },
      skillGain: won ? 2.5 : 1.1,
      athleteRep: won ? 16 : 5,
    };
    hint = won ? "YOU WIN  ·  LEAVE" : "FINAL  ·  LEAVE";
  }

  reset(0);

  const api: MatchRuntime = {
    sport: "basketball",
    venueId: venue.id,
    get phase() {
      return phase;
    },
    result: null,
    update(dt, input) {
      t += dt;
      for (const u of units) u.cool = Math.max(0, u.cool - dt);
      if (phase === "intro") {
        whistle -= dt;
        if (whistle <= 0 || input.interact) {
          phase = "play";
          hint = "HOLD SHOOT  ·  PASS  ·  STEAL";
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
          if (scoreH >= 11 || scoreA >= 11) endMatch();
          else {
            phase = "play";
            reset(scoreH > scoreA ? 1 : 0);
            hint = "HOLD SHOOT  ·  PASS  ·  STEAL";
          }
        }
        sync();
        return;
      }

      const ctrl = units.find((u) => u.id === control) ?? me;

      if (input.switchP) {
        const mates = units.filter((u) => u.team === 0);
        mates.sort((a, b) => Math.hypot(a.x - ball.x, a.z - ball.z) - Math.hypot(b.x - ball.x, b.z - ball.z));
        control = mates[0]!.id;
      }

      for (const u of units) {
        const isP = u.id === control;
        let wx = 0;
        let wz = 0;
        if (isP) {
          const fx = -Math.sin(u.yaw);
          const fz = -Math.cos(u.yaw);
          const rx = Math.cos(u.yaw);
          const rz = -Math.sin(u.yaw);
          wx = fx * input.mz + rx * input.mx;
          wz = fz * input.mz + rz * input.mx;
        } else {
          const h = units.find((x) => x.id === owner);
          if (u.team === 0) {
            if (h && h.team === 0) {
              wx = h.x + (u.id % 2 === 0 ? 3.2 : -3.2) - u.x;
              wz = h.z + 1.6 - u.z;
            } else {
              wx = ball.x - u.x;
              wz = ball.z - u.z;
            }
          } else if (h && h.team === 1 && u.id === owner) {
            wx = -u.x * 0.2;
            wz = hoopZ - 1.5 - u.z;
          } else if (h && h.team === 0) {
            wx = h.x - u.x;
            wz = h.z - u.z;
          } else {
            wx = ball.x - u.x;
            wz = ball.z - u.z;
          }
          const d = Math.hypot(wx, wz) || 1;
          wx /= d;
          wz /= d;
        }
        const max = (isP ? 7.6 * spdMul : 6.6) * (input.sprint && isP ? 1.22 : 1);
        u.vx += wx * 24 * dt;
        u.vz += wz * 24 * dt;
        const sp = Math.hypot(u.vx, u.vz);
        if (sp > max) {
          u.vx *= max / sp;
          u.vz *= max / sp;
        }
        u.vx *= 0.8;
        u.vz *= 0.8;
        u.x = clamp(u.x + u.vx * dt, -6.6, 6.6);
        u.z = clamp(u.z + u.vz * dt, -7.4, 7.6);
        if (sp > 0.4) u.yaw = Math.atan2(-u.vx, -u.vz);
      }

      const holder = units.find((u) => u.id === owner);

      if (!ball.air && holder) {
        const f = { x: -Math.sin(holder.yaw), z: -Math.cos(holder.yaw) };
        ball.x = holder.x + f.x * 0.45;
        ball.z = holder.z + f.z * 0.45;
        ball.y = 0.85 + Math.abs(Math.sin(t * 12)) * 0.12;
      }

      if (holder && holder.id === ctrl.id && !ball.air) {
        if (input.shootHeld) {
          shooting = true;
          meter += meterDir * dt * 1.7;
          if (meter > 1) {
            meter = 1;
            meterDir = -1;
          }
          if (meter < 0) {
            meter = 0;
            meterDir = 1;
          }
        } else if (shooting) {
          shooting = false;
          const dist = Math.hypot(ball.x, hoopZ - ball.z);
          const timing = 1 - Math.abs(meter - 0.72);
          const contest = units.some((u) => u.team !== 0 && Math.hypot(u.x - holder.x, u.z - holder.z) < 1.5)
            ? 0.72
            : 1;
          const acc = timing * contest * agiMul * (dist > 6.2 ? 0.78 : 1);
          lastShot = 0;
          ball.air = true;
          owner = -1;
          const dx = 0 - ball.x;
          const dz = hoopZ - ball.z;
          const d = Math.hypot(dx, dz) || 1;
          const miss = (1 - acc) * 2.4;
          ball.vx = (dx / d) * (9 + dist * 0.3) * pwrMul + (Math.random() - 0.5) * miss;
          ball.vz = (dz / d) * (9 + dist * 0.3) * pwrMul + (Math.random() - 0.5) * miss;
          ball.vy = 6.2 + dist * 0.18;
          meter = 0;
          audio.hit(0.3);
        }
        if (input.pass) {
          const mates = units.filter((u) => u.team === 0 && u.id !== holder.id);
          mates.sort((a, b) => Math.hypot(a.x - holder.x, a.z - holder.z) - Math.hypot(b.x - holder.x, b.z - holder.z));
          const m = mates[0];
          if (m) {
            ball.air = true;
            owner = -1;
            const dx = m.x - ball.x;
            const dz = m.z - ball.z;
            const d = Math.hypot(dx, dz) || 1;
            ball.vx = (dx / d) * 11;
            ball.vz = (dz / d) * 11;
            ball.vy = 2.2;
          }
        }
      } else {
        shooting = false;
        meter = 0;
      }

      if (input.tackle) {
        const h = units.find((u) => u.id === owner);
        if (h && h.team !== 0 && Math.hypot(h.x - ctrl.x, h.z - ctrl.z) < 1.35) {
          owner = ctrl.id;
          ball.air = false;
          audio.pickup();
        }
      }

      if (ball.air) {
        ball.x += ball.vx * dt;
        ball.z += ball.vz * dt;
        ball.y += ball.vy * dt;
        ball.vy -= 16 * dt;
        const toRim = Math.hypot(ball.x - 0, ball.z - hoopZ);
        if (toRim < 0.55 && Math.abs(ball.y - hoopY) < 0.45 && ball.vy < 0) {
          const pts = Math.hypot(ctrl.x, hoopZ - ctrl.z) > 6.2 ? 2 : 1;
          bucket(lastShot, pts);
          ball.air = false;
        } else if (ball.y < 0.35) {
          ball.y = 0.35;
          ball.vy *= -0.35;
          ball.vx *= 0.6;
          ball.vz *= 0.6;
          let n: Unit | null = null;
          let nd = 1.6;
          for (const u of units) {
            const d = Math.hypot(u.x - ball.x, u.z - ball.z);
            if (d < nd) {
              nd = d;
              n = u;
            }
          }
          if (n) {
            owner = n.id;
            ball.air = false;
            if (n.team === 0) control = n.id;
          }
        } else {
          for (const u of units) {
            if (Math.hypot(u.x - ball.x, u.z - ball.z) < 0.9 && ball.y < 2.1 && u.cool <= 0) {
              owner = u.id;
              ball.air = false;
              if (u.team === 0) control = u.id;
              break;
            }
          }
        }
      }

      // AI shoot
      const h = units.find((u) => u.id === owner);
      if (h && h.team === 1 && !ball.air && Math.hypot(h.x, hoopZ - h.z) < 5 && Math.random() < dt * 0.7) {
        ball.air = true;
        owner = -1;
        lastShot = 1;
        const dx = 0 - h.x;
        const dz = hoopZ - h.z;
        const d = Math.hypot(dx, dz) || 1;
        const acc = 0.72;
        ball.vx = (dx / d) * 10 + (Math.random() - 0.5) * (1 - acc) * 2;
        ball.vz = (dz / d) * 10;
        ball.vy = 6;
      }

      sync();
    },
    getView() {
      const u = units.find((x) => x.id === control) ?? me;
      const w = wpos(u);
      return { x: w.x, y: 0.5, z: w.z, yaw: u.yaw, pull: 6.4, height: 5.4 };
    },
    getForward() {
      const u = units.find((x) => x.id === control) ?? me;
      return { x: -Math.sin(u.yaw), z: -Math.cos(u.yaw) };
    },
    hud(): SportHud {
      return {
        title: venue.name,
        home: venue.home,
        away: venue.away,
        scoreHome: scoreH,
        scoreAway: scoreA,
        clock: `${scoreH}–${scoreA}  to 11`,
        hint,
        stamina: 1,
        meter: shooting ? meter : null,
        meterLabel: shooting ? "SHOT" : null,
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
      scoreH = win ? 11 : scoreH;
      scoreA = win ? scoreA : 11;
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
    ballMesh.rotation.x += 0.2;
  }

  return api;
}
