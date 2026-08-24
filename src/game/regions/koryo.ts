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
  asphalt: 0x3a4044,
  sidewalk: 0xc8ccc4,
  sand: 0xb8c0a8,
  grass: 0x4a6a50,
  concrete: 0xb0b4b0,
  brick: 0x8a6a58,
  stucco: 0xd8dcd4,
  peach: 0xc8b8a8,
  mint: 0x4a7a68,
  glass: 0x4a5860,
  slate: 0x3a4448,
  white: 0xe8ece4,
  rust: 0x6a5040,
  metal: 0x5c6168,
  wood: 0x5a4a38,
  line: 0xd4d8d0,
  terracotta: 0xa07050,
  navy: 0x2a3a40,
};

export function buildKoryo(scene: THREE.Scene): WorldData {
  const mats = makeMats(PAL);
  const ctx = makeCtx(scene, 3301, mats);
  ctx.root.name = "region-koryo";

  box(ctx, "grass", 0, -0.12, 0, 520, 0.14, 520);
  box(ctx, "sand", 0, 0, 0, 200, 0.04, 200);
  gridRoads(ctx, ROAD_XS, ROAD_ZS, ROAD_W);

  box(ctx, "asphalt", 0, 0.03, -204, 400, 0.1, 22);
  for (let x = -190; x <= 190; x += 10) box(ctx, "line", x, 0.1, -204, 4, 0.02, 0.22);
  box(ctx, "metal", 0, 0.4, -192, 400, 0.8, 0.4);
  box(ctx, "metal", 0, 0.4, -216, 400, 0.8, 0.4);
  addCollider(ctx.colliders, 0, -192, 400, 0.6, 1.2);
  addCollider(ctx.colliders, 0, -216, 400, 0.6, 1.2);

  placeAirport(ctx, L.airport.x, L.airport.z, "HANEUL AIR", "#7dffb3");

  box(ctx, "slate", -40, 0, -232, 90, 32, 20);
  addCollider(ctx.colliders, -40, -232, 90, 20, 32);
  box(ctx, "slate", 70, 0, -228, 50, 24, 18);
  addCollider(ctx.colliders, 70, -228, 50, 18, 24);

  box(ctx, "concrete", 8, 0.02, -42, 64, 0.08, 64);
  building(ctx, 8, -72, 10, 10, 28, "white");
  building(ctx, -42, -42, 14, 14, 18, "slate");
  building(ctx, 48, -58, 16, 14, 16, "concrete");
  ctx.landmarks.downtown = { id: "downtown", name: "Monument District", x: L.downtown.x, z: L.downtown.z };
  signBoard(ctx, "MONUMENT PLAZA", 8, 6, -12, 0, "#111820", "#e8ece4");

  building(ctx, -126, 42, 30, 18, 16, "concrete");
  building(ctx, -148, 28, 14, 14, 14, "white");
  building(ctx, -148, 58, 14, 14, 18, "concrete");
  building(ctx, -110, 64, 16, 12, 12, "slate");
  ctx.landmarks.apartment = { id: "apartment", name: "North Blocks", x: L.apartment.x, z: L.apartment.z };
  signBoard(ctx, "NORTH BLOCKS", -109, 12, 42, Math.PI / 2, "#111820", "#7dffb3");

  building(ctx, 42, 42, 34, 24, 14, "navy");
  ctx.landmarks.police = { id: "police", name: "Civic Hall", x: L.police.x, z: L.police.z };
  signBoard(ctx, "CIVIC HALL", 42, 10, 30, 0, "#102018", "#7dffb3");
  box(ctx, "asphalt", 42, 0.04, 62, 28, 0.08, 16);
  ctx.parked.push(
    { x: 32, z: 62, yaw: Math.PI / 2, type: "police", color: 0xe8ece4 },
    { x: 52, z: 62, yaw: Math.PI / 2, type: "police", color: 0xe8ece4 },
  );

  box(ctx, "asphalt", 20, 0.04, 8, 22, 0.08, 18);
  ctx.landmarks.garage = { id: "garage", name: "East Works", x: L.garage.x, z: L.garage.z };
  building(ctx, 8, 4, 10, 14, 6, "metal", { windows: false });
  signBoard(ctx, "EAST WORKS", 8, 5.4, 11.1, 0, "#111820", "#7dffb3");
  ctx.parked.push(
    { x: 26, z: 4, yaw: 0, type: "suv", color: 0xb0b4b0 },
    { x: 32, z: 4, yaw: 0, type: "sedan", color: 0x3a4448 },
  );

  building(ctx, 42, -24, 20, 12, 8, "white");
  ctx.landmarks.shops = { id: "shops", name: "Central Haneul", x: L.shops.x, z: L.shops.z };

  building(ctx, 82, -18, 14, 12, 8, "slate");
  ctx.landmarks.tech = { id: "tech", name: "Signal House", x: L.tech.x, z: L.tech.z };

  building(ctx, 104, -68, 16, 12, 6, "concrete");
  ctx.landmarks.supply = { id: "supply", name: "Trail Supply", x: L.supply.x, z: L.supply.z };

  building(ctx, -126, -146, 28, 22, 10, "metal", { windows: false });
  building(ctx, -100, -160, 16, 16, 8, "slate", { windows: false });
  ctx.landmarks.warehouse = { id: "warehouse", name: "Industrial East", x: L.warehouse.x, z: L.warehouse.z };
  signBoard(ctx, "EAST WORKS YARD", -126, 8, -134, 0, "#111810", "#c8d0c0");

  building(ctx, -126, -28, 12, 10, 5, "metal", { windows: false });
  ctx.landmarks.gas = { id: "gas", name: "Ridge Fuel", x: L.gas.x, z: L.gas.z };

  building(ctx, 112, -42, 16, 14, 12, "white");
  ctx.landmarks.hotel = { id: "hotel", name: "River House", x: L.hotel.x, z: L.hotel.z };

  building(ctx, 150, 42, 16, 12, 6, "mint");
  ctx.landmarks.market = { id: "market", name: "River Market", x: L.market.x, z: L.market.z };
  ctx.landmarks.marina = { id: "marina", name: "River District", x: 150, z: 42 };
  ctx.landmarks.pier = { id: "pier", name: "Bridge Cut", x: 200, z: 42 };

  box(ctx, "navy", 220, -0.2, 0, 40, 0.4, 420);

  for (const x of ROAD_XS) {
    lamp(ctx, x - 9, 0);
    lamp(ctx, x + 9, -84);
  }

  ctx.trees.push(
    { x: 190, z: 20, s: 1.1 },
    { x: 200, z: -40, s: 1.3 },
    { x: -200, z: 40, s: 1.4 },
    { x: -188, z: 90, s: 1.2 },
    { x: -210, z: -40, s: 1.5 },
    { x: 60, z: 200, s: 1.1 },
    { x: -40, z: 210, s: 1.3 },
  );

  ctx.parked.push(
    { x: -90, z: 40, yaw: Math.PI / 2, type: "sedan", color: 0xe8ece4 },
    { x: -86, z: 36, yaw: 0, type: "suv", color: 0x3a4448 },
    { x: 10, z: -8, yaw: Math.PI / 2, type: "sports", color: 0x4a7a68 },
    { x: 0, z: -84, yaw: Math.PI / 2, type: "sedan", color: 0xb0b4b0 },
  );

  const sportsWorld = buildSportsVenues(ctx.root, ctx.colliders, ctx.landmarks, "koryo");
  ctx.neonMats.push(...sportsWorld.neonMats);

  ctx.landmarks.raceStart = { id: "raceStart", name: "Plaza Loop", x: -84, z: -84 };
  ctx.landmarks.hotcar = { id: "hotcar", name: "East Lot", x: -110, z: -146 };

  const river = new THREE.Mesh(
    new THREE.PlaneGeometry(48, 520),
    new THREE.MeshPhongMaterial({
      color: 0x3a6a68,
      transparent: true,
      opacity: 0.86,
      shininess: 70,
    }),
  );
  river.rotation.x = -Math.PI / 2;
  river.position.set(228, -0.15, 0);

  return finishWorld(ctx, CLIMATE.mountain, "koryo", {
    spawn: { x: -94, y: 0, z: 48, yaw: -Math.PI / 2 },
    starterCar: { x: -90, z: 48, yaw: 0, type: "sedan", color: 0xe8ece4 },
    districtAt: koryoDistrict,
    water: river,
    courtLights: sportsWorld.courtLights,
  });
}

export function koryoDistrict(x: number, z: number): string {
  if (z < -188) return "Mountain Edge";
  if (x < -90 && z < -90) return "Industrial East";
  if (x < -90 && z > 0) return "Residential North";
  if (x > 20 && x < 70 && z > 20 && z < 70) return "Civic Hall";
  if (Math.abs(x) < 70 && z < 0) return "Monument District";
  if (x > 160) return "River District";
  if (z > 90) return "Central Haneul";
  return "Haneul City";
}
