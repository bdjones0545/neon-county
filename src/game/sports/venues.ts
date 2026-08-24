import * as THREE from "three";
import type { Aabb, Landmark } from "../types";
import type { SportId, Venue } from "./types";
import type { RegionId } from "../regions/catalog";

export const VENUES: Venue[] = [

  {
    id: "soccer",
    sport: "soccer",
    name: "Coastal Park",
    x: -42,
    z: 42,
    r: 16,
    entry: 0,
    prize: 720,
    home: "Coastal FC",
    away: "South Palms",
    short: "5v5",
  },
  {
    id: "hockey",
    sport: "hockey",
    name: "Neon Ice Arena",
    x: -126,
    z: 88,
    r: 14,
    entry: 50,
    prize: 880,
    home: "Neon Ice",
    away: "Cinder Steel",
    short: "4v4",
  },
  {
    id: "football",
    sport: "football",
    name: "County Field",
    x: 42,
    z: 202,
    r: 18,
    entry: 80,
    prize: 1100,
    home: "County Breakers",
    away: "Harbor Tide",
    short: "5v5",
  },
  {
    id: "fieldhockey",
    sport: "fieldhockey",
    name: "Turf Complex",
    x: -42,
    z: 202,
    r: 16,
    entry: 40,
    prize: 660,
    home: "Turf Club",
    away: "Pearl XI",
    short: "5v5",
  },
  {
    id: "basketball",
    sport: "basketball",
    name: "Neon Courts",
    x: 150,
    z: 68,
    r: 10,
    entry: 0,
    prize: 620,
    home: "County",
    away: "Street",
    short: "3v3",
  },
  {
    id: "hoops",
    sport: "basketball",
    name: "Harbor Hoops",
    x: -68,
    z: 70,
    r: 9,
    entry: 0,
    prize: 440,
    home: "Harbor",
    away: "Cut",
    short: "3v3",
  },
  {
    id: "track",
    sport: "track",
    name: "Coastal Track",
    x: 190,
    z: -90,
    r: 16,
    entry: 40,
    prize: 520,
    home: "Open Heat",
    away: "Field",
    short: "100m",
  },
];

export function venuesForRegion(region: RegionId): Venue[] {
  const allow: Record<RegionId, string[]> = {
    neon: VENUES.map((v) => v.id),
    vostra: ["hockey", "track"],
    kavir: ["soccer", "basketball", "hoops", "track"],
    koryo: ["soccer", "basketball", "track"],
  };
  const rename: Record<string, Partial<Venue>> = {
    "vostra:hockey": { name: "Nova Ice", home: "Vostra Frost", away: "Iron Yard" },
    "vostra:track": { name: "Taiga Track", home: "Taiga Open", away: "Frost" },
    "kavir:soccer": { name: "Azadi Pitch", home: "Azadi FC", away: "Ridge" },
    "kavir:basketball": { name: "Azadi Courts", home: "Azadi", away: "Bazaar" },
    "kavir:hoops": { name: "Hill Hoops", home: "Hill", away: "Walk" },
    "kavir:track": { name: "Ridge Track", home: "Ridge Open", away: "Heat" },
    "koryo:soccer": { name: "Haneul Pitch", home: "Haneul", away: "Peak" },
    "koryo:basketball": { name: "Haneul Courts", home: "Haneul", away: "North" },
    "koryo:track": { name: "Peak Track", home: "Peak Open", away: "Mist" },
  };
  const ids = new Set(allow[region] ?? allow.neon);
  return VENUES.filter((v) => ids.has(v.id)).map((v) => ({ ...v, ...rename[`${region}:${v.id}`] }));
}

export function venueById(id: string, region?: RegionId) {
  if (region) return venuesForRegion(region).find((v) => v.id === id) ?? null;
  return VENUES.find((v) => v.id === id) ?? null;
}

export function venuesFor(sport: SportId) {
  return VENUES.filter((v) => v.sport === sport);
}

function box(
  scene: THREE.Object3D,

  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y + h / 2, z);
  scene.add(m);
  return m;
}

function collider(list: Aabb[], x: number, z: number, w: number, d: number, h: number, y = 0) {
  list.push({
    minX: x - w / 2,
    maxX: x + w / 2,
    minY: y,
    maxY: y + h,
    minZ: z - d / 2,
    maxZ: z + d / 2,
  });
}

function sign(scene: THREE.Object3D, text: string, x: number, y: number, z: number, yaw: number, fg: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#111820";
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = fg;
  ctx.font = "700 52px Teko, Barlow Condensed, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: new THREE.Color(fg),
    emissiveIntensity: 0.75,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.35, 0.1), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  scene.add(mesh);
  return mat;
}

export type SportsWorld = {
  courtLights: THREE.MeshStandardMaterial[];
  neonMats: THREE.MeshStandardMaterial[];
};

export function buildSportsVenues(
  scene: THREE.Object3D,
  colliders: Aabb[],
  landmarks: Record<string, Landmark>,
  region: RegionId = "neon",
): SportsWorld {

  const courtLights: THREE.MeshStandardMaterial[] = [];
  const neonMats: THREE.MeshStandardMaterial[] = [];
  const grass = new THREE.MeshLambertMaterial({ color: 0x2f7a4a });
  const turf = new THREE.MeshLambertMaterial({ color: 0x3d9a62 });
  const turfBlue = new THREE.MeshLambertMaterial({ color: 0x2a7a68 });
  const ice = new THREE.MeshPhongMaterial({
    color: 0xcfe8f4,
    shininess: 90,
    specular: 0x88c8e0,
  });
  const line = new THREE.MeshLambertMaterial({ color: 0xe8eef4 });
  const wood = new THREE.MeshLambertMaterial({ color: 0x6b4f36 });
  const metal = new THREE.MeshLambertMaterial({ color: 0x5c6168 });
  const navy = new THREE.MeshLambertMaterial({ color: 0x2a3a4c });
  const sand = new THREE.MeshLambertMaterial({ color: 0xc4a070 });
  const board = new THREE.MeshLambertMaterial({ color: 0x1a8a80 });
  const asphalt = new THREE.MeshLambertMaterial({ color: 0x3a4048 });
  const orange = new THREE.MeshLambertMaterial({ color: 0xd45a2a });

  function pitchLines(
    cx: number,
    cz: number,
    halfW: number,
    halfL: number,
    goalW: number,
  ) {
    box(scene, line, cx, 0.05, cz - halfL, halfW * 2, 0.04, 0.14);
    box(scene, line, cx, 0.05, cz + halfL, halfW * 2, 0.04, 0.14);
    box(scene, line, cx - halfW, 0.05, cz, 0.14, 0.04, halfL * 2);
    box(scene, line, cx + halfW, 0.05, cz, 0.14, 0.04, halfL * 2);
    box(scene, line, cx, 0.05, cz, halfW * 2, 0.03, 0.1);
    box(scene, line, cx, 0.05, cz - halfL + 4.2, goalW + 1.6, 0.03, 0.1);
    box(scene, line, cx, 0.05, cz + halfL - 4.2, goalW + 1.6, 0.03, 0.1);
  }

  function goals(cx: number, cz: number, halfL: number, goalW: number, h = 2.4) {
    for (const s of [-1, 1]) {
      const z = cz + s * halfL;
      box(scene, metal, cx - goalW / 2, 0, z, 0.16, h, 0.16);
      box(scene, metal, cx + goalW / 2, 0, z, 0.16, h, 0.16);
      box(scene, metal, cx, h - 0.08, z, goalW, 0.12, 0.12);
    }
  }

  const soccer = region === "neon" || region === "kavir" || region === "koryo";

  const hockey = region === "neon" || region === "vostra";
  const football = region === "neon";
  const fieldh = region === "neon";
  const hoops = region === "neon" || region === "kavir" || region === "koryo";
  const track = region === "neon" || region === "vostra" || region === "kavir" || region === "koryo";

  if (soccer) {
  // Coastal Park soccer
  box(scene, grass, -42, 0.02, 42, 38, 0.06, 24);
  box(scene, turf, -42, 0.04, 42, 36, 0.05, 22);
  pitchLines(-42, 42, 11, 18, 5.6);
  goals(-42, 42, 18, 5.6);
  box(scene, navy, -42, 0, 22, 10, 1.6, 1.4);
  collider(colliders, -42, 22, 10, 1.4, 1.6);
  neonMats.push(sign(scene, region === "kavir" ? "AZADI PITCH" : region === "koryo" ? "HANEUL PITCH" : "COASTAL PARK", -42, 3.2, 22.8, 0, "#7dffb3"));
  landmarks.soccer = { id: "soccer", name: region === "kavir" ? "Azadi Pitch" : region === "koryo" ? "Haneul Pitch" : "Coastal Park", x: -42, z: 42 };
  }

  if (hockey) {
  // Neon Ice — open city rink (boards + glass, no indoor box)
  box(scene, navy, -126, 0, 77.4, 30, 1.3, 0.55);
  box(scene, navy, -139.4, 0, 88, 0.55, 1.3, 20);
  box(scene, navy, -112.6, 0, 88, 0.55, 1.3, 20);
  collider(colliders, -126, 77.4, 30, 0.55, 1.3);
  collider(colliders, -139.4, 88, 0.55, 20, 1.3);
  collider(colliders, -112.6, 88, 0.55, 20, 1.3);
  box(scene, ice, -126, 0.06, 88, 26, 0.08, 16);
  box(scene, board, -126, 0.2, 80.4, 25, 1.05, 0.32);
  box(scene, board, -126, 0.2, 95.6, 25, 1.05, 0.32);
  box(scene, board, -138.4, 0.2, 88, 0.32, 1.05, 15);
  box(scene, board, -113.6, 0.2, 88, 0.32, 1.05, 15);
  const glass = new THREE.MeshLambertMaterial({
    color: 0x8ec8e0,
    transparent: true,
    opacity: 0.28,
  });
  box(scene, glass, -126, 1.3, 80.4, 25, 1.4, 0.12);
  box(scene, glass, -126, 1.3, 95.6, 25, 1.4, 0.12);
  box(scene, glass, -138.4, 1.3, 88, 0.12, 1.4, 15);
  box(scene, glass, -113.6, 1.3, 88, 0.12, 1.4, 15);
  neonMats.push(sign(scene, region === "vostra" ? "NOVA ICE" : "NEON ICE", -126, 3.4, 99.2, 0, "#7ec8ff"));
  landmarks.hockey = { id: "hockey", name: region === "vostra" ? "Nova Ice" : "Neon Ice Arena", x: -126, z: 99 };
  }

  if (football) {
  // County Field football
  box(scene, grass, 42, 0.02, 202, 28, 0.06, 48);
  box(scene, turf, 42, 0.04, 202, 22, 0.05, 42);
  for (let i = -4; i <= 4; i++) {
    box(scene, line, 42, 0.07, 202 + i * 4.2, 22, 0.03, 0.1);
  }
  box(scene, orange, 42, 0.05, 202 - 18.5, 22, 0.05, 5);
  box(scene, orange, 42, 0.05, 202 + 18.5, 22, 0.05, 5);
  for (const s of [-1, 1]) {
    box(scene, metal, 42 + s * 3.2, 0, 202 - 21, 0.18, 3.4, 0.18);
    box(scene, metal, 42 + s * 3.2, 0, 202 + 21, 0.18, 3.4, 0.18);
    box(scene, metal, 42, 3.3, 202 + s * 21, 6.6, 0.12, 0.12);
  }
  box(scene, navy, 56, 0, 202, 2.2, 4.2, 14);
  collider(colliders, 56, 202, 2.2, 14, 4.2);
  neonMats.push(sign(scene, "COUNTY FIELD", 42, 3.6, 178, 0, "#ffd24a"));
  landmarks.football = { id: "football", name: "County Field", x: 42, z: 202 };
  }

  if (fieldh) {
  // Field hockey turf
  box(scene, turfBlue, -42, 0.04, 202, 34, 0.05, 22);
  pitchLines(-42, 202, 10, 17, 4.8);
  goals(-42, 202, 17, 4.8, 2.1);
  neonMats.push(sign(scene, "TURF COMPLEX", -42, 3.1, 182, 0, "#3ee0d0"));
  landmarks.fieldhockey = { id: "fieldhockey", name: "Turf Complex", x: -42, z: 202 };
  }


  function hoop(cx: number, cz: number, facing: number) {
    const fx = -Math.sin(facing);
    const fz = -Math.cos(facing);
    box(scene, metal, cx, 0, cz, 0.22, 3.2, 0.22);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 0.08), new THREE.MeshLambertMaterial({ color: 0xe8eef4 }));
    back.position.set(cx + fx * 0.15, 3.35, cz + fz * 0.15);
    back.rotation.y = facing;
    scene.add(back);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.04, 6, 12),
      new THREE.MeshLambertMaterial({ color: 0xff6b2a }),
    );
    rim.position.set(cx - fx * 0.42, 3.05, cz - fz * 0.42);
    rim.rotation.x = Math.PI / 2;
    scene.add(rim);
  }

  function court(cx: number, cz: number, nightMat: boolean) {
    box(scene, asphalt, cx, 0.04, cz, 14, 0.08, 16);
    box(scene, line, cx, 0.1, cz, 0.12, 0.03, 16);
    box(scene, line, cx, 0.1, cz + 3.2, 8, 0.03, 0.1);
    hoop(cx, cz + 7.4, 0);
    hoop(cx, cz - 7.4, Math.PI);
    for (const s of [-1, 1]) {
      const pole = new THREE.MeshStandardMaterial({
        color: 0xffe6b0,
        emissive: 0xffd080,
        emissiveIntensity: 0.15,
        toneMapped: false,
      });
      if (nightMat) courtLights.push(pole);
      box(scene, metal, cx + s * 7.4, 0, cz, 0.18, 5.2, 0.18);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), pole);
      lamp.position.set(cx + s * 7.4, 5.3, cz);
      scene.add(lamp);
    }
  }

  if (hoops) {
  court(150, 68, true);

  neonMats.push(sign(scene, region === "kavir" ? "AZADI COURTS" : region === "koryo" ? "HANEUL COURTS" : "NEON COURTS", 150, 3.2, 58, 0, "#ff8ad4"));
  landmarks.basketball = { id: "basketball", name: region === "kavir" ? "Azadi Courts" : region === "koryo" ? "Haneul Courts" : "Neon Courts", x: 150, z: 68 };

  court(-68, 70, true);
  neonMats.push(sign(scene, region === "kavir" ? "HILL HOOPS" : region === "koryo" ? "BLOCK HOOPS" : "HARBOR HOOPS", -68, 3.0, 61, 0, "#3ee0d0"));
  landmarks.hoops = { id: "hoops", name: region === "kavir" ? "Hill Hoops" : region === "koryo" ? "Block Hoops" : "Harbor Hoops", x: -68, z: 70 };
  }

  if (track) {
  // Coastal Track
  box(scene, sand, 190, 0.03, -90, 12, 0.08, 108);
  for (let i = 0; i < 6; i++) {
    const x = 186.2 + i * 1.55;
    box(scene, asphalt, x, 0.05, -90, 1.35, 0.05, 102);
    box(scene, line, x + 0.68, 0.09, -90, 0.06, 0.02, 102);
  }
  box(scene, line, 190, 0.1, -40, 11, 0.04, 0.2);
  box(scene, line, 190, 0.1, -140, 11, 0.04, 0.2);
  box(scene, wood, 190, 0, -36, 8, 1.8, 1.2);
  collider(colliders, 190, -36, 8, 1.2, 1.8);
  neonMats.push(sign(scene, region === "vostra" ? "TAIGA 100" : region === "kavir" ? "RIDGE 100" : region === "koryo" ? "PEAK 100" : "100M  OPEN", 190, 3.1, -35.3, 0, "#ffd24a"));
  landmarks.track = { id: "track", name: region === "vostra" ? "Taiga Track" : region === "kavir" ? "Ridge Track" : region === "koryo" ? "Peak Track" : "Coastal Track", x: 190, z: -90 };
  }


  return { courtLights, neonMats };
}

export function featuredSport(timeOfDay: number): SportId | null {
  const h = (timeOfDay * 24) % 24;
  if (h >= 6 && h < 10) return "track";
  if (h >= 10 && h < 14) return "soccer";
  if (h >= 14 && h < 17) return "fieldhockey";
  if (h >= 17 && h < 19) return "football";
  if (h >= 19 && h < 21) return "hockey";
  if (h >= 21 || h < 2) return "basketball";
  return "soccer";
}

export function eventLabel(v: Venue, timeOfDay: number, night: boolean) {
  const feat = featuredSport(timeOfDay) === v.sport;
  if (v.sport === "basketball") return night || feat ? "NIGHT RUN — FIRST TO 11" : "PICKUP GAME";
  if (v.sport === "hockey") return feat || night ? "PUCK DROP" : "SKATE OPEN";
  if (v.sport === "soccer") return feat ? "MATCH STARTING" : "PICKUP MATCH";
  if (v.sport === "football") return feat ? "SHOWCASE KICKOFF" : "SCRIMMAGE";
  if (v.sport === "fieldhockey") return feat ? "TURF CUP" : "OPEN TURF";
  if (v.sport === "track") return feat ? "100M OPEN" : "TIME TRIAL";
  return "EVENT";
}
