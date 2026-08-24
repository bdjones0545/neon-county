import * as THREE from "three";
import type { VehicleType } from "./types";

const box = new THREE.BoxGeometry(1, 1, 1);
const sphere = new THREE.SphereGeometry(0.5, 10, 8);
const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);

export const sharedMats = {
  rubber: new THREE.MeshLambertMaterial({ color: 0x141414 }),
  chrome: new THREE.MeshPhongMaterial({ color: 0xc5ccd4, shininess: 90 }),
  glass: new THREE.MeshLambertMaterial({
    color: 0x6e8a96,
    transparent: true,
    opacity: 0.52,
  }),
  darkGlass: new THREE.MeshLambertMaterial({
    color: 0x1c2830,
    transparent: true,
    opacity: 0.72,
  }),
  head: new THREE.MeshStandardMaterial({
    color: 0xfff4d2,
    emissive: 0xfff0c0,
    emissiveIntensity: 0,
  }),
  tail: new THREE.MeshStandardMaterial({
    color: 0xff2a2a,
    emissive: 0xff0000,
    emissiveIntensity: 0.35,
  }),
  lightbarR: new THREE.MeshStandardMaterial({
    color: 0xff3355,
    emissive: 0xff1040,
    emissiveIntensity: 1.4,
  }),
  lightbarB: new THREE.MeshStandardMaterial({
    color: 0x3399ff,
    emissive: 0x2080ff,
    emissiveIntensity: 1.4,
  }),
  skin: new THREE.MeshLambertMaterial({ color: 0xc68642 }),
  jacket: new THREE.MeshLambertMaterial({ color: 0x1aa89a }),
  pants: new THREE.MeshLambertMaterial({ color: 0x1b2430 }),
  hair: new THREE.MeshLambertMaterial({ color: 0x1a1210 }),
  shoes: new THREE.MeshLambertMaterial({ color: 0xe7e7e7 }),
  pedA: new THREE.MeshLambertMaterial({ color: 0xd4a574 }),
  pedB: new THREE.MeshLambertMaterial({ color: 0x3d6b8a }),
  pedC: new THREE.MeshLambertMaterial({ color: 0xb85c4a }),
  pedD: new THREE.MeshLambertMaterial({ color: 0x2f4a3c }),
  hotGlow: new THREE.MeshStandardMaterial({
    color: 0x3ee0d0,
    emissive: 0x3ee0d0,
    emissiveIntensity: 1.1,
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
    toneMapped: false,
  }),
  token: new THREE.MeshStandardMaterial({
    color: 0x7dffb3,
    emissive: 0x3ee0d0,
    emissiveIntensity: 1.2,
    toneMapped: false,
  }),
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
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

const VEHICLE_NAMES: Record<VehicleType, string> = {
  sports: "Solara GT",
  sedan: "Harbor Lane",
  pickup: "Ridgeback",
  suv: "Coastline XL",
  motorcycle: "Night Runner",
  police: "County Interceptor",
};

export function vehicleStats(type: VehicleType) {
  switch (type) {
    case "sports":
      return { max: 46, accel: 48, turn: 2.52, grip: 6.1, brake: 60, mass: 0.92, radius: 2.05, speedSteer: 0.64, rev: 16 };
    case "sedan":
      return { max: 32, accel: 22, turn: 2.02, grip: 8.9, brake: 38, mass: 1.12, radius: 2.2, speedSteer: 0.38, rev: 13 };
    case "pickup":
      return { max: 26, accel: 15, turn: 1.46, grip: 7.5, brake: 32, mass: 1.62, radius: 2.45, speedSteer: 0.2, rev: 10 };
    case "suv":
      return { max: 30, accel: 19, turn: 1.7, grip: 8.35, brake: 36, mass: 1.4, radius: 2.4, speedSteer: 0.28, rev: 12 };
    case "motorcycle":
      return { max: 44, accel: 44, turn: 3.2, grip: 4.5, brake: 52, mass: 0.44, radius: 1.18, speedSteer: 0.5, rev: 18 };
    case "police":
      return { max: 40, accel: 28, turn: 2.16, grip: 8.7, brake: 46, mass: 1.18, radius: 2.18, speedSteer: 0.36, rev: 14 };
  }
}

export type VehicleVisual = {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  bodyMat: THREE.MeshPhongMaterial;
  headlights: THREE.Object3D[];
  lightbar: THREE.Group | null;
  glow: THREE.Mesh;
  name: string;
};

export function createVehicleMesh(type: VehicleType, color: number): VehicleVisual {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshPhongMaterial({
    color,
    shininess: type === "sports" || type === "motorcycle" ? 110 : 55,
    specular: 0x666888,
  });
  const wheels: THREE.Object3D[] = [];
  const headlights: THREE.Object3D[] = [];
  let lightbar: THREE.Group | null = null;
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const addWheel = (x: number, y: number, z: number, scale = 1) => {
    const w = new THREE.Mesh(wheelGeo, sharedMats.rubber);
    w.position.set(x, y, z);
    w.scale.set(scale, scale, scale);
    w.castShadow = true;
    group.add(w);
    wheels.push(w);
  };
  if (type === "motorcycle") {
    const tank = mesh(box, bodyMat, 0, 0.72, 0.05, 0.55, 0.28, 1.55);
    const seat = mesh(box, sharedMats.rubber, 0, 0.78, 0.55, 0.42, 0.16, 0.7);
    const fork = mesh(box, sharedMats.chrome, 0, 0.7, -0.7, 0.12, 0.55, 0.12);
    group.add(tank, seat, fork);
    addWheel(0, 0.34, -0.78, 0.85);
    addWheel(0, 0.34, 0.78, 0.95);
    const hl = mesh(sphere, sharedMats.head, 0, 0.78, -0.95, 0.28, 0.28, 0.2);
    group.add(hl);
    headlights.push(hl);
  } else {
    const isSports = type === "sports";
    const isPickup = type === "pickup";
    const isSuv = type === "suv";
    const len = isSports ? 4.3 : isPickup ? 4.8 : isSuv ? 4.5 : 4.4;
    const wid = isSports ? 1.85 : isSuv ? 2.05 : 1.9;
    const ride = isSports ? 0.38 : isSuv ? 0.55 : 0.48;
    const bodyH = isSports ? 0.52 : isSuv ? 0.78 : isPickup ? 0.62 : 0.6;
    const cabinH = isSports ? 0.42 : isSuv ? 0.7 : 0.52;
    const cabinZ = isSports ? 0.15 : isPickup ? -0.45 : 0.05;
    const cabinLen = isSports ? 1.7 : isPickup ? 1.55 : 1.9;
    const body = mesh(box, bodyMat, 0, ride + bodyH / 2, 0, len, bodyH, wid);
    const cabin = mesh(box, sharedMats.darkGlass, 0, ride + bodyH + cabinH / 2, cabinZ, cabinLen, cabinH, wid * 0.88);
    group.add(body, cabin);
    if (isSports) group.add(mesh(box, bodyMat, 0, ride + bodyH + 0.08, 1.7, 1.4, 0.12, 0.18));
    if (isPickup) group.add(mesh(box, sharedMats.chrome, 0, ride + bodyH * 0.7, 1.15, 2.1, bodyH * 0.15, wid * 0.82));
    const hlL = mesh(box, sharedMats.head, -wid * 0.32, ride + bodyH * 0.45, -len / 2 + 0.05, 0.35, 0.16, 0.08);
    const hlR = mesh(box, sharedMats.head, wid * 0.32, ride + bodyH * 0.45, -len / 2 + 0.05, 0.35, 0.16, 0.08);
    const tlL = mesh(box, sharedMats.tail, -wid * 0.32, ride + bodyH * 0.45, len / 2 - 0.05, 0.3, 0.14, 0.08);
    const tlR = mesh(box, sharedMats.tail, wid * 0.32, ride + bodyH * 0.45, len / 2 - 0.05, 0.3, 0.14, 0.08);
    group.add(hlL, hlR, tlL, tlR);
    headlights.push(hlL, hlR);
    const wx = wid / 2 - 0.05;
    const wz = len * 0.32;
    addWheel(-wx, 0.34, -wz);
    addWheel(wx, 0.34, -wz);
    addWheel(-wx, 0.34, wz);
    addWheel(wx, 0.34, wz);
    if (type === "police") {
      lightbar = new THREE.Group();
      lightbar.position.set(0, ride + bodyH + cabinH + 0.08, cabinZ);
      lightbar.add(mesh(box, sharedMats.lightbarR, -0.28, 0, 0, 0.45, 0.14, 0.55));
      lightbar.add(mesh(box, sharedMats.lightbarB, 0.28, 0, 0, 0.45, 0.14, 0.55));
      group.add(lightbar);
    }
  }
  const glow = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.15, 24), sharedMats.hotGlow);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.06;
  glow.visible = false;
  group.add(glow);
  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
  });
  return { group, wheels, bodyMat, headlights, lightbar, glow, name: VEHICLE_NAMES[type] };
}

export type PlayerVisual = {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
};

export function createPlayerMesh(): PlayerVisual {
  const group = new THREE.Group();
  const torso = mesh(box, sharedMats.jacket, 0, 1.15, 0, 0.62, 0.7, 0.38);
  const hips = mesh(box, sharedMats.pants, 0, 0.78, 0, 0.55, 0.22, 0.32);
  const head = mesh(sphere, sharedMats.skin, 0, 1.68, 0.02, 0.42, 0.46, 0.4);
  const hair = mesh(sphere, sharedMats.hair, 0, 1.78, -0.02, 0.44, 0.28, 0.42);
  const leftLeg = mesh(box, sharedMats.pants, -0.16, 0.4, 0, 0.2, 0.55, 0.24);
  const rightLeg = mesh(box, sharedMats.pants, 0.16, 0.4, 0, 0.2, 0.55, 0.24);
  const shoeL = mesh(box, sharedMats.shoes, -0.16, 0.1, 0.06, 0.22, 0.1, 0.34);
  const shoeR = mesh(box, sharedMats.shoes, 0.16, 0.1, 0.06, 0.22, 0.1, 0.34);
  const leftArm = mesh(box, sharedMats.jacket, -0.42, 1.12, 0, 0.16, 0.55, 0.16);
  const rightArm = mesh(box, sharedMats.jacket, 0.42, 1.12, 0, 0.16, 0.55, 0.16);
  group.add(torso, hips, head, hair, leftLeg, rightLeg, shoeL, shoeR, leftArm, rightArm);
  return { group, leftLeg, rightLeg, leftArm, rightArm };
}

export function createPedMesh(seed: number, accent = false): THREE.Group {
  const group = new THREE.Group();
  const tops = [sharedMats.pedB, sharedMats.pedC, sharedMats.pedD, sharedMats.jacket];
  const top = accent
    ? new THREE.MeshLambertMaterial({ color: 0x3ee0d0 })
    : tops[seed % tops.length]!;
  const skin = seed % 3 === 0 ? new THREE.MeshLambertMaterial({ color: 0x8d5524 }) : sharedMats.skin;
  group.add(mesh(box, top, 0, 1.05, 0, 0.5, 0.55, 0.32));
  group.add(mesh(box, sharedMats.pants, 0, 0.55, 0, 0.46, 0.5, 0.28));
  group.add(mesh(sphere, skin, 0, 1.48, 0, 0.36, 0.4, 0.36));
  return group;
}

export function createLootMesh(cash: boolean): THREE.Group {
  const g = new THREE.Group();
  if (cash) {
    const mat = new THREE.MeshLambertMaterial({ color: 0x7dffb3 });
    g.add(mesh(box, mat, 0, 0.12, 0, 0.55, 0.1, 0.32));
    g.add(mesh(box, sharedMats.chrome, 0, 0.2, 0, 0.42, 0.04, 0.22));
  } else {
    const mat = new THREE.MeshLambertMaterial({ color: 0xc4a574 });
    g.add(mesh(box, mat, 0, 0.16, 0, 0.42, 0.28, 0.42));
  }
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.52, 14),
    new THREE.MeshStandardMaterial({
      color: cash ? 0x7dffb3 : 0xffd24a,
      emissive: cash ? 0x7dffb3 : 0xffd24a,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  g.add(ring);
  return g;
}

export function createCrateMesh(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: 0x8a6236 });
  g.add(mesh(box, wood, 0, 0.35, 0, 0.7, 0.7, 0.7));
  g.add(mesh(box, sharedMats.chrome, 0, 0.72, 0, 0.74, 0.06, 0.74));
  return g;
}

export function createMarkerMesh(color: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.85,
    transparent: true,
    opacity: 0.92,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.6,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  const cylm = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.4, 10), mat);
  cylm.position.y = 1.4;
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.85, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(cylm, ring);
  return g;
}

export function createTokenMesh(): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.OctahedronGeometry(0.32, 0);
  g.add(new THREE.Mesh(geo, sharedMats.token));
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.55, 16),
    new THREE.MeshStandardMaterial({
      color: 0x3ee0d0,
      emissive: 0x3ee0d0,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  g.add(ring);
  return g;
}

export function createPadMesh(color: number, inner = 3.2, outer = 4.4): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 32), mat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  return ring;
}

const weaponMat = {
  wood: new THREE.MeshLambertMaterial({ color: 0x6b4a2a }),
  dark: new THREE.MeshLambertMaterial({ color: 0x1a222c }),
  accent: new THREE.MeshStandardMaterial({
    color: 0x3ee0d0,
    emissive: 0x3ee0d0,
    emissiveIntensity: 0.55,
  }),
  metal: new THREE.MeshPhongMaterial({ color: 0x8a949e, shininess: 70 }),
  rose: new THREE.MeshLambertMaterial({ color: 0xff5a6a }),
};

export type WeaponVisual = {
  group: THREE.Group;
  set: (kind: "hide" | "melee" | "compact" | "primary" | "special") => void;
};

export function createWeaponMesh(): WeaponVisual {
  const group = new THREE.Group();
  const melee = new THREE.Group();
  melee.add(mesh(box, weaponMat.wood, 0, -0.35, 0.12, 0.08, 0.85, 0.08));
  melee.add(mesh(box, weaponMat.metal, 0, -0.78, 0.12, 0.14, 0.12, 0.22));
  const compact = new THREE.Group();
  compact.add(mesh(box, weaponMat.dark, 0.02, -0.22, 0.22, 0.1, 0.18, 0.34));
  compact.add(mesh(box, weaponMat.accent, 0.02, -0.16, 0.42, 0.06, 0.08, 0.12));
  const primary = new THREE.Group();
  primary.add(mesh(box, weaponMat.dark, 0.04, -0.18, 0.34, 0.1, 0.16, 0.7));
  primary.add(mesh(box, weaponMat.accent, 0.04, -0.1, 0.72, 0.06, 0.08, 0.16));
  primary.add(mesh(box, weaponMat.metal, 0.04, -0.32, 0.12, 0.08, 0.22, 0.12));
  const special = new THREE.Group();
  special.add(mesh(cyl, weaponMat.rose, 0.02, -0.28, 0.22, 0.14, 0.28, 0.14));
  special.add(mesh(box, weaponMat.accent, 0.02, -0.28, 0.38, 0.1, 0.1, 0.16));
  melee.visible = compact.visible = primary.visible = special.visible = false;
  group.add(melee, compact, primary, special);
  group.position.set(0.08, -0.08, 0.05);
  return {
    group,
    set(kind) {
      melee.visible = kind === "melee";
      compact.visible = kind === "compact";
      primary.visible = kind === "primary";
      special.visible = kind === "special";
      group.visible = kind !== "hide";
    },
  };
}

export function createBoltMesh(color = 0xffd24a) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 1.4,
    toneMapped: false,
  });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.42), mat);
  m.visible = false;
  return m;
}

export function createDummyMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xff8ad4,
    emissive: 0xff4d88,
    emissiveIntensity: 0.45,
  });
  g.add(mesh(cyl, mat, 0, 0.9, 0, 0.45, 1.6, 0.45));
  g.add(mesh(box, weaponMat.dark, 0, 1.8, 0, 0.55, 0.12, 0.12));
  return g;
}

export function createKitMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x7dffb3,
    emissive: 0x3ee0d0,
    emissiveIntensity: 0.7,
  });
  g.add(mesh(box, mat, 0, 0.22, 0, 0.42, 0.18, 0.42));
  g.add(mesh(box, weaponMat.dark, 0, 0.32, 0, 0.28, 0.08, 0.08));
  g.add(mesh(box, weaponMat.dark, 0, 0.32, 0, 0.08, 0.08, 0.28));
  return g;
}

export function createConeMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0xff6b4a });
  const c = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 8), mat);
  c.position.y = 0.35;
  g.add(c);
  g.add(mesh(box, weaponMat.dark, 0, 0.04, 0, 0.38, 0.06, 0.38));
  return g;
}

export function createHostileMesh(kind: "thug" | "security") {
  const g = createPedMesh(kind === "security" ? 2 : 6, kind === "security");
  if (kind === "thug") {
    const jacket = new THREE.MeshLambertMaterial({ color: 0x4a2030 });
    const child = g.children[0] as THREE.Mesh | undefined;
    if (child) child.material = jacket;
  }
  return g;
}
