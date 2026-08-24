export type RegionId = "neon" | "vostra" | "kavir" | "koryo";

export const REGION_IDS: RegionId[] = ["neon", "vostra", "kavir", "koryo"];

export function isRegionId(s: string): s is RegionId {
  return (REGION_IDS as string[]).includes(s);
}

export type ClimateId = "coastal" | "snow" | "desert" | "mountain";

export type Climate = {
  id: ClimateId;
  traction: number;
  ice: boolean;
  snow: boolean;
  dust: boolean;
  rain: boolean;
  fogNear: number;
  fogFar: number;
  fog: number;
  skyTop: number;
  skyBot: number;
  hemiSky: number;
  hemiGround: number;
  sunColor: number;
  sunInt: number;
  ambient: number;
  exposure: number;
  nightTop: number;
  nightBot: number;
  nightFog: number;
};

export type RegionInfo = {
  id: RegionId;
  name: string;
  city: string;
  tagline: string;
  fee: number;
  climate: Climate;
  vehicleNames: Record<string, string>;
};

export const CLIMATE: Record<ClimateId, Climate> = {
  coastal: {
    id: "coastal",
    traction: 1,
    ice: false,
    snow: false,
    dust: false,
    rain: false,
    fogNear: 140,
    fogFar: 420,
    fog: 0xb8d4e8,
    skyTop: 0x6cb4e8,
    skyBot: 0xd8ecf8,
    hemiSky: 0xcfe8ff,
    hemiGround: 0x3d2a1c,
    sunColor: 0xfff1d0,
    sunInt: 1.15,
    ambient: 0.42,
    exposure: 1.15,
    nightTop: 0x0b1220,
    nightBot: 0x1a1030,
    nightFog: 0x1c2838,
  },
  snow: {
    id: "snow",
    traction: 0.56,
    ice: true,
    snow: true,
    dust: false,
    rain: false,
    fogNear: 70,
    fogFar: 280,
    fog: 0xb4c2d0,
    skyTop: 0x7a92a8,
    skyBot: 0xd4dce4,
    hemiSky: 0xd0dce8,
    hemiGround: 0x3a3e46,
    sunColor: 0xe8eef4,
    sunInt: 0.78,
    ambient: 0.55,
    exposure: 1.02,
    nightTop: 0x0a121c,
    nightBot: 0x121820,
    nightFog: 0x1a2430,
  },
  desert: {
    id: "desert",
    traction: 0.88,
    ice: false,
    snow: false,
    dust: true,
    rain: false,
    fogNear: 160,
    fogFar: 480,
    fog: 0xd8c090,
    skyTop: 0x5aa8d4,
    skyBot: 0xf2dcb0,
    hemiSky: 0xffe8c0,
    hemiGround: 0x6a4a28,
    sunColor: 0xffe2a8,
    sunInt: 1.28,
    ambient: 0.48,
    exposure: 1.22,
    nightTop: 0x0c1028,
    nightBot: 0x241828,
    nightFog: 0x1c1830,
  },
  mountain: {
    id: "mountain",
    traction: 0.92,
    ice: false,
    snow: false,
    dust: false,
    rain: true,
    fogNear: 90,
    fogFar: 340,
    fog: 0xa8b8b0,
    skyTop: 0x6a88a0,
    skyBot: 0xc8d4cc,
    hemiSky: 0xd0dcd4,
    hemiGround: 0x2a322c,
    sunColor: 0xf0f4e8,
    sunInt: 0.95,
    ambient: 0.5,
    exposure: 1.08,
    nightTop: 0x0c1418,
    nightBot: 0x142018,
    nightFog: 0x182420,
  },
};

export const REGIONS: Record<RegionId, RegionInfo> = {
  neon: {
    id: "neon",
    name: "NEON COUNTY",
    city: "Harbor City",
    tagline: "Coastal streets, night neon, salt air.",
    fee: 480,
    climate: CLIMATE.coastal,
    vehicleNames: {
      sports: "Solara GT",
      sedan: "County Sedan",
      pickup: "Harbor Hauler",
      suv: "Palm Cruiser",
      motorcycle: "Night Runner",
      police: "County Interceptor",
    },
  },
  vostra: {
    id: "vostra",
    name: "VOSTRA",
    city: "Nova Vostra",
    tagline: "Ice, iron, and a city that never thaws.",
    fee: 520,
    climate: CLIMATE.snow,
    vehicleNames: {
      sports: "Frost Coupe",
      sedan: "Sable 214",
      pickup: "Iron Yard",
      suv: "Tundra Haul",
      motorcycle: "Ice Runner",
      police: "Vostra Watch",
    },
  },
  kavir: {
    id: "kavir",
    name: "KAVIR",
    city: "Azadiya",
    tagline: "Mountains, bazaars, and desert highway.",
    fee: 540,
    climate: CLIMATE.desert,
    vehicleNames: {
      sports: "Mirage GT",
      sedan: "Azadi Sedan",
      pickup: "Ridge Hauler",
      suv: "Dune Path",
      motorcycle: "Heat Runner",
      police: "Azadi Patrol",
    },
  },
  koryo: {
    id: "koryo",
    name: "KORYO",
    city: "Haneul City",
    tagline: "Monument plazas and mountain roads.",
    fee: 560,
    climate: CLIMATE.mountain,
    vehicleNames: {
      sports: "Ridge Bolt",
      sedan: "Haneul Line",
      pickup: "East Works",
      suv: "Peak Carrier",
      motorcycle: "Mist Runner",
      police: "Civic Watch",
    },
  },
};

export const TRAVEL_FEE = 480;

export function tractionFor(climate: Climate, type: string, onIce: boolean) {
  let g = climate.traction;
  if (onIce) g *= 0.7;
  if (climate.ice && (type === "suv" || type === "pickup")) g = Math.min(1, g + 0.28);
  if (climate.ice && type === "motorcycle") g *= 0.62;
  if (climate.dust && type === "motorcycle") g *= 0.9;
  return Math.max(0.28, Math.min(1.05, g));
}

export function emptyRegionRep(): Record<RegionId, number> {
  return { neon: 0, vostra: 0, kavir: 0, koryo: 0 };
}
