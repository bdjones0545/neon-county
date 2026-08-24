import * as THREE from "three";
import type { GameAudio } from "../audio";
import { attrMul, skillOf, type AthleteSave } from "./athlete";
import { ballScale, createAthleteVisual, createBallMesh, poseAthlete, type AthleteVisual } from "./render";
import type { MatchResult, MatchRuntime, SportHud, SportId, SportInput, SportPhase, Venue } from "./types";

type Unit = {
  id: number;
  team: 0 | 1;
  gk: boolean;
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  stamina: number;
  homeX: number;
  homeZ: number;
  vis: AthleteVisual;
  cool: number;
};

type Cfg = {
  sport: SportId;
  halfW: number;
  halfL: number;
  goalW: number;
  nField: number;
  ice: boolean;
  stick: number;
  period: number;
  ballR: number;
  friction: number;
  maxSpd: number;
};

const CFGS: Record<"soccer" | "hockey" | "fieldhockey", Cfg> = {
  soccer: {
    sport: "soccer",
    halfW: 11,
    halfL: 18,
    goalW: 5.6,
    nField: 4,
    ice: false,
    stick: 0.95,
    period: 80,
    ballR: 0.22,
    friction: 1.15,
    maxSpd: 7.4,
  },
  hockey: {
    sport: "hockey",
    halfW: 8.2,
    halfL: 13.5,
    goalW: 3.6,
    nField: 3,
    ice: true,
    stick: 1.15,
    period: 75,
    ballR: 0.16,
    friction: 0.28,
    maxSpd: 8.6,
  },
  fieldhockey: {
    sport: "fieldhockey",
    halfW: 10,
    halfL: 17,
    goalW: 4.8,
    nField: 4,
    ice: false,
    stick: 1.2,
    period: 78,
    ballR: 0.14,
    friction: 1.35,
    maxSpd: 7.1,
  },
};

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

function wrap(a: number) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

export function createPitchMatch(
  scene: THREE.Scene,
  venue: Venue,
  athlete: AthleteSave,
  audio: GameAudio,
  featured: boolean,
): MatchRuntime {
  const sport = venue.sport as "soccer" | "hockey" | "fieldhockey";
  const cfg = CFGS[sport];
  const cx = venue.x;
  const cz = venue.z;
  const skill = skillOf(athlete, cfg.sport);
  const spdMul = attrMul(athlete.speed, 1.1) * attrMul(skill, 0.5);
  const pwrMul = attrMul(athlete.power, 1.15);
  const agiMul = attrMul(athlete.agility, 1);
  const endMul = attrMul(athlete.endurance, 1);

  const units: Unit[] = [];
  let uid = 0;
  const n = cfg.nField;
  function add(team: 0 | 1, gk: boolean, hx: number, hz: number, player = false) {
    const vis = createAthleteVisual(team, uid + team * 7, cfg.sport, player);
    scene.add(vis.group);
    const u: Unit = {
      id: uid++,
      team,
      gk,
      x: hx,
      z: team === 0 ? hz : -hz,
      yaw: team === 0 ? Math.PI : 0,
      vx: 0,
      vz: 0,
      stamina: 1,
      homeX: hx,
      homeZ: team === 0 ? hz : -hz,
      vis,
      cool: 0,
    };
    units.push(u);
    return u;
  }

  const player = add(0, false, 0, cfg.halfL * 0.35, true);
  if (n >= 3) {
    add(0, false, -5.2, -2.5);
    add(0, false, 5.2, -2.5);
  }
  if (n >= 4) add(0, false, 0, -6.5);
  add(0, true, 0, -cfg.halfL + 1.4);

  add(1, false, 0, cfg.halfL * 0.35);
  if (n >= 3) {
    add(1, false, -5.2, -2.5);
    add(1, false, 5.2, -2.5);
  }
  if (n >= 4) add(1, false, 0, -6.5);
  add(1, true, 0, -cfg.halfL + 1.4);

  const ballMesh = createBallMesh(cfg.sport);
  const sc = ballScale(cfg.sport);
  ballMesh.scale.set(sc.x, sc.y, sc.z);
  scene.add(ballMesh);

  const ball = { x: 0, y: cfg.ice ? 0.12 : 0.22, z: 0, vx: 0, vy: 0, vz: 0, owner: -1 };
  let control = player.id;
  let phase: SportPhase = "intro";
  let clock = cfg.period;
  let whistle = 2.2;
  let scoreH = 0;
  let scoreA = 0;
  let hint = cfg.sport === "hockey" ? "WIN THE PUCK" : "WIN THE BALL";
  let t = 0;
  let result: MatchResult | null = null;
  let paid = false;
  let lastTouch = 0;
  let extra = false;

  function wpos(u: { x: number; z: number }) {
    return { x: cx + u.x, z: cz + u.z };
  }

  function resetPlay(kickTo: 0 | 1 | null) {
    for (const u of units) {
      u.x = u.homeX;
      u.z = u.homeZ;
      u.vx = 0;
      u.vz = 0;
      u.yaw = u.team === 0 ? Math.PI : 0;
    }
    ball.x = 0;
    ball.z = 0;
    ball.y = cfg.ice ? 0.12 : 0.22;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = kickTo == null ? 0 : kickTo === 0 ? 2.4 : -2.4;
    ball.owner = -1;
    control = player.id;
  }

  function holdBall(u: Unit) {
    const f = { x: -Math.sin(u.yaw), z: -Math.cos(u.yaw) };
    ball.x = u.x + f.x * 0.72;
    ball.z = u.z + f.z * 0.72;
    ball.y = cfg.ice ? 0.12 : 0.28;
    ball.vx = u.vx;
    ball.vz = u.vz;
    ball.owner = u.id;
  }

  function kick(u: Unit, dirX: number, dirZ: number, power: number) {
    const len = Math.hypot(dirX, dirZ) || 1;
    const boost = u.id === player.id ? pwrMul : 0.92;
    ball.owner = -1;
    ball.vx = (dirX / len) * power * boost;
    ball.vz = (dirZ / len) * power * boost;
    ball.vy = cfg.ice ? 0 : power * 0.08;
    u.cool = 0.18;
    lastTouch = u.team;
    audio.hit(0.35);
  }

  function endMatch() {
    if (paid) return;
    paid = true;
    phase = "end";
    const won = scoreH > scoreA;
    const draw = scoreH === scoreA;
    const prize = draw
      ? Math.round(venue.prize * 0.4 * (featured ? 1.15 : 1))
      : won
        ? Math.round(venue.prize * (featured ? 1.2 : 1))
        : Math.round(venue.prize * 0.22);
    result = {
      won,
      draw,
      scoreHome: scoreH,
      scoreAway: scoreA,
      prize,
      entry: venue.entry,
      sport: cfg.sport,
      attrGain: {
        speed: won ? 0.55 : 0.18,
        agility: won ? 0.4 : 0.12,
        endurance: 0.35,
        power: cfg.sport === "hockey" ? 0.3 : 0.15,
      },
      skillGain: won ? 2.4 : 1.1,
      athleteRep: won ? 18 : draw ? 8 : 5,
    };
    hint = won ? "YOU WIN  ·  LEAVE" : draw ? "DRAW  ·  LEAVE" : "FINAL  ·  LEAVE";
  }

  function goal(team: 0 | 1) {
    if (team === 0) scoreH += 1;
    else scoreA += 1;
    audio.success();
    phase = "whistle";
    whistle = 2.1;
    hint = team === 0 ? "GOAL" : "CONCEDED";
    ball.owner = -1;
    if (clock <= 0 && !extra) {
      extra = true;
    }
  }

  resetPlay(null);

  const api: MatchRuntime = {
    sport: cfg.sport,
    venueId: venue.id,
    result: null,
    get phase() {
      return phase;
    },
    update(dt, input) {
      t += dt;
      for (const u of units) u.cool = Math.max(0, u.cool - dt);
      if (phase === "intro") {
        whistle -= dt;
        hint = `${venue.home.toUpperCase()}  vs  ${venue.away.toUpperCase()}`;
        if (whistle <= 0 || input.interact) {
          phase = "play";
          whistle = 0;
          hint = "PASS  ·  SHOOT  ·  TACKLE";
          audio.enter();
        }
      } else if (phase === "whistle") {
        whistle -= dt;
        if (whistle <= 0) {
          if (clock <= 0 && !extra) {
            endMatch();
          } else if (clock <= 0 && extra && scoreH !== scoreA) {
            endMatch();
          } else {
            resetPlay(scoreH > scoreA ? 1 : 0);
            phase = "play";
            hint = extra ? "NEXT GOAL WINS" : "PASS  ·  SHOOT  ·  TACKLE";
          }
        }
      } else if (phase === "end") {
        api.result = result;
        return;
      } else {
        clock = Math.max(0, clock - dt);
        if (clock <= 0 && phase === "play") {
          if (scoreH === scoreA && !extra) {
            extra = true;
            clock = 20;
            hint = "EXTRA TIME";
          } else {
            phase = "whistle";
            whistle = 1.4;
            hint = "FULL TIME";
          }
        }
      }

      if (phase !== "play") {
        sync();
        return;
      }

      const ctrl = units.find((u) => u.id === control) ?? player;
      if (input.switchP) {
        let best = ctrl;
        let bestD = 99;
        for (const u of units) {
          if (u.team !== 0 || u.gk) continue;
          const d = Math.hypot(u.x - ball.x, u.z - ball.z);
          if (d < bestD) {
            bestD = d;
            best = u;
          }
        }
        control = best.id;
        for (const u of units) {
          const ring = u.vis.group.children.find((c) => c instanceof THREE.Mesh && c.geometry instanceof THREE.RingGeometry);
          if (ring) ring.visible = u.id === control;
        }
      }

      for (const u of units) {
        const isP = u.id === control && u.team === 0;
        let wishX = 0;
        let wishZ = 0;
        if (isP) {
          const yaw = u.yaw;
          const fx = -Math.sin(yaw);
          const fz = -Math.cos(yaw);
          const rx = Math.cos(yaw);
          const rz = -Math.sin(yaw);
          wishX = fx * input.mz + rx * input.mx;
          wishZ = fz * input.mz + rz * input.mx;
          const mag = Math.hypot(wishX, wishZ);
          if (mag > 1) {
            wishX /= mag;
            wishZ /= mag;
          }
        } else {
          const ai = think(u);
          wishX = ai.x;
          wishZ = ai.z;
        }

        const sprint = isP ? input.sprint && u.stamina > 0.08 : Math.hypot(wishX, wishZ) > 0.7 && u.stamina > 0.2;
        const drain = (sprint ? 0.22 : 0.04) / endMul;
        u.stamina = clamp(u.stamina + (sprint ? -drain : 0.12) * dt, 0, 1);
        const ice = cfg.ice ? 0.55 : 1;
        const max = cfg.maxSpd * (u.gk ? 0.82 : 1) * (u.team === 0 && isP ? spdMul : 0.9) * (sprint ? 1.28 : 1) * (0.65 + 0.35 * u.stamina);
        const acc = (cfg.ice ? 14 : 22) * agiMul * ice;
        u.vx += wishX * acc * dt;
        u.vz += wishZ * acc * dt;
        const sp = Math.hypot(u.vx, u.vz);
        if (sp > max) {
          u.vx *= max / sp;
          u.vz *= max / sp;
        }
        u.vx *= cfg.ice ? 0.985 : 0.82;
        u.vz *= cfg.ice ? 0.985 : 0.82;
        u.x += u.vx * dt;
        u.z += u.vz * dt;
        u.x = clamp(u.x, -cfg.halfW + 0.4, cfg.halfW - 0.4);
        u.z = clamp(u.z, -cfg.halfL + 0.35, cfg.halfL - 0.35);
        if (u.gk) {
          const sign = u.team === 0 ? -1 : 1;
          u.z = clamp(u.z, sign * cfg.halfL - sign * 0.2, sign * cfg.halfL - sign * 3.2);
        }
        if (Math.hypot(u.vx, u.vz) > 0.4) u.yaw = Math.atan2(-u.vx, -u.vz);
      }

      for (let i = 0; i < units.length; i++) {
        for (let j = i + 1; j < units.length; j++) {
          const a = units[i]!;
          const b = units[j]!;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < 0.85 * 0.85 && d2 > 1e-6) {
            const d = Math.sqrt(d2);
            const p = (0.85 - d) * 0.5;
            a.x -= (dx / d) * p;
            a.z -= (dz / d) * p;
            b.x += (dx / d) * p;
            b.z += (dz / d) * p;
          }
        }
      }

      if (ball.owner >= 0) {
        const o = units.find((u) => u.id === ball.owner);
        if (o) holdBall(o);
      } else {
        ball.vx *= Math.exp(-cfg.friction * dt);
        ball.vz *= Math.exp(-cfg.friction * dt);
        ball.vy -= 18 * dt;
        ball.x += ball.vx * dt;
        ball.z += ball.vz * dt;
        ball.y += ball.vy * dt;
        if (ball.y < (cfg.ice ? 0.12 : 0.18)) {
          ball.y = cfg.ice ? 0.12 : 0.18;
          if (ball.vy < 0) ball.vy *= -0.35;
        }
        if (Math.abs(ball.x) > cfg.halfW) {
          ball.x = clamp(ball.x, -cfg.halfW, cfg.halfW);
          ball.vx *= -0.55;
        }
        if (Math.abs(ball.z) > cfg.halfL) {
          const inGoal = Math.abs(ball.x) < cfg.goalW / 2 && ball.y < 2.3;
          if (inGoal) {
            goal(ball.z > 0 ? 0 : 1);
          } else {
            ball.z = clamp(ball.z, -cfg.halfL, cfg.halfL);
            ball.vz *= -0.4;
          }
        }
        let nearest: Unit | null = null;
        let nd = cfg.stick + 0.15;
        for (const u of units) {
          const d = Math.hypot(u.x - ball.x, u.z - ball.z);
          if (d < nd && u.cool <= 0) {
            nd = d;
            nearest = u;
          }
        }
        if (nearest) {
          ball.owner = nearest.id;
          if (nearest.team === 0) control = nearest.id;
        }
      }

      const holder = ball.owner >= 0 ? units.find((u) => u.id === ball.owner) : null;
      const me = units.find((u) => u.id === control) ?? player;

      if (holder && holder.id === me.id) {
        if (input.pass) {
          const mate = bestMate(me);
          if (mate) {
            kick(me, mate.x - me.x, mate.z - me.z, 11.5);
            control = mate.id;
          }
        } else if (input.shoot) {
          const gz = me.team === 0 ? cfg.halfL : -cfg.halfL;
          const spread = (Math.random() - 0.5) * (1.6 / agiMul);
          kick(me, spread - me.x * 0.04, gz - me.z, 14.5 + (cfg.ice ? 3 : 0));
        }
      }

      if (input.tackle) {
        for (const u of units) {
          if (u.team === me.team) continue;
          if (Math.hypot(u.x - me.x, u.z - me.z) < 1.55) {
            u.vx += (u.x - me.x) * 4;
            u.vz += (u.z - me.z) * 4;
            if (holder && holder.id === u.id) {
              ball.owner = -1;
              ball.vx += (Math.random() - 0.5) * 4;
              ball.vz += me.team === 0 ? 3 : -3;
              audio.hit(0.7);
            }
          }
        }
      }

      // AI pass / shoot
      if (holder && holder.id !== me.id && holder.cool <= 0) {
        const goalZ = holder.team === 0 ? cfg.halfL : -cfg.halfL;
        const dist = Math.abs(goalZ - holder.z);
        const press = units.some(
          (u) => u.team !== holder.team && Math.hypot(u.x - holder.x, u.z - holder.z) < 2.1,
        );
        if (dist < 8 && Math.abs(holder.x) < cfg.goalW * 0.7 && Math.random() < dt * 1.6) {
          kick(holder, -holder.x * 0.1, goalZ - holder.z, 13);
        } else if (press && Math.random() < dt * 2.2) {
          const mate = bestMate(holder);
          if (mate) kick(holder, mate.x - holder.x, mate.z - holder.z, 10);
        }
      }

      sync();
    },
    getView() {
      const u = units.find((x) => x.id === control) ?? player;
      const w = wpos(u);
      const indoor = cfg.ice;
      return {
        x: w.x,
        y: 0.4,
        z: w.z,
        yaw: u.yaw,
        pull: indoor ? 7.2 : 8.4,
        height: indoor ? 5.2 : 6.2,
      };
    },
    getForward() {
      const u = units.find((x) => x.id === control) ?? player;
      return { x: -Math.sin(u.yaw), z: -Math.cos(u.yaw) };
    },
    hud(): SportHud {
      const u = units.find((x) => x.id === control) ?? player;
      const m = Math.max(0, Math.ceil(clock));
      return {
        title: venue.name,
        home: venue.home,
        away: venue.away,
        scoreHome: scoreH,
        scoreAway: scoreA,
        clock: extra ? `ET ${m}` : `${m}`,
        hint,
        stamina: u.stamina,
        meter: null,
        meterLabel: null,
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
      if (win) scoreH = Math.max(scoreH, scoreA + 1);
      else scoreA = Math.max(scoreA, scoreH + 1);
      endMatch();
      api.result = result;
    },
  };

  function think(u: Unit): { x: number; z: number } {
    const holder = ball.owner >= 0 ? units.find((x) => x.id === ball.owner) : null;
    if (u.gk) {
      const tx = clamp(ball.x, -cfg.goalW * 0.4, cfg.goalW * 0.4);
      const tz = u.team === 0 ? -cfg.halfL + 1.3 : cfg.halfL - 1.3;
      return nrm(tx - u.x, tz - u.z);
    }
    if (!holder) {
      return nrm(ball.x - u.x, ball.z - u.z);
    }
    if (holder.team === u.team) {
      if (holder.id === u.id) {
        const gz = u.team === 0 ? cfg.halfL : -cfg.halfL;
        return nrm(-u.x * 0.15, gz - u.z);
      }
      const side = u.homeX >= 0 ? 4.2 : -4.2;
      const up = u.team === 0 ? 4 : -4;
      return nrm(holder.x + side - u.x, holder.z + up - u.z);
    }
    const chase = Math.hypot(u.x - holder.x, u.z - holder.z) < 9;
    if (chase) return nrm(holder.x - u.x, holder.z - u.z);
    return nrm(u.homeX * 0.6 + ball.x * 0.3 - u.x, u.homeZ * 0.5 + ball.z * 0.3 - u.z);
  }

  function bestMate(u: Unit) {
    let best: Unit | null = null;
    let score = -999;
    for (const m of units) {
      if (m.team !== u.team || m.id === u.id || m.gk) continue;
      const ahead = u.team === 0 ? m.z - u.z : u.z - m.z;
      const open = units.some((en) => en.team !== u.team && Math.hypot(en.x - m.x, en.z - m.z) < 2.2)
        ? -2
        : 2;
      const s = ahead + open - Math.hypot(m.x - u.x, m.z - u.z) * 0.15;
      if (s > score) {
        score = s;
        best = m;
      }
    }
    return best;
  }

  function nrm(x: number, z: number) {
    const d = Math.hypot(x, z);
    if (d < 0.15) return { x: 0, z: 0 };
    return { x: x / d, z: z / d };
  }

  function sync() {
    for (const u of units) {
      const w = wpos(u);
      u.vis.group.position.set(w.x, 0, w.z);
      u.vis.group.rotation.y = u.yaw;
      poseAthlete(u.vis, Math.hypot(u.vx, u.vz), t);
    }
    const bw = wpos(ball);
    ballMesh.position.set(bw.x, ball.y, bw.z);
    ballMesh.rotation.x += ball.vz * 0.04;
    ballMesh.rotation.z -= ball.vx * 0.04;
  }

  void lastTouch;
  void wrap;
  return api;
}
