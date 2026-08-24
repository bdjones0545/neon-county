import * as THREE from "three";
import type { InputState } from "./input";
import { DRONE_RANGE } from "./economy";

const _look = new THREE.Vector3();

export type PlayerDrone = {
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  active: boolean;
  signal: number;
};

export type AmbientDrone = {
  group: THREE.Group;
  cx: number;
  cz: number;
  r: number;
  y: number;
  t: number;
  spd: number;
};

export function createScoutMesh(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhongMaterial({
    color: 0x1a222c,
    shininess: 80,
    specular: 0x3ee0d0,
  });
  const accent = new THREE.MeshStandardMaterial({
    color: 0x3ee0d0,
    emissive: 0x3ee0d0,
    emissiveIntensity: 0.9,
    toneMapped: false,
  });
  const armMat = new THREE.MeshLambertMaterial({ color: 0x2a3340 });
  const rotorMat = new THREE.MeshLambertMaterial({
    color: 0x8b98a8,
    transparent: true,
    opacity: 0.35,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.42), bodyMat);
  body.position.y = 0.06;
  g.add(body);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), accent);
  lens.position.set(0, -0.02, -0.18);
  g.add(lens);
  const arms: [number, number][] = [
    [-0.28, -0.28],
    [0.28, -0.28],
    [-0.28, 0.28],
    [0.28, 0.28],
  ];
  for (const [ax, az] of arms) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.36), armMat);
    arm.position.set(ax * 0.5, 0.06, az * 0.5);
    arm.lookAt(ax, 0.06, az);
    g.add(arm);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 8), accent);
    hub.position.set(ax, 0.1, az);
    g.add(hub);
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 12), rotorMat);
    rotor.position.set(ax, 0.14, az);
    rotor.name = "rotor";
    g.add(rotor);
  }
  return g;
}

export function createAmbientMesh(): THREE.Group {
  const g = createScoutMesh();
  g.scale.setScalar(0.72);
  return g;
}

export function createPlayerDrone(scene: THREE.Scene): PlayerDrone {
  const group = createScoutMesh();
  group.visible = false;
  scene.add(group);
  return {
    group,
    x: 0,
    y: 8,
    z: 0,
    yaw: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    active: false,
    signal: 1,
  };
}

export function deployDrone(
  d: PlayerDrone,
  x: number,
  z: number,
  yaw: number,
) {
  d.active = true;
  d.x = x;
  d.z = z;
  d.y = 6.5;
  d.yaw = yaw;
  d.vx = 0;
  d.vy = 0;
  d.vz = 0;
  d.signal = 1;
  d.group.visible = true;
}

export function recallDrone(d: PlayerDrone) {
  d.active = false;
  d.group.visible = false;
  d.signal = 1;
}

export function updatePlayerDrone(
  d: PlayerDrone,
  dt: number,
  input: InputState,
  px: number,
  pz: number,
  range = DRONE_RANGE,
): "ok" | "lost" {
  if (!d.active) return "ok";
  d.yaw += input.steer * 1.9 * dt;
  const fx = -Math.sin(d.yaw);
  const fz = -Math.cos(d.yaw);
  const spd = 16;
  d.vx = fx * input.throttle * spd;
  d.vz = fz * input.throttle * spd;
  let climb = 0;
  if (input.jump) climb += 9;
  if (input.sprint) climb -= 9;
  d.vy = climb;
  d.x += d.vx * dt;
  d.z += d.vz * dt;
  d.y += d.vy * dt;
  d.y = THREE.MathUtils.clamp(d.y, 2.2, 46);
  d.x = THREE.MathUtils.clamp(d.x, -230, 230);
  d.z = THREE.MathUtils.clamp(d.z, -230, 230);

  const dist = Math.hypot(d.x - px, d.z - pz);
  const maxR = range > 0 ? range : DRONE_RANGE;
  d.signal = THREE.MathUtils.clamp(1 - dist / maxR, 0, 1);
  if (d.signal <= 0.02) {
    recallDrone(d);
    return "lost";
  }

  d.group.position.set(d.x, d.y, d.z);
  _look.set(d.x + fx, d.y, d.z + fz);
  d.group.lookAt(_look);
  const spin = dt * 28;
  d.group.traverse((o) => {
    if (o.name === "rotor") o.rotation.y += spin;
  });
  return "ok";
}

export function createAmbientDrones(scene: THREE.Scene): AmbientDrone[] {
  const specs = [
    { cx: 8, cz: -42, r: 22, y: 28, spd: 0.22 },
    { cx: 42, cz: -24, r: 16, y: 18, spd: 0.18 },
    { cx: 150, cz: 42, r: 20, y: 14, spd: 0.16 },
    { cx: -126, cz: -126, r: 18, y: 16, spd: 0.14 },
  ];
  return specs.map((s, i) => {
    const group = createAmbientMesh();
    scene.add(group);
    return { group, ...s, t: i * 1.7 };
  });
}

export function updateAmbientDrones(list: AmbientDrone[], dt: number) {
  for (const d of list) {
    d.t += dt * d.spd;
    const x = d.cx + Math.sin(d.t) * d.r;
    const z = d.cz + Math.cos(d.t) * d.r;
    const y = d.y + Math.sin(d.t * 2.1) * 1.4;
    d.group.position.set(x, y, z);
    const fx = Math.cos(d.t) * d.r;
    const fz = -Math.sin(d.t) * d.r;
    d.group.lookAt(x + fx, y, z + fz);
    d.group.traverse((o) => {
      if (o.name === "rotor") o.rotation.y += dt * 22;
    });
  }
}
