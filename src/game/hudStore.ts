import { create } from "zustand";
import type { CombatHud, DealCard, DeliveryCard, DroneHud, HeatStatus, InvLine, MinimapBlip, SportHudState } from "./types";

export type GameMode = "title" | "play" | "paused" | "busted" | "wasted" | "shop";

export type HudState = {
  ready: boolean;
  mode: GameMode;
  health: number;
  money: number;
  streetRep: number;
  wanted: number;
  heatStatus: HeatStatus;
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
  regionName: string;
  cityName: string;
  timeLabel: string;

  night: boolean;
  message: string | null;
  countdown: string | null;
  delivery: DeliveryCard;
  droneHud: DroneHud;
  tokensFound: number;
  tokenTotal: number;
  canReset: boolean;
  payoutFlash: string | null;
  deal: DealCard;
  invOpen: boolean;
  invLines: InvLine[];
  sport: SportHudState;
  athleteRep: number;
  combat: CombatHud;
  touch: boolean;
  minimap: {
    x: number;
    z: number;
    yaw: number;
    blips: MinimapBlip[];
  };
};

const initial: HudState = {
  ready: false,
  mode: "title",
  health: 100,
  money: 850,
  streetRep: 0,
  wanted: 0,
  heatStatus: "none",
  speed: 0,
  inVehicle: false,
  vehicleName: null,
  vehicleHealth: 100,
  missionTitle: null,
  objective: null,
  prompt: null,
  promptSub: null,
  interactLabel: "Enter",
  toast: null,
  toastKind: "info",
  district: "Harbor Court",
  regionName: "NEON COUNTY",
  cityName: "Harbor City",
  timeLabel: "18:40",

  night: false,
  message: null,
  countdown: null,
  delivery: null,
  droneHud: null,
  tokensFound: 0,
  tokenTotal: 20,
  canReset: false,
  payoutFlash: null,
  deal: null,
  invOpen: false,
  invLines: [],
  sport: null,
  athleteRep: 0,
  combat: null,
  touch: false,
  minimap: { x: 0, z: 0, yaw: 0, blips: [] },
};

export const useHudStore = create<HudState & { patch: (p: Partial<HudState>) => void }>(
  (set) => ({
    ...initial,
    patch: (p) => set(p),
  }),
);
