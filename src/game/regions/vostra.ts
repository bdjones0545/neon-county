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
  asphalt: 0x2a3038,
  sidewalk: 0xb8c0c8,
  snow: 0xd8e2ea,
  ice: 0xb8d0dc,
  concrete: 0x8a9098,
  brick: 0x7a5a48,
  stucco: 0xc4b8a8,
  peach: 0xb89a7a,
  mint: 0x5a7a72,
  glass: 0x4a5a68,
  slate: 0x3a4450,
  white: 0xe4e8ec,
  rust: 0x6a4030,
  metal: 0x5a6068,
  wood: 0x4a3a2c,
  line: 0xc8d0d6,
  terracotta: 0x8a5a3a,
  navy: 0x2a3440,
  pine: 0x2a4a3a,
};

export function buildVostra(scene: THREE.Scene): WorldData {
  const mats = makeMats(PAL);
  const ctx = makeCtx(scene, 9021, mats);
  ctx.root.name = "region-vostra";

  box(ctx, "snow", 0, -0.12, 0, 520, 0.14, 520);
  box(ctx, "ice", 40, 0.01, 0, 28, 0.08, 420);
  gridRoads(ctx, ROAD_XS, ROAD_ZS, ROAD_W, "asphalt", "line", "sidewalk");

  box(ctx, "asphalt", 0, 0.03, -204, 400, 0.1, 22);
  for (let x = -190; x <= 190; x += 10) box(ctx, "line", x, 0.1, -204, 4, 0.02, 0.22);
  box(ctx, "metal", 0, 0.4, -192, 400, 0.8, 0.4);
  box(ctx, "metal", 0, 0.4, -216, 400, 0.8, 0.4);
  addCollider(ctx.colliders, 0, -192, 400, 0.6, 1.2);
  addCollider(ctx.colliders, 0, -216, 400, 0.6, 1.2);
  box(ctx, "ice", 0, 0.06, -204, 380, 0.04, 16);

  placeAirport(ctx, L.airport.x, L.airport.z, "VOSTRA AIR", "#7ec8ff");

  building(ctx, -126, 42, 28, 20, 22, "concrete");
  building(ctx, -148, 28, 14, 14, 18, "slate");
  building(ctx, -148, 58, 14, 14, 20, "concrete");
  building(ctx, -110, 64, 16, 12, 16, "white");
  ctx.landmarks.apartment = { id: "apartment", name: "Winter Heights", x: L.apartment.x, z: L.apartment.z };
  signBoard(ctx, "WINTER HEIGHTS", -109, 16, 42, Math.PI / 2, "#1a222c", "#7ec8ff");

  building(ctx, -126, 126, 16, 14, 14, "concrete");
  building(ctx, -148, 140, 12, 12, 12, "slate");
  building(ctx, -110, 140, 14, 12, 15, "concrete");

  building(ctx, 42, 42, 34, 24, 12, "navy");
  ctx.landmarks.police = { id: "police", name: "Civic Watch", x: L.police.x, z: L.police.z };
  signBoard(ctx, "CIVIC WATCH", 42, 10, 30, 0, "#102030", "#7ec8ff");
  box(ctx, "asphalt", 42, 0.04, 62, 28, 0.08, 16);
  ctx.parked.push(
    { x: 32, z: 62, yaw: Math.PI / 2, type: "police", color: 0x3a4450 },
    { x: 52, z: 62, yaw: Math.PI / 2, type: "police", color: 0x3a4450 },
  );

  building(ctx, -42, -42, 20, 18, 36, "slate");
  building(ctx, -22, -58, 16, 16, 28, "concrete");
  building(ctx, -58, -22, 18, 14, 22, "white");
  building(ctx, 24, -42, 18, 18, 40, "glass");
  building(ctx, 48, -58, 20, 16, 32, "slate");
  building(ctx, 18, -18, 14, 14, 18, "navy");
  ctx.landmarks.downtown = { id: "downtown", name: "Central Vostra", x: L.downtown.x, z: L.downtown.z };
  signBoard(ctx, "CENTRAL VOSTRA", 8, 14, -33.9, 0, "#111820", "#e8eef4");

  box(ctx, "asphalt", 20, 0.04, 8, 22, 0.08, 18);
  ctx.landmarks.garage = { id: "garage", name: "Iron Yard Motors", x: L.garage.x, z: L.garage.z };
  building(ctx, 8, 4, 10, 14, 6, "metal", { windows: false });
  signBoard(ctx, "IRON YARD", 8, 5.4, 11.1, 0, "#111820", "#7ec8ff");
  ctx.parked.push(
    { x: 26, z: 4, yaw: 0, type: "suv", color: 0x4a5560 },
    { x: 32, z: 4, yaw: 0, type: "pickup", color: 0x6a4030 },
  );

  building(ctx, 42, -42, 22, 14, 10, "brick");
  building(ctx, 58, -24, 12, 14, 8, "stucco");
  ctx.landmarks.shops = { id: "shops", name: "Old Quarter", x: L.shops.x, z: L.shops.z };
  signBoard(ctx, "OLD QUARTER", 42, 7, -34.9, 0, "#201810", "#e8d0b0");

  building(ctx, 82, -18, 14, 12, 8, "metal", { windows: false });
  ctx.landmarks.tech = { id: "tech", name: "Taiga Radio", x: L.tech.x, z: L.tech.z };

  building(ctx, 104, -68, 16, 12, 6, "slate");
  ctx.landmarks.supply = { id: "supply", name: "Frost Supply", x: L.supply.x, z: L.supply.z };
  signBoard(ctx, "FROST SUPPLY", 104, 5.4, -61, 0, "#111820", "#ff8ad4");

  building(ctx, -126, -146, 28, 22, 10, "rust", { windows: false });
  building(ctx, -148, -126, 16, 18, 8, "metal", { windows: false });
  building(ctx, -100, -160, 14, 16, 7, "concrete", { windows: false });
  ctx.landmarks.warehouse = { id: "warehouse", name: "Iron District", x: L.warehouse.x, z: L.warehouse.z };
  signBoard(ctx, "IRON DISTRICT", -126, 8, -134, 0, "#1a1410", "#e8a070");
  box(ctx, "metal", -110, 0, -146, 8, 3.2, 2);
  ctx.parked.push(
    { x: -110, z: -136, yaw: Math.PI / 2, type: "pickup", color: 0x6a4030 },
    { x: -118, z: -136, yaw: Math.PI / 2, type: "suv", color: 0x3a4450 },
  );

  building(ctx, -126, -28, 12, 10, 5, "metal", { windows: false });
  ctx.landmarks.gas = { id: "gas", name: "Ice Pump", x: L.gas.x, z: L.gas.z };

  building(ctx, 112, -42, 18, 14, 16, "white");
  ctx.landmarks.hotel = { id: "hotel", name: "Riverfront Inn", x: L.hotel.x, z: L.hotel.z };

  building(ctx, 150, 42, 16, 12, 6, "brick");
  building(ctx, 168, 58, 12, 10, 5, "stucco");
  ctx.landmarks.market = { id: "market", name: "Winter Market", x: L.market.x, z: L.market.z };
  signBoard(ctx, "WINTER MARKET", 162, 5.2, 44, 0, "#1a222c", "#e8eef4");
  ctx.landmarks.marina = { id: "marina", name: "Frozen Docks", x: 150, z: 42 };
  ctx.landmarks.pier = { id: "pier", name: "Ice Cut", x: 200, z: 42 };

  box(ctx, "ice", 208, 0.02, 0, 72, 0.1, 420);

  for (const x of ROAD_XS) {
    lamp(ctx, x - 9, -84);
    lamp(ctx, x + 9, 84);
  }
  lamp(ctx, 20, 8);
  lamp(ctx, -126, 48);
  lamp(ctx, 42, 42);

  ctx.trees.push(
    { x: -200, z: -40, s: 1.2 },
    { x: -188, z: -80, s: 1.4 },
    { x: -210, z: 20, s: 1.1 },
    { x: -196, z: 90, s: 1.3 },
    { x: -180, z: 160, s: 1.5 },
    { x: 200, z: -140, s: 1.2 },
    { x: -60, z: -200, s: 1.1 },
    { x: 60, z: -188, s: 1.3 },
    { x: -170, z: 200, s: 1.4 },
    { x: 20, z: 210, s: 1.2 },
    { x: -210, z: -160, s: 1.6 },
    { x: -188, z: -200, s: 1.3 },
  );

  ctx.parked.push(
    { x: -90, z: 40, yaw: Math.PI / 2, type: "sedan", color: 0xc5c8ce },
    { x: -86, z: 36, yaw: 0, type: "suv", color: 0x4a5560 },
    { x: 10, z: -8, yaw: Math.PI / 2, type: "sports", color: 0x8ab4c8 },
    { x: 84, z: -40, yaw: Math.PI, type: "sedan", color: 0x6a7080 },
    { x: -40, z: -168, yaw: Math.PI / 2, type: "pickup", color: 0x6a4030 },
    { x: 0, z: -84, yaw: Math.PI / 2, type: "suv", color: 0x3a4450 },
  );

  const sportsWorld = buildSportsVenues(ctx.root, ctx.colliders, ctx.landmarks, "vostra");
  ctx.neonMats.push(...sportsWorld.neonMats);

  ctx.landmarks.raceStart = { id: "raceStart", name: "Ice Loop", x: -84, z: -84 };
  ctx.landmarks.hotcar = { id: "hotcar", name: "Iron Lot", x: -110, z: -146 };

  const ice = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 520),
    new THREE.MeshPhongMaterial({
      color: 0xb8d0dc,
      shininess: 80,
      specular: 0x88c8e0,
      transparent: true,
      opacity: 0.92,
    }),
  );
  ice.rotation.x = -Math.PI / 2;
  ice.position.set(220, -0.05, 0);

  return finishWorld(ctx, CLIMATE.snow, "vostra", {
    spawn: { x: -94, y: 0, z: 48, yaw: -Math.PI / 2 },
    starterCar: { x: -90, z: 48, yaw: 0, type: "suv", color: 0x4a6070 },
    districtAt: vostraDistrict,
    water: ice,
    iceZones: [
      { minX: 26, maxX: 54, minZ: -210, maxZ: 210 },
      { minX: -190, maxX: 190, minZ: -214, maxZ: -194 },
      { minX: 176, maxX: 240, minZ: -210, maxZ: 210 },
    ],
    courtLights: sportsWorld.courtLights,
  });
}

export function vostraDistrict(x: number, z: number): string {
  if (z < -188) return "Ice Highway";
  if (x < -90 && z < -90) return "Iron District";
  if (x < -90 && z > 70) return "Winter Heights";
  if (x < -90 && z > 0) return "Winter Heights";
  if (x > 20 && x < 70 && z > 20 && z < 70) return "Civic Watch";
  if (Math.abs(x) < 70 && z < 0) return "Central Vostra";
  if (x > 90 && z < 0) return "Old Quarter";
  if (x > 160) return "Riverfront";
  if (z > 90) return "Outskirts";
  return "Nova Vostra";
}
