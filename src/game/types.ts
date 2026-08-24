export type VehicleType =
  | "sports"
  | "sedan"
  | "pickup"
  | "suv"
  | "motorcycle"
  | "police";

export type DriveMode = "player" | "traffic" | "police" | "parked" | "race";

export type HeatStatus = "none" | "pursuit" | "searching" | "escaped";

export type PlayerMoveState =
  | "idle"
  | "walk"
  | "sprint"
  | "jump"
  | "falling"
  | "entering"
  | "driving"
  | "exiting";

export type Aabb = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
};

export type Landmark = {
  id: string;
  name: string;
  x: number;
  z: number;
};

export type BlipKind =
  | "mission"
  | "objective"
  | "police"
  | "player"
  | "garage"
  | "hot"
  | "event"
  | "token"
  | "drone"
  | "vendor"
  | "sport"
  | "supply";

export type MinimapBlip = {
  x: number;
  z: number;
  kind: BlipKind;
};

export type TouchState = {
  x: number;
  y: number;
  jump: boolean;
  interact: boolean;
  sprint: boolean;
  brake: boolean;
  deploy: boolean;
  droneDown: boolean;
  reset: boolean;
  bag: boolean;
  action: boolean;
  aim: boolean;
  attack: boolean;
  wheel: boolean;
  dodge: boolean;
  lookX: number;
  lookY: number;
  gas: number;
  handbrake: boolean;
  slotPick: number;
};

export type DealBtn = {
  id: string;
  label: string;
  tone: "primary" | "alt" | "ghost" | "danger";
};

export type DealCard = {
  vendor: string;
  title: string;
  body: string;
  result: string | null;
  resultTone: "ok" | "fail" | "info" | null;
  lines: { k: string; v: string }[];
  buttons: DealBtn[];
  invHint: string | null;
} | null;

export type InvLine = {
  name: string;
  qty: number;
  hot: boolean;
};

export type ControlsProbe = {
  getYaw: () => number;
  getSpeed: () => number;
  setSteer?: (v: number | null) => void;
  setKeys?: (codes: string[]) => void;
  enterNearestVehicle?: () => boolean;
  isInVehicle?: () => boolean;
  start?: () => void;
  getPos?: () => { x: number; z: number };
  getMoney?: () => number;
  getPrompt?: () => string | null;
  isDrone?: () => boolean;
  warp?: (x: number, z: number) => void;
  interact?: () => void;
  resetVehicle?: () => boolean;
  getHeat?: () => { wanted: number; status: HeatStatus };
  getMission?: () => string | null;
  getObjective?: () => string | null;
  getRep?: () => number;
  getInv?: () => Record<string, number>;
  getDeal?: () => DealCard;
  deal?: (id: string) => void;
  giveItem?: (id: string, n?: number, hot?: boolean) => boolean;
  setMoney?: (n: number) => void;
  robNearest?: () => boolean;
  startHoldup?: () => boolean;
  spawnJob?: (kind: string) => boolean;
  startSport?: (id: string) => boolean;
  getSport?: () => string | null;
  getAthlete?: () => {
    speed: number;
    power: number;
    agility: number;
    endurance: number;
    rep: number;
  };
  leaveSport?: () => void;
  endSport?: (win: boolean) => void;
  getHealth?: () => number;
  setHealth?: (n: number) => void;
  getEquip?: () => string;
  giveEquip?: (id: string) => boolean;
  equipSlot?: (slot: number) => boolean;
  fire?: () => boolean;
  setAim?: (v: boolean) => void;
  getAmmo?: () => { mag: number; reserve: number };
  openSupply?: () => boolean;
  buyEquip?: (id: string) => boolean;
  startRange?: () => boolean;
  getHostiles?: () => number;
  getBolts?: () => number;
  spawnEvent?: (id: string) => boolean;
  resupply?: () => boolean;
  setTouch?: (t: Partial<TouchState>) => void;
  getInteract?: () => string;
  getQuality?: () => { scale: number; copCap: number };
  getLoot?: () => number;
  getPedFight?: () => number;
  forceResist?: () => boolean;
  getCopDist?: () => number;
  getRegion?: () => string;
  travelTo?: (id: string) => boolean;
  setWanted?: (n: number) => void;
  getSceneCount?: () => number;
  getSlip?: () => number;
  getClimate?: () => string;
  getSave?: () => { version: number; money: number; region: string; athleteRep: number };
  getVehicleName?: () => string | null;
  flushSave?: () => void;
};


export type DeliveryCard = {
  name: string;
  value: number;
  condition: number;
  payout: number;
  hot: boolean;
  demand?: string | null;
} | null;

export type DroneHud = {
  active: boolean;
  signal: number;
  altitude: number;
} | null;

export type SportHudState = {
  title: string;
  home: string;
  away: string;
  scoreHome: number;
  scoreAway: number;
  clock: string;
  hint: string;
  stamina: number;
  meter: number | null;
  meterLabel: string | null;
  archetype: string;
  skill: number;
  athleteRep: number;
  featured: boolean;
  sport?: string;
} | null;

export type CombatHud = {
  equipped: string;
  slot: string;
  mag: number;
  reserve: number;
  aiming: boolean;
  reloading: boolean;
  wheel: boolean;
  ranged: boolean;
  hitDir: number;
  brawl: boolean;
} | null;

declare global {
  interface Window {
    __controlsTest?: ControlsProbe;
  }
}

export const SAVE_KEY = "neon-county-v1";
export const SAVE_VERSION = 6;

