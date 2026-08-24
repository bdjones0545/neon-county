export type TokenSpot = {
  id: string;
  x: number;
  y: number;
  z: number;
  roof: boolean;
};

export const TOKEN_SPOTS: TokenSpot[] = [
  { id: "t1", x: -18, y: 33, z: -42, roof: true },
  { id: "t2", x: 126, y: 19, z: -42, roof: true },
  { id: "t3", x: 42, y: 12, z: 42, roof: true },
  { id: "t4", x: -126, y: 11, z: -126, roof: true },
  { id: "t5", x: 24, y: 37, z: -42, roof: true },
  { id: "t6", x: -126, y: 16, z: 42, roof: true },
  { id: "t7", x: 8, y: 7.2, z: 4, roof: true },
  { id: "t8", x: 214, y: 0.7, z: 42, roof: false },
  { id: "t9", x: 188, y: 0.5, z: 12, roof: false },
  { id: "t10", x: -148, y: 0.5, z: 48, roof: false },
  { id: "t11", x: 196, y: 0.4, z: 44.8, roof: false },
  { id: "t12", x: -150, y: 0.5, z: -150, roof: false },
  { id: "t13", x: 32, y: 0.5, z: 70, roof: false },
  { id: "t14", x: -42, y: 0.5, z: 42, roof: false },
  { id: "t15", x: 158, y: 0.5, z: 56, roof: false },
  { id: "t16", x: 10, y: 0.5, z: 140, roof: false },
  { id: "t17", x: -110, y: 0.5, z: -160, roof: false },
  { id: "t18", x: 70, y: 0.5, z: -8, roof: false },
  { id: "t19", x: 144, y: 0.5, z: -140, roof: false },
  { id: "t20", x: 168, y: 0.5, z: -168, roof: false },
];

export type StuntSpec = {
  id: string;
  name: string;
  kind: "jump" | "speed" | "drift";
  x: number;
  z: number;
  r: number;
};

export const STUNTS: StuntSpec[] = [
  { id: "harbor", name: "HARBOR RAMP", kind: "jump", x: 150, z: 18, r: 10 },
  { id: "cinder", name: "YARD LAUNCH", kind: "jump", x: -100, z: -160, r: 10 },
  { id: "garage", name: "PRECINCT JUMP", kind: "jump", x: 42, z: 78, r: 9 },
  { id: "highway", name: "COAST TRAP", kind: "speed", x: 168, z: 0, r: 12 },
  { id: "drift", name: "PLAZA DRIFT", kind: "drift", x: -42, z: 42, r: 14 },
];

export const COURIER_DROPS: { x: number; z: number; name: string }[] = [
  { x: 112, z: -42, name: "Pearl Hotel" },
  { x: -126, z: -146, name: "Cinder Yard" },
  { x: 200, z: 42, name: "Pier 12" },
  { x: -96, z: 48, name: "Harbor Court" },
  { x: 42, z: -24, name: "Neon Strip" },
  { x: 42, z: 58, name: "County Precinct" },
  { x: 150, z: 42, name: "Marina Cut" },
];

export const SCAN_SETS: Record<string, { title: string; reward: number; pts: { x: number; y: number; z: number }[] }> = {
  eyes: {
    title: "EYES ABOVE",
    reward: 450,
    pts: [
      { x: 20, y: 16, z: 8 },
      { x: 42, y: 14, z: -24 },
      { x: 8, y: 22, z: -42 },
    ],
  },
  roof: {
    title: "ROOFTOP RECON",
    reward: 600,
    pts: [{ x: 24, y: 38, z: -42 }],
  },
  harbor: {
    title: "HARBOR WATCH",
    reward: 750,
    pts: [
      { x: -126, y: 8, z: -146 },
      { x: -140, y: 6, z: -126 },
      { x: -110, y: 7, z: -160 },
    ],
  },
};
