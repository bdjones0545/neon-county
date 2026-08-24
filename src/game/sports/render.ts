import * as THREE from "three";
import type { SportId } from "./types";

const box = new THREE.BoxGeometry(1, 1, 1);
const sphere = new THREE.SphereGeometry(0.5, 8, 6);
const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);

const SKIN = [
  0xc68642, 0x8d5524, 0xe0ac69, 0x5c3317, 0xd4a574, 0x2d1b12,
];

export type AthleteVisual = {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  stick: THREE.Mesh | null;
};

function mesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
}

const jerseyCache = new Map<number, THREE.MeshLambertMaterial>();
function jersey(color: number) {
  let m = jerseyCache.get(color);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color });
    jerseyCache.set(color, m);
  }
  return m;
}

export function createAthleteVisual(
  team: 0 | 1,
  seed: number,
  sport: SportId,
  player: boolean,
): AthleteVisual {
  const group = new THREE.Group();
  const home = player ? 0x1aa89a : 0x2a8a7e;
  const away = sport === "hockey" ? 0x3d5c8a : 0xe24b4b;
  const top = jersey(team === 0 ? home : away);
  const pants = jersey(team === 0 ? 0x1b2430 : 0x241820);
  const skin = jersey(SKIN[seed % SKIN.length]!);
  const hair = jersey(seed % 2 === 0 ? 0x1a1210 : 0x3a2a18);
  const shoes = jersey(0xe8eef4);

  group.add(mesh(box, top, 0, 1.12, 0, 0.52, 0.58, 0.34));
  group.add(mesh(box, pants, 0, 0.72, 0, 0.48, 0.22, 0.3));
  group.add(mesh(sphere, skin, 0, 1.58, 0.02, 0.38, 0.42, 0.36));
  group.add(mesh(sphere, hair, 0, 1.68, -0.02, 0.4, 0.24, 0.38));
  const leftLeg = mesh(box, pants, -0.14, 0.38, 0, 0.18, 0.5, 0.22);
  const rightLeg = mesh(box, pants, 0.14, 0.38, 0, 0.18, 0.5, 0.22);
  const shoeL = mesh(box, shoes, -0.14, 0.1, 0.05, 0.2, 0.1, 0.32);
  const shoeR = mesh(box, shoes, 0.14, 0.1, 0.05, 0.2, 0.1, 0.32);
  const leftArm = mesh(box, top, -0.38, 1.08, 0, 0.14, 0.5, 0.14);
  const rightArm = mesh(box, top, 0.38, 1.08, 0, 0.14, 0.5, 0.14);
  group.add(leftLeg, rightLeg, shoeL, shoeR, leftArm, rightArm);

  let stick: THREE.Mesh | null = null;
  if (sport === "hockey" || sport === "fieldhockey") {
    const col = sport === "hockey" ? 0x1a1c20 : 0xc4a070;
    stick = mesh(box, jersey(col), 0.42, 0.85, 0.35, 0.07, 1.15, 0.07);
    stick.rotation.x = 0.45;
    group.add(stick);
  }
  if (sport === "hockey") {
    const helm = mesh(sphere, jersey(team === 0 ? 0x0e3a38 : 0x2a2030), 0, 1.66, 0.02, 0.44, 0.28, 0.42);
    group.add(helm);
  }
  if (player) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 16),
      new THREE.MeshBasicMaterial({
        color: 0x3ee0d0,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    group.add(ring);
  }
  return { group, leftLeg, rightLeg, leftArm, rightArm, stick };
}

export function poseAthlete(vis: AthleteVisual, speed: number, t: number) {
  const swing = Math.sin(t * 10.5) * Math.min(0.55, speed * 0.12);
  vis.leftLeg.rotation.x = swing;
  vis.rightLeg.rotation.x = -swing;
  vis.leftArm.rotation.x = -swing * 0.8;
  vis.rightArm.rotation.x = swing * 0.8;
}

export function createBallMesh(sport: SportId): THREE.Mesh {
  if (sport === "hockey") {
    return new THREE.Mesh(cyl, new THREE.MeshLambertMaterial({ color: 0x1a1c20 }));
  }
  if (sport === "football") {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 8, 6),
      new THREE.MeshLambertMaterial({ color: 0x6b3a18 }),
    );
    m.scale.set(0.7, 0.7, 1.15);
    return m;
  }
  if (sport === "basketball") {
    return new THREE.Mesh(sphere, new THREE.MeshLambertMaterial({ color: 0xd45a2a }));
  }
  if (sport === "fieldhockey") {
    return new THREE.Mesh(sphere, new THREE.MeshLambertMaterial({ color: 0xe8eef4 }));
  }
  const m = new THREE.Mesh(sphere, new THREE.MeshLambertMaterial({ color: 0xf2f2f0 }));
  return m;
}

export function ballScale(sport: SportId) {
  if (sport === "hockey") return { x: 0.55, y: 0.18, z: 0.55 };
  if (sport === "fieldhockey") return { x: 0.28, y: 0.28, z: 0.28 };
  if (sport === "basketball") return { x: 0.48, y: 0.48, z: 0.48 };
  if (sport === "football") return { x: 0.55, y: 0.4, z: 0.72 };
  return { x: 0.44, y: 0.44, z: 0.44 };
}
