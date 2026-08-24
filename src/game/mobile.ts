export type PerfMode = "auto" | "quality" | "performance";

export type MobileSettings = {
  audio: boolean;
  perf: PerfMode;
  camSens: number;
  aimAssist: boolean;
  reducedShake: boolean;
  hintSeen: boolean;
  driveHintSeen: boolean;
};

export type QualityTier = {
  scale: number;
  copCap: number;
  pedCull: number;
  trafficCull: number;
  nightLights: number;
  far: number;
  skipFarAi: boolean;
};

export const SETTINGS_KEY = "neon-county-settings-v1";

const DEFAULTS: MobileSettings = {
  audio: true,
  perf: "auto",
  camSens: 1,
  aimAssist: true,
  reducedShake: false,
  hintSeen: false,
  driveHintSeen: false,
};

export function isTouchClient() {
  if (typeof window === "undefined") return false;
  if (new URLSearchParams(location.search).has("touch")) return true;
  return (
    navigator.maxTouchPoints > 0 ||
    window.matchMedia?.("(pointer: coarse)")?.matches === true
  );
}

export function isMobileWidth(w = typeof window !== "undefined" ? window.innerWidth : 1280) {
  return w < 900;
}

export function loadSettings(): MobileSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULTS };
    const d = JSON.parse(raw) as Partial<MobileSettings>;
    return {
      audio: d.audio !== false,
      perf: d.perf === "quality" || d.perf === "performance" ? d.perf : "auto",
      camSens: clampSens(d.camSens),
      aimAssist: d.aimAssist !== false,
      reducedShake: d.reducedShake === true,
      hintSeen: d.hintSeen === true,
      driveHintSeen: d.driveHintSeen === true,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function writeSettings(s: MobileSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* ignore quota */
  }
}

function clampSens(n: unknown) {
  const v = typeof n === "number" ? n : Number(n);
  if (!Number.isFinite(v)) return 1;
  return Math.max(0.4, Math.min(1.8, v));
}

export function tierFor(mode: PerfMode, mobile: boolean, autoScale = 1): QualityTier {
  const want = mode === "performance" ? "low" : mode === "quality" ? "high" : autoScale < 0.92 ? "low" : autoScale > 1.04 ? "high" : "mid";
  if (!mobile && want === "high") {
    return { scale: 1, copCap: 4, pedCull: 150, trafficCull: 160, nightLights: 3, far: 520, skipFarAi: false };
  }
  if (want === "low") {
    return { scale: mobile ? 0.72 : 0.85, copCap: 2, pedCull: 62, trafficCull: 78, nightLights: 1, far: 280, skipFarAi: true };
  }
  if (want === "high") {
    return { scale: mobile ? 1 : 1, copCap: 4, pedCull: 140, trafficCull: 150, nightLights: 3, far: 460, skipFarAi: false };
  }
  return { scale: mobile ? 0.88 : 1, copCap: 3, pedCull: 88, trafficCull: 110, nightLights: 2, far: 360, skipFarAi: true };
}

export function sportActions(title: string | null | undefined): { primary: string; secondary: string; alt: string | null } {
  const t = (title ?? "").toLowerCase();
  if (t.includes("track") || t.includes("100")) return { primary: "Go", secondary: "Stride", alt: null };
  if (t.includes("basket")) return { primary: "Pass", secondary: "Shoot", alt: "Steal" };
  if (t.includes("football") || t.includes("grid")) return { primary: "Pass", secondary: "Snap", alt: "Tackle" };
  if (t.includes("hockey")) return { primary: "Pass", secondary: "Shoot", alt: "Check" };
  return { primary: "Pass", secondary: "Shoot", alt: "Tackle" };
}
