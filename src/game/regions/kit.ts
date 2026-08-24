import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Aabb, Landmark, VehicleType } from "../types";
import type { Climate, RegionId } from "./catalog";
import type { ParkedSpec, RampSpec, WorldData } from "../world";

export type Batch = { mat: THREE.MeshLambertMaterial; geos: THREE.BufferGeometry[] };

export class RNG {
  s: number;
  constructor(seed: number) {
    this.s = seed >>> 0 || 1;
  }
  next() {
    this.s = (Math.imul(1664525, this.s) + 1013904223) >>> 0;
    return this.s / 4294967296;
  }
  range(a: number, b: number) {
    return a + (b - a) * this.next();
  }
  int(a: number, b: number) {
    return Math.floor(this.range(a, b + 1));
  }
}

export function makeMats(pal: Record<string, number>) {
  const out: Record<string, THREE.MeshLambertMaterial> = {};
  for (const [k, c] of Object.entries(pal)) {
    out[k] = new THREE.MeshLambertMaterial({ color: c });
  }
  return out;
}

export function pushBox(
  batches: Map<string, Batch>,
  mats: Record<string, THREE.MeshLambertMaterial>,
  key: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y + h / 2, z);
  let b = batches.get(key);
  if (!b) {
    b = { mat: mats[key] ?? mats.concrete, geos: [] };
    batches.set(key, b);
  }
  b.geos.push(g);
}

export function pushCone(
  batches: Map<string, Batch>,
  mats: Record<string, THREE.MeshLambertMaterial>,
  key: string,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  seg = 6,
) {
  const g = new THREE.ConeGeometry(r, h, seg);
  g.translate(x, y + h / 2, z);
  let b = batches.get(key);
  if (!b) {
    b = { mat: mats[key] ?? mats.concrete, geos: [] };
    batches.set(key, b);
  }
  b.geos.push(g);
}

export function addCollider(
  colliders: Aabb[],
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  y = 0,
) {
  colliders.push({
    minX: x - w / 2,
    maxX: x + w / 2,
    minY: y,
    maxY: y + h,
    minZ: z - d / 2,
    maxZ: z + d / 2,
  });
}

export function flushBatches(parent: THREE.Object3D, batches: Map<string, Batch>) {
  for (const b of batches.values()) {
    if (!b.geos.length) continue;
    const merged = mergeGeometries(b.geos, false);
    for (const g of b.geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    parent.add(mesh);
  }
}

export function makeSign(text: string, bg: string, fg: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = fg;
  ctx.font = "700 52px Teko, Barlow Condensed, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: new THREE.Color(fg),
    emissiveIntensity: 0.7,
    toneMapped: false,
  });
}

export type WorldCtx = {
  root: THREE.Group;
  scene: THREE.Scene;
  batches: Map<string, Batch>;
  mats: Record<string, THREE.MeshLambertMaterial>;
  colliders: Aabb[];
  landmarks: Record<string, Landmark>;
  parked: ParkedSpec[];
  streetLights: { x: number; y: number; z: number }[];
  ramps: RampSpec[];
  neonMats: THREE.MeshStandardMaterial[];
  windowData: { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }[];
  trees: { x: number; z: number; s: number }[];
  rng: RNG;
};

export function makeCtx(scene: THREE.Scene, seed: number, mats: Record<string, THREE.MeshLambertMaterial>): WorldCtx {
  const root = new THREE.Group();
  root.name = "region-root";
  scene.add(root);
  return {
    root,
    scene,
    batches: new Map(),
    mats,
    colliders: [],
    landmarks: {},
    parked: [],
    streetLights: [],
    ramps: [],
    neonMats: [],
    windowData: [],
    trees: [],
    rng: new RNG(seed),
  };
}

export function box(
  ctx: WorldCtx,
  key: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  pushBox(ctx.batches, ctx.mats, key, x, y, z, w, h, d);
}

export function building(
  ctx: WorldCtx,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  key: string,
  opts?: { windows?: boolean },
) {
  box(ctx, key, x, 0, z, w, h, d);
  addCollider(ctx.colliders, x, z, w, d, h);
  if (opts?.windows !== false && h > 5) {
    windowsOn(ctx, x, z, w, d, h, Math.max(2, Math.round(h / 3.2)));
  }
}

function windowsOn(
  ctx: WorldCtx,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  floors: number,
) {
  const colsW = Math.max(2, Math.floor(w / 3.4));
  const colsD = Math.max(2, Math.floor(d / 3.4));
  for (let f = 1; f < floors; f++) {
    const y = 1.4 + f * (h / floors);
    for (let i = 0; i < colsW; i++) {
      const u = (i + 0.5) / colsW - 0.5;
      ctx.windowData.push({
        x: x + u * (w - 1.2),
        y,
        z: z + d / 2 + 0.06,
        sx: 0.7,
        sy: 1.0,
        sz: 0.08,
        ry: 0,
      });
      ctx.windowData.push({
        x: x + u * (w - 1.2),
        y,
        z: z - d / 2 - 0.06,
        sx: 0.7,
        sy: 1.0,
        sz: 0.08,
        ry: 0,
      });
    }
    for (let i = 0; i < colsD; i++) {
      const u = (i + 0.5) / colsD - 0.5;
      ctx.windowData.push({
        x: x + w / 2 + 0.06,
        y,
        z: z + u * (d - 1.2),
        sx: 0.08,
        sy: 1.0,
        sz: 0.7,
        ry: 0,
      });
      ctx.windowData.push({
        x: x - w / 2 - 0.06,
        y,
        z: z + u * (d - 1.2),
        sx: 0.08,
        sy: 1.0,
        sz: 0.7,
        ry: 0,
      });
    }
  }
}

export function lamp(ctx: WorldCtx, x: number, z: number) {
  box(ctx, "metal", x, 0, z, 0.22, 5.6, 0.22);
  ctx.streetLights.push({ x, y: 5.5, z });
}

export function signBoard(ctx: WorldCtx, text: string, x: number, y: number, z: number, yaw: number, bg: string, fg: string) {
  const mat = makeSign(text, bg, fg);
  ctx.neonMats.push(mat);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.45, 0.12), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  ctx.root.add(mesh);
}

export function gridRoads(ctx: WorldCtx, xs: number[], zs: number[], w: number, asphalt = "asphalt", line = "line", walk = "sidewalk") {
  for (const x of xs) {
    box(ctx, asphalt, x, 0.02, 0, w, 0.08, 360);
    for (let z = -180; z <= 180; z += 8) box(ctx, line, x, 0.08, z, 0.18, 0.02, 3.2);
    box(ctx, walk, x - w / 2 - 2.2, 0.06, 0, 4.4, 0.1, 360);
    box(ctx, walk, x + w / 2 + 2.2, 0.06, 0, 4.4, 0.1, 360);
  }
  for (const z of zs) {
    box(ctx, asphalt, 0, 0.02, z, 360, 0.08, w);
    for (let x = -180; x <= 180; x += 8) box(ctx, line, x, 0.08, z, 3.2, 0.02, 0.18);
    box(ctx, walk, 0, 0.06, z - w / 2 - 2.2, 360, 0.1, 4.4);
    box(ctx, walk, 0, 0.06, z + w / 2 + 2.2, 360, 0.1, 4.4);
  }
}

export function placeAirport(ctx: WorldCtx, x: number, z: number, name: string, fg: string) {
  box(ctx, "asphalt", x, 0.04, z, 72, 0.1, 28);
  for (let i = -4; i <= 4; i++) box(ctx, "line", x + i * 7, 0.12, z, 3.2, 0.02, 0.22);
  building(ctx, x - 22, z + 2, 18, 14, 7, "slate", { windows: true });
  building(ctx, x + 18, z + 4, 10, 8, 4, "metal", { windows: false });
  box(ctx, "metal", x + 8, 1.2, z - 6, 16, 1.4, 3.2);
  box(ctx, "metal", x + 18, 1.6, z - 6, 6, 1.1, 2.4);
  signBoard(ctx, name, x - 22, 8.2, z + 9.2, 0, "#111820", fg);
  ctx.landmarks.airport = { id: "airport", name, x, z };
  ctx.parked.push(
    { x: x + 8, z: z + 8, yaw: Math.PI / 2, type: "sedan", color: 0xc5c8ce },
    { x: x + 14, z: z + 8, yaw: Math.PI / 2, type: "suv", color: 0x3a4450 },
  );
  lamp(ctx, x - 30, z);
  lamp(ctx, x + 30, z);
}

export function skyRig(scene: THREE.Scene, climate: Climate) {
  const fog = new THREE.Fog(climate.fog, climate.fogNear, climate.fogFar);
  scene.fog = fog;
  scene.background = new THREE.Color(climate.fog);
  const hemi = new THREE.HemisphereLight(climate.hemiSky, climate.hemiGround, 0.7);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(climate.sunColor, climate.sunInt);
  sun.position.set(60, 80, 30);
  sun.castShadow = false;
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0xffffff, climate.ambient));
  const skyUniforms = {
    topColor: { value: new THREE.Color(climate.skyTop) },
    bottomColor: { value: new THREE.Color(climate.skyBot) },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(420, 16, 12),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: `varying vec3 vW; void main(){ vec4 p = modelMatrix * vec4(position,1.0); vW = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
      fragmentShader: `varying vec3 vW; uniform vec3 topColor; uniform vec3 bottomColor; void main(){ float h = normalize(vW).y; float f = pow(max(h + 0.12, 0.0), 0.65); gl_FragColor = vec4(mix(bottomColor, topColor, f), 1.0); }`,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  scene.add(sky);
  return { fog, hemi, sun, sky, skyUniforms };
}

export function finishWorld(
  ctx: WorldCtx,
  climate: Climate,
  region: RegionId,
  extras: {
    spawn: { x: number; y: number; z: number; yaw: number };
    starterCar: ParkedSpec;
    districtAt: (x: number, z: number) => string;
    water?: THREE.Mesh;
    iceZones?: { minX: number; maxX: number; minZ: number; maxZ: number }[];
    courtLights?: THREE.MeshStandardMaterial[];
  },
): WorldData {
  const { fog, hemi, sun, sky, skyUniforms } = skyRig(ctx.scene, climate);
  addCollider(ctx.colliders, 0, -240, 600, 8, 20);
  addCollider(ctx.colliders, 0, 240, 600, 8, 20);
  addCollider(ctx.colliders, -240, 0, 8, 600, 20);
  addCollider(ctx.colliders, 240, 0, 8, 600, 20);
  flushBatches(ctx.root, ctx.batches);

  const dummy = new THREE.Object3D();
  const winGeo = new THREE.BoxGeometry(1, 1, 1);
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xffe6b0,
    emissive: 0xffc878,
    emissiveIntensity: 0.15,
    toneMapped: false,
  });
  const cap = Math.min(ctx.windowData.length, 480);
  const windowMesh = new THREE.InstancedMesh(winGeo, winMat, Math.max(1, cap));
  for (let i = 0; i < cap; i++) {
    const w = ctx.windowData[i]!;
    dummy.position.set(w.x, w.y, w.z);
    dummy.scale.set(w.sx, w.sy, w.sz);
    dummy.rotation.set(0, w.ry, 0);
    dummy.updateMatrix();
    windowMesh.setMatrixAt(i, dummy.matrix);
  }
  windowMesh.instanceMatrix.needsUpdate = true;
  windowMesh.frustumCulled = false;
  ctx.root.add(windowMesh);

  const n = Math.max(1, ctx.trees.length);
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 5.6, 6);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x3a2a1c });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, n);
  const crownGeo = new THREE.ConeGeometry(1.8, 4.4, 6);
  const crownMat = new THREE.MeshLambertMaterial({ color: climate.snow ? 0x2a4a3a : 0x2f7a4a });
  const palmCrowns = new THREE.InstancedMesh(crownGeo, crownMat, n);
  for (let i = 0; i < ctx.trees.length; i++) {
    const p = ctx.trees[i]!;
    dummy.position.set(p.x, 2.8, p.z);
    dummy.scale.set(p.s, p.s, p.s);
    dummy.rotation.set(0, ctx.rng.range(0, Math.PI), 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p.x, 5.6 * p.s, p.z);
    dummy.scale.set(p.s, p.s, p.s);
    dummy.updateMatrix();
    palmCrowns.setMatrixAt(i, dummy.matrix);
  }
  trunks.instanceMatrix.needsUpdate = true;
  palmCrowns.instanceMatrix.needsUpdate = true;
  ctx.root.add(trunks, palmCrowns);

  const lampGeo = new THREE.SphereGeometry(0.28, 8, 6);
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffe6b0,
    emissive: 0xffd080,
    emissiveIntensity: 0.2,
    toneMapped: false,
  });
  const lampHeads = new THREE.InstancedMesh(lampGeo, lampMat, Math.max(1, ctx.streetLights.length));
  for (let i = 0; i < ctx.streetLights.length; i++) {
    const p = ctx.streetLights[i]!;
    dummy.position.set(p.x, p.y, p.z);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    lampHeads.setMatrixAt(i, dummy.matrix);
  }
  lampHeads.instanceMatrix.needsUpdate = true;
  ctx.root.add(lampHeads);

  const water =
    extras.water ??
    new THREE.Mesh(
      new THREE.PlaneGeometry(4, 4),
      new THREE.MeshPhongMaterial({ color: 0x17808c, transparent: true, opacity: 0.01 }),
    );
  water.visible = !!extras.water;
  if (extras.water) ctx.root.add(water);

  ctx.landmarks.spawn = {
    id: "spawn",
    name: extras.spawn ? "Home" : "Spawn",
    x: extras.spawn.x,
    z: extras.spawn.z,
  };

  return {
    colliders: ctx.colliders,
    landmarks: ctx.landmarks,
    spawn: extras.spawn,
    starterCar: extras.starterCar,
    parked: ctx.parked,
    streetLights: ctx.streetLights,
    neonMats: ctx.neonMats,
    windowMesh,
    palmCrowns,
    lampHeads,
    sun,
    hemi,
    sky,
    skyUniforms,
    water,
    fog,
    ramps: ctx.ramps,
    courtLights: extras.courtLights ?? [],
    region,
    root: ctx.root,
    climate,
    districtAt: extras.districtAt,
    airport: ctx.landmarks.airport
      ? { x: ctx.landmarks.airport.x, z: ctx.landmarks.airport.z, yaw: 0 }
      : { x: -84, z: -210, yaw: 0 },
    iceZones: extras.iceZones ?? [],
  };
}

export function disposeObject(obj: THREE.Object3D) {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry?.dispose();
    }
    const p = o as THREE.Points;
    if (p.isPoints) p.geometry?.dispose();
  });
}

export const SHARED_LANDMARK_SLOTS = {
  apartment: { x: -96, z: 48 },
  police: { x: 42, z: 58 },
  garage: { x: 20, z: 8 },
  downtown: { x: 8, z: -42 },
  shops: { x: 42, z: -24 },
  tech: { x: 82, z: -18 },
  supply: { x: 104, z: -68 },
  warehouse: { x: -126, z: -146 },
  gas: { x: -126, z: -28 },
  hotel: { x: 112, z: -42 },
  market: { x: 162, z: 50 },
  airport: { x: -84, z: -210 },
};

export type { VehicleType };
