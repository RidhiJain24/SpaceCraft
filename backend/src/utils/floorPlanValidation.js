import { FURNITURE_CATALOG, FINISH_KEYS, FURNITURE_MIN_SIZE } from "./editorValidation.js";

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const METRES_PER_FOOT = 0.3048;
const ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const MATERIAL_ID_PATTERN = /^[A-Za-z0-9_-]{2,64}$/;
const RATE_KEY_PATTERN = /^[A-Za-z0-9:_-]{1,80}$/;
const ROUND = 3;

export const FLOOR_UNITS = ["m", "ft"];
export const FLOOR_LIMITS = {
  m: { min: 1, max: 60 },
  ft: { min: 3, max: 200 },
};
export const FLOOR_PLAN_LIMITS = {
  maxRooms: 24,
  maxVerticesPerRoom: 64,
  maxTotalVertices: 900,
  maxItemsPerRoom: 80,
  maxTotalItems: 320,
  maxConnections: 64,
  maxMaterials: 60,
  maxRateKeys: 300,
  minRoomEdge: { m: 0.3, ft: 1 },
  minRoomAreaSqm: 0.2,
  minOpeningWidth: { m: 0.5, ft: 1.5 },
  maxOpeningWidth: { m: 4.5, ft: 15 },
  tolerance: 0.012,
};

export const ROOM_TYPES = [
  { id: "living", label: "Living room" },
  { id: "bedroom", label: "Bedroom" },
  { id: "master-bedroom", label: "Master bedroom" },
  { id: "kitchen", label: "Kitchen" },
  { id: "dining", label: "Dining room" },
  { id: "bathroom", label: "Bathroom" },
  { id: "attached-bathroom", label: "Attached bathroom" },
  { id: "common-bathroom", label: "Common bathroom" },
  { id: "balcony", label: "Balcony" },
  { id: "corridor", label: "Corridor / passage" },
  { id: "storage", label: "Storage room" },
  { id: "office", label: "Office" },
  { id: "custom", label: "Custom room" },
];
export const ROOM_TYPE_IDS = ROOM_TYPES.map((type) => type.id);

export const CONNECTION_TYPES = ["door", "entrance", "passage", "window"];
export const INTERIOR_CONNECTION_TYPES = ["door", "passage"];
export const EXTERIOR_CONNECTION_TYPES = ["entrance", "window"];

export const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED"];
export const MATERIAL_CATEGORIES = ["flooring", "wall", "ceiling"];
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

export const DEFAULT_MATERIAL_IDS = {
  flooring: "engineered-oak",
  wall: "warm-limewash",
  ceiling: "matte-plaster",
};

// Illustrative default furniture rates. These are editable planning defaults,
// not live vendor quotations.
export const DEFAULT_UNIT_RATES = Object.freeze({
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
  // Expanded built-in catalogue
  "sofa-scandi": 46000,
  "sofa-modern-low": 58000,
  "sofa-luxury-velvet": 82000,
  "sofa-industrial": 54000,
  "sofa-minimal": 42000,
  "sofa-curved-contemporary": 71000,
  "armchair-wing": 32000,
  "armchair-scandi": 26000,
  "armchair-modern-swivel": 31000,
  "armchair-industrial": 22000,
  "armchair-minimal": 18000,
  "armchair-contemporary": 34000,
  "coffee-table-round-oak": 14000,
  "coffee-table-marble": 32000,
  "coffee-table-nesting": 21000,
  "coffee-table-industrial": 19000,
  "media-console-scandi": 24000,
  "media-console-fluted": 38000,
  "tv-wall-unit": 56000,
  "media-console-industrial": 28000,
  "bookcase-ladder": 15000,
  "bookcase-arch": 42000,
  "wall-shelf-floating": 4500,
  "bookcase-cube": 18000,
  "side-table-c": 8500,
  "side-table-drum": 14000,
  "bed-platform-oak": 46000,
  "bed-upholstered": 56000,
  "bed-canopy": 96000,
  "bed-storage": 62000,
  "bed-daybed": 36000,
  "bed-sleigh": 58000,
  "bed-bunk": 52000,
  "wardrobe-sliding-modern": 68000,
  "wardrobe-scandi": 44000,
  "wardrobe-armoire": 78000,
  "wardrobe-open": 28000,
  "wardrobe-corner": 82000,
  "wardrobe-industrial": 38000,
  "nightstand-scandi": 8500,
  "nightstand-floating": 9500,
  "nightstand-round": 11000,
  "nightstand-luxury": 19000,
  "dresser-scandi": 32000,
  "dresser-tall": 28000,
  "dresser-mirror": 48000,
  "dresser-low": 36000,
  "dresser-industrial": 30000,
  "dining-table-oval": 48000,
  "dining-table-trestle": 42000,
  "dining-table-extending": 52000,
  "dining-table-scandi-round": 28000,
  "dining-table-marble": 88000,
  "dining-table-glass": 38000,
  "dining-table-bistro": 16000,
  "dining-table-square": 34000,
  "dining-chair-wishbone": 12000,
  "dining-chair-upholstered": 14000,
  "dining-chair-industrial": 7500,
  "dining-chair-cantilever": 13000,
  "dining-chair-ladder": 10500,
  "dining-chair-arm": 16500,
  "dining-chair-minimal": 8000,
  "dining-chair-cane": 11000,
  "bench-upholstered": 16000,
  "bench-storage": 18000,
  "bench-trestle": 14000,
  "bench-curved": 26000,
  "stool-counter-swivel": 12000,
  "stool-boucle": 18000,
  "stool-industrial": 9000,
  "stool-stackable": 5500,
  "kitchen-cabinet-scandi": 22000,
  "kitchen-cabinet-modern": 28000,
  "kitchen-cabinet-industrial": 26000,
  "kitchen-cabinet-wall": 15000,
  "kitchen-cabinet-tall-oven": 46000,
  "kitchen-cabinet-sink-base": 26000,
  "kitchen-cabinet-corner": 34000,
  "pantry-open-shelving": 20000,
  "kitchen-island-breakfast": 52000,
  "kitchen-island-waterfall": 68000,
  "kitchen-island-prep": 36000,
  "kitchen-island-cart": 24000,
  "fridge-french-door": 68000,
  "fridge-retro": 52000,
  "freezer-chest": 36000,
  "oven-wall": 48000,
  "microwave-counter": 12000,
  "extractor-hood": 24000,
  "wine-fridge": 44000,
  "desk-writing-scandi": 24000,
  "desk-executive": 62000,
  "desk-standing": 46000,
  "desk-secretary": 38000,
  "desk-minimal-wall": 16000,
  "desk-industrial": 30000,
  "desk-corner-compact": 32000,
  "office-chair-executive": 34000,
  "office-chair-mesh": 18000,
  "office-chair-scandi": 22000,
  "office-chair-guest": 16000,
  "office-chair-stool": 15000,
  "filing-side-pedestal": 14000,
  "filing-lateral": 24000,
  "office-bookcase": 18000,
  "credenza-office": 34000,
  "locker-tall": 16000,
  "printer-stand": 12000,
  "bathtub-freestanding": 88000,
  "bathtub-clawfoot": 68000,
  "bathtub-corner": 72000,
  "shower-walkin": 54000,
  "shower-corner": 42000,
  "shower-bath-screen": 36000,
  "bathroom-vanity-double": 74000,
  "bathroom-vanity-floating": 42000,
  "bathroom-vanity-scandi": 38000,
  "toilet-wall-hung": 28000,
  "bidet": 18000,
  "pedestal-sink-scandi": 18000,
  "bathroom-mirror-cabinet": 22000,
  "heated-towel-ladder": 14000,
  "coat-rack": 12000,
  "hall-tree": 32000,
  "shoe-bench": 16000,
  "console-table": 26000,
  "blanket-box": 18000,
  "trunk-coffee": 16000,
  "bookshelf-wall": 16000,
  "bookshelf-room-divider": 30000,
  "bookshelf-glass": 52000,
  "storage-cabinet-locker": 26000,
  "storage-cabinet-sliding": 34000,
  "storage-cabinet-scandi": 24000,
  "toy-storage": 15000,
  "corner-shelf": 19000,
  "pantry-tall-cupboard": 36000,
  "under-stair-drawers": 26000,
  "floor-lamp-arc": 22000,
  "floor-lamp-tripod": 14000,
  "floor-lamp-reading": 12000,
  "table-lamp-ceramic": 8500,
  "table-lamp-mushroom": 7500,
  "pendant-globe": 11000,
  "pendant-linear": 24000,
  "chandelier-tiered": 68000,
  "wall-sconce": 6500,
  "ceiling-flush": 9500,
  "rug-scandi-wool": 22000,
  "rug-terracotta": 18000,
  "rug-round-jute": 15000,
  "rug-luxury-shag": 38000,
  "rug-runner": 12000,
  "plant-fiddle": 8500,
  "plant-trailing": 4500,
  "plant-olive-tree": 18000,
  "mirror-arched": 14000,
  "mirror-round": 12000,
  "fireplace-electric": 46000,
});

export const DEFAULT_PRICING = Object.freeze({
  currency: "INR",
  laborMode: "area",
  laborRatePerSqm: 650,
  laborFixed: 0,
  miscPercent: 5,
  electricalRatePerSqm: 180,
  connectionRates: Object.freeze({
    door: 8500,
    entrance: 18000,
    passage: 0,
    window: 6500,
  }),
});

const LIGHTING_TYPES = new Set([
  "floor-lamp",
  "table-lamp",
  "pendant-light",
  "floor-lamp-arc",
  "floor-lamp-tripod",
  "floor-lamp-reading",
  "table-lamp-ceramic",
  "table-lamp-mushroom",
  "pendant-globe",
  "pendant-linear",
  "chandelier-tiered",
  "wall-sconce",
  "ceiling-flush",
  "rug-scandi-wool",
  "rug-terracotta",
  "rug-round-jute",
  "rug-luxury-shag",
  "rug-runner",
  "plant-fiddle",
  "plant-trailing",
  "plant-olive-tree",
  "mirror-arched",
  "mirror-round",
  "fireplace-electric",
]);
const KITCHEN_TYPES = new Set([
  "kitchen-cabinet",
  "kitchen-island",
  "pantry-cabinet",
  "refrigerator",
  "kitchen-sink",
  "dishwasher",
  "range-cooker",
  "kitchen-cabinet-scandi",
  "kitchen-cabinet-modern",
  "kitchen-cabinet-industrial",
  "kitchen-cabinet-wall",
  "kitchen-cabinet-tall-oven",
  "kitchen-cabinet-sink-base",
  "kitchen-cabinet-corner",
  "pantry-open-shelving",
  "kitchen-island-breakfast",
  "kitchen-island-waterfall",
  "kitchen-island-prep",
  "kitchen-island-cart",
  "fridge-french-door",
  "fridge-retro",
  "freezer-chest",
  "oven-wall",
  "microwave-counter",
  "extractor-hood",
  "wine-fridge",
]);
const BATHROOM_TYPES = new Set([
  "bathtub",
  "shower",
  "bathroom-vanity",
  "toilet",
  "pedestal-sink",
  "towel-radiator",
  "washing-machine",
  "bathtub-freestanding",
  "bathtub-clawfoot",
  "bathtub-corner",
  "shower-walkin",
  "shower-corner",
  "shower-bath-screen",
  "bathroom-vanity-double",
  "bathroom-vanity-floating",
  "bathroom-vanity-scandi",
  "toilet-wall-hung",
  "bidet",
  "pedestal-sink-scandi",
  "bathroom-mirror-cabinet",
  "heated-towel-ladder",
]);
const STORAGE_TYPES = new Set([
  "wardrobe",
  "tall-wardrobe",
  "bookshelf",
  "storage-cabinet",
  "hall-bench",
  "shoe-cabinet",
  "chest-of-drawers",
  "filing-cabinet",
  "coat-rack",
  "hall-tree",
  "shoe-bench",
  "console-table",
  "blanket-box",
  "trunk-coffee",
  "bookshelf-wall",
  "bookshelf-room-divider",
  "bookshelf-glass",
  "storage-cabinet-locker",
  "storage-cabinet-sliding",
  "storage-cabinet-scandi",
  "toy-storage",
  "corner-shelf",
  "pantry-tall-cupboard",
  "under-stair-drawers",
]);

export function getBuiltinCostGroup(type) {
  if (LIGHTING_TYPES.has(type)) return "lighting";
  if (KITCHEN_TYPES.has(type)) return "kitchen";
  if (BATHROOM_TYPES.has(type)) return "bathroom";
  if (STORAGE_TYPES.has(type)) return "storage";
  return "furniture";
}

export const ALTERNATIVE_TYPES = Object.freeze({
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
});

export function getDefaultUnitRate(rateKey) {
  if (typeof rateKey !== "string") return 0;
  if (Object.hasOwn(DEFAULT_UNIT_RATES, rateKey)) return DEFAULT_UNIT_RATES[rateKey];
  if (rateKey.startsWith("custom:")) return 0;
  return 0;
}

export function defaultPricing() {
  return {
    ...DEFAULT_PRICING,
    connectionRates: { ...DEFAULT_PRICING.connectionRates },
    materials: DEFAULT_MATERIALS.map((material) => ({ ...material })),
    unitRates: {},
  };
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function round(value, precision = ROUND) {
  const factor = 10 ** precision;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function normalizeText(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function unitToMetres(value, unit) {
  return unit === "ft" ? value * METRES_PER_FOOT : value;
}

function sqMetres(areaInUnitSq, unit) {
  return unit === "ft" ? areaInUnitSq * METRES_PER_FOOT * METRES_PER_FOOT : areaInUnitSq;
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

export function polygonSignedArea(points = []) {
  let area = 0;
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    area += current.x * next.y - next.x * current.y;
  }
  return area / 2;
}

export function polygonArea(points = []) {
  return Math.abs(polygonSignedArea(points));
}

export function polygonPerimeter(points = []) {
  let total = 0;
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    total += Math.hypot(next.x - current.x, next.y - current.y);
  }
  return total;
}

export function polygonBounds(points = []) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    if (point.x < minX) minX = point.x;
    if (point.y < minY) minY = point.y;
    if (point.x > maxX) maxX = point.x;
    if (point.y > maxY) maxY = point.y;
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, length: maxY - minY };
}

function cross(ax, ay, bx, by, cx, cy) {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

function pointOnSegment(px, py, a, b, tolerance = 1e-6) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq < 1e-12) return Math.hypot(px - a.x, py - a.y) <= tolerance;
  const t = ((px - a.x) * dx + (py - a.y) * dy) / lengthSq;
  if (t < -tolerance || t > 1 + tolerance) return false;
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(px - projX, py - projY) <= tolerance;
}

function orientation(a, b, c, tolerance = 1e-7) {
  const value = cross(a.x, a.y, b.x, b.y, c.x, c.y);
  if (Math.abs(value) <= tolerance) return 0;
  return value > 0 ? 1 : -1;
}

export function segmentsIntersect(a, b, c, d, tolerance = 1e-6) {
  const o1 = orientation(a, b, c, tolerance);
  const o2 = orientation(a, b, d, tolerance);
  const o3 = orientation(c, d, a, tolerance);
  const o4 = orientation(c, d, b, tolerance);

  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && pointOnSegment(c.x, c.y, a, b, tolerance)) return true;
  if (o2 === 0 && pointOnSegment(d.x, d.y, a, b, tolerance)) return true;
  if (o3 === 0 && pointOnSegment(a.x, a.y, c, d, tolerance)) return true;
  if (o4 === 0 && pointOnSegment(b.x, b.y, c, d, tolerance)) return true;
  return false;
}

function segmentsProperlyIntersect(a, b, c, d, tolerance = 1e-7) {
  const o1 = orientation(a, b, c, tolerance);
  const o2 = orientation(a, b, d, tolerance);
  const o3 = orientation(c, d, a, tolerance);
  const o4 = orientation(c, d, b, tolerance);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

export function pointInPolygon(point, polygon, tolerance = 1e-7) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i];
    const b = polygon[j];
    const intersects =
      a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y || 1e-15) + a.x;
    if (intersects) inside = !inside;
  }
  if (inside) return true;
  for (let i = 0; i < polygon.length; i += 1) {
    if (pointOnSegment(point.x, point.y, polygon[i], polygon[(i + 1) % polygon.length], tolerance)) {
      return true;
    }
  }
  return false;
}

export function pointStrictlyInsidePolygon(point, polygon, tolerance = 1e-5) {
  if (!pointInPolygon(point, polygon, tolerance)) return false;
  for (let i = 0; i < polygon.length; i += 1) {
    if (pointOnSegment(point.x, point.y, polygon[i], polygon[(i + 1) % polygon.length], tolerance)) {
      return false;
    }
  }
  return true;
}

function isSimplePolygon(points, tolerance = 1e-6) {
  const count = points.length;
  if (count < 3) return false;
  for (let i = 0; i < count; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % count];
    if (Math.hypot(b.x - a.x, b.y - a.y) <= tolerance) return false;
    for (let j = i + 1; j < count; j += 1) {
      if (j === i + 1 || (i === 0 && j === count - 1)) continue;
      const c = points[j];
      const d = points[(j + 1) % count];
      if (segmentsIntersect(a, b, c, d, tolerance)) return false;
    }
  }
  return Math.abs(polygonArea(points)) > tolerance;
}

function polygonsIdentical(a, b, tolerance = 1e-3) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (Math.hypot(a[i].x - b[i].x, a[i].y - b[i].y) > tolerance) return false;
  }
  return true;
}

export function polygonsOverlapInterior(roomA, roomB) {
  const polyA = roomPolygonFloor(roomA);
  const polyB = roomPolygonFloor(roomB);
  if (polygonsIdentical(polyA, polyB)) return true;

  for (let i = 0; i < polyA.length; i += 1) {
    const a = polyA[i];
    const b = polyA[(i + 1) % polyA.length];
    for (let j = 0; j < polyB.length; j += 1) {
      const c = polyB[j];
      const d = polyB[(j + 1) % polyB.length];
      if (segmentsProperlyIntersect(a, b, c, d)) return true;
    }
  }

  const probes = [];
  for (const point of polyA) probes.push({ point, against: polyB });
  for (const point of polyB) probes.push({ point, against: polyA });
  for (let i = 0; i < polyA.length; i += 1) {
    const a = polyA[i];
    const b = polyA[(i + 1) % polyA.length];
    probes.push({ point: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, against: polyB });
  }
  for (let i = 0; i < polyB.length; i += 1) {
    const a = polyB[i];
    const b = polyB[(i + 1) % polyB.length];
    probes.push({ point: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, against: polyA });
  }
  return probes.some(({ point, against }) => pointStrictlyInsidePolygon(point, against));
}

export function roomPolygonFloor(room) {
  return room.polygon.map((point) => ({
    x: round(room.x + point.x),
    y: round(room.y + point.y),
  }));
}

export function getSharedSegments(roomA, roomB, tolerance = 0.03) {
  const polyA = roomPolygonFloor(roomA);
  const polyB = roomPolygonFloor(roomB);
  const segments = [];

  for (let i = 0; i < polyA.length; i += 1) {
    const a1 = polyA[i];
    const a2 = polyA[(i + 1) % polyA.length];
    const aDx = a2.x - a1.x;
    const aDy = a2.y - a1.y;
    const aLen = Math.hypot(aDx, aDy);
    if (aLen < 1e-6) continue;
    const ux = aDx / aLen;
    const uy = aDy / aLen;

    for (let j = 0; j < polyB.length; j += 1) {
      const b1 = polyB[j];
      const b2 = polyB[(j + 1) % polyB.length];
      const bDx = b2.x - b1.x;
      const bDy = b2.y - b1.y;
      const bLen = Math.hypot(bDx, bDy);
      if (bLen < 1e-6) continue;

      const bUx = bDx / bLen;
      const bUy = bDy / bLen;
      // Parallel?
      if (Math.abs(ux * bUy - uy * bUx) > 0.015) continue;
      // Collinear distance check at both endpoints of B from line A.
      const dist1 = Math.abs(cross(a1.x, a1.y, a2.x, a2.y, b1.x, b1.y)) / aLen;
      const dist2 = Math.abs(cross(a1.x, a1.y, a2.x, a2.y, b2.x, b2.y)) / aLen;
      if (dist1 > tolerance + 0.02 || dist2 > tolerance + 0.02) continue;

      const t1 = (b1.x - a1.x) * ux + (b1.y - a1.y) * uy;
      const t2 = (b2.x - a1.x) * ux + (b2.y - a1.y) * uy;
      const start = Math.max(0, Math.min(t1, t2));
      const end = Math.min(aLen, Math.max(t1, t2));
      if (end - start <= 0.04) continue;

      const sx = round(a1.x + ux * start);
      const sy = round(a1.y + uy * start);
      const ex = round(a1.x + ux * end);
      const ey = round(a1.y + uy * end);
      segments.push({
        ax: sx,
        ay: sy,
        bx: ex,
        by: ey,
        length: round(Math.hypot(ex - sx, ey - sy)),
      });
    }
  }
  return segments;
}

export function computeSharedWalls(rooms = []) {
  const result = [];
  for (let i = 0; i < rooms.length; i += 1) {
    for (let j = i + 1; j < rooms.length; j += 1) {
      const segments = getSharedSegments(rooms[i], rooms[j]);
      for (const segment of segments) {
        result.push({
          id: `shared-${rooms[i].id}-${rooms[j].id}-${result.length + 1}`,
          roomA: rooms[i].id,
          roomB: rooms[j].id,
          ...segment,
        });
      }
    }
  }
  return result;
}

function segmentContainsOpening(segment, centerX, centerY, width, tolerance = 0.02) {
  const dx = segment.bx - segment.ax;
  const dy = segment.by - segment.ay;
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) return null;
  const ux = dx / length;
  const uy = dy / length;
  const relX = centerX - segment.ax;
  const relY = centerY - segment.ay;
  const along = relX * ux + relY * uy;
  const perpendicular = Math.abs(relX * uy - relY * ux);
  if (perpendicular > tolerance) return null;
  const start = along - width / 2;
  const end = along + width / 2;
  const eps = 0.015;
  if (start < -eps || end > length + eps) return null;
  return { start, end, along };
}

function openingSpan(segment, start, end) {
  const dx = segment.bx - segment.ax;
  const dy = segment.by - segment.ay;
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) return null;
  const ux = dx / length;
  const uy = dy / length;
  return {
    ax: segment.ax + ux * start,
    ay: segment.ay + uy * start,
    bx: segment.ax + ux * end,
    by: segment.ay + uy * end,
  };
}

// True when two opening footprints on (possibly reversed) wall segments share a
// collinear stretch longer than `minOverlap`. Direction-independent.
function openingSpansOverlap(spanA, spanB, minOverlap = 0.02, tolerance = 0.04) {
  if (!spanA || !spanB) return false;
  const aDx = spanA.bx - spanA.ax;
  const aDy = spanA.by - spanA.ay;
  const aLen = Math.hypot(aDx, aDy);
  if (aLen < 1e-6) return false;
  const ux = aDx / aLen;
  const uy = aDy / aLen;
  const bDx = spanB.bx - spanB.ax;
  const bDy = spanB.by - spanB.ay;
  const bLen = Math.hypot(bDx, bDy);
  if (bLen < 1e-6) return false;
  const cross = Math.abs(ux * (bDy / bLen) - uy * (bDx / bLen));
  if (cross > 0.03) return false;
  const lineDistB1 = Math.abs((spanB.ax - spanA.ax) * uy - (spanB.ay - spanA.ay) * ux);
  const lineDistB2 = Math.abs((spanB.bx - spanA.ax) * uy - (spanB.by - spanA.ay) * ux);
  if (lineDistB1 > tolerance || lineDistB2 > tolerance) return false;
  const t1 = (spanB.ax - spanA.ax) * ux + (spanB.ay - spanA.ay) * uy;
  const t2 = (spanB.bx - spanA.ax) * ux + (spanB.by - spanA.ay) * uy;
  const bStart = Math.max(0, Math.min(t1, t2));
  const bEnd = Math.min(aLen, Math.max(t1, t2));
  return bEnd - bStart > minOverlap;
}

// ---------------------------------------------------------------------------
// Input validation
// ---------------------------------------------------------------------------

function validatePlanName(value, errors, key = "name") {
  const name = normalizeText(value);
  if (!name) errors[key] = "Floor plan name is required.";
  else if (name.length > 80) errors[key] = "Floor plan name must be 80 characters or fewer.";
  else if (CONTROL_CHARS.test(name)) errors[key] = "Floor plan name contains invalid characters.";
  return name;
}

function validateDimension(value, label, unit, errors, key) {
  const limits = FLOOR_LIMITS[unit] ?? FLOOR_LIMITS.m;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    errors[key] = `${label} must be a number.`;
    return null;
  }
  if (value < limits.min || value > limits.max) {
    errors[key] = `${label} must be between ${limits.min} and ${limits.max} ${unit === "ft" ? "feet" : "metres"}.`;
    return null;
  }
  return round(value);
}

function normalizePolygonInput(rawPoints, errors, key) {
  if (!Array.isArray(rawPoints)) {
    errors[key] = "Room boundary must be a list of points.";
    return null;
  }
  if (rawPoints.length < 3) {
    errors[key] = "A room boundary needs at least three points.";
    return null;
  }
  if (rawPoints.length > FLOOR_PLAN_LIMITS.maxVerticesPerRoom) {
    errors[key] = `A room boundary can have at most ${FLOOR_PLAN_LIMITS.maxVerticesPerRoom} points.`;
    return null;
  }
  const points = [];
  for (const raw of rawPoints) {
    if (!isPlainObject(raw)) {
      errors[key] = "Each room boundary point needs numeric x and y values.";
      return null;
    }
    const x = raw.x;
    const y = raw.y;
    if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
      errors[key] = "Each room boundary point needs numeric x and y values.";
      return null;
    }
    points.push({ x: round(x), y: round(y) });
  }
  const bounds = polygonBounds(points);
  if (bounds.width <= 0 || bounds.length <= 0) {
    errors[key] = "Room boundary has no measurable area.";
    return null;
  }
  const normalized = points.map((point) => ({
    x: round(point.x - bounds.minX),
    y: round(point.y - bounds.minY),
  }));
  // Drop consecutive duplicates produced by rounding.
  const cleaned = [];
  for (const point of normalized) {
    const previous = cleaned[cleaned.length - 1];
    if (previous && Math.hypot(previous.x - point.x, previous.y - point.y) < 1e-4) continue;
    cleaned.push(point);
  }
  if (cleaned.length > 1) {
    const first = cleaned[0];
    const last = cleaned[cleaned.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) < 1e-4) cleaned.pop();
  }
  if (cleaned.length < 3) {
    errors[key] = "A room boundary needs at least three distinct points.";
    return null;
  }
  if (!isSimplePolygon(cleaned)) {
    errors[key] = "Room boundary cannot cross or overlap itself.";
    return null;
  }
  return { polygon: cleaned, bounds, offsetX: bounds.minX, offsetY: bounds.minY };
}

function rotatedRectCorners(x, y, width, height, rotationDegrees) {
  const radians = (rotationDegrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return [
    [-width / 2, -height / 2],
    [width / 2, -height / 2],
    [width / 2, height / 2],
    [-width / 2, height / 2],
  ].map(([lx, ly]) => ({
    x: x + lx * cos - ly * sin,
    y: y + lx * sin + ly * cos,
  }));
}

export function rectContainedInPolygon(x, y, width, height, rotation, polygon, tolerance = 0.02) {
  const corners = rotatedRectCorners(x, y, width, height, rotation);
  const rectTolerance = tolerance + 0.01;

  for (const corner of corners) {
    if (!pointInPolygon(corner, polygon, rectTolerance)) return false;
  }

  // Midpoints of rectangle edges also need to stay inside; this rejects most
  // concave notches that slice through a rectangle without touching corners.
  for (let i = 0; i < 4; i += 1) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (!pointInPolygon(mid, polygon, rectTolerance)) return false;
  }

  // Rectangle edges must not properly cross the polygon boundary.
  for (let i = 0; i < 4; i += 1) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    for (let j = 0; j < polygon.length; j += 1) {
      const c = polygon[j];
      const d = polygon[(j + 1) % polygon.length];
      if (segmentsProperlyIntersect(a, b, c, d, 1e-5)) return false;
    }
  }
  return true;
}

function validateItem(input, index, room, context, labelPrefix) {
  const label = `${labelPrefix} item ${index + 1}`;
  if (!isPlainObject(input)) return { error: `${label} is invalid.` };

  const kind = input.kind === "custom" ? "custom" : "builtin";
  const allowed = new Set([
    "id",
    "kind",
    "type",
    "modelId",
    "x",
    "y",
    "width",
    "height",
    "rotation",
    "label",
    "hidden",
    "locked",
    "properties",
    "modelAvailable",
    "name",
  ]);
  const unknown = Object.keys(input).filter((key) => !allowed.has(key));
  if (unknown.length > 0) return { error: `${label} contains unsupported fields.` };

  const id = typeof input.id === "string" ? input.id.trim() : "";
  if (!ID_PATTERN.test(id)) return { error: `${label} has an invalid identifier.` };
  if (context.seenIds.has(id)) return { error: `${label} duplicates another object identifier.` };

  for (const field of ["x", "y", "width", "height", "rotation"]) {
    if (typeof input[field] !== "number" || !Number.isFinite(input[field])) {
      return { error: `${label} has an invalid ${field} value.` };
    }
  }
  const minSize = FURNITURE_MIN_SIZE[room.unit] ?? FURNITURE_MIN_SIZE.m;
  const width = round(input.width);
  const height = round(input.height);
  if (width < minSize || height < minSize) {
    return { error: `${label} must be at least ${minSize} ${room.unit === "ft" ? "feet" : "metres"} wide and deep.` };
  }
  if (input.rotation < 0 || input.rotation > 360) {
    return { error: `${label} has an invalid rotation.` };
  }
  const rotation = round(input.rotation % 360);
  const x = round(input.x);
  const y = round(input.y);

  if (!rectContainedInPolygon(x, y, width, height, rotation, room.polygon)) {
    return { error: `${label} extends outside the room boundary.` };
  }

  if (input.label !== undefined) {
    if (typeof input.label !== "string") return { error: `${label} has an invalid object name.` };
    if (CONTROL_CHARS.test(input.label)) return { error: `${label} object name contains invalid characters.` };
  }
  const customLabel = normalizeText(input.label);
  if (customLabel.length > 80) return { error: `${label} object name must be 80 characters or fewer.` };
  if (input.hidden !== undefined && typeof input.hidden !== "boolean") {
    return { error: `${label} has an invalid hidden flag.` };
  }
  if (input.locked !== undefined && typeof input.locked !== "boolean") {
    return { error: `${label} has an invalid locked flag.` };
  }

  const meta = {};
  if (customLabel) meta.label = customLabel;
  if (input.hidden === true) meta.hidden = true;
  if (input.locked === true) meta.locked = true;

  if (kind === "custom") {
    const modelId = typeof input.modelId === "string" ? input.modelId.trim().toLowerCase() : "";
    if (!/^[0-9a-f]{24}$/.test(modelId)) {
      return { error: `${label} references an invalid custom model.` };
    }
    context.customRefs.push({ modelId, label, itemId: id });
    context.seenIds.add(id);
    return {
      value: {
        id,
        kind: "custom",
        modelId,
        x,
        y,
        width,
        height,
        rotation,
        ...meta,
      },
    };
  }

  const type = typeof input.type === "string" ? input.type : "";
  const catalogEntry = Object.hasOwn(FURNITURE_CATALOG, type) ? FURNITURE_CATALOG[type] : null;
  if (!catalogEntry) return { error: `${label} has an unknown furniture type.` };
  if (catalogEntry.kind === "architecture") {
    return { error: `${label} must use a doorway or window connection instead of a wall element.` };
  }
  let finish = catalogEntry.defaultFinish;
  if (input.properties !== undefined) {
    if (!isPlainObject(input.properties)) return { error: `${label} has invalid properties.` };
    const keys = Object.keys(input.properties);
    if (keys.some((key) => key !== "finish")) return { error: `${label} has unsupported properties.` };
    if (input.properties.finish !== undefined) {
      if (!FINISH_KEYS.includes(input.properties.finish)) {
        return { error: `${label} has an unknown finish.` };
      }
      finish = input.properties.finish;
    }
  }
  context.seenIds.add(id);
  return {
    value: {
      id,
      kind: "builtin",
      type,
      x,
      y,
      width,
      height,
      rotation,
      ...meta,
      properties: { finish },
    },
  };
}

function validateRoom(input, index, plan, context, errors, prefix) {
  const label = `${prefix} ${index + 1}`;
  if (!isPlainObject(input)) {
    errors[`${prefix.toLowerCase()}.${index}`] = `${label} is invalid.`;
    return null;
  }
  const allowed = new Set([
    "id",
    "name",
    "type",
    "x",
    "y",
    "polygon",
    "width",
    "length",
    "area",
    "flooringMaterialId",
    "wallMaterialId",
    "ceilingMaterialId",
    "items",
  ]);
  const unknown = Object.keys(input).filter((key) => !allowed.has(key));
  if (unknown.length > 0) {
    errors[`${prefix.toLowerCase()}.${index}`] = `${label} contains unsupported fields.`;
    return null;
  }

  const id = typeof input.id === "string" ? input.id.trim() : "";
  if (!ID_PATTERN.test(id)) {
    errors[`${prefix.toLowerCase()}.${index}`] = `${label} has an invalid identifier.`;
    return null;
  }
  if (context.roomIds.has(id)) {
    errors[`${prefix.toLowerCase()}.${index}`] = `${label} duplicates another room identifier.`;
    return null;
  }
  context.roomIds.add(id);

  let hasError = false;
  const name = normalizeText(input.name);
  if (!name) {
    errors[`${prefix.toLowerCase()}.${index}.name`] = `${label} needs a name.`;
    hasError = true;
  } else if (name.length > 80) {
    errors[`${prefix.toLowerCase()}.${index}.name`] = `${label} name must be 80 characters or fewer.`;
    hasError = true;
  } else if (CONTROL_CHARS.test(name)) {
    errors[`${prefix.toLowerCase()}.${index}.name`] = `${label} name contains invalid characters.`;
    hasError = true;
  }

  const type = typeof input.type === "string" ? input.type : "";
  if (!ROOM_TYPE_IDS.includes(type)) {
    errors[`${prefix.toLowerCase()}.${index}.type`] = `${label} has an unknown room type.`;
    hasError = true;
  }

  if (typeof input.x !== "number" || !Number.isFinite(input.x) || typeof input.y !== "number" || !Number.isFinite(input.y)) {
    errors[`${prefix.toLowerCase()}.${index}.bounds`] = `${label} needs a valid floor position.`;
    return null;
  }

  const polygonResult = normalizePolygonInput(input.polygon, errors, `${prefix.toLowerCase()}.${index}.polygon`);
  if (!polygonResult) return null;
  const { polygon, bounds } = polygonResult;
  const x = round(input.x + polygonResult.offsetX);
  const y = round(input.y + polygonResult.offsetY);
  const width = round(bounds.width);
  const length = round(bounds.length);
  const minEdge = FLOOR_PLAN_LIMITS.minRoomEdge[plan.unit] ?? FLOOR_PLAN_LIMITS.minRoomEdge.m;
  const areaUnitSq = polygonArea(polygon);
  const areaSqm = sqMetres(areaUnitSq, plan.unit);
  if (width < minEdge || length < minEdge) {
    errors[`${prefix.toLowerCase()}.${index}.bounds`] = `${label} is too small to be a room.`;
    hasError = true;
  }
  if (areaSqm < FLOOR_PLAN_LIMITS.minRoomAreaSqm) {
    errors[`${prefix.toLowerCase()}.${index}.bounds`] = `${label} needs a larger usable floor area.`;
    hasError = true;
  }
  if (!isSimplePolygon(polygon)) {
    errors[`${prefix.toLowerCase()}.${index}.polygon`] = `${label} boundary cannot cross itself.`;
    hasError = true;
  }
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    if (Math.hypot(b.x - a.x, b.y - a.y) < minEdge) {
      errors[`${prefix.toLowerCase()}.${index}.polygon`] = `${label} has a wall shorter than ${minEdge} ${plan.unit === "ft" ? "feet" : "metres"}.`;
      hasError = true;
      break;
    }
  }
  const epsilon = 0.011;
  if (x < -epsilon || y < -epsilon || x + width > plan.width + epsilon || y + length > plan.length + epsilon) {
    errors[`${prefix.toLowerCase()}.${index}.bounds`] = `${label} must stay inside the floor dimensions.`;
    hasError = true;
  }

  const materialIds = context.materialsByCategory;
  const flooringMaterialId = input.flooringMaterialId ?? DEFAULT_MATERIAL_IDS.flooring;
  const wallMaterialId = input.wallMaterialId ?? DEFAULT_MATERIAL_IDS.wall;
  const ceilingMaterialId = input.ceilingMaterialId ?? DEFAULT_MATERIAL_IDS.ceiling;
  if (!materialIds.flooring.has(flooringMaterialId)) {
    errors[`${prefix.toLowerCase()}.${index}.flooringMaterialId`] = `${label} has an unknown flooring material.`;
    hasError = true;
  }
  if (!materialIds.wall.has(wallMaterialId)) {
    errors[`${prefix.toLowerCase()}.${index}.wallMaterialId`] = `${label} has an unknown wall material.`;
    hasError = true;
  }
  if (!materialIds.ceiling.has(ceilingMaterialId)) {
    errors[`${prefix.toLowerCase()}.${index}.ceilingMaterialId`] = `${label} has an unknown ceiling material.`;
    hasError = true;
  }

  if (input.items !== undefined && !Array.isArray(input.items)) {
    errors[`${prefix.toLowerCase()}.${index}.items`] = `${label} objects must be a list.`;
    hasError = true;
  }
  const rawItems = Array.isArray(input.items) ? input.items : [];
  if (rawItems.length > FLOOR_PLAN_LIMITS.maxItemsPerRoom) {
    errors[`${prefix.toLowerCase()}.${index}.items`] = `${label} can hold at most ${FLOOR_PLAN_LIMITS.maxItemsPerRoom} objects.`;
    hasError = true;
  }
  if (hasError) return null;

  const roomForItems = { unit: plan.unit, polygon };
  const items = [];
  const itemErrors = [];
  for (let itemIndex = 0; itemIndex < rawItems.length && itemIndex < FLOOR_PLAN_LIMITS.maxItemsPerRoom; itemIndex += 1) {
    const result = validateItem(rawItems[itemIndex], itemIndex, roomForItems, context, `${label} object`);
    if (result.error) itemErrors.push(result.error);
    else items.push(result.value);
  }
  if (itemErrors.length > 0) {
    errors[`${prefix.toLowerCase()}.${index}.items`] = itemErrors[0];
    return null;
  }

  context.totalItems += items.length;
  context.totalVertices += polygon.length;
  if (context.totalItems > FLOOR_PLAN_LIMITS.maxTotalItems) {
    errors.rooms = `A floor plan can hold at most ${FLOOR_PLAN_LIMITS.maxTotalItems} objects.`;
    return null;
  }
  if (context.totalVertices > FLOOR_PLAN_LIMITS.maxTotalVertices) {
    errors.rooms = `A floor plan can hold at most ${FLOOR_PLAN_LIMITS.maxTotalVertices} room boundary points.`;
    return null;
  }

  return {
    id,
    name,
    type,
    x,
    y,
    polygon,
    flooringMaterialId,
    wallMaterialId,
    ceilingMaterialId,
    items,
  };
}

function validateConnection(input, index, roomsById, context, plan, errors) {
  const key = `connections.${index}`;
  if (!isPlainObject(input)) {
    errors[key] = `Connection ${index + 1} is invalid.`;
    return null;
  }
  const allowed = new Set(["id", "type", "fromRoomId", "toRoomId", "x", "y", "width"]);
  if (Object.keys(input).some((field) => !allowed.has(field))) {
    errors[key] = `Connection ${index + 1} contains unsupported fields.`;
    return null;
  }
  const id = typeof input.id === "string" ? input.id.trim() : "";
  if (!ID_PATTERN.test(id)) {
    errors[key] = `Connection ${index + 1} has an invalid identifier.`;
    return null;
  }
  if (context.connectionIds.has(id)) {
    errors[key] = `Connection ${index + 1} duplicates another connection identifier.`;
    return null;
  }
  context.connectionIds.add(id);

  const type = input.type;
  if (!CONNECTION_TYPES.includes(type)) {
    errors[key] = `Connection ${index + 1} has an unknown opening type.`;
    return null;
  }
  const fromRoom = roomsById.get(input.fromRoomId);
  if (!fromRoom) {
    errors[key] = `Connection ${index + 1} must belong to an existing room.`;
    return null;
  }
  let toRoom = null;
  if (INTERIOR_CONNECTION_TYPES.includes(type)) {
    toRoom = roomsById.get(input.toRoomId);
    if (!toRoom || toRoom.id === fromRoom.id) {
      errors[key] = `A connecting ${type} needs two different adjacent rooms.`;
      return null;
    }
  } else if (input.toRoomId !== undefined && input.toRoomId !== null) {
    errors[key] = `An exterior ${type} can only belong to one room.`;
    return null;
  }

  for (const field of ["x", "y", "width"]) {
    if (typeof input[field] !== "number" || !Number.isFinite(input[field])) {
      errors[key] = `Opening ${index + 1} has an invalid ${field} value.`;
      return null;
    }
  }
  const minWidth = FLOOR_PLAN_LIMITS.minOpeningWidth[plan.unit];
  const maxWidth = FLOOR_PLAN_LIMITS.maxOpeningWidth[plan.unit];
  const width = round(input.width);
  if (width < minWidth || width > maxWidth) {
    errors[key] = `Opening width must be between ${minWidth} and ${maxWidth} ${plan.unit === "ft" ? "feet" : "metres"}.`;
    return null;
  }
  const x = round(input.x);
  const y = round(input.y);
  if (x < 0 || y < 0 || x > plan.width || y > plan.length) {
    errors[key] = `Opening ${index + 1} must sit inside the floor.`;
    return null;
  }

  const tolerance = FLOOR_PLAN_LIMITS.tolerance;
  if (INTERIOR_CONNECTION_TYPES.includes(type)) {
    const shared = getSharedSegments(fromRoom, toRoom);
    let matched = null;
    for (const segment of shared) {
      const projection = segmentContainsOpening(segment, x, y, width, tolerance);
      if (projection) {
        matched = { segment, ...projection };
        break;
      }
    }
    if (!matched) {
      errors[key] = `A connecting ${type} must sit on a shared wall between ${fromRoom.name} and ${toRoom.name}.`;
      return null;
    }
    const footprint = openingSpan(matched.segment, matched.start, matched.end);
    const pairKey = [fromRoom.id, toRoom.id].sort().join("|");
    for (const previous of context.interiorOpenings) {
      if (
        previous.pairKey === pairKey &&
        openingSpansOverlap(previous.footprint, footprint)
      ) {
        errors[key] = "Two openings overlap on the same shared wall.";
        return null;
      }
    }
    context.interiorOpenings.push({ pairKey, footprint });
  } else {
    const boundary = roomPolygonFloor(fromRoom);
    let matchedEdge = null;
    for (let i = 0; i < boundary.length; i += 1) {
      const segment = {
        ax: boundary[i].x,
        ay: boundary[i].y,
        bx: boundary[(i + 1) % boundary.length].x,
        by: boundary[(i + 1) % boundary.length].y,
      };
      const projection = segmentContainsOpening(segment, x, y, width, tolerance);
      if (projection) {
        matchedEdge = { segment, ...projection, edgeIndex: i };
        break;
      }
    }
    if (!matchedEdge) {
      errors[key] = `An exterior ${type} must sit on the boundary wall of ${fromRoom.name}.`;
      return null;
    }
    // Exterior openings cannot sit on a shared wall.
    for (const other of roomsById.values()) {
      if (other.id === fromRoom.id) continue;
      for (const shared of getSharedSegments(fromRoom, other)) {
        const edgeLen = Math.hypot(
          matchedEdge.segment.bx - matchedEdge.segment.ax,
          matchedEdge.segment.by - matchedEdge.segment.ay,
        );
        if (edgeLen < 1e-6) continue;
        // Reject only when the opening overlaps the shared segment
        // collinearly by a meaningful amount.
        const dx = matchedEdge.segment.bx - matchedEdge.segment.ax;
        const dy = matchedEdge.segment.by - matchedEdge.segment.ay;
        const ux = dx / edgeLen;
        const uy = dy / edgeLen;
        const sDx = shared.bx - shared.ax;
        const sDy = shared.by - shared.ay;
        const sLen = Math.hypot(sDx, sDy);
        if (sLen < 1e-6) continue;
        const parallel = Math.abs(ux * (sDy / sLen) - uy * (sDx / sLen)) < 0.03;
        if (!parallel) continue;
        const lineDist = Math.abs(
          (shared.ax - matchedEdge.segment.ax) * uy -
            (shared.ay - matchedEdge.segment.ay) * ux,
        );
        if (lineDist > 0.04) continue;
        const tSharedA =
          (shared.ax - matchedEdge.segment.ax) * ux +
          (shared.ay - matchedEdge.segment.ay) * uy;
        const tSharedB =
          (shared.bx - matchedEdge.segment.ax) * ux +
          (shared.by - matchedEdge.segment.ay) * uy;
        const oStart = matchedEdge.along - width / 2;
        const oEnd = matchedEdge.along + width / 2;
        const overlap =
          Math.min(oEnd, Math.max(tSharedA, tSharedB)) -
          Math.max(oStart, Math.min(tSharedA, tSharedB));
        if (overlap > 0.04) {
          errors[key] = `An exterior ${type} must sit on an exterior wall, not a wall shared with ${other.name}.`;
          return null;
        }
      }
    }
    const footprint = openingSpan(
      matchedEdge.segment,
      matchedEdge.start,
      matchedEdge.end,
    );
    for (const previous of context.exteriorOpenings) {
      if (
        previous.roomId === fromRoom.id &&
        openingSpansOverlap(previous.footprint, footprint)
      ) {
        errors[key] = "Two openings overlap on the same wall.";
        return null;
      }
    }
    context.exteriorOpenings.push({ roomId: fromRoom.id, footprint });
  }

  return {
    id,
    type,
    fromRoomId: fromRoom.id,
    toRoomId: toRoom ? toRoom.id : null,
    x,
    y,
    width,
  };
}

function validateBudget(input, rooms, errors) {
  const budget = { total: 0, roomBudgets: {} };
  if (input === undefined) return budget;
  if (!isPlainObject(input)) {
    errors.budget = "Budget details are invalid.";
    return budget;
  }
  const allowed = new Set(["total", "roomBudgets"]);
  if (Object.keys(input).some((key) => !allowed.has(key))) {
    errors.budget = "Budget contains unsupported fields.";
    return budget;
  }
  if (input.total !== undefined) {
    if (typeof input.total !== "number" || !Number.isFinite(input.total) || input.total < 0 || input.total > 1e12) {
      errors["budget.total"] = "Total budget must be a non-negative number.";
    } else {
      budget.total = round(input.total, 2);
    }
  }
  if (input.roomBudgets !== undefined) {
    if (!isPlainObject(input.roomBudgets)) {
      errors["budget.roomBudgets"] = "Room budgets must be a keyed object.";
    } else {
      const roomIds = new Set(rooms.map((room) => room.id));
      for (const [roomId, amount] of Object.entries(input.roomBudgets)) {
        if (!roomIds.has(roomId)) {
          errors["budget.roomBudgets"] = "Room budgets reference a room that no longer exists.";
          break;
        }
        if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0 || amount > 1e12) {
          errors["budget.roomBudgets"] = "Each room budget must be a non-negative number.";
          break;
        }
        if (amount > 0) budget.roomBudgets[roomId] = round(amount, 2);
      }
    }
  }
  return budget;
}

export function normalizePricing(input, errors = {}, keyPrefix = "pricing") {
  const base = defaultPricing();
  if (input === undefined || input === null) return base;
  if (!isPlainObject(input)) {
    errors[keyPrefix] = "Pricing settings are invalid.";
    return base;
  }
  const allowed = new Set([
    "currency",
    "laborMode",
    "laborRatePerSqm",
    "laborFixed",
    "miscPercent",
    "electricalRatePerSqm",
    "connectionRates",
    "materials",
    "unitRates",
  ]);
  if (Object.keys(input).some((key) => !allowed.has(key))) {
    errors[keyPrefix] = "Pricing settings contain unsupported fields.";
    return base;
  }

  const result = { ...base, connectionRates: { ...base.connectionRates }, materials: base.materials, unitRates: {} };

  if (input.currency !== undefined) {
    if (!CURRENCIES.includes(input.currency)) {
      errors[`${keyPrefix}.currency`] = "Choose a supported currency.";
    } else {
      result.currency = input.currency;
    }
  }
  if (input.laborMode !== undefined) {
    if (!["area", "fixed"].includes(input.laborMode)) {
      errors[`${keyPrefix}.laborMode`] = "Labour mode must be area-based or fixed.";
    } else {
      result.laborMode = input.laborMode;
    }
  }
  for (const [field, fallback, max] of [
    ["laborRatePerSqm", base.laborRatePerSqm, 1e7],
    ["laborFixed", base.laborFixed, 1e10],
    ["electricalRatePerSqm", base.electricalRatePerSqm, 1e6],
  ]) {
    if (input[field] === undefined) continue;
    if (typeof input[field] !== "number" || !Number.isFinite(input[field]) || input[field] < 0 || input[field] > max) {
      errors[`${keyPrefix}.${field}`] = `${field} must be a non-negative number.`;
    } else {
      result[field] = input[field];
    }
  }
  if (input.miscPercent !== undefined) {
    if (typeof input.miscPercent !== "number" || !Number.isFinite(input.miscPercent) || input.miscPercent < 0 || input.miscPercent > 100) {
      errors[`${keyPrefix}.miscPercent`] = "Miscellaneous allowance must be between 0 and 100 percent.";
    } else {
      result.miscPercent = input.miscPercent;
    }
  }
  if (input.connectionRates !== undefined) {
    if (!isPlainObject(input.connectionRates)) {
      errors[`${keyPrefix}.connectionRates`] = "Opening rates are invalid.";
    } else {
      for (const type of CONNECTION_TYPES) {
        if (input.connectionRates[type] === undefined) continue;
        const value = input.connectionRates[type];
        if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1e8) {
          errors[`${keyPrefix}.connectionRates.${type}`] = "Opening rates must be non-negative numbers.";
        } else {
          result.connectionRates[type] = value;
        }
      }
      const unknown = Object.keys(input.connectionRates).filter((type) => !CONNECTION_TYPES.includes(type));
      if (unknown.length > 0) errors[`${keyPrefix}.connectionRates`] = "Opening rates contain an unknown type.";
    }
  }
  if (input.materials !== undefined) {
    if (!Array.isArray(input.materials) || input.materials.length === 0 || input.materials.length > FLOOR_PLAN_LIMITS.maxMaterials) {
      errors[`${keyPrefix}.materials`] = `Materials must contain between 1 and ${FLOOR_PLAN_LIMITS.maxMaterials} entries.`;
    } else {
      const seen = new Set();
      const materials = [];
      input.materials.forEach((raw, index) => {
        const itemKey = `${keyPrefix}.materials.${index}`;
        if (!isPlainObject(raw)) {
          errors[itemKey] = "Material entry is invalid.";
          return;
        }
        const allowedMaterial = new Set(["id", "name", "category", "rate"]);
        if (Object.keys(raw).some((field) => !allowedMaterial.has(field))) {
          errors[itemKey] = "Material entry contains unsupported fields.";
          return;
        }
        const id = typeof raw.id === "string" ? raw.id.trim() : "";
        const name = normalizeText(raw.name);
        if (!MATERIAL_ID_PATTERN.test(id)) {
          errors[`${itemKey}.id`] = "Material identifier is invalid.";
          return;
        }
        if (seen.has(id)) {
          errors[`${itemKey}.id`] = "Material identifiers must be unique.";
          return;
        }
        seen.add(id);
        if (!name || name.length > 60 || CONTROL_CHARS.test(name)) {
          errors[`${itemKey}.name`] = "Material name must be 1 to 60 characters.";
          return;
        }
        if (!MATERIAL_CATEGORIES.includes(raw.category)) {
          errors[`${itemKey}.category`] = "Material category is invalid.";
          return;
        }
        if (typeof raw.rate !== "number" || !Number.isFinite(raw.rate) || raw.rate < 0 || raw.rate > 1e7) {
          errors[`${itemKey}.rate`] = "Material rate must be a non-negative number.";
          return;
        }
        materials.push({ id, name, category: raw.category, rate: raw.rate });
      });
      if (materials.length === input.materials.length) result.materials = materials;
    }
  }
  if (input.unitRates !== undefined) {
    if (!isPlainObject(input.unitRates)) {
      errors[`${keyPrefix}.unitRates`] = "Item prices must be a keyed object.";
    } else {
      const entries = Object.entries(input.unitRates);
      if (entries.length > FLOOR_PLAN_LIMITS.maxRateKeys) {
        errors[`${keyPrefix}.unitRates`] = `At most ${FLOOR_PLAN_LIMITS.maxRateKeys} item prices can be stored.`;
      } else {
        for (const [rateKey, rate] of entries) {
          if (!RATE_KEY_PATTERN.test(rateKey)) {
            errors[`${keyPrefix}.unitRates`] = "An item price key is invalid.";
            break;
          }
          if (rateKey.startsWith("custom:") && !/^custom:[0-9a-f]{24}$/i.test(rateKey)) {
            errors[`${keyPrefix}.unitRates`] = "A custom item price key is invalid.";
            break;
          }
          if (typeof rate !== "number" || !Number.isFinite(rate) || rate < 0 || rate > 1e9) {
            errors[`${keyPrefix}.unitRates`] = "Item prices must be non-negative numbers.";
            break;
          }
          result.unitRates[rateKey] = rate;
        }
      }
    }
  }
  return result;
}

export function mergePricing(existingPricing, incomingPricing) {
  if (!isPlainObject(incomingPricing)) return incomingPricing;
  const base = isPlainObject(existingPricing) ? existingPricing : defaultPricing();
  const merged = {
    ...base,
    ...incomingPricing,
    connectionRates: isPlainObject(incomingPricing.connectionRates)
      ? { ...(base.connectionRates ?? {}), ...incomingPricing.connectionRates }
      : { ...(base.connectionRates ?? {}) },
    materials: inputOrClone(incomingPricing.materials, base.materials),
    unitRates: inputOrClone(incomingPricing.unitRates, base.unitRates ?? {}),
  };
  return merged;
}

export function mergeBudget(existingBudget, incomingBudget) {
  if (!isPlainObject(incomingBudget)) return incomingBudget;
  const base = isPlainObject(existingBudget) ? existingBudget : { total: 0, roomBudgets: {} };
  const baseRoomBudgets = isPlainObject(base.roomBudgets) ? base.roomBudgets : {};
  const merged = { ...base, ...incomingBudget };
  if (isPlainObject(incomingBudget.roomBudgets)) {
    // Deep-merge per-room budgets so partial PATCH payloads keep other rooms.
    // A zero amount explicitly clears that room's budget.
    const nextRoomBudgets = { ...baseRoomBudgets };
    for (const [roomId, amount] of Object.entries(incomingBudget.roomBudgets)) {
      if (amount === 0) delete nextRoomBudgets[roomId];
      else nextRoomBudgets[roomId] = amount;
    }
    merged.roomBudgets = nextRoomBudgets;
  } else if (incomingBudget.roomBudgets === undefined) {
    merged.roomBudgets = { ...baseRoomBudgets };
  }
  return merged;
}

function inputOrClone(incoming, fallback) {
  if (incoming === undefined) {
    if (Array.isArray(fallback)) return fallback.map((entry) => ({ ...entry }));
    return { ...(fallback ?? {}) };
  }
  return incoming;
}

export function validateFloorPlanPayload(input, options = {}) {
  const errors = {};
  if (!isPlainObject(input)) {
    return { value: null, errors: { body: "Floor plan data is required." } };
  }
  const allowedTop = new Set(["name", "unit", "width", "length", "rooms", "connections", "pricing", "budget"]);
  const unknownTop = Object.keys(input).filter((key) => !allowedTop.has(key));
  if (unknownTop.length > 0) {
    errors.body = "Floor plan contains unsupported fields.";
  }

  const name = input.name !== undefined || options.requireName !== false
    ? validatePlanName(input.name, errors)
    : options.existingName;
  const unit = input.unit ?? options.existingUnit ?? "m";
  if (!FLOOR_UNITS.includes(unit)) {
    errors.unit = "Choose metres or feet.";
  }
  const effectiveUnit = FLOOR_UNITS.includes(unit) ? unit : "m";
  const width = validateDimension(input.width ?? options.existingWidth, "Floor width", effectiveUnit, errors, "width");
  const length = validateDimension(input.length ?? options.existingLength, "Floor length", effectiveUnit, errors, "length");

  const pricing = normalizePricing(input.pricing, errors, "pricing");
  if (errors.pricing) return { value: null, errors };

  const materialsByCategory = { flooring: new Set(), wall: new Set(), ceiling: new Set() };
  for (const material of pricing.materials) {
    if (materialsByCategory[material.category]) materialsByCategory[material.category].add(material.id);
  }

  const planBase = {
    unit: effectiveUnit,
    width: width ?? 0,
    length: length ?? 0,
  };

  const context = {
    roomIds: new Set(),
    connectionIds: new Set(),
    seenIds: new Set(),
    customRefs: [],
    totalItems: 0,
    totalVertices: 0,
    materialsByCategory,
    interiorOpenings: [],
    exteriorOpenings: [],
  };

  if (input.rooms !== undefined && !Array.isArray(input.rooms)) {
    errors.rooms = "Rooms must be a list.";
  }
  const rawRooms = Array.isArray(input.rooms) ? input.rooms : [];
  if (rawRooms.length > FLOOR_PLAN_LIMITS.maxRooms) {
    errors.rooms = `A floor plan can hold at most ${FLOOR_PLAN_LIMITS.maxRooms} rooms.`;
  }

  const rooms = [];
  if (!errors.rooms && Object.keys(errors).length === 0) {
    rawRooms.forEach((rawRoom, index) => {
      const room = validateRoom(rawRoom, index, planBase, context, errors, "Room");
      if (room) rooms.push(room);
    });
  }

  // Overlap check once all rooms parsed.
  if (rooms.length > 1 && Object.keys(errors).length === 0) {
    outer: for (let i = 0; i < rooms.length; i += 1) {
      for (let j = i + 1; j < rooms.length; j += 1) {
        if (polygonsOverlapInterior(rooms[i], rooms[j])) {
          errors.rooms = `${rooms[i].name} and ${rooms[j].name} overlap. Move or resize one room so they share a wall without overlapping.`;
          break outer;
        }
      }
    }
  }

  const roomsById = new Map(rooms.map((room) => [room.id, room]));
  const connections = [];
  if (input.connections !== undefined && !Array.isArray(input.connections)) {
    errors.connections = "Connections must be a list.";
  }
  const rawConnections = Array.isArray(input.connections) ? input.connections : [];
  if (rawConnections.length > FLOOR_PLAN_LIMITS.maxConnections) {
    errors.connections = `A floor plan can hold at most ${FLOOR_PLAN_LIMITS.maxConnections} openings.`;
  }
  if (!errors.rooms && !errors.connections && Object.keys(errors).length === 0) {
    rawConnections.forEach((rawConnection, index) => {
      const connection = validateConnection(rawConnection, index, roomsById, context, planBase, errors);
      if (connection) connections.push(connection);
    });
  }

  const budgetMaxKeys = 64;
  if (isPlainObject(input.budget) && isPlainObject(input.budget.roomBudgets) && Object.keys(input.budget.roomBudgets).length > budgetMaxKeys) {
    errors.budget = "Too many room budgets.";
  }
  const budget = !errors.rooms
    ? validateBudget(input.budget, rooms, errors)
    : validateBudget({ total: input.budget?.total, roomBudgets: {} }, [], errors);

  if (Object.keys(errors).length > 0) return { value: null, errors };

  return {
    value: {
      name,
      unit: effectiveUnit,
      width,
      length,
      rooms,
      connections,
      pricing,
      budget,
    },
    errors,
    customRefs: context.customRefs,
  };
}

// ---------------------------------------------------------------------------
// Cost estimation (authoritative server-side calculation)
// ---------------------------------------------------------------------------

function emptyCategories() {
  return Object.fromEntries(COST_CATEGORIES.map((category) => [category, 0]));
}

function rateFor(pricing, rateKey) {
  if (Object.hasOwn(pricing.unitRates ?? {}, rateKey)) return pricing.unitRates[rateKey];
  return getDefaultUnitRate(rateKey);
}

function budgetStatus(amount, total) {
  const isSet = typeof amount === "number" && amount > 0;
  return {
    amount: isSet ? amount : 0,
    isSet,
    remaining: isSet ? round(amount - total, 2) : null,
    overBudget: isSet ? total > amount + 0.005 : false,
  };
}

export function computeFloorEstimate(plan) {
  const { rooms = [], connections = [], budget = null, unit } = plan;
  const pricing = plan.pricing ?? defaultPricing();
  const currency = pricing.currency;
  const materialsById = new Map(pricing.materials.map((material) => [material.id, material]));
  const roomsById = new Map(rooms.map((room) => [room.id, room]));

  const roomGeometries = rooms.map((room) => {
    const areaUnitSq = polygonArea(room.polygon);
    const areaSqm = sqMetres(areaUnitSq, unit);
    const perimeterUnit = polygonPerimeter(room.polygon);
    const perimeterM = unitToMetres(perimeterUnit, unit);
    return { room, areaUnitSq, areaSqm, perimeterUnit, perimeterM };
  });
  const totalAreaSqm = roomGeometries.reduce((sum, item) => sum + item.areaSqm, 0);
  const laborTotal =
    totalAreaSqm > 0
      ? pricing.laborMode === "fixed"
        ? pricing.laborFixed
        : totalAreaSqm * pricing.laborRatePerSqm
      : 0;
  const laborTarget = round(laborTotal, 2);
  let laborAllocated = 0;
  let lastLaborRoomIndex = -1;
  for (let index = roomGeometries.length - 1; index >= 0; index -= 1) {
    if (roomGeometries[index].areaSqm > 0) {
      lastLaborRoomIndex = index;
      break;
    }
  }

  const roomEstimates = roomGeometries.map(({ room, areaSqm, perimeterM }, roomIndex) => {
    const categories = emptyCategories();
    let itemCount = 0;

    for (const item of room.items) {
      itemCount += 1;
      const rateKey = item.kind === "custom" ? `custom:${item.modelId}` : item.type;
      const group = item.kind === "custom" ? "furniture" : getBuiltinCostGroup(item.type);
      categories[group] += rateFor(pricing, rateKey);
    }

    const flooringMaterial = materialsById.get(room.flooringMaterialId);
    const wallMaterial = materialsById.get(room.wallMaterialId);
    const ceilingMaterial = materialsById.get(room.ceilingMaterialId);
    const wallHeightM = 2.7;
    const wallAreaSqm = perimeterM * wallHeightM;

    categories.flooring = areaSqm * (flooringMaterial?.rate ?? 0);
    categories.walls = wallAreaSqm * (wallMaterial?.rate ?? 0);
    categories.ceiling = areaSqm * (ceilingMaterial?.rate ?? 0);
    categories.electrical = areaSqm * pricing.electricalRatePerSqm;

    let doorsCost = 0;
    for (const connection of connections) {
      const rate = pricing.connectionRates?.[connection.type] ?? 0;
      if (INTERIOR_CONNECTION_TYPES.includes(connection.type)) {
        if (connection.fromRoomId === room.id || connection.toRoomId === room.id) {
          doorsCost += rate / 2;
        }
      } else if (connection.fromRoomId === room.id) {
        doorsCost += rate;
      }
    }
    categories.doors = doorsCost;

    if (areaSqm > 0 && totalAreaSqm > 0) {
      if (roomIndex === lastLaborRoomIndex) {
        // Assign the last area-bearing room the residual paise so the room
        // labour lines add up to the configured total instead of drifting.
        categories.labour = Math.max(0, round(laborTarget - laborAllocated, 2));
      } else {
        categories.labour = round(laborTotal * (areaSqm / totalAreaSqm), 2);
        laborAllocated = round(laborAllocated + categories.labour, 2);
      }
    }

    for (const category of COST_CATEGORIES) {
      if (category === "miscellaneous") continue;
      categories[category] = round(categories[category], 2);
    }
    const subtotal = round(
      COST_CATEGORIES.filter((category) => category !== "miscellaneous").reduce(
        (sum, category) => sum + categories[category],
        0,
      ),
      2,
    );
    categories.miscellaneous = round((subtotal * pricing.miscPercent) / 100, 2);
    const total = round(subtotal + categories.miscellaneous, 2);

    return {
      roomId: room.id,
      roomName: room.name,
      areaSqm: round(areaSqm, 3),
      perimeterM: round(perimeterM, 3),
      wallAreaSqm: round(wallAreaSqm, 3),
      itemCount,
      categories,
      subtotal,
      total,
      budget: budgetStatus(budget?.roomBudgets?.[room.id], total),
    };
  });

  const floorCategories = emptyCategories();
  for (const roomEstimate of roomEstimates) {
    for (const category of COST_CATEGORIES) {
      floorCategories[category] += roomEstimate.categories[category];
    }
  }
  for (const category of COST_CATEGORIES) floorCategories[category] = round(floorCategories[category], 2);
  const subtotal = round(
    COST_CATEGORIES.filter((category) => category !== "miscellaneous").reduce(
      (sum, category) => sum + floorCategories[category],
      0,
    ),
    2,
  );
  const total = round(
    roomEstimates.reduce((sum, item) => sum + item.total, 0),
    2,
  );

  // Budget-friendly alternatives: only suggestions, never applied automatically.
  const alternatives = [];
  const note = "Alternatives may differ in quality, durability, capacity and appearance. Nothing is replaced unless you apply it.";

  for (const { room, areaSqm } of roomGeometries) {
    const currentFloor = materialsById.get(room.flooringMaterialId);
    if (currentFloor) {
      const cheaperFlooring = pricing.materials
        .filter((material) => material.category === "flooring" && material.rate < currentFloor.rate)
        .sort((a, b) => a.rate - b.rate)[0];
      if (cheaperFlooring) {
        alternatives.push({
          id: `flooring:${room.id}:${cheaperFlooring.id}`,
          kind: "flooring",
          roomId: room.id,
          roomName: room.name,
          currentLabel: currentFloor.name,
          currentRate: currentFloor.rate,
          alternativeLabel: cheaperFlooring.name,
          alternativeId: cheaperFlooring.id,
          unit: "sqm",
          estimatedSavings: round(areaSqm * (currentFloor.rate - cheaperFlooring.rate), 2),
          note,
        });
      }
    }

    const seenKeys = new Set();
    for (const item of room.items) {
      if (item.kind !== "builtin") continue;
      const replacementType = ALTERNATIVE_TYPES[item.type];
      if (!replacementType || !Object.hasOwn(FURNITURE_CATALOG, replacementType)) continue;
      const replacementCatalog = FURNITURE_CATALOG[replacementType];
      if (replacementCatalog.kind !== "furniture") continue;
      const currentRate = rateFor(pricing, item.type);
      const alternativeRate = rateFor(pricing, replacementType);
      if (!(alternativeRate < currentRate)) continue;
      const key = `${room.id}:${item.type}:${replacementType}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      alternatives.push({
        id: `item:${room.id}:${item.type}:${replacementType}`,
        kind: "item",
        roomId: room.id,
        roomName: room.name,
        itemId: item.id,
        currentLabel: FURNITURE_CATALOG[item.type].name,
        currentRate,
        alternativeLabel: replacementCatalog.name,
        replacementType,
        estimatedSavings: round(currentRate - alternativeRate, 2),
        note,
      });
    }
  }
  alternatives.sort((a, b) => b.estimatedSavings - a.estimatedSavings);

  const totalBudget = budget?.total ?? 0;
  const roomBudgetTotal = Object.values(budget?.roomBudgets ?? {}).reduce(
    (sum, amount) => sum + (Number.isFinite(amount) ? amount : 0),
    0,
  );

  return {
    currency,
    totalAreaSqm: round(totalAreaSqm, 3),
    categories: floorCategories,
    subtotal,
    total,
    roomEstimates,
    budget: {
      ...budgetStatus(totalBudget, total),
      roomBudgetTotal: round(roomBudgetTotal, 2),
    },
    alternatives: alternatives.slice(0, 16),
    assumptions: {
      wallHeightM: 2.7,
      wallAreaFormula: "room perimeter x 2.7 m (openings not deducted)",
      laborMode: pricing.laborMode,
      miscellaneousPercent: pricing.miscPercent,
      currency,
      note: "All rates are illustrative planning defaults or your own entries. They are not live vendor quotations.",
    },
  };
}

export function serializeFloorPlanForClient(plan, existingModelIds = null) {
  const source = typeof plan.toObject === "function" ? plan.toObject() : plan;
  const estimate = computeFloorEstimate({
    rooms: source.rooms ?? [],
    connections: source.connections ?? [],
    pricing: source.pricing,
    budget: source.budget,
    unit: source.unit,
  });
  return {
    id: String(source._id ?? source.id),
    revision: source.revision ?? 0,
    name: source.name,
    unit: source.unit,
    width: source.width,
    length: source.length,
    rooms: (source.rooms ?? []).map((room) => ({
      id: room.id,
      name: room.name,
      type: room.type,
      x: room.x,
      y: room.y,
      width: round(polygonBounds(room.polygon).width),
      length: round(polygonBounds(room.polygon).length),
      area: round(polygonArea(room.polygon)),
      polygon: room.polygon.map((point) => ({ x: point.x, y: point.y })),
      flooringMaterialId: room.flooringMaterialId,
      wallMaterialId: room.wallMaterialId,
      ceilingMaterialId: room.ceilingMaterialId,
      items: (room.items ?? []).map((item) => {
        if (item.kind === "custom") {
          return {
            id: item.id,
            kind: "custom",
            modelId: item.modelId,
            x: item.x,
            y: item.y,
            width: item.width,
            height: item.height,
            rotation: item.rotation,
            ...(item.label ? { label: item.label } : {}),
            ...(item.hidden ? { hidden: true } : {}),
            ...(item.locked ? { locked: true } : {}),
            modelAvailable: existingModelIds ? existingModelIds.has(String(item.modelId)) : true,
          };
        }
        return {
          id: item.id,
          kind: "builtin",
          type: item.type,
          x: item.x,
          y: item.y,
          width: item.width,
          height: item.height,
          rotation: item.rotation,
          ...(item.label ? { label: item.label } : {}),
          ...(item.hidden ? { hidden: true } : {}),
          ...(item.locked ? { locked: true } : {}),
          properties: { finish: item.properties?.finish ?? "linen" },
        };
      }),
    })),
    connections: (source.connections ?? []).map((connection) => ({
      id: connection.id,
      type: connection.type,
      fromRoomId: connection.fromRoomId,
      toRoomId: connection.toRoomId ?? null,
      x: connection.x,
      y: connection.y,
      width: connection.width,
    })),
    pricing: {
      ...source.pricing,
      connectionRates: { ...source.pricing.connectionRates },
      materials: source.pricing.materials.map((material) => ({ ...material })),
      unitRates: { ...(source.pricing.unitRates ?? {}) },
    },
    budget: {
      total: source.budget?.total ?? 0,
      roomBudgets: { ...(source.budget?.roomBudgets ?? {}) },
    },
    sharedWalls: computeSharedWalls(source.rooms ?? []),
    estimate,
    createdAt: source.createdAt,
    updatedAt: source.updatedAt,
  };
}

export function summarizeFloorPlan(plan) {
  const source = typeof plan.toObject === "function" ? plan.toObject() : plan;
  const rooms = source.rooms ?? [];
  const areaUnitSq = rooms.reduce((sum, room) => sum + polygonArea(room.polygon), 0);
  const estimate = computeFloorEstimate({
    rooms,
    connections: source.connections ?? [],
    pricing: source.pricing,
    budget: source.budget,
    unit: source.unit,
  });
  return {
    id: String(source._id ?? source.id),
    revision: source.revision ?? 0,
    name: source.name,
    unit: source.unit,
    width: source.width,
    length: source.length,
    roomCount: rooms.length,
    roomNames: rooms.slice(0, 4).map((room) => room.name),
    connectionCount: (source.connections ?? []).length,
    itemCount: rooms.reduce((sum, room) => sum + (room.items?.length ?? 0), 0),
    totalArea: round(areaUnitSq),
    totalAreaSqm: estimate.totalAreaSqm,
    currency: estimate.currency,
    estimatedTotal: estimate.total,
    budgetTotal: source.budget?.total ?? 0,
    createdAt: source.createdAt,
    updatedAt: source.updatedAt,
  };
}
