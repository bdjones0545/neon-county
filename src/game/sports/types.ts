export type SportId =
  | "soccer"
  | "hockey"
  | "fieldhockey"
  | "football"
  | "basketball"
  | "track";

export type Attr = "speed" | "power" | "agility" | "endurance";

export type SportPhase = "intro" | "play" | "whistle" | "end";

export type SportInput = {
  mx: number;
  mz: number;
  sprint: boolean;
  pass: boolean;
  shoot: boolean;
  shootHeld: boolean;
  tackle: boolean;
  switchP: boolean;
  interact: boolean;
};

export type SportHud = {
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
  phase: SportPhase;
  athleteRep: number;
  archetype: string;
  skill: number;
  featured: boolean;
};

export type MatchResult = {
  won: boolean;
  draw: boolean;
  scoreHome: number;
  scoreAway: number;
  prize: number;
  entry: number;
  sport: SportId;
  attrGain: Partial<Record<Attr, number>>;
  skillGain: number;
  athleteRep: number;
  record?: { key: string; value: number };
  place?: number;
};

export type MatchRuntime = {
  sport: SportId;
  venueId: string;
  phase: SportPhase;
  update: (dt: number, input: SportInput) => void;
  getView: () => { x: number; y: number; z: number; yaw: number; pull?: number; height?: number };
  getForward: () => { x: number; z: number };
  hud: () => SportHud;
  dispose: () => void;
  result: MatchResult | null;
  forceEnd: (win: boolean) => void;
};

export type Venue = {
  id: string;
  sport: SportId;
  name: string;
  x: number;
  z: number;
  r: number;
  entry: number;
  prize: number;
  home: string;
  away: string;
  short: string;
};

export type AthleteSave = {
  athleteRep: number;
  speed: number;
  power: number;
  agility: number;
  endurance: number;
  skills: Partial<Record<SportId, number>>;
  discovered: string[];
  records: Record<string, number>;
  wins: Partial<Record<SportId, number>>;
  played: Partial<Record<SportId, number>>;
};
