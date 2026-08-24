import * as THREE from "three";
import type { WorldData } from "../world";
import { buildWorld } from "../world";
import type { RegionId } from "./catalog";
import { REGIONS, isRegionId } from "./catalog";
import { disposeObject } from "./kit";
import { buildVostra } from "./vostra";
import { buildKavir } from "./kavir";
import { buildKoryo } from "./koryo";

export type { RegionId, Climate, RegionInfo } from "./catalog";
export { REGIONS, REGION_IDS, CLIMATE, isRegionId, tractionFor, emptyRegionRep, TRAVEL_FEE } from "./catalog";

export function buildRegion(scene: THREE.Scene, id: RegionId): WorldData {
  if (id === "vostra") return buildVostra(scene);
  if (id === "kavir") return buildKavir(scene);
  if (id === "koryo") return buildKoryo(scene);
  return buildWorld(scene);
}

export function disposeRegion(scene: THREE.Scene, world: WorldData, keep: THREE.Object3D[]) {
  const keepSet = new Set(keep);
  if (world.root) {
    scene.remove(world.root);
    disposeObject(world.root);
  }
  const extras: THREE.Object3D[] = [world.sky, world.sun, world.hemi, world.water, world.windowMesh, world.palmCrowns, world.lampHeads];
  for (const o of extras) {
    if (!o) continue;
    scene.remove(o);
    disposeObject(o);
  }
  const kids = [...scene.children];
  for (const c of kids) {
    if (keepSet.has(c)) continue;
    if (c === world.sky || c === world.sun || c === world.hemi) continue;
    scene.remove(c);
    disposeObject(c);
  }
  scene.fog = null;
}

export function parseRegion(raw: unknown): RegionId {
  return typeof raw === "string" && isRegionId(raw) ? raw : "neon";
}

export { REGIONS as REGION_META };
