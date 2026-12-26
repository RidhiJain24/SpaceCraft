import { EXPANDED_RATE_TABLE } from "../editor/catalog/expandedCatalog";

export const METRES_PER_FOOT = 0.3048;

export const FLOOR_UNITS = ["m", "ft"];
export const FLOOR_LIMITS = {
  m: { min: 1, max: 60 },
  ft: { min: 3, max: 200 },
};
export const PLAN_LIMITS = {
  maxRooms: 24,
  maxVerticesPerRoom: 64,
  maxTotalVertices: 900,
  maxItemsPerRoom: 80,
  maxTotalItems: 320,
  maxConnections: 64,
  maxMaterials: 60,
  maxRateKeys: 300,
  tolerance: 0.012,
  minRoomEdge: { m: 0.3, ft: 1 },
  minRoomAreaSqm: 0.2,
  minOpeningWidth: { m: 0.5, ft: 1.5 },
  maxOpeningWidth: { m: 4.5, ft: 15 },
  itemMinSize: { m: 0.2, ft: 0.5 },
  snap: { m: 0.25, ft: 0.5 },
};

export const ROOM_TYPES = [
  { id: "living", label: "Living room", fill: "#e2ccb0" },
  { id: "bedroom", label: "Bedroom", fill: "#d7d4c0" },
  { id: "master-bedroom", label: "Master bedroom", fill: "#d1cdb7" },
  { id: "kitchen", label: "Kitchen", fill: "#e3d8c8" },
  { id: "dining", label: "Dining room", fill: "#e7d2b9" },
  { id: "bathroom", label: "Bathroom", fill: "#c8dad6" },
  { id: "attached-bathroom", label: "Attached bathroom", fill: "#bfd4d2" },
  { id: "common-bathroom", label: "Common bathroom", fill: "#ccdcd8" },
  { id: "balcony", label: "Balcony", fill: "#dfe0cb" },
  { id: "corridor", label: "Corridor / passage", fill: "#e6dccf" },
  { id: "storage", label: "Storage room", fill: "#dccdbe" },
  { id: "office", label: "Office", fill: "#d6ccc0" },
  { id: "custom", label: "Custom room", fill: "#dfd1be" },
];
export const ROOM_TYPE_IDS = ROOM_TYPES.map((type) => type.id);
export const ROOM_TYPE_LABELS = Object.fromEntries(ROOM_TYPES.map((type) => [type.id, type.label]));
export const ROOM_TYPE_FILLS = Object.fromEntries(ROOM_TYPES.map((type) => [type.id, type.fill]));

export const CONNECTION_TYPES = ["door", "entrance", "passage", "window"];
export const INTERIOR_CONNECTION_TYPES = ["door", "passage"];
export const EXTERIOR_CONNECTION_TYPES = ["entrance", "window"];
export const CONNECTION_LABELS = {
  door: "Interior door",
  entrance: "Main entrance",
  passage: "Passage / archway",
  window: "Window",
};
export const CONNECTION_SHORT_LABELS = {
  door: "Door",
  entrance: "Entrance",
  passage: "Passage",
  window: "Window",
};

export const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED"];
export const CURRENCY_LOCALES = {
  INR: "en-IN",
  USD: "en-US",
  EUR: "de-DE",
  GBP: "en-GB",
  AED: "en-AE",
};

export const MATERIAL_CATEGORIES = ["flooring", "wall", "ceiling"];
export const MATERIAL_CATEGORY_LABELS = {
  flooring: "Flooring",
  wall: "Wall finishes",
  ceiling: "Ceiling",
};
export const DEFAULT_MATERIAL_IDS = {
  flooring: "engineered-oak",
  wall: "warm-limewash",
  ceiling: "matte-plaster",
};

export const DEFAULT_MATERIALS = [
  { id: "engineered-oak", name: "Engineered Oak", category: "flooring", rate: 3200 },
  { id: "porcelain-tile", name: "Matte Porcelain Tile", category: "flooring", rate: 1800 },
  { id: "vitrified-tile", name: "Vitrified Tile", category: "flooring", rate: 1200 },
  { id: "terrazzo", name: "Terrazzo", category: "flooring", rate: 2800 },
  { id: "wool-carpet", name: "Wool Carpet", category: "flooring", rate: 1400 },
  { id: "polished-concrete", name: "Polished Concrete", category: "flooring", rate: 1100 },
  { id: "warm-limewash", name: "Warm Limewash", category: "wall", rate: 420 },
  { id: "chalk-paint", name: "Chalk Paint", category: "wall", rate: 280 },
  { id: "sage-emulsion", name: "Sage Emulsion", category: "wall", rate: 320 },
  { id: "oak-panelling", name: "Oak Wall Panelling", category: "wall", rate: 1800 },
  { id: "textured-wallpaper", name: "Textured Wallpaper", category: "wall", rate: 650 },
  { id: "matte-plaster", name: "Matte Plaster", category: "ceiling", rate: 650 },
  { id: "gypsum-board", name: "Gypsum Board", category: "ceiling", rate: 780 },
  { id: "timber-slat", name: "Timber Slat Ceiling", category: "ceiling", rate: 1650 },
];

// Illustrative default furniture prices, mirrored from the server defaults.
export const DEFAULT_UNIT_RATES = {
  sofa: 42000,
  loveseat: 28000,
  "sectional-sofa": 68000,
  armchair: 18000,
  recliner: 32000,
  "coffee-table": 9500,
  "media-console": 16000,
  ottoman: 6500,
  bed: 38000,
  "king-bed": 52000,
  "single-bed": 22000,
  wardrobe: 34000,
  "tall-wardrobe": 42000,
  nightstand: 7500,
  dresser: 24000,
  "kitchen-cabinet": 18000,
  "kitchen-island": 36000,
  "pantry-cabinet": 22000,
  refrigerator: 48000,
  "kitchen-sink": 12000,
  dishwasher: 38000,
  "range-cooker": 42000,
  "dining-table": 32000,
  "round-dining-table": 24000,
  "dining-chair": 6500,
  "dining-bench": 12000,
  "bar-stool": 5500,
  sideboard: 26000,
  desk: 18000,
  "l-shaped-desk": 28000,
  "office-chair": 14000,
  "filing-cabinet": 11000,
  bathtub: 36000,
  shower: 28000,
  "bathroom-vanity": 24000,
  toilet: 15000,
  "pedestal-sink": 9000,
  "towel-radiator": 7500,
  "washing-machine": 32000,
  bookshelf: 14000,
  "storage-cabinet": 18000,
  "hall-bench": 11000,
  "shoe-cabinet": 9500,
  "chest-of-drawers": 20000,
  "floor-lamp": 7500,
  "table-lamp": 3500,
  "pendant-light": 9000,
  "area-rug": 12000,
  "round-rug": 9500,
  "indoor-plant": 3500,
  "floor-mirror": 8500,
  ...EXPANDED_RATE_TABLE,
};

export const DEFAULT_PRICING = {
  currency: "INR",
  laborMode: "area",
  laborRatePerSqm: 650,
  laborFixed: 0,
  miscPercent: 5,
  electricalRatePerSqm: 180,
  connectionRates: {
    door: 8500,
    entrance: 18000,
    passage: 0,
    window: 6500,
  },
};

export const COST_CATEGORIES = [
  "furniture",
  "flooring",
  "walls",
  "ceiling",
  "lighting",
  "electrical",
  "doors",
  "kitchen",
  "bathroom",
  "storage",
  "labour",
  "miscellaneous",
];

export const COST_CATEGORY_LABELS = {
  furniture: "Furniture",
  flooring: "Flooring",
  walls: "Wall paint & finishes",
  ceiling: "Ceiling",
  lighting: "Lighting",
  electrical: "Electrical work",
  doors: "Doors & windows",
  kitchen: "Kitchen cabinets & fittings",
  bathroom: "Bathroom fixtures",
  storage: "Storage & wardrobes",
  labour: "Labour",
  miscellaneous: "Miscellaneous",
};

export const ALTERNATIVE_TYPES = {
  sofa: "loveseat",
  "sectional-sofa": "sofa",
  "king-bed": "bed",
  "tall-wardrobe": "wardrobe",
  "l-shaped-desk": "desk",
  "kitchen-island": "kitchen-cabinet",
  bathtub: "shower",
  "dining-table": "round-dining-table",
  "floor-lamp": "table-lamp",
  "pendant-light": "table-lamp",
};

export const FLOOR_COLOR_BY_MATERIAL = {
  "engineered-oak": "#caa87d",
  "porcelain-tile": "#d8d1c5",
  "vitrified-tile": "#d7ccba",
  terrazzo: "#d5c8b7",
  "wool-carpet": "#c8bcae",
  "polished-concrete": "#c4beb4",
};

export const WALL_COLOR_BY_MATERIAL = {
  "warm-limewash": "#eee4d6",
  "chalk-paint": "#f1ebe2",
  "sage-emulsion": "#d3d7c1",
  "oak-panelling": "#c9a987",
  "textured-wallpaper": "#e4d4c2",
};

export const CEILING_COLOR_BY_MATERIAL = {
  "matte-plaster": "#f3ede2",
  "gypsum-board": "#f5f0e8",
  "timber-slat": "#c8aa84",
};

export function defaultPricing() {
  return {
    ...DEFAULT_PRICING,
    connectionRates: { ...DEFAULT_PRICING.connectionRates },
    materials: DEFAULT_MATERIALS.map((material) => ({ ...material })),
    unitRates: {},
  };
}

export function unitLabel(unit) {
  return unit === "ft" ? "ft" : "m";
}

export function unitName(unit) {
  return unit === "ft" ? "feet" : "metres";
}

export function unitToMetres(value, unit) {
  return unit === "ft" ? value * METRES_PER_FOOT : value;
}

export function metresToUnit(value, unit) {
  return unit === "ft" ? value / METRES_PER_FOOT : value;
}

export function otherUnit(unit) {
  return unit === "ft" ? "m" : "ft";
}

export function formatNumber(value, maxDecimals = 2) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return value
    .toFixed(maxDecimals)
    .replace(/(\.\d*?[1-9])0+$/, "$1")
    .replace(/\.0+$/, "");
}

export function formatMeasurement(value, unit, maxDecimals = 2) {
  return `${formatNumber(value, maxDecimals)} ${unitLabel(unit)}`;
}

export function formatArea(areaSqm) {
  if (typeof areaSqm !== "number" || !Number.isFinite(areaSqm)) return "—";
  return `${formatNumber(areaSqm, 2)} m²`;
}

export function formatMoney(value, currency = "INR", { decimals } = {}) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  const locale = CURRENCY_LOCALES[currency] ?? "en-US";
  const options = {
    style: "currency",
    currency: CURRENCIES.includes(currency) ? currency : "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals ?? (Math.abs(value % 1) > 0.004 ? 2 : 0),
  };
  try {
    return new Intl.NumberFormat(locale, options).format(value);
  } catch {
    return `${currency} ${formatNumber(value, 2)}`;
  }
}

export function createId(prefix = "id") {
  let unique;
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    unique = crypto.randomUUID();
  } else {
    unique = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;
  }
  return `${prefix}-${unique}`.slice(0, 64);
}

export function createCustomMaterialId() {
  let suffix;
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  } else {
    suffix = Math.random().toString(16).slice(2, 14).padEnd(12, "0");
  }
  return `custom-mat-${suffix}`;
}

export function getDefaultUnitRate(type) {
  return Object.hasOwn(DEFAULT_UNIT_RATES, type) ? DEFAULT_UNIT_RATES[type] : 0;
}
