import * as THREE from "three";
import type { DealCard, DeliveryCard, DriveMode, HeatStatus, InvLine, MinimapBlip, PlayerMoveState, VehicleType } from "./types";
import type { InputState } from "./input";
import type { WorldData } from "./world";
import { ROAD_XS, ROAD_ZS, ROAD_W, WORLD_EDGE } from "./world";

import { REGIONS, tractionFor, type RegionId } from "./regions/catalog";
import { emptyRegionRep } from "./regions/catalog";

import {
  createCrateMesh,
  createMarkerMesh,
  createPadMesh,
  createPedMesh,
  createPlayerMesh,
  createTokenMesh,
  createVehicleMesh,
  vehicleStats,
  createBoltMesh,
  createConeMesh,
  createDummyMesh,
  createHostileMesh,
  createKitMesh,
  createLootMesh,
  createWeaponMesh,
  type PlayerVisual,
  type VehicleVisual,
} from "./models";
import type { GameAudio } from "./audio";
import {
  DRONE_COST,
  DRONE_RANGE,
  DRONE_RANGE_UP,
  TOKEN_TOTAL,
  VEHICLE_VALUE,
  fencePayout,
  formatCash,
  loadSave,
  writeSave,
  safeMoney,
} from "./economy";
import { COURIER_DROPS, SCAN_SETS, STUNTS, TOKEN_SPOTS } from "./streetData";
import {
  FINDS,
  ITEMS,
  REPAIR_BARTER_CASH,
  REPAIR_BARTER_PARTS,
  REPAIR_CASH,
  DRONE_UP_CASH,
  DRONE_UP_BARTER_CASH,
  STORES,
  VEHICLE_LABEL,
  VENDORS,
  ITEM_IDS,
  addItem,
  askPrice,
  bandFor,
  bandLabel,
  demandFor,
  holdupPayout,
  invLines,
  isItemId,
  jobOffer,
  loadLiving,
  negotiate,
  storeReady,
  takeItem,
  vendorBuyPrice,
  vendorSellOffer,
  type ItemId,
  type VendorId,
} from "./living";
import {
  AREA_HEAT_DECAY,
  LOOT_LIFE,
  MAX_LOOT,
  assaultHeat,
  canRobPed,
  fightLoot,
  lootId,
  robCooldownReady,
  rollRob,
  type LootSpec,
} from "./street";
import {
  createAmbientDrones,
  createPlayerDrone,
  deployDrone,
  recallDrone as stowDrone,
  updateAmbientDrones,
  updatePlayerDrone,
} from "./drone";
import { createSports, venuePrompt, type SportsHandle } from "./sports";
import {
  AMMO_COST,
  CACHES,
  EQUIP,
  EVENTS,
  KITS,
  RANGE_PAY,
  RANGE_SPOTS,
  SUPPLY,
  TIMEATTACK_PAY,
  WHEEL_SLOTS,
  buyEquip,
  canAttack,
  canFight,
  canSwitch,
  clampHealth,
  copDamage,
  copFireInterval,
  emptyCombat,
  fillAmmo,
  heatForHit,
  loadCombat,
  reloadPack,
  shopList,
  slotItem,
  spendShot,
  type CombatState,
  type EquipId,
  type EquipSlot,
} from "./combat";

const _look = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);
const STEP_MAX = 0.9;

export type Vehicle = {
  id: number;
  type: VehicleType;
  mode: DriveMode;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  vy: number;
  health: number;
  visual: VehicleVisual;
  stats: ReturnType<typeof vehicleStats>;
  color: number;
  aiTx: number;
  aiTz: number;
  raceIndex: number;
  smoke: number;
  occupied: boolean;
  hot: boolean;
  grounded: boolean;
  stuckT: number;
  roll: number;
  pitch: number;
  slip: number;
};

type Ped = {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  alive: boolean;
  flee: number;
  idle: number;
  mesh: THREE.Group;
  t: number;
  hp: number;
  fighter: boolean;
  state: "walk" | "flee" | "fight" | "down";
  downT: number;
  attackT: number;
  dropped: boolean;
  robbed: boolean;
};

function pedMaxHp(fighter: boolean) {
  return fighter ? 54 : 34;
}

function makePed(
  mesh: THREE.Group,
  x: number,
  z: number,
  yaw: number,
  speed: number,
  extra: Partial<Ped> = {},
): Ped {
  const fighter = extra.fighter ?? false;
  return {
    x,
    z,
    yaw,
    speed,
    alive: extra.alive ?? true,
    flee: extra.flee ?? 0,
    idle: extra.idle ?? 0,
    mesh,
    t: extra.t ?? 0,
    hp: extra.hp ?? pedMaxHp(fighter),
    fighter,
    state: extra.state ?? "walk",
    downT: extra.downT ?? 0,
    attackT: extra.attackT ?? 0,
    dropped: extra.dropped ?? false,
    robbed: extra.robbed ?? false,
  };
}

export type MissionId =
  | "delivery"
  | "getaway"
  | "race"
  | "pickup"
  | "hotcar"
  | "timetrial";

type MissionPhase = string;

export type GameView = {
  kind: "player" | "drone" | "sport";
  x: number;
  y: number;
  z: number;
  yaw: number;
  pull?: number;
  height?: number;
  aiming?: boolean;
};

export type Gameplay = {
  player: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    vy: number;
    grounded: boolean;
    health: number;
    vehicle: Vehicle | null;
    walkSpeed: number;
    coyote: number;
    jumpLock: boolean;
    state: PlayerMoveState;
  };
  vehicles: Vehicle[];
  wanted: number;
  money: number;
  update: (
    dt: number,
    input: InputState,
    env?: {
      night: boolean;
      timeOfDay?: number;
      camYaw?: number;
      aimAssist?: boolean;
      copCap?: number;
      pedCull?: number;
      trafficCull?: number;
      skipFarAi?: boolean;
    },
  ) => void;
  getForward: () => { x: number; z: number };
  getView: () => GameView;
  getBlips: () => MinimapBlip[];
  snapshot: () => {
    health: number;
    money: number;
    wanted: number;
    speed: number;
    inVehicle: boolean;
    vehicleName: string | null;
    vehicleHealth: number;
    missionTitle: string | null;
    objective: string | null;
    prompt: string | null;
    promptSub: string | null;
    interactLabel: string;
    toast: string | null;
    toastKind: "info" | "money" | "heat" | "fail" | "ok";
    district: string;
    countdown: string | null;
    message: string | null;
    delivery: DeliveryCard;
    droneActive: boolean;
    droneSignal: number;
    droneAlt: number;
    tokensFound: number;
    heatStatus: HeatStatus;
    canReset: boolean;
    payoutFlash: string | null;
    streetRep: number;
    deal: DealCard;
    invOpen: boolean;
    invLines: InvLine[];
    sport: import("./types").SportHudState;
    athleteRep: number;
    combat: import("./types").CombatHud;
  };
  enterNearest: () => boolean;
  resetStuckVehicle: () => boolean;
  flushSave: () => void;
  recallDrone: () => void;
  isDrone: () => boolean;
  dealAction: (id: string) => void;
  toggleBag: () => void;
  giveItem: (id: string, n?: number, hot?: boolean) => boolean;
  robNearest: () => boolean;
  startHoldup: () => boolean;
  spawnJob: (kind: string) => boolean;
  startSport: (id: string) => boolean;
  isSport: () => boolean;
  leaveSport: () => void;
  endSport: (win: boolean) => void;
  sports: () => SportsHandle;
  giveEquip: (id: string) => boolean;
  equipSlot: (n: number) => boolean;
  fireNow: () => boolean;
  setAim: (v: boolean) => void;
  openSupply: () => boolean;
  buyNamed: (id: string) => boolean;
  startRange: () => boolean;
  spawnEvent: (id: string) => boolean;
  resupply: () => boolean;
  hostilesAlive: () => number;
  boltCount: () => number;
  lootCount: () => number;
  fightCount: () => number;
  forceNextResist: () => boolean;
  copDist: () => number;
  consumeTravel: () => RegionId | null;
  getRegion: () => RegionId;
  busted: boolean;

  wasted: boolean;
  resetPlayer: (kind: "busted" | "wasted") => void;
  completed: Set<string>;
  heatStatus: () => HeatStatus;
  camSnap: boolean;
};

function wrapAngle(a: number) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

function resolveCircle(
  px: number,
  pz: number,
  r: number,
  boxes: WorldData["colliders"],
) {
  let x = px;
  let z = pz;
  for (const b of boxes) {
    const cx = Math.max(b.minX, Math.min(x, b.maxX));
    const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
    const dx = x - cx;
    const dz = z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 < 1e-8) {
      const left = x - b.minX;
      const right = b.maxX - x;
      const up = z - b.minZ;
      const down = b.maxZ - z;
      const m = Math.min(left, right, up, down);
      if (m === left) x = b.minX - r;
      else if (m === right) x = b.maxX + r;
      else if (m === up) z = b.minZ - r;
      else z = b.maxZ + r;
      continue;
    }
    const d = Math.sqrt(d2);
    const push = (r - d) / d;
    x += dx * push;
    z += dz * push;
  }
  return { x, z };
}

function yawToDir(yaw: number) {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) };
}

function approach(cur: number, target: number, maxDelta: number) {
  if (cur < target) return Math.min(target, cur + maxDelta);
  return Math.max(target, cur - maxDelta);
}

function nearestRoadPoint(x: number, z: number) {
  let bestX = ROAD_XS[0]!;
  let bestZ = z;
  let best = Infinity;
  for (const rx of ROAD_XS) {
    const d = Math.abs(rx - x);
    if (d < best) {
      best = d;
      bestX = rx;
      bestZ = z;
    }
  }
  for (const rz of ROAD_ZS) {
    const d = Math.abs(rz - z);
    if (d < best) {
      best = d;
      bestX = x;
      bestZ = rz;
    }
  }
  bestX = THREE.MathUtils.clamp(bestX, -168, 168);
  bestZ = THREE.MathUtils.clamp(bestZ, -168, 168);
  return { x: bestX, z: bestZ };
}

function spawnAwayFrom(px: number, pz: number, minD = 52, maxD = 108) {
  const cands: { x: number; z: number }[] = [];
  for (const x of ROAD_XS) {
    for (const z of ROAD_ZS) {
      const d = Math.hypot(x - px, z - pz);
      if (d >= minD && d <= maxD) cands.push({ x, z });
    }
  }
  if (!cands.length) {
    const a = Math.random() * Math.PI * 2;
    return nearestRoadPoint(px + Math.cos(a) * 70, pz + Math.sin(a) * 70);
  }
  return cands[Math.floor(Math.random() * cands.length)]!;
}

function inPlayable(x: number, z: number, region: RegionId = "neon") {
  const edge = WORLD_EDGE - 10;
  if (region === "neon") return Math.abs(x) < edge && Math.abs(z) < edge && x < 198;
  return Math.abs(x) < edge && Math.abs(z) < edge;
}


const COLORS = [
  0xff4d3d, 0x2ee6d6, 0xf2f2f0, 0x2c3a4a, 0xc5c8ce, 0x6b4a2a, 0x3d5c46, 0x1a1c20,
];

const LOOP: { x: number; z: number }[] = [
  { x: -84, z: -84 },
  { x: 0, z: -84 },
  { x: 84, z: -84 },
  { x: 84, z: 0 },
  { x: 84, z: 84 },
  { x: 0, z: 84 },
  { x: -84, z: 84 },
  { x: -84, z: 0 },
];

const PICKUPS = [
  { x: 126, z: -42 },
  { x: -126, z: 126 },
  { x: 42, z: 126 },
  { x: 168, z: -168 },
];

const PALM_RACE = [
  { x: 168, z: 42 },
  { x: 168, z: -42 },
  { x: 84, z: -42 },
  { x: 84, z: 42 },
];

type SideJob =
  | {
      kind: "courier";
      phase: "pick" | "drop";
      pick: { x: number; z: number; name: string };
      drop: { x: number; z: number; name: string };
      elapsed: number;
      startHp: number;
      crate: THREE.Group;
      markers: THREE.Group[];
    }
  | {
      kind: "taxi";
      phase: "pick" | "ride";
      from: { x: number; z: number };
      to: { x: number; z: number; name: string };
      fare: number;
      markers: THREE.Group[];
    }
  | {
      kind: "midrace";
      phase: "wait" | "run";
      next: number;
      elapsed: number;
      markers: THREE.Group[];
    }
  | {
      kind: "dronescan";
      title: string;
      reward: number;
      pts: { x: number; y: number; z: number }[];
      done: boolean[];
      markers: THREE.Group[];
    }
  | {
      kind: "findcar";
      vehicleId: number;
      revealed: boolean;
      markers: THREE.Group[];
    };

export function createGameplay(
  scene: THREE.Scene,
  world: WorldData,
  audio: GameAudio,
): Gameplay {
  const playerVis: PlayerVisual = createPlayerMesh();
  scene.add(playerVis.group);
  const weaponVis = createWeaponMesh();
  playerVis.rightArm.add(weaponVis.group);
  weaponVis.set("hide");

  const player = {
    x: world.spawn.x,
    y: 0,
    z: world.spawn.z,
    yaw: world.spawn.yaw,
    vy: 0,
    grounded: true,
    health: 100,
    vehicle: null as Vehicle | null,
    walkPhase: 0,
    iFrames: 0,
    regenT: 0,
    walkSpeed: 0,
    coyote: 0.12,
    jumpLock: false,
    state: "idle" as PlayerMoveState,
  };

  let vid = 1;
  const vehicles: Vehicle[] = [];

  function addVehicle(
    type: VehicleType,
    x: number,
    z: number,
    yaw: number,
    color: number,
    mode: DriveMode,
  ): Vehicle {
    const visual = createVehicleMesh(type, color);
    scene.add(visual.group);
    visual.name = REGIONS[world.region].vehicleNames[type] ?? visual.name;
    const v: Vehicle = {

      id: vid++,
      type,
      mode,
      x,
      y: 0,
      z,
      yaw,
      vx: 0,
      vz: 0,
      vy: 0,
      health: 100,
      visual,
      stats: vehicleStats(type),
      color,
      aiTx: x,
      aiTz: z,
      raceIndex: 0,
      smoke: 0,
      occupied: mode === "traffic" || mode === "police" || mode === "race",
      hot: false,
      grounded: true,
      stuckT: 0,
      roll: 0,
      pitch: 0,
      slip: 0,
    };
    vehicles.push(v);
    return v;
  }

  addVehicle(
    world.starterCar.type,
    world.starterCar.x,
    world.starterCar.z,
    world.starterCar.yaw,
    world.starterCar.color,
    "parked",
  );
  for (const p of world.parked) {
    addVehicle(p.type, p.x, p.z, p.yaw, p.color, "parked");
  }

  const trafficTypes: VehicleType[] = ["sedan", "suv", "pickup", "sports"];
  for (let i = 0; i < 8; i++) {
    const ix = ROAD_XS[i % ROAD_XS.length]!;
    const iz = ROAD_ZS[Math.floor(i / 2) % ROAD_ZS.length]!;
    const type = trafficTypes[i % trafficTypes.length]!;
    const v = addVehicle(type, ix, iz + 12, 0, COLORS[i % COLORS.length]!, "traffic");
    pickTrafficTarget(v);
  }

  const peds: Ped[] = [];
  for (let i = 0; i < 10; i++) {
    const mesh = createPedMesh(i + 3);
    scene.add(mesh);
    const side = i % 2 === 0 ? -1 : 1;
    const along = ROAD_XS[i % ROAD_XS.length]!;
    const fighter = i % 5 === 0;
    peds.push(
      makePed(mesh, along + side * (ROAD_W / 2 + 3.4), -140 + i * 28, i % 2 === 0 ? 0 : Math.PI, 1.35 + (i % 3) * 0.15, {
        fighter,
        idle: Math.random() * 4,
        t: i * 1.7,
      }),
    );
  }

  type Bolt = {
    live: boolean;
    x: number;
    y: number;
    z: number;
    vx: number;
    vz: number;
    life: number;
    dmg: number;
    from: "player" | "cop" | "hostile";
    gadget: EquipId | null;
    mesh: THREE.Mesh;
  };
  const bolts: Bolt[] = [];
  for (let i = 0; i < 24; i++) {
    const mesh = createBoltMesh(i % 3 === 0 ? 0xff5a6a : 0xffd24a);
    scene.add(mesh);
    bolts.push({ live: false, x: 0, y: 0, z: 0, vx: 0, vz: 0, life: 0, dmg: 0, from: "player", gadget: null, mesh });
  }
  type Impact = { live: boolean; t: number; mesh: THREE.Mesh };
  const impacts: Impact[] = [];
  for (let i = 0; i < 14; i++) {
    const mesh = createBoltMesh(0xe8eef4);
    mesh.scale.set(0.5, 0.5, 0.5);
    scene.add(mesh);
    impacts.push({ live: false, t: 0, mesh });
  }
  type Hostile = {
    live: boolean;
    kind: "thug" | "security";
    x: number;
    z: number;
    yaw: number;
    hp: number;
    fireT: number;
    stunT: number;
    downT: number;
    mesh: THREE.Group;
  };
  const hostiles: Hostile[] = [];
  for (let i = 0; i < 6; i++) {
    const mesh = createHostileMesh(i % 2 === 0 ? "thug" : "security");
    mesh.visible = false;
    scene.add(mesh);
    hostiles.push({
      live: false,
      kind: i % 2 === 0 ? "thug" : "security",
      x: 0,
      z: 0,
      yaw: 0,
      hp: 40,
      fireT: 0,
      stunT: 0,
      downT: 0,
      mesh,
    });
  }
  type Dummy = { live: boolean; x: number; z: number; hp: number; mesh: THREE.Group };
  const dummies: Dummy[] = [];
  for (let i = 0; i < 6; i++) {
    const mesh = createDummyMesh();
    mesh.visible = false;
    scene.add(mesh);
    dummies.push({ live: false, x: 0, z: 0, hp: 1, mesh });
  }
  type Prop = { x: number; z: number; vx: number; vz: number; mesh: THREE.Group };
  const props: Prop[] = [];
  const coneSpots = [
    { x: 28, z: 12 },
    { x: 34, z: 16 },
    { x: 48, z: -18 },
    { x: 40, z: -20 },
    { x: 100, z: -76 },
    { x: 108, z: -74 },
  ];
  for (const s of coneSpots) {
    const mesh = createConeMesh();
    mesh.position.set(s.x, 0, s.z);
    scene.add(mesh);
    props.push({ x: s.x, z: s.z, vx: 0, vz: 0, mesh });
  }
  const cacheEnts: { id: string; item: EquipId; x: number; z: number; mesh: THREE.Group }[] = [];
  const kitEnts: { id: string; x: number; z: number; mesh: THREE.Group; t: number }[] = [];
  type LootDrop = {
    id: string;
    x: number;
    z: number;
    cash: number;
    item: ItemId | null;
    life: number;
    mesh: THREE.Group;
    claimed: boolean;
  };
  const lootDrops: LootDrop[] = [];
  const claimedLoot = new Set<string>();
  let worldEvent: { id: string; name: string; x: number; z: number; t: number; marker: THREE.Group } | null = null;
  let worldEventCd = 18;
  let rangeSession: { t: number; hits: number; shots: number; mode: "range" | "time" } | null = null;
  let hitDir = 0;
  let hitDirT = 0;
  let gunfireT = 0;
  let copShotT = 0;
  let smokeT = 0;
  const smokeMesh = createPadMesh(0x8b98a8, 1.2, 6.5);
  smokeMesh.visible = false;
  scene.add(smokeMesh);
  let empT = 0;

  function syncWeaponVis() {
    if (player.vehicle || drone.active || sports.active || combat.equipped === "fists") {
      weaponVis.set("hide");
      return;
    }
    const def = EQUIP[combat.equipped];
    if (def.slot === "melee") weaponVis.set("melee");
    else if (def.slot === "compact") weaponVis.set("compact");
    else if (def.slot === "special") weaponVis.set("special");
    else weaponVis.set("primary");
  }

  function storeAmmo() {
    const def = EQUIP[combat.equipped];
    if (def.kind === "ranged" || def.kind === "gadget") {
      ammo[combat.equipped] = { mag: combat.mag, reserve: combat.reserve };
    }
  }

  function loadEquipped(id: EquipId) {
    storeAmmo();
    combat.equipped = owned.has(id) ? id : "fists";
    const def = EQUIP[combat.equipped];
    if (def.kind === "ranged" || def.kind === "gadget") {
      const p = fillAmmo(def, ammo[combat.equipped]);
      ammo[combat.equipped] = p;
      combat.mag = p.mag;
      combat.reserve = p.reserve;
    } else {
      combat.mag = 0;
      combat.reserve = 0;
    }
    combat.switchT = 0.18;
    combat.action = "idle";
    syncWeaponVis();
  }

  function pickSlot(slot: EquipSlot) {
    if (!canSwitch(combat)) return false;
    const id = slotItem(owned, slot);
    if (slot !== "unarmed" && id === "fists") return false;
    loadEquipped(id);
    return true;
  }

  function spawnBolt(
    x: number,
    y: number,
    z: number,
    yaw: number,
    dmg: number,
    from: Bolt["from"],
    spread: number,
    gadget: EquipId | null,
    speed = 42,
  ) {
    const b = bolts.find((o) => !o.live);
    if (!b) return;
    const jitter = (Math.random() - 0.5) * spread * 2;
    const dir = yawToDir(yaw + jitter);
    b.live = true;
    b.x = x + dir.x * 0.6;
    b.y = y;
    b.z = z + dir.z * 0.6;
    b.vx = dir.x * speed;
    b.vz = dir.z * speed;
    b.life = 0.7;
    b.dmg = dmg;
    b.from = from;
    b.gadget = gadget;
    b.mesh.visible = true;
    b.mesh.position.set(b.x, b.y, b.z);
  }

  function spark(x: number, z: number) {
    const im = impacts.find((o) => !o.live);
    if (!im) return;
    im.live = true;
    im.t = 0.18;
    im.mesh.visible = true;
    im.mesh.position.set(x, 1.1, z);
  }

  function punchProps(x: number, z: number, nx: number, nz: number, force: number) {
    for (const p of props) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < 2.4) {
        p.vx += nx * force;
        p.vz += nz * force;
      }
    }
  }

  function takeHostile(kind: "thug" | "security", x: number, z: number) {
    const h = hostiles.find((o) => !o.live);
    if (!h) return;
    h.live = true;
    h.kind = kind;
    h.x = x;
    h.z = z;
    h.yaw = Math.random() * Math.PI * 2;
    h.hp = kind === "security" ? 55 : 38;
    h.fireT = 0.4 + Math.random();
    h.stunT = 0;
    h.downT = 0;
    h.mesh.visible = true;
  }

  function clearHostiles() {
    for (const h of hostiles) {
      h.live = false;
      h.mesh.visible = false;
    }
  }

  function spawnWorldEvent(id?: string) {
    if (worldEvent) return false;
    const spec = id ? EVENTS.find((e) => e.id === id) : EVENTS[Math.floor(Math.random() * EVENTS.length)]!;
    if (!spec) return false;
    const marker = createMarkerMesh(0xff5a6a);
    marker.position.set(spec.x, 0, spec.z);
    scene.add(marker);
    worldEvent = { id: spec.id, name: spec.name, x: spec.x, z: spec.z, t: 90, marker };
    for (let i = 0; i < spec.n; i++) {
      takeHostile(spec.kind, spec.x + (i - 1) * 3.2, spec.z + (i % 2) * 2.4);
    }
    showToast(spec.name, 2.2, "heat");
    return true;
  }

  function clearEvent() {
    if (!worldEvent) return;
    scene.remove(worldEvent.marker);
    worldEvent = null;
    worldEventCd = 28 + Math.random() * 20;
  }

  function startRangeMode(mode: "range" | "time") {
    if (rangeSession) return false;
    closeDeal();
    for (let i = 0; i < RANGE_SPOTS.length; i++) {
      const p = RANGE_SPOTS[i]!;
      const d = dummies[i];
      if (!d) continue;
      d.live = true;
      d.x = p.x;
      d.z = p.z;
      d.hp = 1;
      d.mesh.visible = true;
      d.mesh.position.set(p.x, 0, p.z);
    }
    rangeSession = { t: mode === "time" ? 18 : 40, hits: 0, shots: 0, mode };
    showToast(mode === "time" ? "TIME ATTACK" : "TARGET RANGE", 1.6, "ok");
    return true;
  }

  function endRange(pay: boolean) {
    if (!rangeSession) return;
    for (const d of dummies) {
      d.live = false;
      d.mesh.visible = false;
    }
    const hits = rangeSession.hits;
    const shots = Math.max(1, rangeSession.shots);
    const acc = Math.round((hits / shots) * 100);
    if (hits > rangeBest) rangeBest = hits;
    if (pay && hits >= 4) {
      const prize = rangeSession.mode === "time" ? TIMEATTACK_PAY : RANGE_PAY;
      const bonus = hits >= 6 ? 80 : 0;
      credit(prize + bonus, false);
      flashPay(prize + bonus);
      addRep(8);
      persist();
      audio.cash();
      showToast(`RANGE  ${hits} HITS  ${acc}%`, 2.4, "money");
    } else {
      showToast(`RANGE  ${hits} HITS  ${acc}%`, 2.2, "ok");
    }
    rangeSession = null;
  }

  function hurtPlayer(amt: number, fromX: number, fromZ: number) {
    if (player.iFrames > 0 || sports.active) return;
    const blocked = combat.block && EQUIP[combat.equipped].kind !== "ranged" ? 0.4 : 1;
    player.health = clampHealth(player.health - amt * blocked);
    player.iFrames = 0.55;
    player.regenT = 0;
    const dx = player.x - fromX;
    const dz = player.z - fromZ;
    const f = yawToDir(player.yaw);
    const r = { x: f.z, z: -f.x };
    hitDir = dx * r.x + dz * r.z;
    hitDirT = 0.55;
    traumaRef.value = Math.min(1, traumaRef.value + 0.18);
    audio.hit(0.8);
    if (player.health <= 0) {
      combat.action = "defeated";
    }
  }

  function fighting() {
    return canFight({
      driving: !!player.vehicle,
      entering: player.state === "entering" || player.state === "exiting" || !!takeover,
      drone: drone.active,
      sport: sports.active,
      defeated: combat.action === "defeated" || wasted,
    });
  }

  const copPool: Vehicle[] = [];
  function placeCop(c: Vehicle, px: number, pz: number) {
    const p = spawnAwayFrom(px, pz, 80, 140);
    c.x = p.x;
    c.z = p.z;
    c.y = 0;
    c.vx = 0;
    c.vz = 0;
    c.vy = 0;
    c.stuckT = 0;
    c.health = 100;
    c.grounded = true;
    c.yaw = Math.atan2(-(px - p.x), -(pz - p.z));
    c.visual.group.visible = true;
  }
  function ensureCops(n: number) {
    const px = player.vehicle ? player.vehicle.x : player.x;
    const pz = player.vehicle ? player.vehicle.z : player.z;
    while (copPool.length < n) {
      const spawn = spawnAwayFrom(px, pz, 80, 140);
      const c = addVehicle("police", spawn.x, spawn.z, 0, 0xf4f6fa, "police");
      copPool.push(c);
    }
    for (let i = 0; i < copPool.length; i++) {
      const c = copPool[i]!;
      if (i < n) {
        if (c.mode !== "player") {
          if (c.mode !== "police") {
            c.mode = "police";
            placeCop(c, px, pz);
          }
        }
      } else if (c.mode === "police") {
        c.mode = "parked";
        c.vx = 0;
        c.vz = 0;
        c.stuckT = 0;
        const lot = world.landmarks.police;
        c.x = lot.x + (i - n) * 6;
        c.z = lot.z;
      }
    }
  }

  const save = loadSave();
  let wanted = 0;
  let unseen = 0;
  let heat: HeatStatus = "none";
  let heatToastLock = 0;
  let money = safeMoney(save.money);
  let busted = false;
  let wasted = false;
  let toast: string | null = null;
  let toastT = 0;
  let toastKind: "info" | "money" | "heat" | "fail" | "ok" = "info";
  let prompt: string | null = null;
  let promptSub: string | null = null;
  let interactLabel = "Enter";
  let night = false;
  let timeOfDay = 0.58;
  let envCamYaw = 0;
  let aimAssistOn = false;
  let copCap = 4;
  let pedCull = 150;
  let trafficCull = 160;
  let skipFarAi = false;
  let simT = 0;
  let payoutFlash: string | null = null;
  let payoutFlashT = 0;
  let canReset = false;
  let recoverLock = 0;
  let missionBusy = false;
  let camSnap = false;
  const completed = new Set<string>(save.completed);
  let droneOwned = save.drone;
  const tokensGot = new Set<string>(save.tokens);
  const stuntBest: Record<string, number> = { ...save.stunts };
  const living = loadLiving(save);
  let streetRep = living.streetRep;
  const inv = living.inventory;
  const hotItems = living.hotItems;
  let droneUp = living.droneUp;
  const vendorFam = living.vendorFam;
  const findsGot = new Set<string>(living.finds);
  const lastHoldup = living.lastHoldup;
  let lastRob = living.lastRob;
  let areaHeat = 0;
  let forceResistFlag = false;
  let qaDrop: LootSpec | null = null;
  let demand: { type: VehicleType; bonus: number } | null =
    living.demandType ? { type: living.demandType, bonus: living.demandBonus } : null;
  let unsecured = 0;
  let cleanT = 0;
  let bagOpen = false;
  let econLock = false;
  let seeded = (save.money + streetRep * 17) | 0;

  const sports = createSports(scene, audio, save.athlete, world.region);
  let regionRep = { ...emptyRegionRep(), ...save.regionRep };
  let pendingTravel: RegionId | null = null;
  const visited = new Set<RegionId>(save.visited ?? ["neon"]);
  visited.add(world.region);

  if (save.arriveAirport && world.airport) {
    player.x = world.airport.x + 6;
    player.z = world.airport.z + 10;
    player.yaw = 0;
    if (vehicles[0] && vehicles[0].mode === "parked") {
      vehicles[0].x = world.airport.x + 12;
      vehicles[0].z = world.airport.z + 8;
    }
    showToast(`ARRIVED  ${REGIONS[world.region].city.toUpperCase()}`, 2.8, "ok");
  }


  const combatSave = loadCombat(save.combat);
  const owned = new Set<EquipId>(combatSave.owned);
  const ammo: Partial<Record<EquipId, { mag: number; reserve: number }>> = { ...combatSave.ammo };
  const cachesGot = new Set<string>(combatSave.caches);
  let rangeBest = combatSave.rangeBest;
  const combat: CombatState = emptyCombat();
  combat.equipped = owned.has(combatSave.equipped) ? combatSave.equipped : "fists";
  const def0 = EQUIP[combat.equipped];
  const pack0 = fillAmmo(def0, ammo[combat.equipped]);
  combat.mag = pack0.mag;
  combat.reserve = pack0.reserve;
  ammo[combat.equipped] = pack0;

  for (const c of CACHES) {
    const mesh = createCrateMesh();
    mesh.position.set(c.x, 0, c.z);
    mesh.visible = !cachesGot.has(c.id) && world.region === "neon";
    scene.add(mesh);
    cacheEnts.push({ ...c, mesh });
  }
  if (world.region !== "neon") {
    const extra = [
      { id: `${world.region}-cache-1`, item: "flash-tap" as EquipId, x: -200, z: -40 },
      { id: `${world.region}-cache-2`, item: "cinder-pipe" as EquipId, x: 196, z: 56 },
    ];
    for (const c of extra) {
      const mesh = createCrateMesh();
      mesh.position.set(c.x, 0, c.z);
      mesh.visible = !cachesGot.has(c.id);
      scene.add(mesh);
      cacheEnts.push({ ...c, mesh });
    }
  }
  for (const k of KITS) {

    const mesh = createKitMesh();
    mesh.position.set(k.x, 0, k.z);
    scene.add(mesh);
    kitEnts.push({ ...k, mesh, t: 0 });
  }
  const supplyPad = createPadMesh(0xff8ad4, 1.8, 2.8);
  supplyPad.position.set(SUPPLY.x, 0.08, SUPPLY.z + 8);
  scene.add(supplyPad);

  function persist() {
    writeSave({
      version: 6,
      money: safeMoney(money),
      completed: [...completed],
      drone: droneOwned,
      tokens: [...tokensGot],
      stunts: stuntBest,
      streetRep,
      inventory: { ...inv },
      hotItems: { ...hotItems },
      droneUp,
      vendorFam: { ...vendorFam },
      finds: [...findsGot],
      lastHoldup: { ...lastHoldup },
      lastRob,
      demandType: demand?.type ?? null,
      demandBonus: demand?.bonus ?? 0,
      athlete: sports.serialize(),
      combat: {
        owned: [...owned],
        ammo: { ...ammo },
        caches: [...cachesGot],
        equipped: combat.equipped,
        rangeBest,
      },
      region: world.region,
      regionRep,
      arriveAirport: false,
      visited: [...visited],
    });

  }

  function showToast(s: string, dur = 2.4, kind: typeof toastKind = "info") {
    toast = s;
    toastT = dur;
    toastKind = kind;
  }

  function addRep(n: number, silent = false) {
    const add = Math.round(Number.isFinite(n) ? n : 0);
    if (add <= 0) return;
    const prev = streetRep;
    streetRep = Math.max(0, Math.min(9999, streetRep + add));
    regionRep[world.region] = Math.max(regionRep[world.region], streetRep);

    if (streetRep > prev && !silent) audio.repUp();
  }

  function flashPay(amount: number) {
    payoutFlash = `+$${Math.round(amount).toLocaleString()}`;
    payoutFlashT = 2.1;
  }

  function credit(amount: number, illicit: boolean) {
    const n = Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0));
    if (!n) return;
    money = safeMoney(money + n);
    if (illicit) unsecured = Math.min(money, unsecured + n);
  }

  function debit(amount: number): boolean {
    const n = Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0));
    if (money < n) return false;
    money = safeMoney(money - n);
    unsecured = Math.min(unsecured, money);
    return true;
  }

  function addWanted(amt: number) {
    if (amt <= 0) return;
    const prev = Math.floor(wanted);
    wanted = Math.min(5, wanted + amt);
    unseen = 0;
    if (heat !== "pursuit") {
      heat = "pursuit";
      showToast("LOSE THE HEAT", 2.2, "heat");
    }
    if (Math.floor(wanted) > prev) {
      audio.wantedUp();
      if (prev === 0) showToast("HEAT RISING", 2.2, "heat");
    }
  }

  function pickTrafficTarget(v: Vehicle) {
    const xi = ROAD_XS.reduce(
      (best, x, i) => (Math.abs(x - v.x) < Math.abs(ROAD_XS[best]! - v.x) ? i : best),
      0,
    );
    const zi = ROAD_ZS.reduce(
      (best, z, i) => (Math.abs(z - v.z) < Math.abs(ROAD_ZS[best]! - v.z) ? i : best),
      0,
    );
    let nxi = xi;
    let nzi = zi;
    const dir = Math.floor(Math.random() * 4);
    if (dir === 0) nxi = Math.min(ROAD_XS.length - 1, xi + 1);
    if (dir === 1) nxi = Math.max(0, xi - 1);
    if (dir === 2) nzi = Math.min(ROAD_ZS.length - 1, zi + 1);
    if (dir === 3) nzi = Math.max(0, zi - 1);
    if (nxi === xi && nzi === zi) nxi = (xi + 1) % ROAD_XS.length;
    v.aiTx = ROAD_XS[nxi]!;
    v.aiTz = ROAD_ZS[nzi]!;
  }

  function laneOffset(v: Vehicle) {
    const dx = v.aiTx - v.x;
    const dz = v.aiTz - v.z;
    const len = Math.hypot(dx, dz) || 1;
    const fx = dx / len;
    const fz = dz / len;
    const rx = -fz;
    const rz = fx;
    return { x: v.aiTx + rx * 3.2, z: v.aiTz + rz * 3.2, fx, fz };
  }

  type ActiveMission = {
    id: MissionId;
    title: string;
    objective: string;
    reward: number;
    phase: MissionPhase;
    timer: number;
    elapsed: number;
    next: number;
    collected: number;
    markers: THREE.Group[];
    crates: THREE.Group[];
    extras: number[];
    paid: boolean;
  };

  let mission: ActiveMission | null = null;
  const hubMarkers = new Map<MissionId, THREE.Group>();

  const HUBS: { id: MissionId; title: string; x: number; z: number; color: number }[] = [
    { id: "delivery", title: "THE DELIVERY", x: -84, z: -12, color: 0x3ee0d0 },
    { id: "getaway", title: "GETAWAY", x: 20, z: 20, color: 0xff6b4a },
    { id: "race", title: "STREET RACE", x: -84, z: -84, color: 0x7dffb3 },
    { id: "pickup", title: "THE PICKUP", x: 42, z: -24, color: 0x7ec8ff },
    { id: "hotcar", title: "HOT CAR", x: -126, z: -126, color: 0xff8ad4 },
    { id: "timetrial", title: "TIME TRIAL", x: 84, z: 0, color: 0xe8eef4 },
  ];

  for (const h of HUBS) {
    const m = createMarkerMesh(h.color);
    m.position.set(h.x, 0, h.z);
    scene.add(m);
    hubMarkers.set(h.id, m);
  }

  const garagePad = createPadMesh(0x3ee0d0, 3.4, 5.2);
  garagePad.position.set(world.landmarks.garage.x, 0.08, world.landmarks.garage.z);
  scene.add(garagePad);

  const techPad = createPadMesh(0x7ec8ff, 1.6, 2.4);
  techPad.position.set(world.landmarks.tech.x, 0.08, world.landmarks.tech.z);
  scene.add(techPad);

  function retireVehicle(v: Vehicle) {
    v.health = 0;
    v.mode = "parked";
    v.occupied = false;
    v.hot = false;
    v.vx = 0;
    v.vz = 0;
    v.visual.group.visible = false;
    v.x = 380;
    v.z = 380;
  }

  function clearMissionVisuals(m: ActiveMission) {
    for (const g of m.markers) scene.remove(g);
    for (const g of m.crates) scene.remove(g);
    for (const id of m.extras) {
      const v = vehicles.find((c) => c.id === id);
      if (v && v.mode !== "player") retireVehicle(v);
    }
  }

  function failMission(reason: string) {
    if (!mission || missionBusy) return;
    missionBusy = true;
    clearMissionVisuals(mission);
    audio.fail();
    showToast(reason, 2.6, "fail");
    mission = null;
    missionBusy = false;
  }

  function winMission() {
    if (!mission || missionBusy || mission.paid) return;
    missionBusy = true;
    mission.paid = true;
    const first = !completed.has(mission.id);
    const reward = first ? mission.reward : 0;
    credit(reward, false);
    completed.add(mission.id);
    addRep(first ? 28 : 8);
    audio.success();
    showToast(first ? "JOB COMPLETE" : "REPLAY COMPLETE", 2.6, "ok");
    if (reward > 0) flashPay(reward);
    clearMissionVisuals(mission);
    const hub = hubMarkers.get(mission.id);
    if (hub) hub.visible = true;
    mission = null;
    persist();
    missionBusy = false;
  }

  function addObjMarker(x: number, z: number, color = 0x3ee0d0) {
    const m = createMarkerMesh(color);
    m.position.set(x, 0, z);
    scene.add(m);
    return m;
  }

  function startMission(id: MissionId) {
    if (mission || missionBusy) return;
    if (side) clearSide();
    const hub = HUBS.find((h) => h.id === id)!;
    const markers: THREE.Group[] = [];
    const crates: THREE.Group[] = [];
    const extras: number[] = [];
    const base = {
      id,
      title: hub.title,
      objective: "",
      reward: 1000,
      phase: "go",
      timer: 0,
      elapsed: 0,
      next: 0,
      collected: 0,
      markers,
      crates,
      extras,
      paid: false,
    };

    if (id === "delivery") {
      const crate = createCrateMesh();
      crate.position.set(112, 0, -42);
      scene.add(crate);
      crates.push(crate);
      markers.push(addObjMarker(112, -42, 0x3ee0d0));
      mission = {
        ...base,
        reward: 1200,
        phase: "pickup",
        timer: 110,
        objective: "Collect the crate at Pearl Hotel",
      };
    } else if (id === "getaway") {
      wanted = Math.max(wanted, 3);
      unseen = 0;
      heat = "pursuit";
      mission = {
        ...base,
        reward: 1800,
        phase: "lose",
        objective: "Lose the County units",
      };
      showToast("HEAT ON YOU — GET GONE", 2.6, "heat");
    } else if (id === "race") {
      for (const p of LOOP) markers.push(addObjMarker(p.x, p.z, 0x7dffb3));
      const racer = addVehicle("sports", -90, -84, Math.PI / 2, 0x2ee6d6, "race");
      racer.raceIndex = 0;
      const racer2 = addVehicle("sedan", -90, -78, Math.PI / 2, 0xf2f2f0, "race");
      racer2.raceIndex = 0;
      extras.push(racer.id, racer2.id);
      mission = {
        ...base,
        reward: 2500,
        phase: "countdown",
        timer: 3.2,
        next: 0,
        objective: "Hold the line — race starts",
      };
    } else if (id === "pickup") {
      for (const p of PICKUPS) {
        const c = createCrateMesh();
        c.position.set(p.x, 0, p.z);
        scene.add(c);
        crates.push(c);
        markers.push(addObjMarker(p.x, p.z, 0x7ec8ff));
      }
      mission = {
        ...base,
        reward: 900,
        phase: "collect",
        collected: 0,
        objective: "Collect 4 lockboxes  0/4",
      };
    } else if (id === "hotcar") {
      const stolen = addVehicle("sports", -110, -146, Math.PI / 2, 0xb8fff0, "parked");
      extras.push(stolen.id);
      markers.push(addObjMarker(-110, -146, 0xff8ad4));
      mission = {
        ...base,
        reward: 2000,
        phase: "steal",
        objective: "Take the marked Solara from Cinder Lot",
      };
    } else if (id === "timetrial") {
      for (const p of LOOP) markers.push(addObjMarker(p.x, p.z, 0xe8eef4));
      mission = {
        ...base,
        reward: 1500,
        phase: "run",
        elapsed: 0,
        next: 0,
        objective: "Hit every gate — clock is live",
      };
    }
    showToast(hub.title, 2.0, "ok");
  }

  function nearestHub(x: number, z: number) {
    let best: (typeof HUBS)[number] | null = null;
    let bestD = 11;
    for (const h of HUBS) {
      if (mission) continue;
      const d = Math.hypot(h.x - x, h.z - z);
      if (d < bestD) {
        bestD = d;
        best = h;
      }
    }
    return best;
  }

  function nearestVehicle(x: number, z: number, max = 5.8) {
    let best: Vehicle | null = null;
    let bestD = max;
    for (const v of vehicles) {
      if (v.mode === "player" || v.health <= 0) continue;
      const d = Math.hypot(v.x - x, v.z - z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  function spawnFlee(x: number, z: number, fromX: number, fromZ: number) {
    const yaw = Math.atan2(-(x - fromX), -(z - fromZ)) + Math.PI;
    if (peds.length >= 14) {
      const idle = peds.find((p) => !p.alive || p.state === "down");
      if (!idle) return;
      idle.x = x;
      idle.z = z;
      idle.yaw = yaw;
      idle.speed = 4.4;
      idle.alive = true;
      idle.flee = 3.8;
      idle.idle = 0;
      idle.t = 0;
      idle.fighter = false;
      idle.hp = pedMaxHp(false);
      idle.state = "flee";
      idle.downT = 0;
      idle.attackT = 0;
      idle.dropped = true;
      idle.robbed = true;
      idle.mesh.rotation.set(0, 0, 0);
      idle.mesh.visible = true;
      scene.add(idle.mesh);
      return;
    }
    const mesh = createPedMesh(9 + (vid % 5));
    scene.add(mesh);
    peds.push(
      makePed(mesh, x, z, yaw, 4.4, {
        flee: 3.8,
        state: "flee",
        dropped: true,
        robbed: true,
      }),
    );
  }

  function copRange(x: number, z: number) {
    let best = 999;
    for (const v of vehicles) {
      if (v.type !== "police" || v.health <= 0 || v.mode === "player") continue;
      const d = Math.hypot(v.x - x, v.z - z);
      if (d < best) best = d;
    }
    return best;
  }

  function countWitnesses(x: number, z: number, skip: Ped | null = null) {
    let n = 0;
    for (const q of peds) {
      if (q === skip || !q.alive || q.state === "down") continue;
      if (Math.hypot(q.x - x, q.z - z) < 16) n++;
    }
    return n;
  }

  function panicArea(x: number, z: number, r = 16) {
    for (const q of peds) {
      if (!q.alive || q.state === "down" || q.state === "fight") continue;
      if (Math.hypot(q.x - x, q.z - z) < r) {
        q.state = "flee";
        q.flee = Math.max(q.flee, 3.4);
      }
    }
  }

  function recyclePed(p: Ped) {
    p.alive = true;
    p.fighter = Math.random() < 0.2;
    p.hp = pedMaxHp(p.fighter);
    p.state = "walk";
    p.downT = 0;
    p.attackT = 0;
    p.dropped = false;
    p.robbed = false;
    p.flee = 0;
    p.idle = Math.random() * 3;
    p.t = 0;
    p.speed = 1.35 + Math.random() * 0.35;
    p.x = ROAD_XS[Math.floor(Math.random() * ROAD_XS.length)]! + (Math.random() > 0.5 ? 10 : -10);
    p.z = ROAD_ZS[Math.floor(Math.random() * ROAD_ZS.length)]! + 12;
    p.mesh.rotation.set(0, 0, 0);
    p.mesh.visible = true;
  }

  function liveLootCount() {
    let n = 0;
    for (const l of lootDrops) if (!l.claimed && l.life > 0) n++;
    return n;
  }

  function despawnLoot(l: LootDrop) {
    l.claimed = true;
    l.life = 0;
    l.mesh.visible = false;
    scene.remove(l.mesh);
  }

  function spawnLoot(spec: LootSpec, x: number, z: number, salt: number) {
    if (!spec.cash && !spec.item) return;
    const id = lootId(salt, x, z);
    if (claimedLoot.has(id)) return;
    claimedLoot.add(id);
    while (liveLootCount() >= MAX_LOOT) {
      let oldest: LootDrop | null = null;
      for (const l of lootDrops) {
        if (l.claimed) continue;
        if (!oldest || l.life < oldest.life) oldest = l;
      }
      if (!oldest) break;
      despawnLoot(oldest);
    }
    const mesh = createLootMesh(!spec.item);
    const ox = x + (rollOff(salt) - 0.5) * 1.1;
    const oz = z + (rollOff(salt + 3) - 0.5) * 1.1;
    mesh.position.set(ox, 0, oz);
    scene.add(mesh);
    lootDrops.push({
      id,
      x: ox,
      z: oz,
      cash: spec.cash,
      item: spec.item,
      life: LOOT_LIFE,
      mesh,
      claimed: false,
    });
  }

  function rollOff(salt: number) {
    const x = Math.sin(salt * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  }

  function nearestLoot(x: number, z: number, max = 2.15) {
    let best: LootDrop | null = null;
    let bestD = max;
    for (const l of lootDrops) {
      if (l.claimed || l.life <= 0) continue;
      const d = Math.hypot(l.x - x, l.z - z);
      if (d < bestD) {
        bestD = d;
        best = l;
      }
    }
    return best;
  }

  function nearestCache(x: number, z: number, max = 2.2) {
    let best: (typeof cacheEnts)[number] | null = null;
    let bestD = max;
    for (const c of cacheEnts) {
      if (!c.mesh.visible || cachesGot.has(c.id)) continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  function tryPickup(): boolean {
    if (player.vehicle) return false;
    const px = player.x;
    const pz = player.z;
    const cache = nearestCache(px, pz);
    const drop = nearestLoot(px, pz);
    const cacheD = cache ? Math.hypot(cache.x - px, cache.z - pz) : 99;
    const dropD = drop ? Math.hypot(drop.x - px, drop.z - pz) : 99;
    if (cache && cacheD <= dropD) {
      cachesGot.add(cache.id);
      owned.add(cache.item);
      cache.mesh.visible = false;
      loadEquipped(cache.item);
      persist();
      audio.pickup();
      showToast(`FOUND  ${EQUIP[cache.item].name}`, 2, "ok");
      addRep(8);
      return true;
    }
    if (!drop) return false;
    drop.claimed = true;
    drop.life = 0;
    drop.mesh.visible = false;
    scene.remove(drop.mesh);
    if (drop.cash > 0) {
      credit(drop.cash, true);
      flashPay(drop.cash);
      audio.cash();
    } else audio.pickup();
    if (drop.item) {
      const tx = addItem(inv, hotItems, drop.item, 1, true);
      if (tx.ok) {
        showToast(
          drop.cash > 0
            ? `PICKED UP  ${formatCash(drop.cash)}  +  ${ITEMS[drop.item].name}`
            : `PICKED UP  ${ITEMS[drop.item].name}`,
          1.8,
          drop.cash > 0 ? "money" : "ok",
        );
      } else if (drop.cash > 0) {
        showToast(`PICKED UP  ${formatCash(drop.cash)}`, 1.8, "money");
      } else showToast("BAG FULL", 1.4, "fail");
    } else if (drop.cash > 0) {
      showToast(`PICKED UP  ${formatCash(drop.cash)}`, 1.8, "money");
    }
    persist();
    return true;
  }

  function knockdown(p: Ped) {
    p.state = "down";
    p.alive = true;
    p.flee = 0;
    p.downT = 4;
    p.attackT = 0;
    p.hp = 0;
    p.mesh.rotation.z = 1.15;
    if (p.dropped) return;
    p.dropped = true;
    seeded = (seeded + 7) | 0;
    const spec = qaDrop ?? fightLoot(seeded, false);
    qaDrop = null;
    if (spec && (spec.cash || spec.item)) spawnLoot(spec, p.x, p.z, seeded);
  }

  function strikePed(p: Ped, dmg: number, kind: "unarmed" | "melee" | "ranged") {
    if (!p.alive || p.state === "down") return;
    const w = countWitnesses(player.x, player.z, p);
    const copNear = copRange(player.x, player.z) < 24;
    addWanted(assaultHeat(kind, w, copNear));
  areaHeat = Math.min(5, areaHeat + (kind === "ranged" ? 1.6 : 0.85));
    spark(p.x, p.z);
    p.hp -= dmg;
    panicArea(p.x, p.z, 14);
    if (p.hp <= 0) {
      knockdown(p);
      return;
    }
    if (p.fighter || p.state === "fight") {
      p.state = "fight";
      p.flee = 0;
    } else {
      p.state = "flee";
      p.flee = 5;
    }
  }

  function updateLoot(dt: number) {
    for (const l of lootDrops) {
      if (l.claimed) continue;
      l.life -= dt;
      if (l.life <= 0) {
        despawnLoot(l);
        continue;
      }
      l.mesh.rotation.y += dt * 1.2;
      l.mesh.position.y = 0.12 + Math.sin(simT * 3 + l.x) * 0.06;
    }
  }

  function anyBrawl() {
    if (player.vehicle) return false;
    for (const p of peds) {
      if (p.alive && p.state === "fight" && Math.hypot(p.x - player.x, p.z - player.z) < 12) return true;
    }
    return false;
  }

  function theftHeat(v: Vehicle, x: number, z: number) {
    const cops = copRange(x, z);
    const dist = world.districtAt(x, z);

    const busy =
      dist === "Glassline" || dist === "Neon Strip" || dist === "County Precinct";
    if (v.type === "police") {
      let h = 2.2;
      if (cops < 36) h += 0.75;
      if (dist === "County Precinct") h += 0.55;
      return h;
    }
    if (!v.occupied) {
      if (cops < 20) return 0.9 + Math.random() * 0.3;
      if (busy && Math.random() < 0.28) return 0.35;
      return 0;
    }
    let h = 0.5 + Math.random() * 0.35;
    if (busy) h += 0.4;
    if (cops < 38) h += 1.15;
    else if (cops < 72) h += 0.4;
    return h;
  }

  function enterVehicle(v: Vehicle) {
    if (player.vehicle) exitVehicle();
    if (v.health <= 0 || !v.visual.group.visible) return;
    v.mode = "player";
    v.occupied = false;
    v.stuckT = 0;
    player.vehicle = v;
    player.walkSpeed = 0;
    player.state = "driving";
    playerVis.group.visible = false;
    combat.aiming = false;
    combat.wheelOpen = false;
    combat.action = "idle";
    syncWeaponVis();
    audio.enter();
  }

  function safeExitSpot(v: Vehicle) {
    const right = { x: Math.cos(v.yaw), z: -Math.sin(v.yaw) };
    const fwd = yawToDir(v.yaw);
    const dist = v.type === "motorcycle" ? 1.7 : 2.35;
    const cands = [
      { x: v.x - right.x * dist, z: v.z - right.z * dist },
      { x: v.x + right.x * dist, z: v.z + right.z * dist },
      { x: v.x - fwd.x * 3.1, z: v.z - fwd.z * 3.1 },
      { x: v.x + fwd.x * 2.6, z: v.z + fwd.z * 2.6 },
    ];
    for (const c of cands) {
      if (!inPlayable(c.x, c.z, world.region)) continue;

      const r = resolveCircle(c.x, c.z, 0.5, world.colliders);
      if (Math.hypot(r.x - c.x, r.z - c.z) > 0.35) continue;
      let blocked = false;
      for (const o of vehicles) {
        if (o === v || o.health <= 0) continue;
        if (Math.hypot(o.x - r.x, o.z - r.z) < o.stats.radius + 0.4) {
          blocked = true;
          break;
        }
      }
      if (!blocked) return r;
    }
    const fb = nearestRoadPoint(v.x, v.z);
    return resolveCircle(fb.x, fb.z, 0.5, world.colliders);
  }

  function exitVehicle() {
    const v = player.vehicle;
    if (!v) return;
    player.state = "exiting";
    const spot = safeExitSpot(v);
    player.x = spot.x;
    player.z = spot.z;
    player.y = 0;
    player.yaw = v.yaw;
    player.walkSpeed = 0;
    v.mode = "parked";
    v.occupied = false;
    v.vx *= 0.18;
    v.vz *= 0.18;
    player.vehicle = null;
    playerVis.group.visible = true;
    player.state = "idle";
    audio.enter();
  }

  function resetStuckVehicle() {
    const v = player.vehicle;
    if (!v || !canReset) return false;
    if (mission?.id === "race" && mission.phase === "countdown") return false;
    const p = nearestRoadPoint(v.x, v.z);
    const cleared = resolveCircle(p.x, p.z, v.stats.radius + 0.2, world.colliders);
    v.x = cleared.x;
    v.z = cleared.z;
    v.y = 0;
    v.vy = 0;
    v.vx = 0;
    v.vz = 0;
    v.grounded = true;
    v.stuckT = 0;
    canReset = false;
    camSnap = true;
    const alongX = ROAD_XS.some((rx) => Math.abs(rx - v.x) < 4);
    v.yaw = alongX ? (v.z >= 0 ? 0 : Math.PI) : v.x >= 0 ? -Math.PI / 2 : Math.PI / 2;
    showToast("VEHICLE RESET", 1.6, "info");
    return true;
  }

  function recoverToCounty() {
    if (recoverLock > 0) return;
    recoverLock = 2.2;
    showToast("RETURNING TO NEON COUNTY", 2.4, "info");
    camSnap = true;
    const srcX = player.vehicle ? player.vehicle.x : player.x;
    const srcZ = player.vehicle ? player.vehicle.z : player.z;
    const p = nearestRoadPoint(srcX, srcZ);
    const r = resolveCircle(p.x, p.z, 0.8, world.colliders);
    if (player.vehicle) {
      const v = player.vehicle;
      v.x = r.x;
      v.z = r.z;
      v.y = 0;
      v.vx = 0;
      v.vz = 0;
      v.vy = 0;
      v.grounded = true;
      v.stuckT = 0;
    } else {
      player.x = r.x;
      player.z = r.z;
      player.y = 0;
      player.vy = 0;
      player.walkSpeed = 0;
    }
  }

  type Takeover = { v: Vehicle; t: number; dur: number; jack: boolean };
  let takeover: Takeover | null = null;

  function beginTakeover(v: Vehicle) {
    if (v.health <= 0 || v.mode === "player") return;
    if (combat.action === "attacking" || combat.attackT > 0.08) return;
    const spd = Math.hypot(v.vx, v.vz);
    if (!v.occupied && v.type !== "police" && spd > 14) {
      showToast("TOO FAST", 1.2, "info");
      return;
    }
    const jack = v.occupied || v.type === "police";
    const dur = v.type === "police" ? 1.15 : v.occupied ? 0.58 : 0.16;
    player.state = "entering";
    combat.aiming = false;
    combat.wheelOpen = false;
    combat.action = "idle";
    takeover = { v, t: 0, dur, jack };
    v.vx *= 0.12;
    v.vz *= 0.12;
    if (v.occupied) {
      spawnFlee(v.x + Math.cos(v.yaw) * 2.1, v.z - Math.sin(v.yaw) * 2.1, v.x, v.z);
      v.occupied = false;
    }
  }

  function finishTakeover(t: Takeover) {
    const heat = theftHeat(t.v, t.v.x, t.v.z);
    enterVehicle(t.v);
    if (heat > 0.05) {
      addWanted(heat);
      showToast(t.v.type === "police" ? "INTERCEPTOR JACKED" : "VEHICLE TAKEN");
    } else {
      showToast("NO WITNESSES");
    }
    takeover = null;
  }

  const traumaRef = { value: 0 };
  let airT = 0;
  let lastLandPay = 0;

  function onRamp(v: Vehicle): { h: number; t: number; launch: boolean } | null {
    for (const r of world.ramps) {
      const fx = -Math.sin(r.yaw);
      const fz = -Math.cos(r.yaw);
      const rx = Math.cos(r.yaw);
      const rz = -Math.sin(r.yaw);
      const dx = v.x - r.x;
      const dz = v.z - r.z;
      const along = dx * fx + dz * fz + r.length * 0.5;
      const across = dx * rx + dz * rz;
      if (along < 0 || along > r.length || Math.abs(across) > r.width * 0.5) continue;
      const t = along / r.length;
      return { h: t * r.height, t, launch: t > 0.82 };
    }
    return null;
  }

  function driveVehicle(
    v: Vehicle,
    dt: number,
    throttle: number,
    steer: number,
    handbrake: boolean,
  ) {
    const st = v.stats;
    const fwd = yawToDir(v.yaw);
    const fVel = v.vx * fwd.x + v.vz * fwd.z;
    const reverse = fVel >= -0.45 ? 1 : -1;
    const absSpd = Math.abs(fVel);
    const turnEase = THREE.MathUtils.clamp(absSpd / 5.5, 0.18, 1);
    const high = THREE.MathUtils.clamp((absSpd - st.max * 0.42) / Math.max(6, st.max * 0.58), 0, 1);
    const turnMul = turnEase * (1 - st.speedSteer * high);
    if (v.grounded) {
      v.yaw += steer * st.turn * turnMul * reverse * dt;
      if (handbrake && absSpd > 5) {
        v.yaw += steer * st.turn * 0.85 * reverse * dt;
      }
    }

    const f2 = yawToDir(v.yaw);
    let accel = 0;
    const mass = st.mass;
    const ratio = THREE.MathUtils.clamp(absSpd / st.max, 0, 1);
    if (v.grounded) {
      if (throttle > 0) {
        const curve = 1.08 - ratio * 0.62;
        accel = (throttle * st.accel * curve) / mass;
      } else if (throttle < 0) {
        accel =
          fVel > 0.55
            ? (throttle * st.brake) / mass
            : (throttle * st.rev) / mass;
      }
    }
    v.vx += f2.x * accel * dt;
    v.vz += f2.z * accel * dt;

    const fVel2 = v.vx * f2.x + v.vz * f2.z;
    let sx = v.vx - f2.x * fVel2;
    let sz = v.vz - f2.z * fVel2;
    const climateG = tractionFor(
      world.climate,
      v.type,
      world.iceZones.some((z) => v.x > z.minX && v.x < z.maxX && v.z > z.minZ && v.z < z.maxZ),
    );
    const grip = (handbrake ? st.grip * 0.22 : v.grounded ? st.grip : st.grip * 0.12) * climateG;

    const gKeep = Math.exp(-grip * dt);
    sx *= gKeep;
    sz *= gKeep;
    let fwdSpeed = fVel2 * Math.exp(-(handbrake ? 1.1 : 0.32) * dt);
    const max = throttle < 0 && fwdSpeed < 0 ? st.max * 0.38 : st.max;
    if (fwdSpeed > max) fwdSpeed = max;
    if (fwdSpeed < -max * 0.38) fwdSpeed = -max * 0.38;
    v.vx = f2.x * fwdSpeed + sx;
    v.vz = f2.z * fwdSpeed + sz;

    const slip = Math.hypot(sx, sz);
    v.slip = slip;
    const lean = v.type === "motorcycle" ? 0.38 : 0.12;
    const targetRoll = THREE.MathUtils.clamp(-steer * lean * THREE.MathUtils.clamp(absSpd / 18, 0, 1), -0.42, 0.42);
    const targetPitch = THREE.MathUtils.clamp(-throttle * 0.045 * (v.grounded ? 1 : 0.4), -0.08, 0.1);
    const rk = 1 - Math.exp(-9 * dt);
    v.roll += (targetRoll - v.roll) * rk;
    v.pitch += (targetPitch - v.pitch) * rk;

    const steps = Math.max(1, Math.ceil(Math.hypot(v.vx, v.vz) * dt / STEP_MAX));
    const sdt = dt / steps;
    let hitWall = false;
    for (let s = 0; s < steps; s++) {
      v.x += v.vx * sdt;
      v.z += v.vz * sdt;
      const res = resolveCircle(v.x, v.z, st.radius, world.colliders);
      if (res.x !== v.x || res.z !== v.z) {
        const impact = Math.hypot(v.vx, v.vz);
        const nx = res.x - v.x;
        const nz = res.z - v.z;
        v.x = res.x;
        v.z = res.z;
        const into = Math.max(0, -(v.vx * nx + v.vz * nz));
        v.vx *= 0.32;
        v.vz *= 0.32;
        v.vx = THREE.MathUtils.clamp(v.vx, -28, 28);
        v.vz = THREE.MathUtils.clamp(v.vz, -28, 28);
        hitWall = true;
        if (impact > 9 && v.mode === "player") {
          v.health -= Math.min(22, (impact - 9) * 1.15);
          player.health -= Math.min(9, (impact - 9) * 0.32);
          audio.hit(Math.min(1.4, impact / 22));
          traumaRef.value = Math.min(1, traumaRef.value + 0.2);
        }
        void into;
      }
    }
    if (!inPlayable(v.x, v.z, world.region) && v.mode === "player") {

      recoverToCounty();
    } else if (v.x > 236) {
      v.x = 236;
      v.vx *= -0.15;
    }

    if (v.mode === "player") {
      const spd = Math.hypot(v.vx, v.vz);
      if ((spd < 1.35 && Math.abs(throttle) > 0.35 && hitWall) || (spd < 0.45 && Math.abs(throttle) > 0.7)) {
        v.stuckT += dt;
      } else {
        v.stuckT = Math.max(0, v.stuckT - dt * 1.6);
      }
    }

    const ramp = onRamp(v);
    const spd = Math.hypot(v.vx, v.vz);
    if (ramp) {
      v.y = ramp.h;
      v.grounded = !ramp.launch;
      if (ramp.launch && spd > 11) {
        v.vy = Math.max(v.vy, spd * 0.34);
        v.grounded = false;
      } else {
        v.vy = 0;
      }
    } else {
      v.vy -= 28 * dt;
      v.y += v.vy * dt;
      if (v.y <= 0) {
        if (!v.grounded && v.mode === "player" && airT > 0.35) lastLandPay = airT;
        if (!v.grounded && v.mode === "player" && v.vy < -8) {
          traumaRef.value = Math.min(1, traumaRef.value + 0.12);
        }
        v.y = 0;
        v.vy = 0;
        v.grounded = true;
      } else {
        v.grounded = false;
      }
    }
  }

  function integrateAi(v: Vehicle, dt: number, throttle: number, desiredYaw: number) {
    const err = wrapAngle(desiredYaw - v.yaw);
    const steer = THREE.MathUtils.clamp(err * 1.8, -1, 1);
    driveVehicle(v, dt, throttle, steer, false);
  }

  function syncVehicleMesh(v: Vehicle, dt: number) {
    const g = v.visual.group;
    g.position.set(v.x, v.y, v.z);
    const f = yawToDir(v.yaw);
    _look.set(v.x + f.x, v.y, v.z + f.z);
    g.lookAt(_look);
    g.rotateZ(v.roll);
    g.rotateX(v.pitch);
    const spd = Math.hypot(v.vx, v.vz);
    const spin = (spd / Math.max(0.4, v.stats.radius)) * dt;
    for (const w of v.visual.wheels) w.rotation.x += spin;
    if (v.visual.lightbar) {
      const t = performance.now() * 0.01;
      const on = v.mode === "police" && wanted >= 1;
      const mats = [v.visual.lightbar.children[0], v.visual.lightbar.children[1]];
      for (let i = 0; i < mats.length; i++) {
        const mesh = mats[i] as THREE.Mesh;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = on ? (Math.sin(t + i * Math.PI) > 0 ? 2.2 : 0.15) : 0.2;
      }
    }
    v.visual.glow.visible = v.hot && v.health > 0;
    if (v.hot) v.visual.glow.rotation.z += dt * 1.4;
    if (v.health < 35) v.smoke += dt;
  }

  function updateMission(dt: number) {
    if (!mission) return;
    const px = player.vehicle ? player.vehicle.x : player.x;
    const pz = player.vehicle ? player.vehicle.z : player.z;

    if (mission.id === "delivery") {
      mission.timer -= dt;
      if (mission.timer <= 0) {
        failMission("TIME'S UP");
        return;
      }
      if (mission.phase === "pickup" && Math.hypot(px - 112, pz + 42) < 7.5) {
        mission.phase = "drop";
        mission.objective = "Deliver the crate to Cinder Yard";
        mission.crates[0]!.visible = false;
        mission.markers[0]!.visible = false;
        mission.markers.push(addObjMarker(-126, -146, 0x3ee0d0));
        audio.pickup();
        showToast("PACKAGE SECURED", 1.4, "ok");
      } else if (mission.phase === "drop" && Math.hypot(px + 126, pz + 146) < 9) {
        winMission();
      } else if (mission.phase === "drop") {
        mission.objective = `Deliver to Cinder Yard  ${Math.ceil(mission.timer)}s`;
      } else {
        mission.objective = `Collect crate at Pearl Hotel  ${Math.ceil(mission.timer)}s`;
      }
    } else if (mission.id === "getaway") {
      if (wanted < 0.12) winMission();
      else mission.objective = heat === "searching" ? "Stay hidden — searching" : "Lose the heat";
    } else if (mission.id === "race") {
      if (mission.phase === "countdown") {
        mission.timer -= dt;
        if (mission.timer <= 0) {
          mission.phase = "run";
          mission.objective = "Reach the next checkpoint";
        }
        return;
      }
      const cp = LOOP[mission.next]!;
      if (Math.hypot(px - cp.x, pz - cp.z) < 12) {
        mission.markers[mission.next]!.visible = false;
        mission.next++;
        audio.pickup();
        showToast(`GATE ${mission.next} / ${LOOP.length}`, 1.05, "ok");
        if (mission.next >= LOOP.length) {
          winMission();
          return;
        }
        mission.objective = `Reach the next checkpoint  ${mission.next + 1}/${LOOP.length}`;
      }
    } else if (mission.id === "pickup") {
      for (let i = 0; i < PICKUPS.length; i++) {
        const p = PICKUPS[i]!;
        if (!mission.crates[i]!.visible) continue;
        if (Math.hypot(px - p.x, pz - p.z) < 14) {
          mission.crates[i]!.visible = false;
          mission.markers[i]!.visible = false;
          mission.collected++;
          audio.pickup();
          showToast(`LOCKBOX ${mission.collected}/4`, 1.0, "ok");
        }
      }
      mission.objective = `Collect lockboxes  ${mission.collected}/4`;
      if (mission.collected >= 4) winMission();
    } else if (mission.id === "hotcar") {
      if (mission.phase === "steal") {
        if (
          player.vehicle &&
          (mission.extras.includes(player.vehicle.id) ||
            (player.vehicle.type === "sports" && player.vehicle.color === 0xb8fff0))
        ) {
          mission.phase = "deliver";
          if (mission.markers[0]) mission.markers[0].visible = false;
          mission.markers.push(addObjMarker(20, 8, 0xff8ad4));
          mission.objective = "Deliver the car to Solara Garage";
          showToast("CAR SECURED — GO TO GARAGE", 1.8, "ok");
        } else {
          mission.objective = "Take the marked Solara from Cinder Lot";
        }
      } else {
        const g = world.landmarks.garage;
        if (player.vehicle && Math.hypot(px - g.x, pz - g.z) < 8) {
          if (player.vehicle.health < 28) failMission("CAR WRECKED");
          else winMission();
        } else {
          mission.objective = "Deliver to Solara Garage — keep it in one piece";
        }
      }
    } else if (mission.id === "timetrial") {
      mission.elapsed += dt;
      const cp = LOOP[mission.next]!;
      if (Math.hypot(px - cp.x, pz - cp.z) < 12) {
        mission.markers[mission.next]!.visible = false;
        mission.next++;
        audio.pickup();
        showToast(`GATE ${mission.next}/8`, 1.0, "ok");
        if (mission.next >= LOOP.length) {
          mission.reward = mission.elapsed <= 55 ? 1500 : 800;
          winMission();
          return;
        }
      }
      mission.objective = `Hit every gate  ${mission.next + 1}/8   ${mission.elapsed.toFixed(1)}s`;
    }
  }

  function updatePeds(dt: number) {
    areaHeat = Math.max(0, areaHeat - AREA_HEAT_DECAY * dt);
    const threatX = player.vehicle ? player.vehicle.x : player.x;
    const threatZ = player.vehicle ? player.vehicle.z : player.z;
    const threatSpd = player.vehicle
      ? Math.hypot(player.vehicle.vx, player.vehicle.vz)
      : 0;
    for (const p of peds) {
      if (p.state === "down") {
        p.downT -= dt;
        p.mesh.visible = true;
        p.mesh.position.set(p.x, 0.16, p.z);
        p.mesh.rotation.z = 1.15;
        if (p.downT <= 0) recyclePed(p);
        continue;
      }
      if (!p.alive) {
        p.t += dt;
        if (p.t > 6) recyclePed(p);
        else p.mesh.visible = false;
        continue;
      }
      p.mesh.visible = true;
      const td = Math.hypot(p.x - threatX, p.z - threatZ);
      if (td > pedCull) {
        p.t += dt;
        p.mesh.visible = td < pedCull + 40;
        continue;
      }
      if (p.state === "fight" && player.vehicle) {
        p.state = "flee";
        p.flee = 4;
      }
      if (td < 11 && threatSpd > 8 && p.state !== "fight") {
        p.state = "flee";
        p.flee = Math.max(p.flee, 1.8);
      }
      if (p.state === "fight") {
        p.yaw = Math.atan2(-(threatX - p.x), -(threatZ - p.z));
        p.attackT = Math.max(0, p.attackT - dt);
        if (td > 1.55) {
          p.x += -Math.sin(p.yaw) * 3.5 * dt;
          p.z += -Math.cos(p.yaw) * 3.5 * dt;
        }
        if (td < 2.15 && td > 0.4 && p.attackT <= 0 && !player.vehicle) {
          p.attackT = 0.72;
          hurtPlayer(p.fighter ? 9 : 6, p.x, p.z);
          audio.melee();
        }
        if (td > 18) {
          p.state = "flee";
          p.flee = 3;
        }
      } else if (p.state === "flee" || p.flee > 0) {
        p.state = "flee";
        p.flee -= dt;
        p.yaw = Math.atan2(-(p.x - threatX), -(p.z - threatZ)) + Math.PI;
        p.x += -Math.sin(p.yaw) * 5.2 * dt;
        p.z += -Math.cos(p.yaw) * 5.2 * dt;
        p.idle = 0;
        if (p.flee <= 0) p.state = "walk";
      } else if (p.idle > 0) {
        p.idle -= dt;
      } else {
        p.x += -Math.sin(p.yaw) * p.speed * dt;
        p.z += -Math.cos(p.yaw) * p.speed * dt;
        if (Math.abs(p.z) > 170 || Math.abs(p.x) > 170) p.yaw += Math.PI;
        if (Math.random() < dt * 0.08) p.idle = 1.2 + Math.random() * 2.4;
      }
      const res = resolveCircle(p.x, p.z, 0.35, world.colliders);
      p.x = res.x;
      p.z = res.z;
      for (const v of vehicles) {
        if (v.health <= 0) continue;
        const vd = Math.hypot(v.x - p.x, v.z - p.z);
        const min = v.stats.radius * 0.7 + 0.3;
        if (vd < min && vd > 0.01) {
          const nx = (p.x - v.x) / vd;
          const nz = (p.z - v.z) / vd;
          p.x = v.x + nx * min;
          p.z = v.z + nz * min;
        }
      }
      if (player.vehicle && td < 1.6 && threatSpd > 6) {
        p.alive = false;
        p.dropped = true;
        p.robbed = true;
        p.t = 0;
        p.state = "walk";
        addWanted(1.15);
        audio.hit(1.2);
        traumaRef.value = Math.min(1, traumaRef.value + 0.4);
        player.vehicle.health -= 4;
      }
      p.mesh.position.set(p.x, 0, p.z);
      const f = yawToDir(p.yaw);
      p.mesh.lookAt(p.x + f.x, 0, p.z + f.z);
      p.mesh.rotation.z = 0;
    }
  }

  const drone = createPlayerDrone(scene);
  const ambient = createAmbientDrones(scene);
  let findCarOffered = false;
  let side: SideJob | null = null;
  let eventCd = 10;
  const fenceLog: { t: number; type: VehicleType }[] = [];
  const stuntCd: Record<string, number> = {};
  let deliveryCard: DeliveryCard = null;
  type TokenEnt = { id: string; x: number; y: number; z: number; roof: boolean; mesh: THREE.Group; marked: boolean };
  const tokens: TokenEnt[] = [];
  for (const s of TOKEN_SPOTS) {
    if (tokensGot.has(s.id)) continue;
    const mesh = createTokenMesh();
    mesh.position.set(s.x, s.y, s.z);
    scene.add(mesh);
    tokens.push({ id: s.id, x: s.x, y: s.y, z: s.z, roof: s.roof, mesh, marked: false });
  }

  function clearSide() {
    if (!side) return;
    if (side.kind === "courier") scene.remove(side.crate);
    for (const m of side.markers) scene.remove(m);
    if (side.kind === "findcar") {
      const id = side.vehicleId;
      const v = vehicles.find((c) => c.id === id);
      if (v) v.hot = false;
    }
    side = null;
  }

  function pay(amount: number, label: string, illicit = false, rep = 0) {
    const n = Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0));
    if (!n) return;
    credit(n, illicit);
    audio.success();
    showToast(label, 2.2, "ok");
    flashPay(n);
    if (rep) addRep(rep, true);
    else addRep(Math.max(2, Math.round(n / 90)), true);
    persist();
  }

  function farmCount(type: VehicleType) {
    return fenceLog.filter((e) => simT - e.t < 90 && e.type === type).length;
  }

  function atGarage(x: number, z: number) {
    const g = world.landmarks.garage;
    return Math.hypot(x - g.x, z - g.z) < 8.5;
  }

  function fenceVehicle() {
    const v = player.vehicle;
    if (!v) return;
    if (econLock) return;
    econLock = true;
    try {
      if (v.health < 18) {
        showToast("TOO WRECKED TO FENCE");
        return;
      }
      let payout = fencePayout(v.type, v.health, v.hot, farmCount(v.type));
      let bonus = 0;
      if (demand && demand.type === v.type) {
        bonus = demand.bonus;
        payout += bonus;
        demand = null;
        addRep(10, true);
        showToast(`REQUEST FILLED  +${formatCash(bonus)}`, 2.0, "ok");
      }
      fenceLog.push({ t: simT, type: v.type });
      const illicit = v.hot || v.type === "police";
      if (v.type === "police") addWanted(0.7);
      credit(payout, illicit);
      audio.success();
      showToast(`FENCED  +${formatCash(payout)}`);
      flashPay(payout);
      addRep(v.hot ? 8 : 5, true);
      vendorFam.garage = (vendorFam.garage ?? 0) + 1;
      v.health = 0;
      v.mode = "parked";
      v.hot = false;
      v.visual.group.visible = false;
      v.x = 380;
      v.z = 380;
      player.vehicle = null;
      playerVis.group.visible = true;
      player.x = world.landmarks.garage.x + 4;
      player.z = world.landmarks.garage.z;
      player.y = 0;
      persist();
      deliveryCard = null;
    } finally {
      econLock = false;
    }
  }

  function spawnHotVehicle() {
    const pool = vehicles.filter(
      (v) =>
        v.health > 55 &&
        v.mode !== "player" &&
        !v.hot &&
        v.type !== "police" &&
        (v.type === "sports" || v.type === "suv" || v.mode === "parked"),
    );
    if (!pool.length) return;
    const v = pool[Math.floor(Math.random() * pool.length)]!;
    v.hot = true;
    showToast("HOT VEHICLE SPOTTED");
  }

  function spawnCourier() {
    if (side) return;
    const pick = COURIER_DROPS[Math.floor(Math.random() * COURIER_DROPS.length)]!;
    let drop = COURIER_DROPS[Math.floor(Math.random() * COURIER_DROPS.length)]!;
    if (drop.name === pick.name) drop = COURIER_DROPS[(COURIER_DROPS.indexOf(pick) + 3) % COURIER_DROPS.length]!;
    const crate = createCrateMesh();
    crate.position.set(pick.x, 0, pick.z);
    scene.add(crate);
    const markers = [addObjMarker(pick.x, pick.z, 0x7dffb3)];
    side = {
      kind: "courier",
      phase: "pick",
      pick,
      drop,
      elapsed: 0,
      startHp: 100,
      crate,
      markers,
    };
    showToast("COURIER NEEDED");
  }

  function spawnTaxi() {
    if (side) return;
    const from = COURIER_DROPS[Math.floor(Math.random() * COURIER_DROPS.length)]!;
    let to = COURIER_DROPS[Math.floor(Math.random() * COURIER_DROPS.length)]!;
    if (to.name === from.name) to = COURIER_DROPS[(COURIER_DROPS.indexOf(from) + 2) % COURIER_DROPS.length]!;
    const markers = [addObjMarker(from.x, from.z, 0xe8eef4)];
    side = {
      kind: "taxi",
      phase: "pick",
      from,
      to,
      fare: 180,
      markers,
    };
    showToast("DRIVER JOB");
  }

  function spawnMidnight() {
    if (side || !night) return;
    const markers = [addObjMarker(200, 42, 0x7dffb3)];
    side = { kind: "midrace", phase: "wait", next: 0, elapsed: 0, markers };
    showToast("MIDNIGHT RACE — PALM REACH");
  }

  function spawnDroneJob(id: keyof typeof SCAN_SETS) {
    if (side) return;
    const spec = SCAN_SETS[id]!;
    const markers = spec.pts.map((p) => {
      const m = addObjMarker(p.x, p.z, 0x7ec8ff);
      m.position.y = Math.max(0, p.y - 12);
      return m;
    });
    side = {
      kind: "dronescan",
      title: spec.title,
      reward: spec.reward,
      pts: spec.pts,
      done: spec.pts.map(() => false),
      markers,
    };
    showToast(spec.title);
  }

  function spawnFindCar() {
    if (side) return;
    const lots = [
      { x: 126, z: -126 },
      { x: -42, z: 126 },
      { x: 84, z: 84 },
      { x: -126, z: 126 },
    ];
    const lot = lots[Math.floor(Math.random() * lots.length)]!;
    const v = addVehicle("sports", lot.x, lot.z, Math.PI / 2, 0xb8fff0, "parked");
    v.hot = true;
    side = { kind: "findcar", vehicleId: v.id, revealed: false, markers: [] };
    showToast("FIND THE CAR — search the county");
  }

  function collectToken(t: TokenEnt) {
    tokensGot.add(t.id);
    t.mesh.visible = false;
    scene.remove(t.mesh);
    const n = tokensGot.size;
    money += 80;
    money = safeMoney(money);
    audio.pickup();
    showToast(`NEON TOKEN  ${n}/${TOKEN_TOTAL}  +$80`);
    persist();
  }

  function scanAt(x: number, y: number, z: number) {
    let hit = false;
    if (side?.kind === "dronescan") {
      for (let i = 0; i < side.pts.length; i++) {
        if (side.done[i]) continue;
        const p = side.pts[i]!;
        if (Math.hypot(x - p.x, z - p.z) < 10 && Math.abs(y - p.y) < 16) {
          side.done[i] = true;
          side.markers[i]!.visible = false;
          hit = true;
          audio.pickup();
        }
      }
      const n = side.done.filter(Boolean).length;
      if (n >= side.pts.length) {
        const reward = side.reward;
        clearSide();
        pay(reward, "SCAN COMPLETE");
        return true;
      }
    }
    if (side?.kind === "findcar" && !side.revealed) {
      const id = side.vehicleId;
      const v = vehicles.find((c) => c.id === id);
      if (v && Math.hypot(x - v.x, z - v.z) < 16) {
        side.revealed = true;
        side.markers.push(addObjMarker(v.x, v.z, 0xff8ad4));
        hit = true;
        showToast("VEHICLE MARKED");
        audio.pickup();
      }
    }
    for (const t of tokens) {
      if (tokensGot.has(t.id) || !t.mesh.visible) continue;
      if (Math.hypot(x - t.x, z - t.z) < 9 && Math.abs(y - t.y) < 10) {
        if (t.roof) {
          collectToken(t);
          hit = true;
        } else if (!t.marked) {
          t.marked = true;
          hit = true;
          showToast("TOKEN MARKED");
        }
      }
    }
    for (const v of vehicles) {
      if (v.hot && Math.hypot(x - v.x, z - v.z) < 14) {
        hit = true;
        showToast("HOT VEHICLE MARKED");
      }
    }
    if (!hit) showToast("SCAN");
    else if (hit) audio.pickup();
    return hit;
  }

  function updateSide(dt: number) {
    if (!side) return;
    const px = player.vehicle ? player.vehicle.x : player.x;
    const pz = player.vehicle ? player.vehicle.z : player.z;
    if (side.kind === "courier") {
      side.elapsed += dt;
      if (side.phase === "pick" && Math.hypot(px - side.pick.x, pz - side.pick.z) < 6) {
        side.phase = "drop";
        side.crate.visible = false;
        side.markers[0]!.visible = false;
        side.markers.push(addObjMarker(side.drop.x, side.drop.z, 0x7dffb3));
        side.startHp = player.vehicle ? player.vehicle.health : 100;
        audio.pickup();
        showToast(`RUN IT TO ${side.drop.name.toUpperCase()}`);
      } else if (side.phase === "drop" && Math.hypot(px - side.drop.x, pz - side.drop.z) < 8) {
        const fast = side.elapsed < 55;
        const clean = player.vehicle ? player.vehicle.health >= side.startHp - 8 : true;
        let total = (side as { pay?: number }).pay ?? 250;
        if (fast) total += 100;
        if (clean) total += 75;
        clearSide();
        pay(total, "DELIVERED", false, 12);
      }
    } else if (side.kind === "taxi") {
      if (side.phase === "pick") {
        if (player.vehicle && Math.hypot(px - side.from.x, pz - side.from.z) < 6) {
          const spd = Math.hypot(player.vehicle.vx, player.vehicle.vz);
          if (spd < 9) {
            side.phase = "ride";
            side.markers[0]!.visible = false;
            side.markers.push(addObjMarker(side.to.x, side.to.z, 0xe8eef4));
            audio.pickup();
            showToast(`FARE — ${side.to.name.toUpperCase()}`);
          }
        }
      } else if (Math.hypot(px - side.to.x, pz - side.to.z) < 8 && player.vehicle) {
        const spd = Math.hypot(player.vehicle.vx, player.vehicle.vz);
        if (spd < 10) {
          const cond = player.vehicle.health / 100;
          const amount = Math.round(side.fare * (0.7 + 0.3 * cond));
          clearSide();
          pay(amount, "FARE PAID");
        }
      }
    } else if (side.kind === "midrace") {
      if (side.phase === "wait") return;
      side.elapsed += dt;
      const g = PALM_RACE[side.next]!;
      if (Math.hypot(px - g.x, pz - g.z) < 10) {
        side.markers[side.next]!.visible = false;
        side.next++;
        audio.pickup();
        if (side.next >= PALM_RACE.length) {
          const prize = side.elapsed < 42 ? 1500 : 700;
          clearSide();
          pay(prize, "RACE PAID");
        }
      }
    } else if (side.kind === "findcar") {
      const id = side.vehicleId;
      const v = vehicles.find((c) => c.id === id);
      if (v && player.vehicle === v && side.revealed) {
        clearSide();
        pay(1000, "CAR RECOVERED");
      } else if (v && player.vehicle === v) {
        side.revealed = true;
        clearSide();
        pay(1000, "CAR RECOVERED");
      }
    }
  }

  function tickEvents(dt: number) {
    eventCd -= dt;
    if (simT > 3.4 && simT - dt <= 3.4 && opps.length === 0 && !side && !mission) {
      spawnOpp("courier", { x: -84, z: 40 });
      showToast("COURIER NEEDED");
    }
    if (!demand && simT > 18 && Math.floor(simT) !== Math.floor(simT - dt)) {
      if (Math.random() < 0.12) {
        demand = demandFor(streetRep, seeded + Math.round(simT));
        showToast(`GARAGE WANTS ${VEHICLE_LABEL[demand.type]}  +${formatCash(demand.bonus)}`);
      }
    }
    if (eventCd > 0) return;
    if (opps.length >= 2) {
      eventCd = 16;
      return;
    }
    eventCd = 22 + Math.random() * 18;
    const roll = Math.random();
    if (night && roll < 0.18 && streetRep >= 40) spawnOpp("race", { x: 196, z: 40 });
    else if (roll < 0.28) spawnHotVehicle();
    else if (roll < 0.5) spawnOpp("courier");
    else if (roll < 0.68) spawnOpp("taxi");
    else if (roll < 0.8) spawnOpp(hotItems.electronics > 0 ? "buyer" : "parts");
    else if (droneOwned && !side) spawnDroneJob(Math.random() < 0.5 ? "eyes" : "harbor");
    else spawnOpp("seller");
  }

  function updateStunts(dt: number) {
    for (const k of Object.keys(stuntCd)) stuntCd[k] = (stuntCd[k] ?? 0) - dt;
    const v = player.vehicle;
    if (!v) {
      airT = 0;
      return;
    }
    if (!v.grounded) airT += dt;
    if (lastLandPay > 0) {
      const jump = STUNTS.find((s) => s.kind === "jump" && Math.hypot(v.x - s.x, v.z - s.z) < 28);
      if (jump && (stuntCd[jump.id] ?? 0) <= 0) {
        const score = Math.min(750, Math.round(120 + lastLandPay * 220 + Math.hypot(v.vx, v.vz) * 6));
        stuntCd[jump.id] = 40;
        if (score > (stuntBest[jump.id] ?? 0)) stuntBest[jump.id] = score;
        pay(score, jump.name);
        persist();
      }
      lastLandPay = 0;
      airT = 0;
    }
    if (v.grounded) airT = 0;
    const spd = Math.hypot(v.vx, v.vz);
    for (const s of STUNTS) {
      if (Math.hypot(v.x - s.x, v.z - s.z) > s.r) continue;
      if ((stuntCd[s.id] ?? 0) > 0) continue;
      if (s.kind === "speed" && spd > 30) {
        const score = Math.min(600, Math.round(140 + (spd - 30) * 18));
        stuntCd[s.id] = 35;
        if (score > (stuntBest[s.id] ?? 0)) stuntBest[s.id] = score;
        pay(score, s.name);
        persist();
      }
      if (s.kind === "drift") {
        const f = yawToDir(v.yaw);
        const lat = Math.abs(v.vx * f.z - v.vz * f.x);
        if (spd > 12 && lat / spd > 0.42) {
          const score = Math.min(500, Math.round(160 + lat * 14));
          stuntCd[s.id] = 32;
          if (score > (stuntBest[s.id] ?? 0)) stuntBest[s.id] = score;
          pay(score, s.name);
          persist();
        }
      }
    }
  }

  function tryBuyDrone() {
    if (droneOwned) return false;
    if (money < DRONE_COST) {
      showToast(`NEED ${formatCash(DRONE_COST)}`);
      return true;
    }
    money -= DRONE_COST;
    droneOwned = true;
    persist();
    audio.success();
    showToast("SCOUT DRONE UNLOCKED");
    eventCd = 2;
    if (!side) spawnFindCar();
    findCarOffered = true;
    return true;
  }

  const marketPad = createPadMesh(0x7dffb3, 1.8, 2.8);
  marketPad.position.set(VENDORS.market.x, 0.08, VENDORS.market.z);
  scene.add(marketPad);

  type FindEnt = { id: string; item: ItemId; qty: number; x: number; z: number; mesh: THREE.Group };
  const finds: FindEnt[] = [];
  for (const f of FINDS) {
    if (findsGot.has(f.id)) continue;
    const mesh = createCrateMesh();
    mesh.position.set(f.x, 0, f.z);
    scene.add(mesh);
    finds.push({ ...f, mesh });
  }

  type OppKind = "courier" | "taxi" | "race" | "buyer" | "seller" | "parts";
  type Opp = {
    id: number;
    kind: OppKind;
    x: number;
    z: number;
    ttl: number;
    offer: number;
    item?: ItemId;
    pick?: { x: number; z: number; name: string };
    drop?: { x: number; z: number; name: string };
    mesh: THREE.Group;
    marker: THREE.Group;
  };
  const opps: Opp[] = [];
  let oppId = 1;

  type Deal =
    | {
        kind: "job";
        job: "courier" | "taxi" | "midrace" | "dronescan";
        title: string;
        body: string;
        offer: number;
        phase: "offer" | "counter" | "closed";
        counter?: number;
        pushes: number;
        oppId?: number;
      }
    | {
        kind: "buy";
        vendor: VendorId;
        item: ItemId;
        offer: number;
        phase: "offer" | "counter" | "closed";
        counter?: number;
        pushes: number;
      }
    | {
        kind: "sell";
        vendor: VendorId | "street";
        item: ItemId;
        offer: number;
        hot: boolean;
        phase: "offer" | "counter" | "closed";
        counter?: number;
        pushes: number;
        oppId?: number;
      }
    | { kind: "menu"; vendor: VendorId }
    | { kind: "barter"; vendor: VendorId; service: "repair" | "droneup" }
    | { kind: "holdup"; storeId: string; name: string }
    | { kind: "supply" }
    | { kind: "travel" };


  let deal: Deal | null = null;
  let dealAt = { x: 0, z: 0 };

  type Holdup = {
    storeId: string;
    name: string;
    x: number;
    z: number;
    t: number;
    phase: "stay" | "escape";
    reward: number;
    paid: boolean;
  };
  let holdup: Holdup | null = null;

  function closeDeal() {
    deal = null;
  }

  function removeOpp(o: Opp) {
    scene.remove(o.mesh);
    scene.remove(o.marker);
    const i = opps.indexOf(o);
    if (i >= 0) opps.splice(i, 1);
  }

  function spawnOpp(kind: OppKind, at?: { x: number; z: number }) {
    if (opps.length >= 2) removeOpp(opps[0]!);
    const dropA = COURIER_DROPS[Math.floor(Math.random() * COURIER_DROPS.length)]!;
    let dropB = COURIER_DROPS[Math.floor(Math.random() * COURIER_DROPS.length)]!;
    if (dropB.name === dropA.name) {
      dropB = COURIER_DROPS[(COURIER_DROPS.indexOf(dropA) + 3) % COURIER_DROPS.length]!;
    }
    const pos = at ?? { x: dropA.x + 3, z: dropA.z + 3 };
    const mesh = createPedMesh(oppId + 2, true);
    scene.add(mesh);
    const marker = addObjMarker(pos.x, pos.z, 0x7dffb3);
    const dist = Math.hypot(dropB.x - dropA.x, dropB.z - dropA.z);
    const o: Opp = {
      id: oppId++,
      kind,
      x: pos.x,
      z: pos.z,
      ttl: 90,
      offer: jobOffer(kind === "taxi" ? 200 + dist * 2.2 : kind === "race" ? 1500 : 250 + dist * 1.1, streetRep),
      pick: dropA,
      drop: dropB,
      mesh,
      marker,
    };
    if (kind === "buyer") {
      const hot = ITEM_IDS.find((id) => inv[id] > 0 && hotItems[id] > 0);
      o.item = hot ?? "electronics";
    }
    if (kind === "seller") o.item = "sports";
    if (kind === "parts") o.item = "parts";
    opps.push(o);
    return o;
  }

  function nearestOpp(x: number, z: number, max = 4.8) {
    let best: Opp | null = null;
    let bestD = max;
    for (const o of opps) {
      const d = Math.hypot(o.x - x, o.z - z);
      if (d < bestD) {
        bestD = d;
        best = o;
      }
    }
    return best;
  }

  function nearestStore(x: number, z: number) {
    for (const s of STORES) {
      if (Math.hypot(s.x - x, s.z - z) < s.r) return s;
    }
    return null;
  }

  function nearestVendor(x: number, z: number): VendorId | null {
    for (const v of Object.values(VENDORS)) {
      if (Math.hypot(v.x - x, v.z - z) < v.r) return v.id;
    }
    return null;
  }

  function nearestRobPed(x: number, z: number) {
    if (!robCooldownReady(lastRob)) return null;
    let best: Ped | null = null;
    let bestD = 2.4;
    for (const p of peds) {
      if (!p.alive) continue;
      if (
        !canRobPed({
          robbed: p.robbed,
          state: p.state,
          areaHeat,
          cooldownOk: true,
        })
      )
        continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function openJobFromOpp(o: Opp) {
    if (o.kind === "courier" && o.pick && o.drop) {
      deal = {
        kind: "job",
        job: "courier",
        title: "COURIER JOB",
        body: `${o.pick.name} → ${o.drop.name}`,
        offer: o.offer,
        phase: "offer",
        pushes: 0,
        oppId: o.id,
      };
      dealAt = { x: o.x, z: o.z };
    } else if (o.kind === "taxi" && o.pick && o.drop) {
      deal = {
        kind: "job",
        job: "taxi",
        title: "DRIVER JOB",
        body: `Pickup ${o.pick.name} → ${o.drop.name}`,
        offer: o.offer,
        phase: "offer",
        pushes: 0,
        oppId: o.id,
      };
    } else if (o.kind === "race") {
      deal = {
        kind: "job",
        job: "midrace",
        title: "STREET RACE",
        body: "Palm Reach  ·  entry $250",
        offer: o.offer,
        phase: "offer",
        pushes: 0,
        oppId: o.id,
      };
    } else if (o.kind === "buyer" && o.item) {
      const price = vendorSellOffer("street", o.item, streetRep, hotItems[o.item] > 0);
      if (price == null) return;
      deal = {
        kind: "sell",
        vendor: "street",
        item: o.item,
        offer: price,
        hot: hotItems[o.item] > 0,
        phase: "offer",
        pushes: 0,
        oppId: o.id,
      };
    } else if ((o.kind === "seller" || o.kind === "parts") && o.item) {
      const price = vendorBuyPrice("market", o.item, streetRep) ?? ITEMS[o.item].value;
      deal = {
        kind: "buy",
        vendor: "market",
        item: o.item,
        offer: price,
        phase: "offer",
        pushes: 0,
      };
    }
    dealAt = { x: o.x, z: o.z };
  }

  function acceptCourierFromDeal(price: number, o: Opp | undefined) {
    if (side) {
      showToast("ALREADY ON A JOB");
      return;
    }
    const pick = o?.pick ?? COURIER_DROPS[0]!;
    const drop = o?.drop ?? COURIER_DROPS[4]!;
    if (o) removeOpp(o);
    const crate = createCrateMesh();
    crate.position.set(pick.x, 0, pick.z);
    scene.add(crate);
    const markers = [addObjMarker(pick.x, pick.z, 0x7dffb3)];
    side = {
      kind: "courier",
      phase: "pick",
      pick,
      drop,
      elapsed: 0,
      startHp: 100,
      crate,
      markers,
    };
    (side as { pay?: number }).pay = price;
    closeDeal();
    addRep(4, true);
    showToast("JOB ACCEPTED");
    audio.negOk();
  }

  function acceptTaxiFromDeal(price: number, o: Opp | undefined) {
    if (side) {
      showToast("ALREADY ON A JOB");
      return;
    }
    const from = o?.pick ?? COURIER_DROPS[3]!;
    const to = o?.drop ?? COURIER_DROPS[4]!;
    if (o) removeOpp(o);
    const markers = [addObjMarker(from.x, from.z, 0xe8eef4)];
    side = {
      kind: "taxi",
      phase: "pick",
      from,
      to,
      fare: price,
      markers,
    };
    closeDeal();
    addRep(3, true);
    showToast("FARE ACCEPTED");
    audio.negOk();
  }

  function runNegotiate(offer: number, ask: number, pushes: number) {
    seeded = (seeded + 1) | 0;
    return negotiate(offer, ask, streetRep, seeded + Math.round(simT * 10), pushes);
  }

  function applyJobPayoutOverride(amount: number) {
    if (side?.kind === "courier") (side as { pay?: number }).pay = amount;
    if (side?.kind === "taxi") side.fare = amount;
  }

  function finishBuy(item: ItemId, price: number, vendor: VendorId) {
    if (econLock) return;
    econLock = true;
    try {
      if (money < price) {
        showToast(`NEED ${formatCash(price)}`);
        audio.negFail();
        return;
      }
      const tx = addItem(inv, hotItems, item, 1, false);
      if (!tx.ok) {
        showToast("BAG FULL");
        audio.negFail();
        return;
      }
      if (!debit(price)) {
        takeItem(inv, hotItems, item, 1);
        showToast(`NEED ${formatCash(price)}`);
        return;
      }
      vendorFam[vendor] = (vendorFam[vendor] ?? 0) + 1;
      audio.transact();
      showToast(`BOUGHT  ${ITEMS[item].name}`, 1.8, "ok");
      addRep(2, true);
      persist();
      closeDeal();
    } finally {
      econLock = false;
    }
  }

  function finishSell(item: ItemId, price: number, vendor: VendorId | "street", hotOk: boolean) {
    if (econLock) return;
    econLock = true;
    try {
      if (inv[item] <= 0) {
        showToast("NOTHING TO SELL");
        return;
      }
      if (!hotOk && hotItems[item] >= inv[item]) {
        showToast("WON'T BUY HOT GOODS");
        audio.negFail();
        return;
      }
      const tx = takeItem(inv, hotItems, item, 1, hotOk);
      if (!tx.ok) {
        showToast("NOTHING TO SELL");
        return;
      }
      credit(price, hotOk && (tx.tookHot ?? 0) > 0);
      vendorFam[vendor] = (vendorFam[vendor] ?? 0) + 1;
      audio.transact();
      audio.cash();
      flashPay(price);
      showToast(`SOLD  ${ITEMS[item].name}  +${formatCash(price)}`, 1.8, "ok");
      addRep(3);
      persist();
      closeDeal();
    } finally {
      econLock = false;
    }
  }

  function doRepair(barter: boolean) {
    if (econLock) return;
    econLock = true;
    try {
      const v =
        player.vehicle ??
        vehicles.find(
          (c) =>
            c.health > 0 &&
            c.mode === "parked" &&
            Math.hypot(c.x - VENDORS.garage.x, c.z - VENDORS.garage.z) < 12,
        );
      if (!v) {
        showToast("NO VEHICLE TO REPAIR");
        return;
      }
      if (v.health >= 99) {
        showToast("ALREADY FINE");
        return;
      }
      if (barter) {
        if (money < REPAIR_BARTER_CASH || inv.parts < REPAIR_BARTER_PARTS) {
          showToast("NEED $300 + PARTS ×2");
          audio.negFail();
          return;
        }
        if (!debit(REPAIR_BARTER_CASH)) return;
        const tx = takeItem(inv, hotItems, "parts", REPAIR_BARTER_PARTS);
        if (!tx.ok) {
          credit(REPAIR_BARTER_CASH, false);
          return;
        }
      } else {
        if (!debit(REPAIR_CASH)) {
          showToast(`NEED ${formatCash(REPAIR_CASH)}`);
          audio.negFail();
          return;
        }
      }
      v.health = 100;
      vendorFam.garage = (vendorFam.garage ?? 0) + 1;
      audio.transact();
      showToast("VEHICLE REPAIRED", 1.8, "ok");
      addRep(4, true);
      persist();
      closeDeal();
    } finally {
      econLock = false;
    }
  }

  function doDroneUp(barter: boolean) {
    if (econLock) return;
    econLock = true;
    try {
      if (!droneOwned) {
        showToast("NO DRONE");
        return;
      }
      if (droneUp) {
        showToast("ALREADY UPGRADED");
        return;
      }
      if (barter) {
        if (money < DRONE_UP_BARTER_CASH || inv.electronics < 2 || inv.droneparts < 1) {
          showToast("NEED $600 + ELECTRONICS ×2 + DRONE PARTS");
          audio.negFail();
          return;
        }
        if (!debit(DRONE_UP_BARTER_CASH)) return;
        const a = takeItem(inv, hotItems, "electronics", 2);
        const b = takeItem(inv, hotItems, "droneparts", 1);
        if (!a.ok || !b.ok) {
          if (a.ok) addItem(inv, hotItems, "electronics", 2, false);
          if (b.ok) addItem(inv, hotItems, "droneparts", 1, false);
          credit(DRONE_UP_BARTER_CASH, false);
          showToast("MISSING PARTS");
          return;
        }
      } else if (!debit(DRONE_UP_CASH)) {
        showToast(`NEED ${formatCash(DRONE_UP_CASH)}`);
        audio.negFail();
        return;
      }
      droneUp = true;
      vendorFam.tech = (vendorFam.tech ?? 0) + 1;
      audio.success();
      showToast("DRONE RANGE UPGRADED", 2.2, "ok");
      addRep(12);
      persist();
      closeDeal();
    } finally {
      econLock = false;
    }
  }

  function tryRob(): boolean {
    if (player.vehicle || drone.active || holdup) return false;
    if (!robCooldownReady(lastRob)) {
      showToast("TOO SOON");
      return true;
    }
    const px = player.x;
    const pz = player.z;
    const p = nearestRobPed(px, pz);
    if (!p) return false;
    if (econLock) return true;
    econLock = true;
    try {
      lastRob = Date.now();
      seeded = (seeded + 3) | 0;
      p.robbed = true;
      const witnesses = countWitnesses(px, pz, p);
      const copNear = copRange(px, pz) < 28;
      let roll = rollRob({
        salt: seeded,
        fighter: p.fighter,
        areaHeat,
        wanted,
        witnesses,
      });
      if (forceResistFlag) {
        roll = { ...roll, outcome: "resist", loot: null };
        forceResistFlag = false;
      }
      addWanted(roll.heat + (copNear ? 0.4 : 0));
      areaHeat = Math.min(5, areaHeat + 1.2);
      panicArea(px, pz, 16);
      p.flee = 0;
      if (roll.outcome === "comply") {
        if (roll.loot) spawnLoot(roll.loot, p.x, p.z, seeded);
        p.state = "flee";
        p.flee = 4.5;
        p.dropped = true;
        showToast("THEY DROPPED IT", 1.8, "ok");
        audio.pickup();
      } else if (roll.outcome === "empty") {
        p.state = "flee";
        p.flee = 4.5;
        p.dropped = true;
        showToast("NOTHING ON THEM", 1.6, "fail");
        audio.fail();
      } else if (roll.outcome === "flee") {
        p.state = "flee";
        p.flee = 5;
        showToast("THEY RAN", 1.6, "fail");
        audio.fail();
      } else {
        p.state = "fight";
        p.fighter = true;
        p.flee = 0;
        showToast("THEY'RE FIGHTING", 1.8, "heat");
        audio.hit(0.7);
      }
      persist();
    } finally {
      econLock = false;
    }
    return true;
  }

  function tryHoldup(): boolean {
    if (player.vehicle || drone.active) return false;
    const s = nearestStore(player.x, player.z);
    if (!s) return false;
    if (holdup) return true;
    if (!storeReady(lastHoldup[s.id] ?? 0)) {
      showToast("STILL HOT — WAIT");
      return true;
    }
    lastHoldup[s.id] = Date.now();
    seeded = (seeded + 5) | 0;
    const reward = holdupPayout(seeded, streetRep);
    holdup = {
      storeId: s.id,
      name: s.name,
      x: s.x,
      z: s.z,
      t: 6.5,
      phase: "stay",
      reward,
      paid: false,
    };
    addWanted(2.4);
    for (const q of peds) {
      if (q.alive && Math.hypot(q.x - s.x, q.z - s.z) < 22) q.flee = 5;
    }
    showToast("HOLD-UP — STAY CLOSE", 2.2, "heat");
    audio.wantedUp();
    persist();
    return true;
  }

  function collectFind(f: FindEnt) {
    if (findsGot.has(f.id)) return;
    const tx = addItem(inv, hotItems, f.item, f.qty, false);
    findsGot.add(f.id);
    f.mesh.visible = false;
    scene.remove(f.mesh);
    if (tx.ok) {
      audio.pickup();
      showToast(`FOUND  ${ITEMS[f.item].name} ×${f.qty}`, 1.8, "ok");
      addRep(3);
    } else {
      audio.pickup();
      const cash = ITEMS[f.item].value * f.qty;
      credit(Math.round(cash * 0.4), false);
      flashPay(Math.round(cash * 0.4));
      showToast("BAG FULL — CASHED IT");
    }
    persist();
  }

  function openVendor(id: VendorId) {
    deal = { kind: "menu", vendor: id };
    dealAt = { x: VENDORS[id].x, z: VENDORS[id].z };
  }

  function dealCard(): DealCard {
    if (!deal) return null;
    const invHint =
      invLines(inv, hotItems)
        .slice(0, 6)
        .map((l) => `${l.name} ×${l.qty}${l.hot ? " HOT" : ""}`)
        .join("  ") || "Empty";

    if (deal.kind === "menu") {
      const v = VENDORS[deal.vendor];
      const lines: { k: string; v: string }[] = [];
      const buttons: NonNullable<DealCard>["buttons"] = [];
      if (deal.vendor === "garage") {
        lines.push({ k: "Repair", v: formatCash(REPAIR_CASH) });
        lines.push({ k: "Barter repair", v: `$300 + Parts ×2` });
        if (inv.parts > 0) {
          const off = vendorSellOffer("garage", "parts", streetRep, false);
          if (off) lines.push({ k: "Sell parts", v: formatCash(off) });
        }
        const buy = vendorBuyPrice("garage", "parts", streetRep);
        if (buy) lines.push({ k: "Buy parts", v: formatCash(buy) });
        if (demand) lines.push({ k: "Wanted", v: `${VEHICLE_LABEL[demand.type]} +${formatCash(demand.bonus)}` });
        buttons.push({ id: "repair", label: "Repair $900", tone: "primary" });
        buttons.push({ id: "barter", label: "Barter repair", tone: "alt" });
        if (inv.parts > 0) buttons.push({ id: "sell-parts", label: "Sell parts", tone: "alt" });
        buttons.push({ id: "buy-parts", label: "Buy parts", tone: "ghost" });
      } else if (deal.vendor === "tech") {
        if (!droneOwned) lines.push({ k: "Scout drone", v: formatCash(DRONE_COST) });
        else if (!droneUp) {
          lines.push({ k: "Range upgrade", v: formatCash(DRONE_UP_CASH) });
          lines.push({ k: "Barter upgrade", v: "$600 + Elec ×2 + Parts" });
        }
        const eBuy = vendorBuyPrice("tech", "electronics", streetRep);
        if (eBuy) lines.push({ k: "Electronics", v: formatCash(eBuy) });
        buttons.push(
          droneOwned
            ? droneUp
              ? { id: "buy-electronics", label: "Buy electronics", tone: "primary" }
              : { id: "droneup", label: "Upgrade $1,500", tone: "primary" }
            : { id: "buydrone", label: `Drone ${formatCash(DRONE_COST)}`, tone: "primary" },
        );
        if (droneOwned && !droneUp) buttons.push({ id: "barter-drone", label: "Barter upgrade", tone: "alt" });
        buttons.push({ id: "buy-electronics", label: "Buy electronics", tone: "alt" });
        if (inv.electronics > 0) buttons.push({ id: "sell-electronics", label: "Sell electronics", tone: "alt" });
        if (droneOwned && !side) buttons.push({ id: "dronejob", label: "Eyes Above $450", tone: "ghost" });
      } else {
        lines.push({ k: "Sports gear", v: formatCash(vendorBuyPrice("market", "sports", streetRep) ?? 180) });
        lines.push({ k: "Collectible", v: formatCash(vendorBuyPrice("market", "collectible", streetRep) ?? 740) });
        buttons.push({ id: "buy-sports", label: "Buy sports gear", tone: "primary" });
        buttons.push({ id: "buy-sneakers", label: "Buy sneakers", tone: "alt" });
        const sellable = invLines(inv, hotItems).filter((l) => vendorSellOffer("market", l.id, streetRep, l.hot >= l.qty) != null);
        for (const l of sellable.slice(0, 2)) {
          buttons.push({ id: `sell-${l.id}`, label: `Sell ${l.name}`, tone: "alt" });
        }
      }
      buttons.push({ id: "leave", label: "Walk away", tone: "ghost" });
      return {
        vendor: v.name,
        title: v.name,
        body: "Buy, sell, or barter.",
        result: null,
        resultTone: null,
        lines,
        buttons: buttons.slice(0, 5),
        invHint,
      };
    }

    if (deal.kind === "job") {
      const price = deal.phase === "counter" && deal.counter != null ? deal.counter : deal.offer;
      const ask = askPrice(price, "ask");
      const push = askPrice(price, "push");
      const buttons: NonNullable<DealCard>["buttons"] = [];
      if (deal.phase === "closed") {
        buttons.push({ id: "leave", label: "Walk away", tone: "ghost" });
      } else {
        buttons.push({ id: "accept", label: `Accept ${formatCash(price)}`, tone: "primary" });
        if (deal.phase === "offer") {
          buttons.push({ id: "ask", label: `Ask ${formatCash(ask)}`, tone: "alt" });
          buttons.push({ id: "push", label: `Push ${formatCash(push)}`, tone: "danger" });
        } else if (deal.pushes < 2) {
          buttons.push({ id: "push", label: "Push again", tone: "danger" });
        }
        buttons.push({ id: "leave", label: "Walk away", tone: "ghost" });
      }
      let result: string | null = null;
      let resultTone: NonNullable<DealCard>["resultTone"] = null;
      if (deal.phase === "counter") {
        result = `I CAN DO ${formatCash(deal.counter ?? price)}`;
        resultTone = "info";
      }
      if (deal.phase === "closed") {
        result = "NO DEAL";
        resultTone = "fail";
      }
      return {
        vendor: deal.title,
        title: deal.title,
        body: deal.body,
        result,
        resultTone,
        lines: [
          { k: "Offer", v: formatCash(deal.offer) },
          { k: "Ask", v: `${formatCash(ask)}  ·  ${bandLabel(bandFor(price, ask))}` },
          { k: "Push", v: `${formatCash(push)}  ·  ${bandLabel(bandFor(price, push))}` },
        ],
        buttons,
        invHint,
      };
    }

    if (deal.kind === "buy" || deal.kind === "sell") {
      const price = deal.phase === "counter" && deal.counter != null ? deal.counter : deal.offer;
      const label = ITEMS[deal.item].name;
      const ask = askPrice(price, "ask");
      const buttons: NonNullable<DealCard>["buttons"] = [];
      if (deal.phase === "closed") {
        buttons.push({ id: "leave", label: "Walk away", tone: "ghost" });
      } else {
        buttons.push({
          id: "accept",
          label: `${deal.kind === "buy" ? "Buy" : "Sell"} ${formatCash(price)}`,
          tone: "primary",
        });
        buttons.push({ id: "ask", label: `Ask ${formatCash(ask)}`, tone: "alt" });
        buttons.push({ id: "leave", label: "Walk away", tone: "ghost" });
      }
      return {
        vendor: deal.kind === "sell" && deal.vendor === "street" ? "Street buyer" : ITEMS[deal.item].name,
        title: label,
        body: deal.kind === "buy" ? "Vendor price. Negotiate or walk." : deal.hot ? "HOT GOODS" : "Vendor offer.",
        result:
          deal.phase === "counter"
            ? `COUNTER  ${formatCash(deal.counter ?? price)}`
            : deal.phase === "closed"
              ? "NO DEAL"
              : null,
        resultTone: deal.phase === "closed" ? "fail" : deal.phase === "counter" ? "info" : null,
        lines: [{ k: deal.kind === "buy" ? "Price" : "Offer", v: formatCash(price) }],
        buttons,
        invHint,
      };
    }

    if (deal.kind === "barter") {
      const repair = deal.service === "repair";
      return {
        vendor: VENDORS[deal.vendor].name,
        title: repair ? "VEHICLE REPAIR" : "DRONE UPGRADE",
        body: repair ? "Cash or parts." : "Cash or components.",
        result: null,
        resultTone: null,
        lines: repair
          ? [
              { k: "Cash", v: formatCash(REPAIR_CASH) },
              { k: "Barter", v: `$300 + Car Parts ×2` },
            ]
          : [
              { k: "Cash", v: formatCash(DRONE_UP_CASH) },
              { k: "Barter", v: `$600 + Electronics ×2 + Drone Parts ×1` },
            ],
        buttons: [
          { id: "accept", label: repair ? "Pay $900" : "Pay $1,500", tone: "primary" },
          { id: "barter", label: "Barter", tone: "alt" },
          { id: "leave", label: "Walk away", tone: "ghost" },
        ],
        invHint,
      };
    }

    if (deal.kind === "holdup") {
      return {
        vendor: deal.name,
        title: "HOLD-UP",
        body: "Arcade risk. Stay close, then run.",
        result: null,
        resultTone: null,
        lines: [{ k: "Heat", v: "High" }],
        buttons: [
          { id: "accept", label: "Start hold-up", tone: "danger" },
          { id: "leave", label: "Walk away", tone: "ghost" },
        ],
        invHint,
      };
    }

    if (deal.kind === "supply") {
      const rows = shopList([...owned], money, streetRep);
      const lines = rows.filter((r) => r.owned || !r.locked).slice(0, 6).map((r) => ({
        k: r.name,
        v: r.owned ? "OWNED" : r.locked ? `REP ${EQUIP[r.id].rep}` : formatCash(r.cost),
      }));
      const buttons: NonNullable<DealCard>["buttons"] = [];
      const next = rows.find((r) => !r.owned && !r.locked);
      if (next) buttons.push({ id: `buy-${next.id}`, label: `${next.name} ${formatCash(next.cost)}`, tone: "primary" });
      const next2 = rows.find((r) => !r.owned && !r.locked && r.id !== next?.id);
      if (next2) buttons.push({ id: `buy-${next2.id}`, label: `${next2.name} ${formatCash(next2.cost)}`, tone: "alt" });
      buttons.push({ id: "ammo", label: `Resupply ${formatCash(AMMO_COST)}`, tone: "alt" });
      buttons.push({ id: "range", label: "Target Range", tone: "ghost" });
      buttons.push({ id: "timeattack", label: "Time Attack", tone: "ghost" });
      buttons.push({ id: "leave", label: "Walk away", tone: "ghost" });
      return {
        vendor: "Neon Supply",
        title: "EQUIPMENT",
        body: "Arcade gear. Cash and Street Rep unlock the floor.",
        result: null,
        resultTone: null,
        lines: [{ k: "Street Rep", v: String(streetRep) }, ...lines],
        buttons,
        invHint,
      };
    }

    if (deal.kind === "travel") {
      const here = REGIONS[world.region];
      const buttons: NonNullable<DealCard>["buttons"] = [];
      for (const id of ["neon", "vostra", "kavir", "koryo"] as RegionId[]) {
        if (id === world.region) continue;
        const r = REGIONS[id];
        buttons.push({
          id: `travel-${id}`,
          label: `${r.name}  ${formatCash(r.fee)}`,
          tone: id === "vostra" ? "primary" : "alt",
        });
      }
      buttons.push({ id: "leave", label: "Stay", tone: "ghost" });
      return {
        vendor: world.landmarks.airport?.name ?? "Airfield",
        title: "NEON WORLD",
        body: `${here.city}. Charter a short hop. Same player. New city.`,
        result: null,
        resultTone: null,
        lines: [
          { k: "Cash", v: formatCash(money) },
          { k: "Here", v: here.city },
          { k: "Street Rep", v: String(streetRep) },
        ],
        buttons,
        invHint,
      };
    }
    return null;
  }


  function resolveJobAccept(price: number) {
    if (!deal || deal.kind !== "job") return;
    const oid = deal.oppId;
    const o = oid != null ? opps.find((x) => x.id === oid) : undefined;
    if (deal.job === "courier") acceptCourierFromDeal(price, o);
    else if (deal.job === "taxi") acceptTaxiFromDeal(price, o);
    else if (deal.job === "midrace") {
      if (money < 250) {
        showToast("NEED $250");
        return;
      }
      if (side) {
        showToast("ALREADY ON A JOB");
        return;
      }
      if (o) removeOpp(o);
      closeDeal();
      debit(250);
      persist();
      const markers = PALM_RACE.map((p) => addObjMarker(p.x, p.z, 0x7dffb3));
      side = { kind: "midrace", phase: "run", next: 0, elapsed: 0, markers };
      showToast("RACE START");
      addRep(6, true);
    } else if (deal.job === "dronescan") {
      closeDeal();
      spawnDroneJob("eyes");
    }
  }

  function handleDeal(id: string) {
    if (econLock) return;
    if (!deal) return;
    if (id === "leave") {
      closeDeal();
      return;
    }
    if (deal.kind === "travel") {
      if (!id.startsWith("travel-")) return;
      const dest = id.slice(7) as RegionId;
      if (!REGIONS[dest] || dest === world.region) {
        showToast("ALREADY HERE", 1.6, "info");
        return;
      }
      if (wanted > 0.4) {
        showToast("LOSE THE HEAT FIRST", 2, "fail");
        audio.negFail();
        return;
      }
      if (mission || sports.active) {
        showToast("FINISH YOUR JOB FIRST", 2, "fail");
        return;
      }
      const fee = REGIONS[dest].fee;
      if (!debit(fee)) {
        showToast(`NEED ${formatCash(fee)}`, 1.8, "fail");
        audio.negFail();
        return;
      }
      visited.add(dest);
      regionRep[world.region] = Math.max(regionRep[world.region], streetRep);
      pendingTravel = dest;
      closeDeal();
      writeSave({
        version: 6,
        money: safeMoney(money),
        completed: [...completed],
        drone: droneOwned,
        tokens: [...tokensGot],
        stunts: stuntBest,
        streetRep,
        inventory: { ...inv },
        hotItems: { ...hotItems },
        droneUp,
        vendorFam: { ...vendorFam },
        finds: [...findsGot],
        lastHoldup: { ...lastHoldup },
        lastRob,
        demandType: demand?.type ?? null,
        demandBonus: demand?.bonus ?? 0,
        athlete: sports.serialize(),
        combat: {
          owned: [...owned],
          ammo: { ...ammo },
          caches: [...cachesGot],
          equipped: combat.equipped,
          rangeBest,
        },
        region: dest,
        regionRep,
        arriveAirport: true,
        visited: [...visited],
      });
      showToast(`CHARTER TO ${REGIONS[dest].name}`, 2.2, "ok");
      audio.success();
      return;
    }

    if (deal.kind === "supply") {
      if (id === "ammo") {
        if (!debit(AMMO_COST)) {
          showToast(`NEED ${formatCash(AMMO_COST)}`, 1.6, "fail");
          audio.negFail();
          return;
        }
        for (const eid of owned) {
          const def = EQUIP[eid];
          if (def.kind === "ranged" || def.kind === "gadget") {
            ammo[eid] = { mag: def.capacity, reserve: def.reserve };
          }
        }
        const cur = EQUIP[combat.equipped];
        if (cur.kind === "ranged" || cur.kind === "gadget") {
          combat.mag = cur.capacity;
          combat.reserve = cur.reserve;
        }
        persist();
        audio.transact();
        showToast("RESUPPLIED", 1.6, "ok");
        return;
      }
      if (id === "range") {
        startRangeMode("range");
        return;
      }
      if (id === "timeattack") {
        startRangeMode("time");
        return;
      }
      if (id.startsWith("buy-")) {
        const eid = id.slice(4) as EquipId;
        const res = buyEquip([...owned], money, eid, streetRep);
        if (!res.ok) {
          showToast(res.reason, 1.8, "fail");
          audio.negFail();
          return;
        }
        money = safeMoney(res.money);
        for (const o of res.owned) owned.add(o);
        const def = EQUIP[eid];
        if (def.kind === "ranged" || def.kind === "gadget") {
          ammo[eid] = { mag: def.capacity, reserve: def.reserve };
        }
        loadEquipped(eid);
        persist();
        audio.transact();
        addRep(6);
        showToast(`OWNED  ${def.name}`, 1.8, "ok");
        return;
      }
      return;
    }
    if (deal.kind === "menu") {
      if (id === "repair") {
        deal = { kind: "barter", vendor: "garage", service: "repair" };
        return;
      }
      if (id === "barter") {
        doRepair(true);
        return;
      }
      if (id === "sell-parts") {
        const off = vendorSellOffer("garage", "parts", streetRep, false);
        if (off == null) {
          showToast("NO OFFER");
          return;
        }
        deal = { kind: "sell", vendor: "garage", item: "parts", offer: off, hot: false, phase: "offer", pushes: 0 };
        return;
      }
      if (id === "buy-parts") {
        const p = vendorBuyPrice("garage", "parts", streetRep);
        if (p == null) return;
        deal = { kind: "buy", vendor: "garage", item: "parts", offer: p, phase: "offer", pushes: 0 };
        return;
      }
      if (id === "buydrone") {
        closeDeal();
        tryBuyDrone();
        return;
      }
      if (id === "droneup") {
        deal = { kind: "barter", vendor: "tech", service: "droneup" };
        return;
      }
      if (id === "barter-drone") {
        doDroneUp(true);
        return;
      }
      if (id === "buy-electronics") {
        const p = vendorBuyPrice("tech", "electronics", streetRep);
        if (p == null) return;
        deal = { kind: "buy", vendor: "tech", item: "electronics", offer: p, phase: "offer", pushes: 0 };
        return;
      }
      if (id === "sell-electronics") {
        const hot = hotItems.electronics > 0 && hotItems.electronics >= inv.electronics;
        const off = vendorSellOffer("tech", "electronics", streetRep, hot);
        if (off == null) {
          showToast("WON'T BUY HOT GOODS");
          audio.negFail();
          return;
        }
        deal = { kind: "sell", vendor: "tech", item: "electronics", offer: off, hot, phase: "offer", pushes: 0 };
        return;
      }
      if (id === "dronejob") {
        closeDeal();
        if (!side) spawnDroneJob("eyes");
        return;
      }
      if (id.startsWith("buy-")) {
        const item = id.slice(4);
        if (!isItemId(item)) return;
        const p = vendorBuyPrice("market", item, streetRep);
        if (p == null) return;
        deal = { kind: "buy", vendor: "market", item, offer: p, phase: "offer", pushes: 0 };
        return;
      }
      if (id.startsWith("sell-")) {
        const item = id.slice(5);
        if (!isItemId(item)) return;
        const hot = hotItems[item] >= inv[item] && inv[item] > 0;
        const off = vendorSellOffer("market", item, streetRep, hot);
        if (off == null) {
          showToast("WON'T BUY HOT GOODS");
          return;
        }
        deal = { kind: "sell", vendor: "market", item, offer: off, hot, phase: "offer", pushes: 0 };
      }
      return;
    }

    if (deal.kind === "barter") {
      if (id === "accept") {
        if (deal.service === "repair") doRepair(false);
        else doDroneUp(false);
      } else if (id === "barter") {
        if (deal.service === "repair") doRepair(true);
        else doDroneUp(true);
      }
      return;
    }

    if (deal.kind === "holdup") {
      if (id === "accept") {
        closeDeal();
        tryHoldup();
      }
      return;
    }

    if (deal.kind === "job" || deal.kind === "buy" || deal.kind === "sell") {
      if (deal.phase === "closed") {
        closeDeal();
        return;
      }
      const price = deal.phase === "counter" && deal.counter != null ? deal.counter : deal.offer;
      if (id === "accept") {
        if (deal.kind === "job") {
          addRep(deal.phase === "counter" ? 6 : 4, true);
          resolveJobAccept(price);
        } else if (deal.kind === "buy") finishBuy(deal.item, price, deal.vendor);
        else finishSell(deal.item, price, deal.vendor, deal.vendor === "street" || deal.hot);
        return;
      }
      if (id === "ask" || id === "push") {
        const ask = askPrice(price, id === "push" ? "push" : "ask");
        const res = runNegotiate(price, ask, deal.pushes);
        deal.pushes += 1;
        if (res.kind === "success") {
          audio.negOk();
          addRep(5, true);
          showToast(`DEAL  ${formatCash(res.price)}`, 1.4, "ok");
          if (deal.kind === "job") resolveJobAccept(res.price);
          else if (deal.kind === "buy") finishBuy(deal.item, res.price, deal.vendor);
          else finishSell(deal.item, res.price, deal.vendor, deal.vendor === "street" || deal.hot);
        } else if (res.kind === "counter") {
          audio.negOk();
          deal.phase = "counter";
          deal.counter = res.price;
          showToast(`COUNTER  ${formatCash(res.price)}`);
        } else {
          audio.negFail();
          deal.phase = "closed";
          showToast("NO DEAL", 1.6, "fail");
          if (deal.kind === "job" && deal.oppId != null) {
            const oid = deal.oppId;
            const o = opps.find((x) => x.id === oid);
            if (o) o.ttl = Math.min(o.ttl, 8);
          }
        }
      }
    }
  }

  function tryDeploy() {
    if (!droneOwned) return;
    if (drone.active) {
      stowDrone(drone);
      showToast("DRONE RECALLED");
      return;
    }
    if (player.vehicle) {
      showToast("EXIT VEHICLE FIRST");
      return;
    }
    deployDrone(drone, player.x, player.z, player.yaw);
    showToast("SCOUT DRONE LIVE");
    if (droneOwned && !findCarOffered && !side) {
      spawnFindCar();
      findCarOffered = true;
    }
  }

  let interactLock = 0;

  function sideTitle(): string | null {
    if (!side) return null;
    if (side.kind === "dronescan") return side.title;
    if (side.kind === "courier") return "COURIER JOB";
    if (side.kind === "taxi") return "DRIVER JOB";
    if (side.kind === "midrace") return "MIDNIGHT RACE";
    if (side.kind === "findcar") return "FIND THE CAR";
    return null;
  }

  function sideObjective(): string | null {
    if (!side) return null;
    if (side.kind === "courier") {
      return side.phase === "pick" ? `Pick up at ${side.pick.name}` : `Drop at ${side.drop.name}`;
    }
    if (side.kind === "taxi") {
      return side.phase === "pick" ? "Pick up the fare" : `Take them to ${side.to.name}`;
    }
    if (side.kind === "midrace") {
      return side.phase === "wait" ? "Palm Reach  ·  entry $250" : `Gate ${side.next + 1} / 4`;
    }
    if (side.kind === "dronescan") {
      return `Scan points  ${side.done.filter(Boolean).length}/${side.pts.length}`;
    }
    if (side.kind === "findcar") {
      return side.revealed ? "Retrieve the marked car" : "Deploy the drone and scan";
    }
    return null;
  }

  function tryFire(): boolean {
    if (!fighting()) return false;
    if (!canAttack(combat)) return false;
    const def = EQUIP[combat.equipped];
    if (def.kind === "ranged" || def.kind === "gadget") {
      if (combat.mag <= 0) {
        const re = reloadPack(def, { mag: combat.mag, reserve: combat.reserve });
        if (re) {
          combat.action = "reloading";
          combat.reloadT = 0.7;
          audio.reload();
        } else showToast("EMPTY", 0.8, "fail");
        return false;
      }
      const spent = spendShot({ mag: combat.mag, reserve: combat.reserve }, def.pellets);
      if (!spent) return false;
      combat.mag = spent.mag;
      ammo[combat.equipped] = spent;
      combat.attackT = 1 / Math.max(0.4, def.rate);
      combat.action = "attacking";
      if (rangeSession) rangeSession.shots += 1;
      gunfireT = 1.4;
      const originY = 1.35;
      for (let i = 0; i < def.pellets; i++) {
        spawnBolt(
          player.x,
          originY,
          player.z,
          player.yaw,
          def.damage,
          "player",
          def.spread,
          def.kind === "gadget" ? def.id : null,
          def.id === "harbor-spread" ? 34 : 48,
        );
      }
      if (def.id === "veil-can") {
        smokeT = 6;
        smokeMesh.position.set(player.x, 0.2, player.z);
        smokeMesh.visible = true;
      }
      if (def.id === "grid-pop") empT = 3.2;
      audio.shot();
      traumaRef.value = Math.min(1, traumaRef.value + 0.08);
      addWanted(heatForHit({ kind: def.kind, cop: false, civilian: false, publicShot: true }));
      const f = yawToDir(player.yaw);
      punchProps(player.x + f.x * 1.2, player.z + f.z * 1.2, f.x, f.z, 6);
      return true;
    }
    combat.attackT = 1 / Math.max(0.8, def.rate);
    combat.action = "attacking";
    combat.combo = combat.comboT > 0 ? combat.combo + 1 : 1;
    combat.comboT = 0.42;
    const heavy = combat.combo >= 3;
    if (heavy) combat.combo = 0;
    const f = yawToDir(player.yaw);
    const reach = def.range;
    const dmg = def.damage * (heavy ? 1.45 : 1);
    audio.melee();
    playerVis.rightArm.rotation.x = heavy ? -1.1 : -0.7;
    let hit = false;
    const meleeHit = (tx: number, tz: number, r: number) => {
      const dx = tx - player.x;
      const dz = tz - player.z;
      const along = dx * f.x + dz * f.z;
      const side = Math.abs(dx * f.z - dz * f.x);
      return along > 0.2 && along < reach + r && side < 1.15 + r;
    };
    for (const h of hostiles) {
      if (!h.live || h.hp <= 0) continue;
      if (meleeHit(h.x, h.z, 0.5)) {
        h.hp -= dmg;
        spark(h.x, h.z);
        hit = true;
        if (h.hp <= 0) {
          h.downT = 3.5;
          addRep(4, true);
        }
        addWanted(heatForHit({ kind: def.kind, cop: false, civilian: true, publicShot: false }));
      }
    }
    for (const p of peds) {
      if (!p.alive || p.state === "down") continue;
      if (meleeHit(p.x, p.z, 0.4)) {
        const kind = def.kind === "melee" ? "melee" : "unarmed";
        strikePed(p, dmg, kind);
        hit = true;
      }
    }
    for (const c of copPool) {
      if (c.mode !== "police") continue;
      if (meleeHit(c.x, c.z, 1.1)) {
        c.health -= dmg * 0.35;
        hit = true;
        addWanted(heatForHit({ kind: def.kind, cop: true, civilian: false, publicShot: false }));
      }
    }
    for (const d of dummies) {
      if (!d.live) continue;
      if (meleeHit(d.x, d.z, 0.5)) {
        d.live = false;
        d.mesh.visible = false;
        if (rangeSession) rangeSession.hits += 1;
        spark(d.x, d.z);
        hit = true;
      }
    }
    punchProps(player.x + f.x * 1.4, player.z + f.z * 1.4, f.x, f.z, heavy ? 9 : 5);
    if (hit) traumaRef.value = Math.min(1, traumaRef.value + 0.1);
    gunfireT = 0.8;
    return true;
  }

  function applyBoltHit(b: Bolt, hx: number, hz: number, kind: "hostile" | "cop" | "ped" | "dummy" | "car" | "prop") {
    spark(hx, hz);
    if (b.from !== "player") return;
    const def = EQUIP[combat.equipped];
    if (kind === "cop") addWanted(heatForHit({ kind: def.kind, cop: true, civilian: false, publicShot: false }));
    else if (kind === "hostile") {
      addWanted(heatForHit({ kind: def.kind, cop: false, civilian: true, publicShot: false }));
    }
    if (b.gadget === "flash-tap" && kind === "hostile") {
      /* stun applied by caller */
    }
  }

  function updateCombat(dt: number, input: InputState) {
    combat.attackT = Math.max(0, combat.attackT - dt);
    combat.reloadT = Math.max(0, combat.reloadT - dt);
    combat.switchT = Math.max(0, combat.switchT - dt);
    combat.stunT = Math.max(0, combat.stunT - dt);
    combat.dodgeT = Math.max(0, combat.dodgeT - dt);
    combat.dodgeLock = Math.max(0, combat.dodgeLock - dt);
    combat.comboT = Math.max(0, combat.comboT - dt);
    gunfireT = Math.max(0, gunfireT - dt);
    hitDirT = Math.max(0, hitDirT - dt);
    if (hitDirT <= 0) hitDir = 0;
    smokeT = Math.max(0, smokeT - dt);
    empT = Math.max(0, empT - dt);
    if (smokeT <= 0) smokeMesh.visible = false;
    else smokeMesh.rotation.z += dt * 0.4;

    if (combat.reloadT <= 0 && combat.action === "reloading") {
      const def = EQUIP[combat.equipped];
      const re = reloadPack(def, { mag: combat.mag, reserve: combat.reserve });
      if (re) {
        combat.mag = re.mag;
        combat.reserve = re.reserve;
        ammo[combat.equipped] = re;
      }
      combat.action = "idle";
    }
    if (combat.attackT <= 0 && combat.action === "attacking") combat.action = combat.aiming ? "aiming" : "idle";
    if (combat.stunT > 0) combat.action = "stunned";

    const ok = fighting();
    if (!ok) {
      combat.aiming = false;
      combat.wheelOpen = false;
      if (combat.action === "aiming") combat.action = "idle";
      syncWeaponVis();
    } else {
      if (input.wheel) {
        combat.wheelOpen = true;
        if (input.slot > 0) pickSlot(WHEEL_SLOTS[input.slot - 1] ?? "unarmed");
      } else if (combat.wheelOpen) {
        combat.wheelOpen = false;
      }
      if (!combat.wheelOpen && input.slot > 0) pickSlot(WHEEL_SLOTS[input.slot - 1] ?? "unarmed");
      combat.aiming = input.aim && ok;
      combat.block = combat.aiming && EQUIP[combat.equipped].kind !== "ranged";
      if (combat.aiming && combat.action === "idle") combat.action = "aiming";
      if (!combat.aiming && combat.action === "aiming") combat.action = "idle";

      if (aimAssistOn && combat.aiming && !player.vehicle) {
        let best = 20;
        let bestYaw = player.yaw;
        const consider = (tx: number, tz: number) => {
          const dx = tx - player.x;
          const dz = tz - player.z;
          const d = Math.hypot(dx, dz);
          if (d < 1.4 || d > 22) return;
          const ty = Math.atan2(-dx, -dz);
          const diff = Math.atan2(Math.sin(ty - player.yaw), Math.cos(ty - player.yaw));
          if (Math.abs(diff) > 0.62) return;
          const mx = player.x + dx * 0.5;
          const mz = player.z + dz * 0.5;
          const hit = resolveCircle(mx, mz, 0.18, world.colliders);
          if (Math.hypot(hit.x - mx, hit.z - mz) > 0.35) return;
          if (d < best) {
            best = d;
            bestYaw = ty;
          }
        };
        for (const h of hostiles) if (h.live && h.hp > 0) consider(h.x, h.z);
        for (const d of dummies) if (d.live) consider(d.x, d.z);
        for (const c of copPool) if (c.mode === "police") consider(c.x, c.z);
        for (const p of peds) if (p.alive && p.state !== "down") consider(p.x, p.z);
        const pull = Math.atan2(Math.sin(bestYaw - player.yaw), Math.cos(bestYaw - player.yaw));
        player.yaw += pull * Math.min(1, 4.2 * dt);
      }

      if (input.dodgePressed && combat.dodgeLock <= 0 && player.grounded) {
        combat.dodgeT = 0.28;
        combat.dodgeLock = 0.95;
        player.iFrames = Math.max(player.iFrames, 0.28);
        const right = { x: Math.cos(player.yaw), z: -Math.sin(player.yaw) };
        const side = input.steer >= 0 ? 1 : -1;
        player.x += right.x * 2.1 * side;
        player.z += right.z * 2.1 * side;
      }

      const def = EQUIP[combat.equipped];
      const auto = def.rate >= 6 && input.attack && combat.aiming;
      if ((input.attackPressed || auto) && !combat.wheelOpen) tryFire();
      if (input.reloadPressed && (def.kind === "ranged" || def.kind === "gadget") && combat.action !== "reloading") {
        const re = reloadPack(def, { mag: combat.mag, reserve: combat.reserve });
        if (re) {
          combat.action = "reloading";
          combat.reloadT = 0.75;
          audio.reload();
        }
      }
      syncWeaponVis();
    }

    for (const b of bolts) {
      if (!b.live) continue;
      b.life -= dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, b.y, b.z);
      const yaw = Math.atan2(-b.vx, -b.vz);
      b.mesh.rotation.y = yaw;
      let dead = b.life <= 0;
      const res = resolveCircle(b.x, b.z, 0.08, world.colliders);
      if (res.x !== b.x || res.z !== b.z) {
        spark(b.x, b.z);
        dead = true;
      }
      if (!dead && b.from !== "hostile") {
        for (const h of hostiles) {
          if (!h.live || h.hp <= 0) continue;
          if (Math.hypot(h.x - b.x, h.z - b.z) < 0.7) {
            h.hp -= b.dmg;
            if (b.gadget === "flash-tap") h.stunT = 2.4;
            applyBoltHit(b, h.x, h.z, "hostile");
            if (h.hp <= 0) {
              h.downT = 3.5;
              addRep(5, true);
            }
            dead = true;
            break;
          }
        }
      }
      if (!dead && b.from === "player") {
        for (const d of dummies) {
          if (!d.live) continue;
          if (Math.hypot(d.x - b.x, d.z - b.z) < 0.7) {
            d.live = false;
            d.mesh.visible = false;
            if (rangeSession) rangeSession.hits += 1;
            spark(d.x, d.z);
            dead = true;
            break;
          }
        }
        for (const p of peds) {
          if (!p.alive || p.state === "down") continue;
          if (Math.hypot(p.x - b.x, p.z - b.z) < 0.6) {
            strikePed(p, b.dmg, "ranged");
            applyBoltHit(b, p.x, p.z, "ped");
            dead = true;
            break;
          }
        }
        for (const c of copPool) {
          if (c.mode !== "police") continue;
          if (Math.hypot(c.x - b.x, c.z - b.z) < 1.3) {
            c.health -= b.dmg * 0.45;
            applyBoltHit(b, c.x, c.z, "cop");
            dead = true;
            break;
          }
        }
        for (const v of vehicles) {
          if (v.mode === "player" || v.health <= 0) continue;
          if (Math.hypot(v.x - b.x, v.z - b.z) < v.stats.radius * 0.7) {
            v.health -= Math.min(18, b.dmg * 0.4);
            spark(v.x, v.z);
            dead = true;
            break;
          }
        }
        punchProps(b.x, b.z, b.vx, b.vz, 4);
      }
      if (!dead && b.from !== "player") {
        const tx = player.vehicle ? player.vehicle.x : player.x;
        const tz = player.vehicle ? player.vehicle.z : player.z;
        if (!player.vehicle && Math.hypot(tx - b.x, tz - b.z) < 0.7) {
          hurtPlayer(b.dmg, b.x, b.z);
          dead = true;
        }
      }
      if (dead) {
        b.live = false;
        b.mesh.visible = false;
      }
    }

    for (const im of impacts) {
      if (!im.live) continue;
      im.t -= dt;
      im.mesh.scale.setScalar(1 + (0.18 - im.t) * 4);
      if (im.t <= 0) {
        im.live = false;
        im.mesh.visible = false;
        im.mesh.scale.setScalar(0.5);
      }
    }

    const px = player.vehicle ? player.vehicle.x : player.x;
    const pz = player.vehicle ? player.vehicle.z : player.z;
    for (const h of hostiles) {
      if (!h.live) {
        h.mesh.visible = false;
        continue;
      }
      if (h.hp <= 0) {
        h.downT -= dt;
        h.mesh.visible = h.downT > 0;
        h.mesh.rotation.z = 1.2;
        if (h.downT <= 0) {
          h.live = false;
          h.mesh.rotation.z = 0;
        }
        continue;
      }
      h.mesh.rotation.z = 0;
      h.stunT = Math.max(0, h.stunT - dt);
      h.fireT = Math.max(0, h.fireT - dt);
      const dx = px - h.x;
      const dz = pz - h.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 90) continue;
      if (h.stunT > 0) continue;
      h.yaw = Math.atan2(-dx, -dz);
      if (dist > 7) {
        h.x += -Math.sin(h.yaw) * 3.4 * dt;
        h.z += -Math.cos(h.yaw) * 3.4 * dt;
      }
      if (h.kind === "security" && dist < 22 && dist > 6 && h.fireT <= 0 && !player.vehicle) {
        spawnBolt(h.x, 1.3, h.z, h.yaw, 8, "hostile", 0.12, null, 32);
        h.fireT = 1.15;
        audio.shot();
      } else if (h.kind === "thug" && dist < 2.1 && h.fireT <= 0 && !player.vehicle) {
        hurtPlayer(9, h.x, h.z);
        h.fireT = 0.7;
        audio.melee();
      }
      const res = resolveCircle(h.x, h.z, 0.4, world.colliders);
      h.x = res.x;
      h.z = res.z;
      h.mesh.visible = true;
      h.mesh.position.set(h.x, 0, h.z);
      const ff = yawToDir(h.yaw);
      h.mesh.lookAt(h.x + ff.x, 0, h.z + ff.z);
    }

    if (worldEvent) {
      worldEvent.t -= dt;
      worldEvent.marker.rotation.y += dt * 1.3;
      const alive = hostiles.some((h) => h.live && h.hp > 0);
      if (!alive || worldEvent.t <= 0) {
        if (!alive) {
          credit(320, false);
          flashPay(320);
          addRep(10);
          persist();
          audio.cash();
          showToast("INCIDENT CLEARED", 2.2, "money");
        }
        clearEvent();
      }
    } else {
      worldEventCd -= dt;
      if (worldEventCd <= 0 && wanted < 3 && !mission && !sports.active) {
        if (Math.random() < 0.45) spawnWorldEvent();
        else worldEventCd = 16;
      }
    }

    if (rangeSession) {
      rangeSession.t -= dt;
      const left = dummies.filter((d) => d.live).length;
      if (rangeSession.t <= 0 || left === 0) endRange(true);
    }

    for (const p of props) {
      p.vx *= Math.exp(-3 * dt);
      p.vz *= Math.exp(-3 * dt);
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, 0, p.z);
    }

    if (empT > 0) {
      for (const v of vehicles) {
        if (v.mode === "player") continue;
        if (Math.hypot(v.x - px, v.z - pz) < 14) {
          v.vx *= 0.2;
          v.vz *= 0.2;
        }
      }
    }

    copShotT = Math.max(0, copShotT - dt);
    if (wanted >= 2 && heat === "pursuit" && !player.vehicle && !drone.active && copShotT <= 0) {
      let nearest: Vehicle | null = null;
      let nd = 28;
      for (const c of copPool) {
        if (c.mode !== "police") continue;
        const d = Math.hypot(c.x - player.x, c.z - player.z);
        if (d < nd) {
          nd = d;
          nearest = c;
        }
      }
      if (nearest && nd > 4) {
        const yaw = Math.atan2(-(player.x - nearest.x), -(player.z - nearest.z));
        spawnBolt(nearest.x, 1.4, nearest.z, yaw, copDamage(wanted, nd), "cop", 0.08 + nd * 0.004, null, 36);
        copShotT = copFireInterval(wanted);
      }
    }

    for (const c of cacheEnts) {
      if (!c.mesh.visible) continue;
      c.mesh.rotation.y += dt * 0.4;
    }
    for (const k of kitEnts) {
      k.t = Math.max(0, k.t - dt);
      k.mesh.visible = k.t <= 0;
      k.mesh.rotation.y += dt * 0.8;
      if (k.t <= 0 && !player.vehicle && Math.hypot(player.x - k.x, player.z - k.z) < 1.8 && player.health < 100) {
        player.health = clampHealth(player.health + 40);
        k.t = 42;
        audio.pickup();
        showToast("FIRST AID", 1.4, "ok");
      }
    }

    if (gunfireT > 0) {
      for (const p of peds) {
        if (!p.alive || p.state === "down" || p.state === "fight") continue;
        if (Math.hypot(p.x - px, p.z - pz) < 22) {
          p.state = "flee";
          p.flee = Math.max(p.flee, 3.5);
        }
      }
    }
  }

  const api: Gameplay = {
    player,
    vehicles,
    get wanted() {
      return wanted;
    },
    set wanted(v) {
      wanted = v;
    },
    get money() {
      return money;
    },
    set money(v) {
      money = v;
    },
    busted: false,
    wasted: false,
    completed,
    getForward() {
      if (sports.active) {
        const f = sports.getForward();
        if (f) return f;
      }
      const yaw = drone.active ? drone.yaw : player.vehicle ? player.vehicle.yaw : player.yaw;
      return yawToDir(yaw);
    },
    getView() {
      if (sports.active) {
        const v = sports.getView();
        if (v) return { kind: "sport" as const, ...v };
      }
      if (drone.active) {
        return { kind: "drone", x: drone.x, y: drone.y, z: drone.z, yaw: drone.yaw };
      }
      const v = player.vehicle;
      const aiming = combat.aiming && !v;
      return {
        kind: "player",
        x: v ? v.x : player.x,
        y: v ? v.y + 0.6 : player.y,
        z: v ? v.z : player.z,
        yaw: v ? v.yaw : player.yaw,
        pull: aiming ? 4.55 : undefined,
        height: aiming ? 2.08 : undefined,
        aiming,
      };
    },
    isDrone() {
      return drone.active;
    },
    recallDrone() {
      if (!drone.active) return;
      stowDrone(drone);
      showToast("DRONE RECALLED");
    },
    dealAction(id) {
      handleDeal(id);
    },
    consumeTravel() {
      const d = pendingTravel;
      pendingTravel = null;
      return d;
    },
    getRegion() {
      return world.region;
    },

    toggleBag() {
      bagOpen = !bagOpen;
    },
    giveItem(id, n = 1, hot = false) {
      if (!isItemId(id)) return false;
      const tx = addItem(inv, hotItems, id, n, hot);
      if (tx.ok) persist();
      return tx.ok;
    },
    robNearest() {
      return tryRob();
    },
    startHoldup() {
      return tryHoldup();
    },
    spawnJob(kind) {
      if (kind === "courier") {
        spawnOpp("courier", { x: -84, z: 40 });
        return true;
      }
      if (kind === "taxi") {
        spawnOpp("taxi");
        return true;
      }
      if (kind === "buyer") {
        spawnOpp("buyer", { x: -126, z: -140 });
        return true;
      }
      return false;
    },
    startSport(id) {
      const err = sports.tryStart(id, {
        wanted: 0,
        mission: false,
        drone: false,
        money: 999999,
      });
      if (err) return false;
      combat.stowed = combat.equipped;
      combat.equipped = "fists";
      combat.aiming = false;
      combat.wheelOpen = false;
      syncWeaponVis();
      playerVis.group.visible = false;
      camSnap = true;
      return true;
    },
    isSport() {
      return sports.active;
    },
    leaveSport() {
      const pos = sports.leave();
      playerVis.group.visible = true;
      if (combat.stowed && owned.has(combat.stowed)) loadEquipped(combat.stowed);
      combat.stowed = null;
      syncWeaponVis();
      if (pos) {
        player.x = pos.x;
        player.z = pos.z;
        player.y = 0;
      }
      camSnap = true;
    },
    endSport(win) {
      sports.forceEnd(win);
    },
    sports() {
      return sports;
    },
    giveEquip(id) {
      if (!(id in EQUIP)) return false;
      owned.add(id as EquipId);
      loadEquipped(id as EquipId);
      persist();
      return true;
    },
    equipSlot(n) {
      return pickSlot(WHEEL_SLOTS[n - 1] ?? "unarmed");
    },
    fireNow() {
      return tryFire();
    },
    setAim(v) {
      combat.aiming = v && fighting();
    },
    openSupply() {
      if (player.vehicle) exitVehicle();
      deal = { kind: "supply" };
      dealAt = { x: SUPPLY.x, z: SUPPLY.z };
      return true;
    },
    buyNamed(id) {
      const res = buyEquip([...owned], money, id as EquipId, streetRep);
      if (!res.ok) return false;
      money = safeMoney(res.money);
      for (const o of res.owned) owned.add(o);
      const def = EQUIP[id as EquipId];
      if (def && (def.kind === "ranged" || def.kind === "gadget")) {
        ammo[id as EquipId] = { mag: def.capacity, reserve: def.reserve };
      }
      loadEquipped(id as EquipId);
      persist();
      return true;
    },
    startRange() {
      return startRangeMode("range");
    },
    spawnEvent(id) {
      return spawnWorldEvent(id);
    },
    resupply() {
      if (!debit(AMMO_COST)) return false;
      for (const eid of owned) {
        const def = EQUIP[eid];
        if (def.kind === "ranged" || def.kind === "gadget") ammo[eid] = { mag: def.capacity, reserve: def.reserve };
      }
      const cur = EQUIP[combat.equipped];
      if (cur.kind === "ranged" || cur.kind === "gadget") {
        combat.mag = cur.capacity;
        combat.reserve = cur.reserve;
      }
      persist();
      return true;
    },
    hostilesAlive() {
      return hostiles.filter((h) => h.live && h.hp > 0).length;
    },
    boltCount() {
      return bolts.filter((b) => b.live).length;
    },
    lootCount() {
      return liveLootCount();
    },
    fightCount() {
      let n = 0;
      for (const p of peds) if (p.alive && p.state === "fight") n++;
      return n;
    },
    forceNextResist() {
      forceResistFlag = true;
      qaDrop = { cash: 30, item: "watch" };
      const f = yawToDir(player.yaw);
      const x = player.x + f.x * 1.55;
      const z = player.z + f.z * 1.55;
      const p = peds.find((q) => q.alive && q.state === "walk" && !q.robbed) ?? peds[0];
      if (!p) return false;
      p.x = x;
      p.z = z;
      p.alive = true;
      p.state = "walk";
      p.flee = 0;
      p.idle = 0;
      p.robbed = false;
      p.dropped = false;
      p.fighter = true;
      p.hp = pedMaxHp(true);
      p.downT = 0;
      p.attackT = 0;
      p.mesh.visible = true;
      p.mesh.rotation.set(0, 0, 0);
      return true;
    },
    copDist() {
      const px = player.vehicle ? player.vehicle.x : player.x;
      const pz = player.vehicle ? player.vehicle.z : player.z;
      let best = 999;
      for (const c of copPool) {
        if (c.mode !== "police") continue;
        const d = Math.hypot(c.x - px, c.z - pz);
        if (d < best) best = d;
      }
      return best;
    },
    enterNearest() {
      if (player.vehicle) {
        exitVehicle();
        return true;
      }
      const n = nearestVehicle(player.x, player.z);
      if (n) {
        enterVehicle(n);
        return true;
      }
      return false;
    },
    resetStuckVehicle() {
      return resetStuckVehicle();
    },
    flushSave() {
      persist();
    },
    heatStatus() {
      return heat;
    },
    get camSnap() {
      return camSnap;
    },
    set camSnap(v) {
      camSnap = v;
    },
    getBlips() {
      const blips: MinimapBlip[] = [];
      if (!mission) {
        for (const h of HUBS) {
          if (!completed.has(h.id)) blips.push({ x: h.x, z: h.z, kind: "mission" });
        }
      } else {
        for (const m of mission.markers) {
          if (m.visible) blips.push({ x: m.position.x, z: m.position.z, kind: "objective" });
        }
      }
      blips.push({
        x: world.landmarks.garage.x,
        z: world.landmarks.garage.z,
        kind: "garage",
      });
      blips.push({ x: world.airport.x, z: world.airport.z, kind: "event" });

      if (!droneOwned) {
        blips.push({ x: world.landmarks.tech.x, z: world.landmarks.tech.z, kind: "event" });
      }
      for (const c of copPool) {
        if (c.mode === "police") blips.push({ x: c.x, z: c.z, kind: "police" });
      }
      for (const v of vehicles) {
        if (v.hot && v.health > 0) blips.push({ x: v.x, z: v.z, kind: "hot" });
      }
      if (side) {
        for (const m of side.markers) {
          if (m.visible) blips.push({ x: m.position.x, z: m.position.z, kind: "event" });
        }
      }
      for (const o of opps) {
        blips.push({ x: o.x, z: o.z, kind: "event" });
      }
      blips.push({ x: VENDORS.market.x, z: VENDORS.market.z, kind: "vendor" });
      if (demand) blips.push({ x: VENDORS.garage.x, z: VENDORS.garage.z, kind: "garage" });
      for (const t of tokens) {
        if (t.marked && t.mesh.visible) blips.push({ x: t.x, z: t.z, kind: "token" });
      }
      if (drone.active) {
        blips.push({ x: drone.x, z: drone.z, kind: "drone" });
        blips.push({ x: player.x, z: player.z, kind: "player" });
      }
      for (const b of sports.getBlips()) blips.push(b);
      blips.push({ x: SUPPLY.x, z: SUPPLY.z, kind: "supply" });
      if (worldEvent) blips.push({ x: worldEvent.x, z: worldEvent.z, kind: "event" });
      for (const c of cacheEnts) {
        if (c.mesh.visible) blips.push({ x: c.x, z: c.z, kind: "token" });
      }
      return blips;
    },
    snapshot() {
      const v = player.vehicle;
      const spd = v ? Math.hypot(v.vx, v.vz) : 0;
      let countdown: string | null = null;
      if (mission?.id === "race" && mission.phase === "countdown") {
        const n = Math.ceil(mission.timer);
        countdown = n <= 0 ? "GO" : String(n);
      }
      return {
        health: Math.max(0, player.health),
        money,
        wanted: Math.floor(wanted),
        speed: spd,
        inVehicle: !!v,
        vehicleName: v ? v.visual.name : null,
        vehicleHealth: v ? Math.max(0, v.health) : 100,
        missionTitle: sports.hud()?.title ?? mission?.title ?? sideTitle(),
        objective: sports.hud()
          ? `${sports.hud()!.home}  ${sports.hud()!.scoreHome}–${sports.hud()!.scoreAway}  ${sports.hud()!.away}`
          : mission?.objective ?? sideObjective(),
        prompt,
        promptSub,
        interactLabel,
        toast,
        toastKind,
        district: world.districtAt(v ? v.x : player.x, v ? v.z : player.z),

        countdown,
        message: null,
        delivery: deliveryCard,
        droneActive: drone.active,
        droneSignal: drone.signal,
        droneAlt: drone.y,
        tokensFound: tokensGot.size,
        heatStatus: heat,
        canReset,
        payoutFlash,
        streetRep,
        deal: dealCard(),
        invOpen: bagOpen,
        invLines: invLines(inv, hotItems).map((l) => ({
          name: l.name,
          qty: l.qty,
          hot: l.hot > 0,
        })),
        sport: sports.hud(),
        athleteRep: sports.athlete.athleteRep,
        combat: {
          equipped: EQUIP[combat.equipped].name,
          slot: EQUIP[combat.equipped].slot,
          mag: combat.mag,
          reserve: combat.reserve,
          aiming: combat.aiming,
          reloading: combat.action === "reloading",
          wheel: combat.wheelOpen,
          ranged: EQUIP[combat.equipped].kind === "ranged" || EQUIP[combat.equipped].kind === "gadget",
          hitDir,
          brawl: !drone.active && anyBrawl(),
        },
      };
    },
    resetPlayer(kind) {
      if (sports.active) sports.leave();
      playerVis.group.visible = true;
      if (drone.active) stowDrone(drone);
      if (player.vehicle) exitVehicle();
      player.x = world.spawn.x;
      player.z = world.spawn.z;
      player.y = 0;
      player.yaw = world.spawn.yaw;
      player.health = 100;
      player.vy = 0;
      player.walkSpeed = 0;
      player.state = "idle";
      combat.action = "idle";
      combat.aiming = false;
      combat.wheelOpen = false;
      combat.stunT = 0;
      combat.attackT = 0;
      if (combat.stowed && owned.has(combat.stowed)) loadEquipped(combat.stowed);
      combat.stowed = null;
      clearHostiles();
      if (worldEvent) clearEvent();
      if (rangeSession) endRange(false);
      syncWeaponVis();
      camSnap = true;
      wanted = 0;
      unseen = 0;
      heat = "none";
      closeDeal();
      if (holdup && !holdup.paid) holdup = null;
      const illicitCut = kind === "busted" ? Math.round(unsecured * 0.55) : Math.round(unsecured * 0.2);
      const cleanCut =
        kind === "busted"
          ? Math.round(Math.max(0, money - unsecured) * 0.12)
          : Math.round(Math.max(0, money - unsecured) * 0.08);
      money = safeMoney(money - illicitCut - cleanCut);
      unsecured = 0;
      cleanT = 0;
      if (kind === "busted") {
        for (const id of ITEM_IDS) {
          const n = Math.min(hotItems[id], 1);
          if (n) takeItem(inv, hotItems, id, n, true);
        }
      }
      persist();
      busted = false;
      wasted = false;
      api.busted = false;
      api.wasted = false;
      if (mission) failMission(kind === "busted" ? "BUSTED" : "WASTED");
    },
    update(dt, input, env) {
      if (env) night = env.night;
      if (env?.timeOfDay != null) timeOfDay = env.timeOfDay;
      if (env?.camYaw != null) envCamYaw = env.camYaw;
      if (env?.aimAssist != null) aimAssistOn = env.aimAssist;
      if (env?.copCap != null) copCap = env.copCap;
      if (env?.pedCull != null) pedCull = env.pedCull;
      if (env?.trafficCull != null) trafficCull = env.trafficCull;
      if (env?.skipFarAi != null) skipFarAi = env.skipFarAi;
      simT += dt;
      if (toastT > 0) {
        toastT -= dt;
        if (toastT <= 0) toast = null;
      }
      if (payoutFlashT > 0) {
        payoutFlashT -= dt;
        if (payoutFlashT <= 0) payoutFlash = null;
      }
      interactLock = Math.max(0, interactLock - dt);
      recoverLock = Math.max(0, recoverLock - dt);
      heatToastLock = Math.max(0, heatToastLock - dt);
      player.iFrames = Math.max(0, player.iFrames - dt);

      const px0 = player.vehicle ? player.vehicle.x : player.x;
      const pz0 = player.vehicle ? player.vehicle.z : player.z;
      if (sports.discover(px0, pz0)) {
        showToast("VENUE FOUND", 1.8, "ok");
      }

      if (sports.active) {
        sports.update(dt, input, { night, timeOfDay });
        const pay = sports.consumePayout();
        if (pay) {
          credit(pay.prize, false);
          flashPay(pay.prize);
          persist();
          audio.cash();
        }
        const rt = sports.resultToast();
        if (rt) showToast(rt, 2.6, pay ? "money" : "ok");
        playerVis.group.visible = false;
        const sh = sports.hud();
        if (sh) {
          prompt = sh.phase === "end" ? "E — RETURN TO CITY" : sh.hint;
          promptSub = `${sh.home}  ${sh.scoreHome}–${sh.scoreAway}  ${sh.away}`;
          interactLabel = sh.phase === "end" ? "Leave" : "Play";
        }
        if (input.interactPressed && sports.hud()?.phase === "end" && interactLock <= 0) {
          interactLock = 0.3;
          const pos = sports.leave();
          playerVis.group.visible = true;
          if (combat.stowed && owned.has(combat.stowed)) loadEquipped(combat.stowed);
          else loadEquipped(combat.equipped);
          combat.stowed = null;
          syncWeaponVis();
          if (pos) {
            player.x = pos.x;
            player.z = pos.z;
            player.y = 0;
            player.walkSpeed = 0;
          }
          camSnap = true;
          persist();
          showToast("BACK IN THE COUNTY", 1.6, "ok");
        }
        for (const v of vehicles) syncVehicleMesh(v, dt);
        return;
      }

      if (takeover) {
        takeover.t += dt;
        const k = Math.min(1, takeover.t / takeover.dur);
        const right = { x: Math.cos(takeover.v.yaw), z: -Math.sin(takeover.v.yaw) };
        player.x = takeover.v.x - right.x * 2.4 * (1 - k);
        player.z = takeover.v.z - right.z * 2.4 * (1 - k);
        player.yaw = takeover.v.yaw;
        playerVis.group.position.set(player.x, 0, player.z);
        prompt = takeover.v.type === "police" ? "TAKING INTERCEPTOR" : "TAKING VEHICLE";
        promptSub = null;
        interactLabel = "Wait";
        if (takeover.t >= takeover.dur) finishTakeover(takeover);
        updatePeds(dt);
        for (const v of vehicles) syncVehicleMesh(v, dt);
        return;
      }

      const px = player.vehicle ? player.vehicle.x : player.x;
      const pz = player.vehicle ? player.vehicle.z : player.z;
      const tech = world.landmarks.tech;
      const nearTech = Math.hypot(px - tech.x, pz - tech.z) < 7;
      const nearSupply = Math.hypot(px - SUPPLY.x, pz - SUPPLY.z) < SUPPLY.r;
      const air = world.airport;
      const nearAirport =
        !player.vehicle &&
        !drone.active &&
        !mission &&
        Math.hypot(px - air.x, pz - air.z) < 11;

      const hub = nearestHub(px, pz);
      const hubReady =
        !!hub &&
        !mission &&
        !drone.active &&
        (!player.vehicle || Math.hypot(player.vehicle.vx, player.vehicle.vz) < 10);
      const nearCar = player.vehicle || drone.active ? null : nearestVehicle(player.x, player.z);
      const carD = nearCar ? Math.hypot(nearCar.x - px, nearCar.z - pz) : 99;
      const garageOk =
        !!player.vehicle &&
        atGarage(px, pz) &&
        !(mission?.id === "hotcar" && mission.phase === "deliver");
      const footVendor = !player.vehicle && !drone.active ? nearestVendor(px, pz) : null;
      const nearOpp = !player.vehicle && !drone.active ? nearestOpp(px, pz) : null;
      const nearStore = !player.vehicle && !drone.active ? nearestStore(px, pz) : null;
      const nearRob = !player.vehicle && !drone.active ? nearestRobPed(px, pz) : null;
      const nearLoot = !player.vehicle && !drone.active ? nearestLoot(px, pz) : null;
      const nearCache = !player.vehicle && !drone.active ? nearestCache(px, pz) : null;
      const venue = !drone.active ? sports.nearest(px, pz) : null;
      const venueReady =
        !!venue &&
        !mission &&
        !side &&
        !drone.active &&
        wanted < 0.45 &&
        (!player.vehicle || Math.hypot(player.vehicle.vx, player.vehicle.vz) < 9);
      deliveryCard = null;

      if (deal && Math.hypot(px - dealAt.x, pz - dealAt.z) > 11) closeDeal();
      if (deal && player.vehicle) closeDeal();

      if (input.bagPressed) bagOpen = !bagOpen;
      if (deal && input.slot > 0) {
        const card = dealCard();
        const btn = card?.buttons[input.slot - 1];
        if (btn) handleDeal(btn.id);
      }

      if (drone.active) {
        prompt = "E — SCAN";
        promptSub = `SIGNAL  ${Math.round(drone.signal * 100)}%   ESC RECALL`;
        interactLabel = "Scan";
      } else if (deal) {
        prompt = null;
        promptSub = null;
        interactLabel = "Accept";
      } else if (garageOk && player.vehicle) {
        const v = player.vehicle;
        const payout = fencePayout(v.type, v.health, v.hot, farmCount(v.type));
        const extra = demand && demand.type === v.type ? demand.bonus : 0;
        deliveryCard = {
          name: v.visual.name,
          value: VEHICLE_VALUE[v.type],
          condition: Math.max(0, Math.round(v.health)),
          payout: payout + extra,
          hot: v.hot,
          demand: demand ? `${VEHICLE_LABEL[demand.type]} +${formatCash(demand.bonus)}` : null,
        };
        prompt = v.health < 18 ? "TOO WRECKED TO FENCE" : "E — DELIVER VEHICLE";
        promptSub = extra ? `REQUEST +${formatCash(extra)}` : v.hot ? "HOT VEHICLE" : null;
        interactLabel = "Deliver";
      } else if (hubReady && hub) {
        prompt = `E — START  ${hub.title}`;
        promptSub = completed.has(hub.id) ? "REPLAY" : null;
        interactLabel = "Start";
      } else if (nearAirport) {
        prompt = "E — NEON WORLD CHARTER";
        promptSub = REGIONS[world.region].city;
        interactLabel = "Fly";
      } else if (venueReady && venue) {

        const p = venuePrompt(venue, timeOfDay, night, money);
        prompt = p.need ? `NEED $${venue.entry}` : p.prompt;
        promptSub = p.sub;
        interactLabel = p.label;
      } else if (player.vehicle) {
        const v = player.vehicle;
        canReset = v.stuckT > 1.65;
        if (canReset) {
          prompt = "R — RESET VEHICLE";
          promptSub = "E — EXIT";
          interactLabel = "Exit";
        } else if (side?.kind === "midrace" && side.phase === "wait" && Math.hypot(px - 200, pz - 42) < 10) {
          prompt = "E — ENTER RACE  $250";
          promptSub = "PRIZE $1,500";
          interactLabel = "Race";
        } else if (side?.kind === "taxi" && side.phase === "pick" && Math.hypot(px - side.from.x, pz - side.from.z) < 7) {
          prompt = "SLOW DOWN — PICKING UP";
          promptSub = null;
          interactLabel = "Wait";
        } else {
          prompt = "E — EXIT VEHICLE";
          promptSub = null;
          interactLabel = "Exit";
        }
      } else if (nearCar) {
        if (nearCar.type === "police") {
          prompt = "E — TAKE INTERCEPTOR";
          promptSub = `${nearCar.visual.name}  ·  VALUE ${formatCash(VEHICLE_VALUE.police)}`;
          interactLabel = "Take";
        } else if (nearCar.occupied) {
          prompt = "E — TAKE VEHICLE";
          promptSub = `${nearCar.visual.name}  ·  VALUE ${formatCash(VEHICLE_VALUE[nearCar.type])}${nearCar.hot ? "  ·  HOT" : ""}`;
          interactLabel = "Take";
        } else {
          prompt = "E — ENTER VEHICLE";
          promptSub = `${nearCar.visual.name}  ·  VALUE ${formatCash(VEHICLE_VALUE[nearCar.type])}${nearCar.hot ? "  ·  HOT" : ""}`;
          interactLabel = "Enter";
        }
      } else if (nearOpp && carD + 0.4 >= Math.hypot(nearOpp.x - px, nearOpp.z - pz)) {
        const labels: Record<OppKind, string> = {
          courier: "JOB AVAILABLE",
          taxi: "DRIVER REQUEST",
          race: "RACE INVITE",
          buyer: "BUYING",
          seller: "SELLING",
          parts: "LOOKING FOR CAR PARTS",
        };
        prompt = `E — ${labels[nearOpp.kind]}`;
        promptSub = nearOpp.kind === "courier" || nearOpp.kind === "taxi" ? formatCash(nearOpp.offer) : null;
        interactLabel = "Talk";
      } else if (nearTech && !droneOwned) {
        prompt = `E — GET SCOUT DRONE  ${formatCash(DRONE_COST)}`;
        promptSub = "NEON TECH";
        interactLabel = "Buy";
      } else if (nearSupply && !player.vehicle) {
        prompt = "E — NEON SUPPLY";
        promptSub = "GEAR  ·  RANGE  ·  RESUPPLY";
        interactLabel = "Shop";
      } else if (footVendor) {
        prompt = `E — ${VENDORS[footVendor].name.toUpperCase()}`;
        promptSub = demand && footVendor === "garage" ? `WANTS ${VEHICLE_LABEL[demand.type]}` : "TRADE";
        interactLabel = "Shop";
      } else if (nearStore && storeReady(lastHoldup[nearStore.id] ?? 0) && !holdup) {
        prompt = "E — HOLD-UP";
        promptSub = nearStore.name;
        interactLabel = "Rob";
      } else if (nearCache) {
        prompt = "E — PICK UP";
        promptSub = EQUIP[nearCache.item].name;
        interactLabel = "Pick up";
      } else if (nearLoot) {
        prompt = "E — PICK UP";
        promptSub = nearLoot.item
          ? nearLoot.cash > 0
            ? `${formatCash(nearLoot.cash)}  ·  ${ITEMS[nearLoot.item].name}`
            : ITEMS[nearLoot.item].name
          : formatCash(nearLoot.cash);
        interactLabel = "Pick up";
      } else if (nearRob) {
        prompt = "E — ROB";
        promptSub = "Small take  ·  Heat risk";
        interactLabel = "Rob";
      } else if (holdup) {
        prompt = holdup.phase === "stay" ? "STAY CLOSE" : "ESCAPE THE AREA";
        promptSub = holdup.phase === "stay" ? `${Math.ceil(holdup.t)}s` : null;
        interactLabel = "Wait";
      } else if (droneOwned && !player.vehicle) {
        prompt = "F — DEPLOY DRONE";
        promptSub = "I  INVENTORY";
        interactLabel = "Deploy";
      } else {
        prompt = null;
        promptSub = null;
        interactLabel = "Enter";
        canReset = false;
      }

      if (!player.vehicle) canReset = false;

      if (input.resetPressed) resetStuckVehicle();
      if (!sports.active && !takeover) updateCombat(dt, input);

      if (drone.active) {
        const res = updatePlayerDrone(
          drone,
          dt,
          input,
          player.x,
          player.z,
          droneUp ? DRONE_RANGE_UP : DRONE_RANGE,
        );
        if (res === "lost") showToast("SIGNAL LOST");
        if (input.interactPressed && interactLock <= 0 && drone.active) {
          interactLock = 0.3;
          scanAt(drone.x, drone.y, drone.z);
        }
        if (input.escapePressed || input.deployPressed) {
          stowDrone(drone);
          showToast("DRONE RECALLED");
        }
      } else if (input.deployPressed) {
        tryDeploy();
      } else if (input.interactPressed && interactLock <= 0 && !combat.wheelOpen && combat.action !== "attacking") {
        interactLock = 0.25;
        if (deal) {
          const card = dealCard();
          const btn = card?.buttons[0];
          if (btn) handleDeal(btn.id);
        } else if (garageOk) fenceVehicle();
        else if (hubReady && hub) startMission(hub.id);
        else if (nearAirport) {
          deal = { kind: "travel" };
          dealAt = { x: air.x, z: air.z };
        } else if (venueReady && venue) {

          if (player.vehicle) exitVehicle();
          const err = sports.tryStart(venue.id, {
            wanted,
            mission: !!mission,
            drone: drone.active,
            money,
          });
          if (err) showToast(err, 2.2, "fail");
          else {
            if (venue.entry > 0 && !debit(venue.entry)) {
              sports.leave();
              showToast(`NEED $${venue.entry}`, 2, "fail");
            } else {
              combat.stowed = combat.equipped;
              combat.equipped = "fists";
              combat.aiming = false;
              combat.wheelOpen = false;
              syncWeaponVis();
              playerVis.group.visible = false;
              camSnap = true;
              persist();
              audio.enter();
              showToast(venue.name.toUpperCase(), 1.6, "ok");
            }
          }
        } else if (player.vehicle && side?.kind === "midrace" && side.phase === "wait" && Math.hypot(px - 200, pz - 42) < 10) {
          if (money < 250) showToast("NEED $250");
          else {
            if (!debit(250)) showToast("NEED $250");
            else {
              persist();
              side.phase = "run";
              for (const m of side.markers) scene.remove(m);
              side.markers = PALM_RACE.map((p) => addObjMarker(p.x, p.z, 0x7dffb3));
              showToast("RACE START");
            }
          }
        } else if (
          player.vehicle &&
          side?.kind === "taxi" &&
          side.phase === "pick" &&
          Math.hypot(px - side.from.x, pz - side.from.z) < 7
        ) {
          /* pickup handled in updateSide */
        } else if (player.vehicle) exitVehicle();
        else if (nearOpp && carD + 0.4 >= Math.hypot(nearOpp.x - px, nearOpp.z - pz)) openJobFromOpp(nearOpp);
        else if (nearCar) beginTakeover(nearCar);
        else if (nearSupply) {
          deal = { kind: "supply" };
          dealAt = { x: SUPPLY.x, z: SUPPLY.z };
        } else if (nearTech && !droneOwned) tryBuyDrone();
        else if (footVendor) openVendor(footVendor);
        else if (nearStore) {
          deal = { kind: "holdup", storeId: nearStore.id, name: nearStore.name };
          dealAt = { x: nearStore.x, z: nearStore.z };
        } else if (nearCache || nearLoot) tryPickup();
        else if (nearRob) tryRob();
        else if (nearTech && droneOwned && !side) spawnDroneJob("eyes");
        else if (hub) startMission(hub.id);
      } else if (hub && !mission && !drone.active && !player.vehicle && !deal) {
        const d = Math.hypot(hub.x - px, hub.z - pz);
        if (d < 2.2 && Math.abs(player.walkSpeed) < 1.2) startMission(hub.id);
      }

      if (drone.active) {
        playerVis.group.position.set(player.x, player.y, player.z);
        player.state = "idle";
      } else if (!player.vehicle) {
        const defMove = EQUIP[combat.equipped].move * (combat.aiming ? 0.72 : 1) * (combat.dodgeT > 0 ? 1.15 : 1);
        if (input.camRel) {
          const cy = envCamYaw || player.yaw;
          const cf = yawToDir(cy);
          const cr = { x: Math.cos(cy), z: -Math.sin(cy) };
          const mx = -input.steer;
          const my = input.throttle;
          const wx = cf.x * my + cr.x * mx;
          const wz = cf.z * my + cr.z * mx;
          const mag = Math.min(1, Math.hypot(wx, wz));
          if (mag > 0.08) player.yaw = Math.atan2(-wx, -wz);
          const target = mag * (input.sprint && !combat.aiming ? 8.0 : 5.05) * defMove;
          const accel = mag > 0.08 ? (input.sprint ? 26 : 18) : 24;
          player.walkSpeed = approach(player.walkSpeed, target, accel * dt);
        } else {
          if (Math.abs(input.steer) > 0.04) {
            player.yaw += input.steer * (player.grounded ? 2.85 : 1.7) * dt;
          }
          const target = input.throttle * (input.sprint && !combat.aiming ? 8.0 : 5.05) * defMove;
          const accel = Math.abs(input.throttle) > 0.08 ? (input.sprint ? 26 : 18) : 24;
          player.walkSpeed = approach(player.walkSpeed, target, accel * dt);
        }
        const f = yawToDir(player.yaw);
        const air = player.grounded ? 1 : 0.82;
        player.x += f.x * player.walkSpeed * air * dt;
        player.z += f.z * player.walkSpeed * air * dt;

        if (player.grounded) player.coyote = 0.12;
        else player.coyote = Math.max(0, player.coyote - dt);
        if (input.jumpPressed && player.coyote > 0 && !player.jumpLock) {
          player.vy = 8.15;
          player.grounded = false;
          player.coyote = 0;
          player.jumpLock = true;
          player.state = "jump";
          audio.jump();
        }
        player.vy -= 24 * dt;
        player.y += player.vy * dt;
        if (player.y <= 0) {
          if (!player.grounded && player.vy < -6) {
            playerVis.group.scale.set(1.12, 0.88, 1.12);
          }
          player.y = 0;
          player.vy = 0;
          player.grounded = true;
          player.jumpLock = false;
        }
        playerVis.group.scale.lerp(_one, 1 - Math.exp(-10 * dt));

        const beforeX = player.x;
        const beforeZ = player.z;
        const res = resolveCircle(player.x, player.z, 0.42, world.colliders);
        player.x = res.x;
        player.z = res.z;
        if (Math.hypot(res.x - beforeX, res.z - beforeZ) > 0.001) {
          player.walkSpeed *= 0.35;
        }
        for (const v of vehicles) {
          if (v.health <= 0 || !v.visual.group.visible) continue;
          const d = Math.hypot(v.x - player.x, v.z - player.z);
          const min = v.stats.radius * 0.72 + 0.38;
          if (d < min && d > 0.01) {
            const nx = (player.x - v.x) / d;
            const nz = (player.z - v.z) / d;
            player.x = v.x + nx * min;
            player.z = v.z + nz * min;
            player.walkSpeed *= 0.5;
          }
        }
        if (!inPlayable(player.x, player.z, world.region)) recoverToCounty();


        const moving = Math.abs(player.walkSpeed) > 0.35;
        if (!player.grounded) player.state = player.vy > 0.4 ? "jump" : "falling";
        else if (moving && input.sprint && Math.abs(input.throttle) > 0.2) player.state = "sprint";
        else if (moving) player.state = "walk";
        else player.state = "idle";

        if (moving && player.grounded) player.walkPhase += dt * (player.state === "sprint" ? 13 : 8.5);
        const swing = Math.sin(player.walkPhase) * (moving && player.grounded ? 0.42 : 0);
        playerVis.leftLeg.rotation.x = swing;
        playerVis.rightLeg.rotation.x = -swing;
        playerVis.leftArm.rotation.x = -swing * 0.6;
        playerVis.rightArm.rotation.x =
          combat.action === "attacking"
            ? EQUIP[combat.equipped].kind === "ranged"
              ? -0.55
              : -0.95
            : combat.aiming
              ? -0.7
              : swing * 0.6;
        playerVis.group.position.set(player.x, player.y, player.z);
        const ff = yawToDir(player.yaw);
        playerVis.group.lookAt(player.x + ff.x, player.y, player.z + ff.z);
        for (const t of tokens) {
          if (t.roof || !t.mesh.visible) continue;
          if (Math.hypot(player.x - t.x, player.z - t.z) < 1.7 && player.y < 2) collectToken(t);
        }
        for (const f of finds) {
          if (!f.mesh.visible) continue;
          if (Math.hypot(player.x - f.x, player.z - f.z) < 2.1) collectFind(f);
        }
      } else {
        const v = player.vehicle;
        player.state = "driving";
        const freeze = mission?.id === "race" && mission.phase === "countdown";
        driveVehicle(v, dt, freeze ? 0 : input.throttle, freeze ? 0 : input.steer, input.handbrake);
        player.x = v.x;
        player.z = v.z;
        player.yaw = v.yaw;
        if (v.health <= 0) {
          audio.hit(2);
          exitVehicle();
          showToast("VEHICLE DOWN", 2.0, "fail");
        }
      }

      const pdx = player.vehicle ? player.vehicle.x : player.x;
      const pdz = player.vehicle ? player.vehicle.z : player.z;
      for (const v of vehicles) {
        if (v.mode === "player" || v.health <= 0) continue;
        if (v.mode === "parked") {
          v.vx *= Math.exp(-8 * dt);
          v.vz *= Math.exp(-8 * dt);
          continue;
        }
        const far = Math.hypot(v.x - pdx, v.z - pdz) > trafficCull;
        v.visual.group.visible = v.health > 0 && (!skipFarAi || !far || v.mode === "police");
        if (v.mode === "traffic") {
          const lane = laneOffset(v);
          if (Math.hypot(v.x - v.aiTx, v.z - v.aiTz) < 8) pickTrafficTarget(v);
          const des = Math.atan2(-(lane.x - v.x), -(lane.z - v.z));
          if (far) {
            const d = yawToDir(des);
            v.yaw = des;
            v.x += d.x * 9 * dt;
            v.z += d.z * 9 * dt;
            v.vx = d.x * 9;
            v.vz = d.z * 9;
          } else {
            integrateAi(v, dt, 0.4, des);
          }
          const spd = Math.hypot(v.vx, v.vz);
          if (spd < 0.6) v.stuckT += dt;
          else v.stuckT = 0;
          if (v.stuckT > 4.5) {
            const p = nearestRoadPoint(v.x, v.z);
            v.x = p.x;
            v.z = p.z;
            v.stuckT = 0;
            pickTrafficTarget(v);
          }
        } else if (v.mode === "police") {
          const tx = pdx;
          const tz = pdz;
          const des = Math.atan2(-(tx - v.x), -(tz - v.z));
          const dist = Math.hypot(tx - v.x, tz - v.z);
          const agg = 0.52 + Math.min(0.42, wanted * 0.1);
          if (heat === "searching") {
            const hunt = nearestRoadPoint(tx, tz);
            const hdes = Math.atan2(-(hunt.x - v.x), -(hunt.z - v.z));
            integrateAi(v, dt, 0.38, hdes);
          } else {
            integrateAi(v, dt, dist > 14 ? agg : 0.42, des);
          }
          const spd = Math.hypot(v.vx, v.vz);
          if (spd < 0.7) v.stuckT += dt;
          else v.stuckT = Math.max(0, v.stuckT - dt);
          if (v.health < 8) {
            placeCop(v, tx, tz);
          } else if (v.stuckT > 4.2) {
            const d = yawToDir(v.yaw);
            const p = nearestRoadPoint(v.x + d.x * 14, v.z + d.z * 14);
            v.x = p.x;
            v.z = p.z;
            v.stuckT = 0;
            v.vx = d.x * 8;
            v.vz = d.z * 8;
          }
          if (
            !player.vehicle &&
            dist < 3.4 &&
            wanted >= 1 &&
            heat === "pursuit" &&
            Math.hypot(v.vx, v.vz) < 6
          ) {
            if (drone.active) stowDrone(drone);
            busted = true;
            api.busted = true;
            audio.fail();
          }
        } else if (v.mode === "race") {
          if (mission?.id === "race" && mission.phase === "countdown") {
            v.vx = 0;
            v.vz = 0;
            continue;
          }
          const cp = LOOP[v.raceIndex % LOOP.length]!;
          if (Math.hypot(v.x - cp.x, v.z - cp.z) < 12) v.raceIndex++;
          const des = Math.atan2(-(cp.x - v.x), -(cp.z - v.z));
          integrateAi(v, dt, 0.72, des);
        }
      }

      for (let i = 0; i < vehicles.length; i++) {
        const a = vehicles[i]!;
        if (a.health <= 0) continue;
        for (let j = i + 1; j < vehicles.length; j++) {
          const b = vehicles[j]!;
          if (b.health <= 0) continue;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const min = a.stats.radius + b.stats.radius;
          const d2 = dx * dx + dz * dz;
          if (d2 >= min * min || d2 < 1e-6) continue;
          const d = Math.sqrt(d2);
          const invA = 1 / a.stats.mass;
          const invB = 1 / b.stats.mass;
          const shareA = invA / (invA + invB);
          const push = min - d;
          const nx = dx / d;
          const nz = dz / d;
          a.x -= nx * push * shareA;
          a.z -= nz * push * shareA;
          b.x += nx * push * (1 - shareA);
          b.z += nz * push * (1 - shareA);
          const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
          const bounce = Math.min(Math.abs(rel) * 0.5, 16) * Math.sign(rel || 1);
          a.vx -= nx * bounce * 0.5;
          a.vz -= nz * bounce * 0.5;
          b.vx += nx * bounce * 0.5;
          b.vz += nz * bounce * 0.5;
          a.vx = THREE.MathUtils.clamp(a.vx, -36, 36);
          a.vz = THREE.MathUtils.clamp(a.vz, -36, 36);
          b.vx = THREE.MathUtils.clamp(b.vx, -36, 36);
          b.vz = THREE.MathUtils.clamp(b.vz, -36, 36);
          const impact = Math.abs(rel);
          if (impact > 8 && (a.mode === "player" || b.mode === "player")) {
            audio.hit(Math.min(1.2, impact / 20));
            const other = a.mode === "player" ? b : a;
            if (other.mode === "police") addWanted(1.15);
            else if (impact > 11) addWanted(0.22);
            traumaRef.value = Math.min(1, traumaRef.value + 0.14);
            a.health -= Math.min(18, impact * 0.28);
            b.health -= Math.min(18, impact * 0.28);
          }
        }
      }

      if (!player.vehicle && !drone.active) {
        for (const v of vehicles) {
          if (v.health <= 0) continue;
          const d = Math.hypot(v.x - player.x, v.z - player.z);
          const spd = Math.hypot(v.vx, v.vz);
          if (d < v.stats.radius + 0.3 && spd > 7 && player.iFrames <= 0) {
            player.health -= Math.min(40, spd * 1.1);
            player.iFrames = 0.8;
            audio.hit(1);
            traumaRef.value = Math.min(1, traumaRef.value + 0.35);
            if (v.mode === "police") addWanted(0.6);
          }
        }
      }

      updatePeds(dt);
      updateLoot(dt);
      updateMission(dt);
      updateSide(dt);
      tickEvents(dt);
      updateStunts(dt);
      updateAmbientDrones(ambient, dt);

      if (holdup && !holdup.paid) {
        const hx = player.vehicle ? player.vehicle.x : player.x;
        const hz = player.vehicle ? player.vehicle.z : player.z;
        const hd = Math.hypot(hx - holdup.x, hz - holdup.z);
        if (holdup.phase === "stay") {
          holdup.t -= dt;
          if (hd > 16) {
            showToast("HOLD-UP BLOWN", 1.8, "fail");
            holdup = null;
          } else if (holdup.t <= 0) {
            holdup.phase = "escape";
            showToast("ESCAPE THE AREA", 2.2, "heat");
          }
        } else if (hd > 52) {
          holdup.paid = true;
          const r = holdup.reward;
          holdup = null;
          pay(r, "TAKE", true, 16);
        }
      }

      for (const o of [...opps]) {
        o.ttl -= dt;
        o.mesh.position.set(o.x, 0, o.z);
        o.marker.position.set(o.x, 0.2 + Math.sin(simT * 3) * 0.2, o.z);
        o.marker.rotation.y += dt * 1.2;
        if (o.ttl <= 0) removeOpp(o);
      }
      for (const f of finds) {
        if (!f.mesh.visible) continue;
        f.mesh.rotation.y += dt * 0.4;
      }
      marketPad.rotation.z += dt * 0.35;

      if (heat === "none" && wanted <= 0 && unsecured > 0) {
        cleanT += dt;
        if (cleanT > 10) {
          unsecured = 0;
          cleanT = 0;
        }
      } else if (heat === "pursuit" || heat === "searching") {
        cleanT = 0;
      }
      for (const t of tokens) {
        if (!t.mesh.visible) continue;
        t.mesh.rotation.y += dt * 1.6;
        t.mesh.position.y = t.y + Math.sin(simT * 3 + t.x) * 0.12;
      }
      for (const v of vehicles) syncVehicleMesh(v, dt);

      for (const [, marker] of hubMarkers) {
        marker.position.y = Math.sin(performance.now() * 0.003) * 0.25;
        marker.rotation.y += dt * 1.2;
      }
      if (mission) {
        for (const m of mission.markers) {
          m.position.y = Math.sin(performance.now() * 0.004) * 0.22;
          m.rotation.y += dt * 1.4;
        }
      }
      if (side) {
        for (const m of side.markers) {
          m.position.y = 0.2 + Math.sin(simT * 3) * 0.2;
          m.rotation.y += dt * 1.3;
        }
      }
      garagePad.rotation.z += dt * 0.4;

      const stars = Math.floor(wanted);
      const wantCops = stars <= 0 ? 0 : stars === 1 ? 1 : stars === 2 ? 2 : Math.min(4, stars);
      const copCount = Math.min(copCap, wantCops);
      ensureCops(copCount);
      audio.setSiren(stars >= 1 && heat === "pursuit");

      let seen = false;
      for (const c of copPool) {
        if (c.mode !== "police") continue;
        const tx = player.vehicle ? player.vehicle.x : player.x;
        const tz = player.vehicle ? player.vehicle.z : player.z;
        if (Math.hypot(c.x - tx, c.z - tz) < 48) seen = true;
      }
      if (wanted > 0) {
        if (seen) {
          unseen = 0;
          if (heat !== "pursuit") {
            heat = "pursuit";
            showToast("LOSE THE HEAT", 2.0, "heat");
          }
        } else {
          unseen += dt;
          if (unseen > 7 && heat === "pursuit") {
            heat = "searching";
            showToast("SEARCHING...", 2.2, "heat");
          }
          if (unseen > 13) wanted = Math.max(0, wanted - 0.28 * dt);
        }
      }
      if (wanted <= 0.02 && heat !== "none") {
        wanted = 0;
        if (heat === "searching" || heat === "pursuit") {
          heat = "escaped";
          showToast("ESCAPED", 2.4, "ok");
          addRep(6, true);
          heatToastLock = 2.4;
        } else if (heat === "escaped") {
          heatToastLock -= dt;
          if (heatToastLock <= 0) heat = "none";
        }
      }

      if (player.health < 100) {
        player.regenT += dt;
        if (player.regenT > 5) player.health = Math.min(100, player.health + 8 * dt);
      } else player.regenT = 0;

      player.health = clampHealth(player.health);
      money = safeMoney(money);

      if (player.health <= 0) {
        wasted = true;
        api.wasted = true;
        audio.fail();
      }
      void busted;
      void wasted;
    },
  };

  (api as Gameplay & { trauma: { value: number } }).trauma = traumaRef;
  return api;
}

export function getTrauma(gameplay: Gameplay) {
  return (gameplay as Gameplay & { trauma: { value: number } }).trauma;
}
