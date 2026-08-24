import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Climate, RegionId } from "./regions/catalog";
import { CLIMATE } from "./regions/catalog";
import type { Aabb, Landmark, VehicleType } from "./types";


import { buildSportsVenues } from "./sports/venues";

export const ROAD_XS = [-168, -84, 0, 84, 168];
export const ROAD_ZS = [-168, -84, 0, 84, 168];
export const ROAD_W = 16;
export const WORLD_EDGE = 236;

type Batch = { mat: THREE.MeshLambertMaterial; geos: THREE.BufferGeometry[] };

const PAL = {
  asphalt: 0x2b3038,
  sidewalk: 0xc4b9aa,
  sand: 0xe0c49a,
  grass: 0x3a6b4c,
  concrete: 0x8d8982,
  brick: 0xb45c4a,
  stucco: 0xe7d4c2,
  peach: 0xe0b39a,
  mint: 0x7fbfb0,
  glass: 0x4a6774,
  slate: 0x3a4450,
  white: 0xeeeae3,
  rust: 0x8a5a44,
  metal: 0x5c6168,
  wood: 0x6b4f36,
  line: 0xd4cfc0,
  terracotta: 0xc4744a,
  navy: 0x2a3a4c,
};

function mat(color: number) {
  return new THREE.MeshLambertMaterial({ color });
}

const MATS: Record<string, THREE.MeshLambertMaterial> = {
  asphalt: mat(PAL.asphalt),
  sidewalk: mat(PAL.sidewalk),
  sand: mat(PAL.sand),
  grass: mat(PAL.grass),
  concrete: mat(PAL.concrete),
  brick: mat(PAL.brick),
  stucco: mat(PAL.stucco),
  peach: mat(PAL.peach),
  mint: mat(PAL.mint),
  glass: mat(PAL.glass),
  slate: mat(PAL.slate),
  white: mat(PAL.white),
  rust: mat(PAL.rust),
  metal: mat(PAL.metal),
  wood: mat(PAL.wood),
  line: mat(PAL.line),
  terracotta: mat(PAL.terracotta),
  navy: mat(PAL.navy),
};

class RNG {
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

export type RampSpec = {
  id: string;
  x: number;
  z: number;
  yaw: number;
  length: number;
  width: number;
  height: number;
};

export type ParkedSpec = {
  x: number;
  z: number;
  yaw: number;
  type: VehicleType;
  color: number;
};

export type WorldData = {
  colliders: Aabb[];
  landmarks: Record<string, Landmark>;
  spawn: { x: number; y: number; z: number; yaw: number };
  starterCar: ParkedSpec;
  parked: ParkedSpec[];
  streetLights: { x: number; y: number; z: number }[];
  neonMats: THREE.MeshStandardMaterial[];
  windowMesh: THREE.InstancedMesh;
  palmCrowns: THREE.InstancedMesh;
  lampHeads: THREE.InstancedMesh;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  sky: THREE.Mesh;
  skyUniforms: {
    topColor: { value: THREE.Color };
    bottomColor: { value: THREE.Color };
  };
  water: THREE.Mesh;
  fog: THREE.Fog;
  ramps: RampSpec[];
  courtLights: THREE.MeshStandardMaterial[];
  region: RegionId;
  root: THREE.Group | null;
  climate: Climate;
  districtAt: (x: number, z: number) => string;
  airport: { x: number; z: number; yaw: number };
  iceZones: { minX: number; maxX: number; minZ: number; maxZ: number }[];
};


function pushBox(
  batches: Map<string, Batch>,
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
    b = { mat: MATS[key] ?? MATS.concrete, geos: [] };
    batches.set(key, b);
  }
  b.geos.push(g);
}

function addCollider(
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

function flushBatches(scene: THREE.Scene, batches: Map<string, Batch>) {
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
    scene.add(mesh);
  }
}

function makeSign(text: string, bg: string, fg: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = fg;
  ctx.font = "700 64px Teko, Barlow Condensed, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const matSign = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: new THREE.Color(fg),
    emissiveIntensity: 0.7,
    toneMapped: false,
  });
  return matSign;
}

export function buildWorld(scene: THREE.Scene): WorldData {
  const batches = new Map<string, Batch>();
  const colliders: Aabb[] = [];
  const landmarks: Record<string, Landmark> = {};
  const parked: ParkedSpec[] = [];
  const streetLights: { x: number; y: number; z: number }[] = [];
  const ramps: RampSpec[] = [];
  const neonMats: THREE.MeshStandardMaterial[] = [];
  const windowData: {
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    ry: number;
  }[] = [];
  const palms: { x: number; z: number; s: number }[] = [];
  const rng = new RNG(7741);

  const fog = new THREE.Fog(0xb8d4e8, 140, 420);
  scene.fog = fog;
  scene.background = new THREE.Color(0x8ec4e0);

  const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x3d2a1c, 0.7);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d0, 1.15);
  sun.position.set(60, 80, 30);
  sun.castShadow = false;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 280;
  sun.shadow.camera.left = -140;
  sun.shadow.camera.right = 140;
  sun.shadow.camera.top = 140;
  sun.shadow.camera.bottom = -140;
  sun.shadow.bias = -0.0008;
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0xffffff, 0.42));

  const skyUniforms = {
    topColor: { value: new THREE.Color(0x6cb4e8) },
    bottomColor: { value: new THREE.Color(0xd8ecf8) },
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

  pushBox(batches, "sand", 0, -0.12, 0, 520, 0.12, 520);
  pushBox(batches, "grass", -40, 0, 40, 360, 0.04, 360);

  for (const x of ROAD_XS) {
    pushBox(batches, "asphalt", x, 0.02, 0, ROAD_W, 0.08, 360);
    for (let z = -180; z <= 180; z += 8) {
      pushBox(batches, "line", x, 0.08, z, 0.18, 0.02, 3.2);
    }
    pushBox(batches, "sidewalk", x - ROAD_W / 2 - 2.2, 0.06, 0, 4.4, 0.1, 360);
    pushBox(batches, "sidewalk", x + ROAD_W / 2 + 2.2, 0.06, 0, 4.4, 0.1, 360);
  }
  for (const z of ROAD_ZS) {
    pushBox(batches, "asphalt", 0, 0.02, z, 360, 0.08, ROAD_W);
    for (let x = -180; x <= 180; x += 8) {
      pushBox(batches, "line", x, 0.08, z, 3.2, 0.02, 0.18);
    }
    pushBox(batches, "sidewalk", 0, 0.06, z - ROAD_W / 2 - 2.2, 360, 0.1, 4.4);
    pushBox(batches, "sidewalk", 0, 0.06, z + ROAD_W / 2 + 2.2, 360, 0.1, 4.4);
  }

  pushBox(batches, "asphalt", 0, 0.03, -204, 400, 0.1, 22);
  for (let x = -190; x <= 190; x += 10) {
    pushBox(batches, "line", x, 0.1, -204, 4, 0.02, 0.22);
  }
  pushBox(batches, "metal", 0, 0.4, -192, 400, 0.8, 0.4);
  pushBox(batches, "metal", 0, 0.4, -216, 400, 0.8, 0.4);
  addCollider(colliders, 0, -192, 400, 0.6, 1.2);
  addCollider(colliders, 0, -216, 400, 0.6, 1.2);

  pushBox(batches, "asphalt", -84, 0.05, -210, 64, 0.12, 26);
  for (let i = -4; i <= 4; i++) {
    pushBox(batches, "line", -84 + i * 6, 0.14, -210, 2.8, 0.02, 0.2);
  }
  pushBox(batches, "slate", -106, 0, -208, 16, 7, 12);
  addCollider(colliders, -106, -208, 16, 12, 7);
  pushBox(batches, "metal", -64, 0, -206, 10, 4, 8);
  addCollider(colliders, -64, -206, 10, 8, 4);
  pushBox(batches, "metal", -74, 1.2, -218, 14, 1.3, 3);

  const airSign = makeSign("HARBOR AIR", "#111820", "#3ee0d0");
  neonMats.push(airSign);
  const airBoard = new THREE.Mesh(new THREE.BoxGeometry(10, 1.5, 0.12), airSign);
  airBoard.position.set(-106, 8.2, -201.8);
  scene.add(airBoard);
  landmarks.airport = { id: "airport", name: "Harbor Air", x: -84, z: -210 };
  parked.push(
    { x: -58, z: -198, yaw: Math.PI / 2, type: "sedan", color: 0xc5c8ce },
    { x: -52, z: -198, yaw: Math.PI / 2, type: "suv", color: 0x2c3a4a },
  );


  pushBox(batches, "sand", 208, 0.02, 0, 72, 0.16, 420);


  const waterMat = new THREE.MeshPhongMaterial({
    color: 0x17808c,
    transparent: true,
    opacity: 0.88,
    shininess: 90,
    specular: 0x88e0e8,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(220, 520, 1, 1), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(292, -0.2, 0);
  scene.add(water);

  function windowsOn(x: number, z: number, w: number, d: number, h: number, floors: number) {
    const colsW = Math.max(2, Math.floor(w / 3.2));
    const colsD = Math.max(2, Math.floor(d / 3.2));
    for (let f = 1; f < floors; f++) {
      const y = 1.4 + f * (h / floors);
      for (let i = 0; i < colsW; i++) {
        const u = (i + 0.5) / colsW - 0.5;
        windowData.push({
          x: x + u * (w - 1.2),
          y,
          z: z + d / 2 + 0.06,
          sx: 0.7,
          sy: 1.0,
          sz: 0.08,
          ry: 0,
        });
        windowData.push({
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
        windowData.push({
          x: x + w / 2 + 0.06,
          y,
          z: z + u * (d - 1.2),
          sx: 0.08,
          sy: 1.0,
          sz: 0.7,
          ry: 0,
        });
        windowData.push({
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

  function building(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    key: string,
    opts?: { windows?: boolean; roof?: boolean },
  ) {
    pushBox(batches, key, x, 0, z, w, h, d);
    addCollider(colliders, x, z, w, d, h);
    if (opts?.windows !== false && h > 5) {
      windowsOn(x, z, w, d, h, Math.max(2, Math.round(h / 3.2)));
    }
    if (opts?.roof) {
      const cone = new THREE.ConeGeometry(Math.max(w, d) * 0.62, 2.2, 4);
      cone.rotateY(Math.PI / 4);
      cone.translate(x, h + 1.1, z);
      let b = batches.get("terracotta");
      if (!b) {
        b = { mat: MATS.terracotta, geos: [] };
        batches.set("terracotta", b);
      }
      b.geos.push(cone);
    }
  }

  function neonSign(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    color: number,
    facing: "x" | "z",
  ) {
    const m = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.1,
      toneMapped: false,
    });
    neonMats.push(m);
    const geo =
      facing === "x"
        ? new THREE.BoxGeometry(0.12, h, w)
        : new THREE.BoxGeometry(w, h, 0.12);
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    scene.add(mesh);
  }

  function lamp(x: number, z: number) {
    pushBox(batches, "metal", x, 0, z, 0.22, 5.6, 0.22);
    streetLights.push({ x, y: 5.5, z });
  }

  building(-126, 42, 32, 22, 15, "peach");
  landmarks.apartment = { id: "apartment", name: "Harbor Court", x: -96, z: 48 };
  const courtSign = makeSign("HARBOR COURT", "#1a222c", "#3ee0d0");
  neonMats.push(courtSign);
  const courtBoard = new THREE.Mesh(new THREE.BoxGeometry(10, 1.6, 0.12), courtSign);
  courtBoard.position.set(-109, 12, 42);
  courtBoard.rotation.y = Math.PI / 2;
  scene.add(courtBoard);

  building(-140, 28, 14, 12, 8, "stucco", { roof: true });
  building(-140, 58, 12, 14, 7, "mint", { roof: true });
  building(-112, 64, 16, 10, 9, "white", { roof: true });

  building(-126, 126, 18, 14, 6, "stucco", { roof: true });
  building(-146, 140, 12, 12, 5, "peach", { roof: true });
  building(-110, 140, 14, 10, 6, "mint", { roof: true });
  building(-126, 108, 10, 10, 5, "white", { roof: true });

  palms.push({ x: -58, z: 28, s: 1 }, { x: -26, z: 56, s: 1.1 }, { x: -58, z: 56, s: 0.9 });

  building(42, 42, 34, 24, 11, "navy");
  landmarks.police = { id: "police", name: "County Precinct", x: 42, z: 58 };
  const prec = makeSign("COUNTY PRECINCT", "#102030", "#7ec8ff");
  neonMats.push(prec);
  const precBoard = new THREE.Mesh(new THREE.BoxGeometry(12, 1.5, 0.12), prec);
  precBoard.position.set(42, 10, 30);
  scene.add(precBoard);
  pushBox(batches, "asphalt", 42, 0.04, 62, 28, 0.08, 16);
  parked.push(
    { x: 32, z: 62, yaw: Math.PI / 2, type: "police", color: 0xf2f4f8 },
    { x: 52, z: 62, yaw: Math.PI / 2, type: "police", color: 0xf2f4f8 },
  );

  building(42, 126, 22, 16, 7, "brick");
  building(28, 144, 12, 10, 5, "stucco", { roof: true });
  building(56, 144, 14, 12, 6, "white");

  building(-42, -42, 18, 16, 32, "glass");
  building(-22, -58, 14, 14, 24, "slate");
  building(-58, -22, 16, 12, 18, "white");
  neonSign(-32, 18, -33.9, 8, 2.2, 0x3ee0d0, "z");
  neonSign(-22, 14, -65.1, 6, 1.8, 0xff5a8a, "z");

  building(24, -42, 16, 16, 36, "glass");
  building(48, -58, 18, 14, 28, "slate");
  building(18, -18, 12, 12, 16, "navy");
  neonSign(24, 22, -33.9, 9, 2.4, 0xff6b4a, "z");
  neonSign(48, 16, -65.1, 7, 2, 0x7dffb3, "z");
  landmarks.downtown = { id: "downtown", name: "Glassline", x: 8, z: -42 };

  pushBox(batches, "asphalt", 20, 0.04, 8, 22, 0.08, 18);
  landmarks.garage = { id: "garage", name: "Solara Garage", x: 20, z: 8 };
  building(8, 4, 10, 14, 6, "metal", { windows: false });
  const gar = makeSign("SOLARA GARAGE", "#111820", "#3ee0d0");
  neonMats.push(gar);
  const garBoard = new THREE.Mesh(new THREE.BoxGeometry(9, 1.4, 0.12), gar);
  garBoard.position.set(8, 5.4, 11.1);
  scene.add(garBoard);
  parked.push(
    { x: 26, z: 4, yaw: 0, type: "suv", color: 0xe8d9c3 },
    { x: 32, z: 4, yaw: 0, type: "sedan", color: 0x2c3a4a },
  );

  building(42, -42, 26, 14, 8, "brick");
  building(58, -24, 12, 16, 6, "mint");
  neonSign(42, 6.5, -34.9, 10, 1.6, 0xff4d88, "z");
  landmarks.shops = { id: "shops", name: "Neon Strip", x: 42, z: -24 };

  building(70, -24, 14, 12, 7, "slate", { windows: false });
  landmarks.tech = { id: "tech", name: "Neon Tech", x: 82, z: -18 };
  const tech = makeSign("NEON TECH", "#0c141c", "#3ee0d0");
  neonMats.push(tech);
  const techBoard = new THREE.Mesh(new THREE.BoxGeometry(8, 1.4, 0.12), tech);
  techBoard.position.set(70, 6.2, -17.9);
  scene.add(techBoard);
  parked.push({ x: 94, z: -30, yaw: Math.PI / 2, type: "sedan", color: 0x2ee6d6 });

  building(98, -68, 14, 12, 6, "navy", { windows: false });
  pushBox(batches, "asphalt", 104, 0.04, -78, 16, 0.08, 14);
  landmarks.supply = { id: "supply", name: "Neon Supply", x: 104, z: -68 };
  const supply = makeSign("NEON SUPPLY", "#0c141c", "#ff8ad4");
  neonMats.push(supply);
  const supplyBoard = new THREE.Mesh(new THREE.BoxGeometry(9, 1.4, 0.12), supply);
  supplyBoard.position.set(98, 5.4, -61.9);
  scene.add(supplyBoard);
  parked.push({ x: 114, z: -58, yaw: Math.PI / 2, type: "sedan", color: 0x2c3a4a });

  building(-24, -126, 20, 18, 26, "glass");
  building(-50, -140, 16, 16, 20, "slate");
  building(-42, -108, 14, 12, 14, "white");
  neonSign(-24, 14, -116.9, 8, 2, 0x3ee0d0, "z");

  building(28, -126, 18, 16, 30, "glass");
  building(50, -140, 14, 14, 22, "navy");
  building(22, -108, 12, 10, 12, "slate");

  building(-126, -126, 36, 22, 10, "rust");
  building(-146, -108, 16, 18, 8, "metal");
  pushBox(batches, "asphalt", -126, 0.04, -146, 30, 0.08, 16);
  landmarks.warehouse = { id: "warehouse", name: "Cinder Yard", x: -126, z: -146 };
  parked.push({ x: -140, z: -146, yaw: Math.PI / 2, type: "pickup", color: 0x6b4a2a });

  building(-126, -42, 16, 12, 5, "white", { windows: false });
  pushBox(batches, "metal", -126, 4.2, -42, 18, 0.35, 14);
  pushBox(batches, "metal", -134, 0, -42, 0.4, 4.2, 0.4);
  pushBox(batches, "metal", -118, 0, -42, 0.4, 4.2, 0.4);
  pushBox(batches, "asphalt", -126, 0.04, -28, 20, 0.08, 14);
  landmarks.gas = { id: "gas", name: "Palm Fuel", x: -126, z: -28 };
  parked.push({ x: -118, z: -28, yaw: 0, type: "pickup", color: 0x3d5c46 });

  building(126, -42, 28, 16, 18, "white");
  const hotel = makeSign("PEARL HOTEL", "#102028", "#7dffb3");
  neonMats.push(hotel);
  const hotelBoard = new THREE.Mesh(new THREE.BoxGeometry(12, 1.6, 0.12), hotel);
  hotelBoard.position.set(112, 14, -42);
  hotelBoard.rotation.y = Math.PI / 2;
  scene.add(hotelBoard);
  landmarks.hotel = { id: "hotel", name: "Pearl Hotel", x: 112, z: -42 };
  neonSign(126, 12, -33.9, 10, 2, 0xff8ad4, "z");
  palms.push({ x: 112, z: -28, s: 1.2 }, { x: 140, z: -56, s: 1 }, { x: 140, z: -28, s: 1.15 });

  building(126, -126, 22, 14, 12, "mint");
  building(144, -140, 12, 12, 8, "white");
  palms.push({ x: 150, z: -110, s: 1.1 }, { x: 110, z: -150, s: 0.95 });

  building(126, 42, 18, 14, 8, "white");
  building(144, 28, 12, 12, 6, "stucco");
  landmarks.marina = { id: "marina", name: "Marina Cut", x: 150, z: 42 };
  palms.push({ x: 158, z: 28, s: 1.2 }, { x: 158, z: 56, s: 1 });

  pushBox(batches, "wood", 162, 0, 50, 6.5, 0.2, 5.5);
  pushBox(batches, "wood", 162, 1.1, 47.6, 6.2, 2.0, 0.35);
  pushBox(batches, "terracotta", 160, 0.7, 50, 1.4, 1.1, 1.4);
  pushBox(batches, "mint", 164, 0.7, 50.4, 1.5, 1.2, 1.3);
  landmarks.market = { id: "market", name: "Boardwalk Market", x: 162, z: 50 };
  const mkt = makeSign("BOARDWALK", "#111820", "#7dffb3");
  neonMats.push(mkt);
  const mktBoard = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.9, 0.1), mkt);
  mktBoard.position.set(162, 2.5, 47.5);
  scene.add(mktBoard);

  pushBox(batches, "wood", 196, 0.3, 42, 28, 0.28, 6);
  pushBox(batches, "wood", 214, 0.3, 42, 12, 0.28, 5);
  for (let i = 0; i < 6; i++) {
    pushBox(batches, "wood", 186 + i * 6, 0, 39.4, 0.28, 1.1, 0.28);
    pushBox(batches, "wood", 186 + i * 6, 0, 44.6, 0.28, 1.1, 0.28);
  }
  landmarks.pier = { id: "pier", name: "Pier 12", x: 200, z: 42 };

  building(126, 126, 16, 12, 7, "peach", { roof: true });
  palms.push({ x: 148, z: 140, s: 1.3 }, { x: 110, z: 110, s: 1 });

  building(-42, 126, 16, 14, 7, "stucco", { roof: true });
  building(-58, 144, 12, 10, 5, "peach", { roof: true });

  const filler: { x: number; z: number; key: string; h: number; w: number; d: number }[] = [
    { x: -58, z: -58, key: "slate", h: 12, w: 10, d: 10 },
    { x: 8, z: -70, key: "navy", h: 10, w: 10, d: 8 },
    { x: 70, z: -10, key: "brick", h: 8, w: 12, d: 10 },
    { x: 70, z: 70, key: "white", h: 6, w: 10, d: 10 },
    { x: -70, z: 10, key: "mint", h: 7, w: 10, d: 12 },
    { x: -10, z: 70, key: "stucco", h: 6, w: 12, d: 10 },
    { x: 10, z: 140, key: "peach", h: 5, w: 10, d: 10 },
    { x: -150, z: 10, key: "stucco", h: 6, w: 10, d: 10 },
    { x: -150, z: -150, key: "metal", h: 8, w: 14, d: 12 },
    { x: 150, z: -70, key: "white", h: 9, w: 12, d: 10 },
  ];
  for (const f of filler) building(f.x, f.z, f.w, f.d, f.h, f.key, { roof: f.h < 8 });

  for (const x of ROAD_XS) {
    for (const z of ROAD_ZS) {
      lamp(x - ROAD_W / 2 - 1.4, z - ROAD_W / 2 - 1.4);
      lamp(x + ROAD_W / 2 + 1.4, z + ROAD_W / 2 + 1.4);
      pushBox(batches, "metal", x + 4.2, 0, z + 4.2, 0.16, 3.4, 0.16);
      const pole = new THREE.MeshStandardMaterial({
        color: 0x222428,
        emissive: 0x111111,
        emissiveIntensity: 0.2,
      });
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.2, 0.5), pole);
      housing.position.set(x + 4.2, 3.6, z + 4.2);
      scene.add(housing);
      for (let k = 0; k < 3; k++) {
        const col = k === 0 ? 0x33ff66 : k === 1 ? 0xffdd33 : 0xff3333;
        const tm = new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.35,
        });
        neonMats.push(tm);
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.18), tm);
        lens.position.set(x + 4.2, 4.05 - k * 0.36, z + 4.2 + 0.28);
        scene.add(lens);
      }
    }
  }

  for (const x of ROAD_XS) {
    palms.push({ x: x + 12, z: 20, s: rng.range(0.85, 1.15) });
    palms.push({ x: x - 12, z: -20, s: rng.range(0.85, 1.15) });
  }
  for (let i = 0; i < 18; i++) {
    palms.push({
      x: 178 + rng.range(0, 22),
      z: rng.range(-160, 160),
      s: rng.range(0.9, 1.35),
    });
  }

  parked.push(
    { x: -84, z: 18, yaw: 0, type: "sedan", color: 0xc5c8ce },
    { x: 0, z: 90, yaw: Math.PI / 2, type: "suv", color: 0x1a1c20 },
    { x: 84, z: -40, yaw: Math.PI, type: "sports", color: 0x2ee6d6 },
    { x: 168, z: 20, yaw: 0, type: "sedan", color: 0x4a5560 },
    { x: -40, z: -168, yaw: Math.PI / 2, type: "pickup", color: 0x7a4b28 },
    { x: 84, z: 84, yaw: -Math.PI / 2, type: "motorcycle", color: 0xe23b4a },
    { x: -168, z: -80, yaw: 0, type: "pickup", color: 0x445544 },
    { x: 0, z: -84, yaw: Math.PI / 2, type: "sedan", color: 0x8899aa },
  );

  const sportsWorld = buildSportsVenues(scene, colliders, landmarks);
  neonMats.push(...sportsWorld.neonMats);

  addCollider(colliders, 0, -WORLD_EDGE - 4, 600, 8, 20);
  addCollider(colliders, 0, WORLD_EDGE + 4, 600, 8, 20);
  addCollider(colliders, -WORLD_EDGE - 4, 0, 8, 600, 20);
  addCollider(colliders, 248, 0, 8, 600, 20);

  flushBatches(scene, batches);

  const winGeo = new THREE.BoxGeometry(1, 1, 1);
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xffe6b0,
    emissive: 0xffc878,
    emissiveIntensity: 0.15,
    toneMapped: false,
  });
  const cap = Math.min(windowData.length, 520);
  const windowMesh = new THREE.InstancedMesh(winGeo, winMat, cap);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < cap; i++) {
    const w = windowData[i]!;
    dummy.position.set(w.x, w.y, w.z);
    dummy.scale.set(w.sx, w.sy, w.sz);
    dummy.rotation.set(0, w.ry, 0);
    dummy.updateMatrix();
    windowMesh.setMatrixAt(i, dummy.matrix);
  }
  windowMesh.instanceMatrix.needsUpdate = true;
  windowMesh.frustumCulled = false;
  scene.add(windowMesh);

  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.32, 5.2, 6);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b4a2e });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palms.length);
  const crownGeo = new THREE.ConeGeometry(2.4, 2.2, 5);
  const crownMat = new THREE.MeshLambertMaterial({ color: 0x2f7a4a });
  const palmCrowns = new THREE.InstancedMesh(crownGeo, crownMat, palms.length);
  for (let i = 0; i < palms.length; i++) {
    const p = palms[i]!;
    dummy.position.set(p.x, 2.6, p.z);
    dummy.scale.set(p.s, p.s, p.s);
    dummy.rotation.set(0, rng.range(0, Math.PI), 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p.x, 5.4 * p.s, p.z);
    dummy.scale.set(p.s, p.s * 0.7, p.s);
    dummy.updateMatrix();
    palmCrowns.setMatrixAt(i, dummy.matrix);
  }
  trunks.instanceMatrix.needsUpdate = true;
  palmCrowns.instanceMatrix.needsUpdate = true;
  scene.add(trunks, palmCrowns);

  const lampGeo = new THREE.SphereGeometry(0.28, 8, 6);
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffe6b0,
    emissive: 0xffd080,
    emissiveIntensity: 0.2,
    toneMapped: false,
  });
  const lampHeads = new THREE.InstancedMesh(lampGeo, lampMat, streetLights.length);
  for (let i = 0; i < streetLights.length; i++) {
    const p = streetLights[i]!;
    dummy.position.set(p.x, p.y, p.z);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    lampHeads.setMatrixAt(i, dummy.matrix);
  }
  lampHeads.instanceMatrix.needsUpdate = true;
  scene.add(lampHeads);

  landmarks.spawn = { id: "spawn", name: "Harbor Court", x: -94, z: 48 };
  landmarks.raceStart = { id: "raceStart", name: "County Loop", x: -84, z: -84 };
  landmarks.hotcar = { id: "hotcar", name: "Cinder Lot", x: -110, z: -146 };

  function placeRamp(spec: RampSpec) {
    ramps.push(spec);
    const geo = new THREE.BoxGeometry(spec.width, 0.4, spec.length);
    const mesh = new THREE.Mesh(geo, MATS.concrete);
    const tilt = -Math.atan2(spec.height, spec.length);
    mesh.rotation.y = spec.yaw;
    mesh.rotation.x = tilt;
    const fx = -Math.sin(spec.yaw);
    const fz = -Math.cos(spec.yaw);
    mesh.position.set(
      spec.x + fx * spec.length * 0.15,
      spec.height * 0.35,
      spec.z + fz * spec.length * 0.15,
    );
    scene.add(mesh);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(spec.width, 0.18, 0.6), MATS.metal);
    lip.position.set(
      spec.x + fx * spec.length * 0.48,
      spec.height * 0.72,
      spec.z + fz * spec.length * 0.48,
    );
    lip.rotation.y = spec.yaw;
    scene.add(lip);
  }

  placeRamp({ id: "harbor", x: 150, z: 16, yaw: 0, length: 12, width: 5.5, height: 3.2 });
  placeRamp({ id: "cinder", x: -100, z: -160, yaw: Math.PI / 2, length: 11, width: 5.2, height: 3.0 });
  placeRamp({ id: "garage", x: 42, z: 78, yaw: 0, length: 10, width: 5, height: 2.6 });

  parked.push(
    { x: -102, z: 40, yaw: Math.PI / 2, type: "sedan", color: 0xc5c8ce },
    { x: -86, z: 36, yaw: 0, type: "pickup", color: 0x6b4a2a },
    { x: 10, z: -8, yaw: Math.PI / 2, type: "sports", color: 0x2ee6d6 },
  );

  const starterCar: ParkedSpec = {
    x: -90,
    z: 48,
    yaw: 0,
    type: "sports",
    color: 0xff4d3d,
  };

  return {
    colliders,
    landmarks,
    spawn: { x: -94, y: 0, z: 48, yaw: -Math.PI / 2 },
    starterCar,
    parked,
    streetLights,
    neonMats,
    windowMesh,
    palmCrowns,
    lampHeads,
    sun,
    hemi,
    sky,
    skyUniforms,
    water,
    fog,
    ramps,
    courtLights: sportsWorld.courtLights,
    region: "neon",
    root: null,
    climate: CLIMATE.coastal,
    districtAt,
    airport: { x: -84, z: -210, yaw: 0 },
    iceZones: [],
  };
}


export function districtAt(x: number, z: number): string {
  if (z > 176 && x > -70 && x < 90) return "County Field";
  if (x > 176) return "Palm Reach";
  if (z < -188) return "Coast Highway";
  if (x < -90 && z < -90) return "Cinder Yard";
  if (x < -90 && z > 70) return "Neon Ice";
  if (x < -90 && z > 0) return "Harbor Court";
  if (x > 20 && x < 70 && z > 20 && z < 70) return "County Precinct";
  if (Math.abs(x) < 70 && z < 0) return "Glassline";
  if (x > 90 && z < 0) return "Pearl Shore";
  if (x > 20 && z < 20 && z > -70) return "Neon Strip";
  if (z > 90) return "South Palms";
  return "Midtown Cut";
}
