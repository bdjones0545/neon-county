import * as THREE from "three";
import { ROAD_W, ROAD_XS, ROAD_ZS } from "../world";
import type { WorldData } from "../world";
import { CLIMATE } from "./catalog";
import {
  SHARED_LANDMARK_SLOTS as L,
  addCollider,
  box,
  building,
  finishWorld,
  gridRoads,
  lamp,
  makeCtx,
  makeMats,
  placeAirport,
  signBoard,
} from "./kit";
import { buildSportsVenues } from "../sports/venues";

const PAL = {
  asphalt: 0x4a453c,
  sidewalk: 0xd4c4a8,
  sand: 0xc4a070,
  grass: 0x6a8a4a,
  concrete: 0xc8b8a0,
  brick: 0xb45c3a,
  stucco: 0xe8d4b8,
  peach: 0xe0b07a,
  mint: 0x3a8a7a,
  glass: 0x4a7080,
  slate: 0x6a5a48,
  white: 0xf2ead8,
  rust: 0x8a4a28,
  metal: 0x6a6860,
  wood: 0x6b4f36,
  line: 0xe8dcc0,
  terracotta: 0xc4744a,
  navy: 0x3a4a48,
};

export function buildKavir(scene: THREE.Scene): WorldData {
  const mats = makeMats(PAL);
  const ctx = makeCtx(scene, 4417, mats);
  ctx.root.name = "region-kavir";

  box(ctx, "sand", 0, -0.12, 0, 520, 0.14, 520);
  box(ctx, "grass", -20, 0, 20, 280, 0.04, 240);
  gridRoads(ctx, ROAD_XS, ROAD_ZS, ROAD_W);

  box(ctx, "asphalt", 0, 0.03, -204, 400, 0.1, 22);
  for (let x = -190; x <= 190; x += 10) box(ctx, "line", x, 0.1, -204, 4, 0.02, 0.22);
  box(ctx, "metal", 0, 0.4, -192, 400, 0.8, 0.4);
  box(ctx, "metal", 0, 0.4, -216, 400, 0.8, 0.4);
  addCollider(ctx.colliders, 0, -192, 400, 0.6, 1.2);
  addCollider(ctx.colliders, 0, -216, 400, 0.6, 1.2);

  placeAirport(ctx, L.airport.x, L.airport.z, "AZADI AIR", "#e8c070");

  box(ctx, "slate", 0, 0, -230, 80, 18, 16);
  addCollider(ctx.colliders, 0, -230, 80, 16, 18);
  box(ctx, "slate", -70, 0, -228, 40, 28, 18);
  addCollider(ctx.colliders, -70, -228, 40, 18, 28);
  box(ctx, "slate", 80, 0, -226, 50, 22, 16);
  addCollider(ctx.colliders, 80, -226, 50, 16, 22);

  building(ctx, -126, 42, 24, 18, 10, "stucco");
  building(ctx, -148, 28, 12, 12, 8, "terracotta");
  building(ctx, -148, 58, 12, 14, 7, "white");
  building(ctx, -110, 64, 14, 10, 9, "mint");
  ctx.landmarks.apartment = { id: "apartment", name: "Hill Courts", x: L.apartment.x, z: L.apartment.z };
  signBoard(ctx, "HILL COURTS", -109, 9, 42, Math.PI / 2, "#2a2018", "#e8c070");

  building(ctx, 42, 42, 30, 22, 11, "navy");
  ctx.landmarks.police = { id: "police", name: "Azadi Watch", x: L.police.x, z: L.police.z };
  signBoard(ctx, "AZADI WATCH", 42, 10, 30, 0, "#1a2018", "#7dffb3");
  box(ctx, "asphalt", 42, 0.04, 62, 28, 0.08, 16);
  ctx.parked.push(
    { x: 32, z: 62, yaw: Math.PI / 2, type: "police", color: 0xd8c8a0 },
    { x: 52, z: 62, yaw: Math.PI / 2, type: "police", color: 0xd8c8a0 },
  );

  building(ctx, -42, -42, 16, 16, 28, "glass");
  building(ctx, -22, -58, 14, 14, 22, "white");
  building(ctx, -58, -22, 16, 12, 16, "terracotta");
  building(ctx, 24, -42, 16, 16, 32, "glass");
  building(ctx, 48, -58, 16, 14, 20, "mint");
  ctx.landmarks.downtown = { id: "downtown", name: "Central Azadiya", x: L.downtown.x, z: L.downtown.z };
  signBoard(ctx, "CENTRAL AZADIYA", 8, 12, -33.9, 0, "#2a2010", "#e8c070");

  box(ctx, "asphalt", 20, 0.04, 8, 22, 0.08, 18);
  ctx.landmarks.garage = { id: "garage", name: "Ridge Motors", x: L.garage.x, z: L.garage.z };
  building(ctx, 8, 4, 10, 14, 6, "metal", { windows: false });
  signBoard(ctx, "RIDGE MOTORS", 8, 5.4, 11.1, 0, "#201810", "#e8c070");
  ctx.parked.push(
    { x: 26, z: 4, yaw: 0, type: "suv", color: 0xc4a070 },
    { x: 32, z: 4, yaw: 0, type: "sedan", color: 0xe8d4b8 },
  );

  building(ctx, 42, -42, 22, 12, 7, "terracotta");
  building(ctx, 58, -24, 10, 14, 6, "white");
  building(ctx, 36, -18, 8, 8, 5, "mint");
  ctx.landmarks.shops = { id: "shops", name: "Grand Bazaar", x: L.shops.x, z: L.shops.z };
  signBoard(ctx, "GRAND BAZAAR", 42, 6.4, -34.9, 0, "#2a1810", "#ffb060");
  box(ctx, "terracotta", 42, 3.2, -28, 8, 0.16, 6);

  building(ctx, 82, -18, 14, 12, 7, "slate");
  ctx.landmarks.tech = { id: "tech", name: "Azadi Radio", x: L.tech.x, z: L.tech.z };

  building(ctx, 104, -68, 16, 12, 6, "stucco");
  ctx.landmarks.supply = { id: "supply", name: "Desert Supply", x: L.supply.x, z: L.supply.z };

  building(ctx, -126, -146, 26, 20, 8, "rust", { windows: false });
  building(ctx, -148, -126, 14, 16, 7, "metal", { windows: false });
  ctx.landmarks.warehouse = { id: "warehouse", name: "Industrial South", x: L.warehouse.x, z: L.warehouse.z };
  signBoard(ctx, "SOUTH WORKS", -126, 7, -134, 0, "#201810", "#e07040");

  building(ctx, -126, -28, 12, 10, 5, "metal", { windows: false });
  ctx.landmarks.gas = { id: "gas", name: "Ridge Fuel", x: L.gas.x, z: L.gas.z };

  building(ctx, 112, -42, 16, 14, 14, "white");
  ctx.landmarks.hotel = { id: "hotel", name: "Courtyard House", x: L.hotel.x, z: L.hotel.z };

  building(ctx, 150, 42, 14, 12, 6, "terracotta");
  building(ctx, 168, 56, 12, 10, 5, "white");
  ctx.landmarks.market = { id: "market", name: "Spice Walk", x: L.market.x, z: L.market.z };
  ctx.landmarks.marina = { id: "marina", name: "Desert Edge", x: 150, z: 42 };
  ctx.landmarks.pier = { id: "pier", name: "Dune Cut", x: 200, z: 42 };

  box(ctx, "sand", 208, 0.02, 0, 72, 0.16, 420);

  for (const x of ROAD_XS) {
    lamp(ctx, x - 9, -42);
    lamp(ctx, x + 9, 42);
  }

  ctx.trees.push(
    { x: -58, z: 28, s: 0.9 },
    { x: -26, z: 56, s: 1 },
    { x: 162, z: 36, s: 0.8 },
    { x: -40, z: 140, s: 1.1 },
  );

  ctx.parked.push(
    { x: -90, z: 40, yaw: Math.PI / 2, type: "sedan", color: 0xe8d4b8 },
    { x: -86, z: 36, yaw: 0, type: "suv", color: 0xc4a070 },
    { x: 10, z: -8, yaw: Math.PI / 2, type: "sports", color: 0xe07040 },
    { x: 84, z: 84, yaw: -Math.PI / 2, type: "motorcycle", color: 0x2a2018 },
    { x: 0, z: -84, yaw: Math.PI / 2, type: "sedan", color: 0xf2ead8 },
  );

  const sportsWorld = buildSportsVenues(ctx.root, ctx.colliders, ctx.landmarks, "kavir");
  ctx.neonMats.push(...sportsWorld.neonMats);

  ctx.landmarks.raceStart = { id: "raceStart", name: "Desert Loop", x: -84, z: -84 };
  ctx.landmarks.hotcar = { id: "hotcar", name: "South Lot", x: -110, z: -146 };

  const haze = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 520),
    new THREE.MeshLambertMaterial({ color: 0xc4a070 }),
  );
  haze.rotation.x = -Math.PI / 2;
  haze.position.set(232, -0.08, 0);

  return finishWorld(ctx, CLIMATE.desert, "kavir", {
    spawn: { x: -94, y: 0, z: 48, yaw: -Math.PI / 2 },
    starterCar: { x: -90, z: 48, yaw: 0, type: "sports", color: 0xe07040 },
    districtAt: kavirDistrict,
    water: haze,
    courtLights: sportsWorld.courtLights,
  });
}

export function kavirDistrict(x: number, z: number): string {
  if (z < -188) return "Mountain Road";
  if (x < -90 && z < -90) return "Industrial South";
  if (x < -90 && z > 0) return "Hill Courts";
  if (x > 20 && x < 70 && z > 20 && z < 70) return "Azadi Watch";
  if (Math.abs(x) < 70 && z < 0) return "Central Azadiya";
  if (x > 20 && z < 20 && z > -70) return "Grand Bazaar";
  if (x > 160) return "Desert Edge";
  if (z > 90) return "Old City";
  return "Azadiya";
}
