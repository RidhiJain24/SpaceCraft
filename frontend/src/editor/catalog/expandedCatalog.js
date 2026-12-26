// Extended built-in furniture catalogue. Every entry carries the same stable
// identity and footprint metadata as the original 51 pieces, plus style,
// tags, material and finish options and an illustrative planning price.
// `family` selects the paired 2D top-view renderer and 3D procedural model;
// `traits` drives the geometry details in both views so the catalogue never
// relies on recolouring or generic placeholder boxes.

export const ASSET_STYLES = [
  "Modern",
  "Contemporary",
  "Scandinavian",
  "Minimalist",
  "Luxury",
  "Industrial",
];

const ALL_FINISHES = ["linen", "clay", "olive", "walnut", "oak", "charcoal", "brass"];
const FINISH_SETS = {
  fabric: ["linen", "clay", "olive", "charcoal"],
  wood: ["oak", "walnut", "charcoal", "linen"],
  metal: ["charcoal", "brass", "oak", "walnut"],
  ceramic: ["linen", "oak", "walnut", "brass"],
  textile: ["linen", "clay", "olive", "charcoal", "walnut"],
};

const FAMILY_META = {
  sofa: {
    label: "sofa",
    tags: ["seating", "upholstered"],
    finishLabel: "Upholstery",
    materials: ["Woven upholstery", "Kiln-dried hardwood frame", "High-resilience foam"],
    finishes: FINISH_SETS.fabric,
  },
  armchair: {
    label: "armchair",
    tags: ["seating", "upholstered"],
    finishLabel: "Upholstery",
    materials: ["Woven upholstery", "Hardwood frame", "Webbed seat support"],
    finishes: FINISH_SETS.fabric,
  },
  coffeeTable: {
    label: "coffee table",
    tags: ["tables", "living"],
    finishLabel: "Finish",
    materials: ["Solid timber or stone top", "Powder-coated steel frame"],
    finishes: FINISH_SETS.wood,
  },
  mediaUnit: {
    label: "media unit",
    tags: ["storage", "media"],
    finishLabel: "Finish",
    materials: ["Timber veneer carcass", "Fluted timber / steel detailing"],
    finishes: FINISH_SETS.wood,
  },
  shelving: {
    label: "shelving unit",
    tags: ["storage", "display"],
    finishLabel: "Finish",
    materials: ["Solid timber shelves", "Powder-coated steel frame", "Tempered glass"],
    finishes: FINISH_SETS.wood,
  },
  sideTable: {
    label: "side table",
    tags: ["tables", "accent"],
    finishLabel: "Finish",
    materials: ["Solid timber top", "Powder-coated steel frame"],
    finishes: FINISH_SETS.wood,
  },
  bed: {
    label: "bed",
    tags: ["sleeping", "bedroom"],
    finishLabel: "Bedding",
    materials: ["Solid timber or upholstered frame", "Pocket-sprung mattress", "Woven bedding"],
    finishes: FINISH_SETS.fabric,
  },
  wardrobe: {
    label: "wardrobe",
    tags: ["storage", "clothes"],
    finishLabel: "Finish",
    materials: ["Timber carcass", "Aluminium sliding track", "Mirror glass"],
    finishes: FINISH_SETS.wood,
  },
  nightstand: {
    label: "nightstand",
    tags: ["bedside", "storage"],
    finishLabel: "Finish",
    materials: ["Timber carcass", "Soft-close drawer runners", "Brass hardware"],
    finishes: FINISH_SETS.wood,
  },
  dresser: {
    label: "dresser",
    tags: ["storage", "drawers"],
    finishLabel: "Finish",
    materials: ["Timber carcass", "Dovetailed drawers", "Brass hardware"],
    finishes: FINISH_SETS.wood,
  },
  diningTable: {
    label: "dining table",
    tags: ["tables", "dining"],
    finishLabel: "Finish",
    materials: ["Solid timber or stone top", "Steel or timber base"],
    finishes: FINISH_SETS.wood,
  },
  diningChair: {
    label: "dining chair",
    tags: ["seating", "dining"],
    finishLabel: "Seat",
    materials: ["Solid timber frame", "Woven cord or upholstered seat"],
    finishes: FINISH_SETS.fabric,
  },
  bench: {
    label: "bench",
    tags: ["seating", "dining"],
    finishLabel: "Finish",
    materials: ["Solid timber frame", "Upholstered cushion", "Soft-close storage lid"],
    finishes: FINISH_SETS.fabric,
  },
  stool: {
    label: "stool",
    tags: ["seating", "counter"],
    finishLabel: "Seat",
    materials: ["Moulded seat", "Powder-coated steel or timber base"],
    finishes: FINISH_SETS.fabric,
  },
  kitchenRun: {
    label: "kitchen cabinet",
    tags: ["kitchen", "cabinetry"],
    finishLabel: "Cabinet finish",
    materials: ["Moisture-resistant carcass", "Solid timber or stone counter", "Soft-close hinges"],
    finishes: FINISH_SETS.wood,
  },
  kitchenIsland: {
    label: "kitchen island",
    tags: ["kitchen", "island"],
    finishLabel: "Cabinet finish",
    materials: ["Painted timber carcass", "Butcher-block or stone top", "Brass hardware"],
    finishes: FINISH_SETS.wood,
  },
  appliance: {
    label: "appliance",
    tags: ["kitchen", "appliance"],
    finishLabel: "Appliance finish",
    materials: ["Powder-coated steel", "Tempered glass", "Brushed metal trim"],
    finishes: FINISH_SETS.metal,
  },
  bathFixture: {
    label: "bathroom fixture",
    tags: ["bathroom", "fixture"],
    finishLabel: "Finish",
    materials: ["Glazed ceramic or acrylic", "Solid-surface stone", "Brushed brass fittings"],
    finishes: FINISH_SETS.ceramic,
  },
  desk: {
    label: "desk",
    tags: ["workspace", "table"],
    finishLabel: "Finish",
    materials: ["Solid timber top", "Powder-coated steel legs", "Integrated cable tray"],
    finishes: FINISH_SETS.wood,
  },
  officeChair: {
    label: "office chair",
    tags: ["seating", "workspace"],
    finishLabel: "Upholstery",
    materials: ["Breathable mesh or woven upholstery", "Nylon five-star base", "Gas-lift column"],
    finishes: FINISH_SETS.fabric,
  },
  filingStorage: {
    label: "office storage",
    tags: ["storage", "workspace"],
    finishLabel: "Finish",
    materials: ["Powder-coated steel", "Timber veneer", "Locking drawer runners"],
    finishes: FINISH_SETS.metal,
  },
  hallStorage: {
    label: "hall storage",
    tags: ["storage", "entryway"],
    finishLabel: "Finish",
    materials: ["Solid timber frame", "Powder-coated steel hooks", "Upholstered seat pad"],
    finishes: FINISH_SETS.wood,
  },
  lighting: {
    label: "light",
    tags: ["lighting", "decor"],
    finishLabel: "Shade",
    materials: ["Steel or solid brass", "Linen or glass shade", "Warm LED diffuser"],
    finishes: FINISH_SETS.metal,
  },
  rug: {
    label: "rug",
    tags: ["textile", "rug"],
    finishLabel: "Textile",
    materials: ["Hand-woven wool", "Cotton warp", "Natural jute"],
    finishes: FINISH_SETS.textile,
    renderLayer: 0,
  },
  decor: {
    label: "decor piece",
    tags: ["decor", "accent"],
    finishLabel: "Finish",
    materials: ["Natural foliage", "Ceramic or glass vessel", "Solid timber or metal frame"],
    finishes: FINISH_SETS.ceramic,
  },
};

function unique(values) {
  return [...new Set(values.filter((value) => value !== undefined && value !== null && value !== ""))];
}

function makeAsset(entry) {
  const {
    id,
    name,
    category,
    family,
    style,
    width,
    height,
    vertical,
    finish,
    price,
    traits = {},
    finishLabel,
    description,
    keywords = [],
    tags = [],
    materials,
    finishes,
    renderLayer,
    rotation = 0,
  } = entry;
  const meta = FAMILY_META[family];
  if (!meta) throw new Error(`Unknown expanded furniture family: ${family}`);
  const traitWords = Object.values(traits)
    .filter((value) => typeof value === "string")
    .slice(0, 3)
    .join(", ");
  const generatedDescription = `${style} ${meta.label}${traitWords ? ` with ${traitWords} detailing` : ""}.`;
  const resolvedFinishLabel = finishLabel ?? meta.finishLabel;
  const resolvedMaterials = materials ?? meta.materials;
  const suggestedFinishes = unique([finish, ...(finishes ?? meta.finishes)]);
  return {
    id,
    name,
    category,
    kind: "furniture",
    source: "builtin",
    renderLayer: renderLayer ?? meta.renderLayer ?? 2,
    defaultWidth: width,
    defaultHeight: height,
    defaultRotation: rotation,
    defaultFinish: finish,
    finishLabel: resolvedFinishLabel,
    description: description ?? generatedDescription,
    keywords: unique([
      name.toLowerCase(),
      style.toLowerCase(),
      meta.label,
      ...(keywords ?? []),
      ...Object.keys(traits),
      ...Object.values(traits).map((value) => String(value).toLowerCase()),
    ]),
    style,
    tags: unique([style.toLowerCase(), category, family, ...meta.tags, ...tags]),
    price,
    materials: resolvedMaterials,
    finishOptions: suggestedFinishes,
    family,
    traits,
    verticalHeight: vertical,
  };
}

function addFamily(family, rows) {
  rows.forEach(([id, name, category, style, width, height, vertical, finish, price, traits, extra]) => {
    EXPANDED_FURNITURE.push(
      makeAsset({
        id,
        name,
        category,
        family,
        style,
        width,
        height,
        vertical,
        finish,
        price,
        traits,
        ...(extra ?? {}),
      }),
    );
  });
}

export const EXPANDED_FURNITURE = [];

// ---------------------------------------------------------------------------
// Living room (26)
// ---------------------------------------------------------------------------
addFamily("sofa", [
  ["sofa-scandi", "Scandinavian Sofa", "living", "Scandinavian", 2.05, 0.86, 0.84, "linen", 46000, { seats: 3, arms: "tapered", legs: "splayed", back: "loose", base: "rail", cushions: 2 }],
  ["sofa-modern-low", "Modern Low Sofa", "living", "Modern", 2.2, 0.92, 0.78, "charcoal", 58000, { seats: 3, arms: "track", legs: "plinth", back: "low", base: "plinth", cushions: 2 }],
  ["sofa-luxury-velvet", "Luxury Velvet Sofa", "living", "Luxury", 2.35, 0.95, 0.88, "clay", 82000, { seats: 3, arms: "rolled", legs: "turned", back: "tufted", base: "skirt", cushions: 3 }, { materials: ["Cotton velvet", "Kiln-dried hardwood frame", "Feather-wrapped cushions"] }],
  ["sofa-industrial", "Industrial Loft Sofa", "living", "Industrial", 2.25, 0.9, 0.85, "olive", 54000, { seats: 3, arms: "pipe", legs: "metal", back: "channel", base: "exposed", cushions: 2 }],
  ["sofa-minimal", "Minimalist Slipcover Sofa", "living", "Minimalist", 2.0, 0.88, 0.8, "linen", 42000, { seats: 3, arms: "slip", legs: "hidden", back: "slip", base: "slipcover", cushions: 2 }],
  ["sofa-curved-contemporary", "Contemporary Curve Sofa", "living", "Contemporary", 2.3, 0.95, 0.82, "olive", 71000, { seats: 3, arms: "curved", legs: "plinth", back: "curved", base: "curved", cushions: 2 }],
]);

addFamily("armchair", [
  ["armchair-wing", "Wingback Armchair", "living", "Luxury", 0.86, 0.88, 1.04, "clay", 32000, { back: "wing", arms: "rolled", legs: "turned", cushion: true, shape: "square" }],
  ["armchair-scandi", "Scandinavian Lounge Chair", "living", "Scandinavian", 0.78, 0.82, 0.82, "oak", 26000, { back: "shell", arms: "open", legs: "splayed", cushion: true, shape: "round" }],
  ["armchair-modern-swivel", "Modern Swivel Armchair", "living", "Modern", 0.82, 0.82, 0.8, "charcoal", 31000, { back: "barrel", arms: "wrap", legs: "pedestal", cushion: true, shape: "round" }],
  ["armchair-industrial", "Industrial Canvas Chair", "living", "Industrial", 0.76, 0.82, 0.86, "olive", 22000, { back: "slat", arms: "metal", legs: "frame", cushion: true, shape: "square" }],
  ["armchair-minimal", "Minimalist Sling Chair", "living", "Minimalist", 0.72, 0.8, 0.78, "linen", 18000, { back: "sling", arms: "none", legs: "sled", cushion: false, shape: "square" }],
  ["armchair-contemporary", "Contemporary Club Chair", "living", "Contemporary", 0.9, 0.88, 0.8, "linen", 34000, { back: "channel", arms: "track", legs: "plinth", cushion: true, shape: "square" }],
]);

addFamily("coffeeTable", [
  ["coffee-table-round-oak", "Round Oak Coffee Table", "living", "Scandinavian", 0.9, 0.9, 0.4, "oak", 14000, { shape: "round", base: "trestle", shelf: false, top: "plank" }],
  ["coffee-table-marble", "Marble Luxe Coffee Table", "living", "Luxury", 1.2, 0.65, 0.42, "brass", 32000, { shape: "rect", base: "plinth", shelf: false, top: "marble" }],
  ["coffee-table-nesting", "Nesting Coffee Tables", "living", "Contemporary", 1.0, 0.7, 0.44, "walnut", 21000, { shape: "nest", base: "hairpin", shelf: true, top: "glass" }],
  ["coffee-table-industrial", "Industrial Cart Coffee Table", "living", "Industrial", 1.1, 0.6, 0.45, "charcoal", 19000, { shape: "rect", base: "casters", shelf: true, top: "reclaimed" }],
]);

addFamily("mediaUnit", [
  ["media-console-scandi", "Scandinavian Media Unit", "living", "Scandinavian", 1.65, 0.42, 0.52, "oak", 24000, { doors: 2, openShelf: true, legs: "splayed", slats: false }],
  ["media-console-fluted", "Fluted Walnut Media Console", "living", "Luxury", 1.8, 0.45, 0.56, "walnut", 38000, { doors: 3, openShelf: false, legs: "plinth", slats: true }],
  ["tv-wall-unit", "Modular Wall TV Unit", "living", "Modern", 2.4, 0.42, 1.9, "charcoal", 56000, { doors: 2, openShelf: true, legs: "wall", slats: false }],
  ["media-console-industrial", "Industrial Steel Media Console", "living", "Industrial", 1.5, 0.4, 0.5, "charcoal", 28000, { doors: 2, openShelf: true, legs: "frame", slats: false }],
]);

addFamily("shelving", [
  ["bookcase-ladder", "Ladder Bookshelf", "living", "Scandinavian", 0.7, 0.36, 1.75, "oak", 15000, { shelves: 4, style: "ladder", back: false, doors: 0 }],
  ["bookcase-arch", "Arched Display Cabinet", "living", "Luxury", 1.0, 0.38, 2.0, "walnut", 42000, { shelves: 4, style: "arch", back: true, doors: 0 }],
  ["wall-shelf-floating", "Floating Wall Shelf", "living", "Minimalist", 1.0, 0.24, 0.32, "oak", 4500, { shelves: 1, style: "floating", back: false, doors: 0 }],
  ["bookcase-cube", "Cube Storage Shelf", "living", "Modern", 1.2, 0.38, 1.2, "oak", 18000, { shelves: 3, style: "cube", back: false, doors: 0 }],
]);

addFamily("sideTable", [
  ["side-table-c", "C-Shaped Side Table", "living", "Contemporary", 0.42, 0.36, 0.56, "walnut", 8500, { shape: "c", base: "cantilever", tier: 1 }],
  ["side-table-drum", "Drum Side Table", "living", "Luxury", 0.5, 0.5, 0.52, "brass", 14000, { shape: "round", base: "drum", tier: 1 }],
]);

// ---------------------------------------------------------------------------
// Bedroom (22)
// ---------------------------------------------------------------------------
addFamily("bed", [
  ["bed-platform-oak", "Scandinavian Platform Bed", "bedroom", "Scandinavian", 1.65, 2.1, 0.5, "oak", 46000, { headboard: "slat", storage: false, canopy: false, mattress: "firm", pillows: 2, frame: "platform" }],
  ["bed-upholstered", "Upholstered Panel Bed", "bedroom", "Contemporary", 1.65, 2.15, 0.62, "linen", 56000, { headboard: "channel", storage: false, canopy: false, mattress: "plush", pillows: 2, frame: "panel" }],
  ["bed-canopy", "Canopy Four-Poster Bed", "bedroom", "Luxury", 1.95, 2.2, 2.15, "walnut", 96000, { headboard: "panel", storage: false, canopy: true, mattress: "plush", pillows: 4, frame: "post" }],
  ["bed-storage", "Storage Drawer Bed", "bedroom", "Modern", 1.65, 2.15, 0.55, "oak", 62000, { headboard: "low", storage: true, canopy: false, mattress: "firm", pillows: 2, frame: "drawer" }],
  ["bed-daybed", "Daybed with Bolster", "bedroom", "Minimalist", 1.0, 2.0, 0.72, "linen", 36000, { headboard: "low", storage: false, canopy: false, mattress: "single", pillows: 2, frame: "daybed" }],
  ["bed-sleigh", "Sleigh Bed", "bedroom", "Industrial", 1.6, 2.15, 0.6, "walnut", 58000, { headboard: "sleigh", storage: false, canopy: false, mattress: "firm", pillows: 2, frame: "sleigh" }],
  ["bed-bunk", "Compact Bunk Bed", "bedroom", "Modern", 1.0, 2.05, 1.75, "oak", 52000, { headboard: "panel", storage: true, canopy: false, mattress: "single", pillows: 2, frame: "bunk" }],
]);

addFamily("wardrobe", [
  ["wardrobe-sliding-modern", "Modern Sliding Wardrobe", "bedroom", "Modern", 1.8, 0.62, 2.2, "charcoal", 68000, { doors: 3, style: "sliding", mirror: false, open: false }],
  ["wardrobe-scandi", "Scandinavian Wardrobe", "bedroom", "Scandinavian", 1.4, 0.58, 2.0, "oak", 44000, { doors: 2, style: "hinged", mirror: false, open: false }],
  ["wardrobe-armoire", "Luxury Armoire", "bedroom", "Luxury", 1.3, 0.6, 2.25, "walnut", 78000, { doors: 2, style: "armoire", mirror: true, open: false }],
  ["wardrobe-open", "Open Clothing Rack", "bedroom", "Minimalist", 1.2, 0.5, 1.8, "oak", 28000, { doors: 0, style: "open", mirror: false, open: true }],
  ["wardrobe-corner", "Corner Wardrobe", "bedroom", "Contemporary", 1.5, 1.5, 2.2, "linen", 82000, { doors: 4, style: "corner", mirror: false, open: false }],
  ["wardrobe-industrial", "Industrial Steel Locker", "bedroom", "Industrial", 0.9, 0.5, 2.0, "charcoal", 38000, { doors: 2, style: "locker", mirror: false, open: false }],
]);

addFamily("nightstand", [
  ["nightstand-scandi", "Scandinavian Nightstand", "bedroom", "Scandinavian", 0.46, 0.4, 0.56, "oak", 8500, { drawers: 1, shelf: true, style: "legs" }],
  ["nightstand-floating", "Floating Nightstand", "bedroom", "Minimalist", 0.45, 0.34, 0.3, "walnut", 9500, { drawers: 1, shelf: false, style: "float" }],
  ["nightstand-round", "Round Pedestal Nightstand", "bedroom", "Contemporary", 0.42, 0.42, 0.55, "walnut", 11000, { drawers: 1, shelf: true, style: "round" }],
  ["nightstand-luxury", "Luxe Mirror Nightstand", "bedroom", "Luxury", 0.55, 0.42, 0.6, "brass", 19000, { drawers: 2, shelf: false, style: "glam" }],
]);

addFamily("dresser", [
  ["dresser-scandi", "Scandinavian Six-Drawer Dresser", "bedroom", "Scandinavian", 1.5, 0.48, 0.82, "oak", 32000, { rows: 2, cols: 3, mirror: false, style: "legs" }],
  ["dresser-tall", "Tall Chest Dresser", "bedroom", "Modern", 0.95, 0.48, 1.15, "walnut", 28000, { rows: 5, cols: 1, mirror: false, style: "tall" }],
  ["dresser-mirror", "Dresser with Mirror", "bedroom", "Luxury", 1.4, 0.5, 1.85, "oak", 48000, { rows: 2, cols: 3, mirror: true, style: "vanity" }],
  ["dresser-low", "Low Wide Dresser", "bedroom", "Contemporary", 1.7, 0.5, 0.75, "linen", 36000, { rows: 2, cols: 4, mirror: false, style: "low" }],
  ["dresser-industrial", "Industrial Steel Dresser", "bedroom", "Industrial", 1.1, 0.46, 0.9, "charcoal", 30000, { rows: 4, cols: 1, mirror: false, style: "locker" }],
]);

// ---------------------------------------------------------------------------
// Dining (24)
// ---------------------------------------------------------------------------
addFamily("diningTable", [
  ["dining-table-oval", "Oval Dining Table", "dining", "Contemporary", 2.0, 1.0, 0.76, "walnut", 48000, { shape: "oval", base: "pedestal", extend: false, seats: 6, top: "wood" }],
  ["dining-table-trestle", "Trestle Dining Table", "dining", "Industrial", 2.2, 0.95, 0.77, "oak", 42000, { shape: "rect", base: "trestle", extend: false, seats: 8, top: "reclaimed" }],
  ["dining-table-extending", "Extending Dining Table", "dining", "Modern", 1.8, 0.9, 0.76, "oak", 52000, { shape: "rect", base: "legs", extend: true, seats: 6, top: "wood" }],
  ["dining-table-scandi-round", "Scandinavian Round Table", "dining", "Scandinavian", 1.1, 1.1, 0.74, "oak", 28000, { shape: "round", base: "pedestal", extend: false, seats: 4, top: "wood" }],
  ["dining-table-marble", "Marble Dining Table", "dining", "Luxury", 2.1, 1.0, 0.76, "brass", 88000, { shape: "oval", base: "tulip", extend: false, seats: 8, top: "marble" }, { materials: ["Honed marble top", "Cast steel tulip base", "Brushed brass trim"] }],
  ["dining-table-glass", "Glass Dining Table", "dining", "Minimalist", 1.6, 0.9, 0.74, "charcoal", 38000, { shape: "rect", base: "frame", extend: false, seats: 6, top: "glass" }],
  ["dining-table-bistro", "Bistro Table", "dining", "Industrial", 0.8, 0.8, 0.74, "charcoal", 16000, { shape: "round", base: "cast-iron", extend: false, seats: 2, top: "metal" }],
  ["dining-table-square", "Square Dining Table", "dining", "Contemporary", 1.2, 1.2, 0.76, "walnut", 34000, { shape: "square", base: "pedestal", extend: false, seats: 4, top: "wood" }],
]);

addFamily("diningChair", [
  ["dining-chair-wishbone", "Wishbone Dining Chair", "dining", "Scandinavian", 0.52, 0.5, 0.84, "oak", 12000, { back: "wishbone", legs: "splayed", arm: false, seat: "woven", cushion: true }],
  ["dining-chair-upholstered", "Upholstered Dining Chair", "dining", "Luxury", 0.5, 0.54, 0.9, "clay", 14000, { back: "shield", legs: "turned", arm: false, seat: "fabric", cushion: true }],
  ["dining-chair-industrial", "Industrial Metal Chair", "dining", "Industrial", 0.48, 0.52, 0.86, "charcoal", 7500, { back: "slat", legs: "metal", arm: false, seat: "metal", cushion: false }],
  ["dining-chair-cantilever", "Cantilever Dining Chair", "dining", "Modern", 0.5, 0.54, 0.82, "charcoal", 13000, { back: "shell", legs: "cantilever", arm: false, seat: "fabric", cushion: true }],
  ["dining-chair-ladder", "Ladder-Back Chair", "dining", "Contemporary", 0.46, 0.5, 0.92, "walnut", 10500, { back: "ladder", legs: "straight", arm: false, seat: "fabric", cushion: true }],
  ["dining-chair-arm", "Carver Dining Chair", "dining", "Luxury", 0.56, 0.56, 0.88, "linen", 16500, { back: "channel", legs: "turned", arm: true, seat: "fabric", cushion: true }],
  ["dining-chair-minimal", "Minimalist Dining Chair", "dining", "Minimalist", 0.46, 0.5, 0.8, "oak", 8000, { back: "slat", legs: "splayed", arm: false, seat: "wood", cushion: false }],
  ["dining-chair-cane", "Cane Back Dining Chair", "dining", "Scandinavian", 0.48, 0.52, 0.86, "walnut", 11000, { back: "cane", legs: "straight", arm: false, seat: "cane", cushion: true }],
]);

addFamily("bench", [
  ["bench-upholstered", "Upholstered Dining Bench", "dining", "Contemporary", 1.4, 0.42, 0.48, "clay", 16000, { style: "upholstered", legs: "turned", back: false, storage: false }],
  ["bench-storage", "Storage Dining Bench", "dining", "Scandinavian", 1.35, 0.42, 0.46, "oak", 18000, { style: "storage", legs: "splayed", back: false, storage: true }],
  ["bench-trestle", "Trestle Dining Bench", "dining", "Industrial", 1.5, 0.38, 0.45, "walnut", 14000, { style: "trestle", legs: "frame", back: false, storage: false }],
  ["bench-curved", "Curved Back Bench", "dining", "Luxury", 1.2, 0.46, 0.78, "linen", 26000, { style: "curved", legs: "turned", back: true, storage: false }],
]);

addFamily("stool", [
  ["stool-counter-swivel", "Swivel Counter Stool", "dining", "Modern", 0.42, 0.42, 0.82, "charcoal", 12000, { seat: "round", back: "low", base: "pedestal", footrest: true }],
  ["stool-boucle", "Bouclé Bar Stool", "dining", "Luxury", 0.44, 0.44, 1.0, "linen", 18000, { seat: "round", back: "wrap", base: "pedestal", footrest: true }],
  ["stool-industrial", "Industrial Bar Stool", "dining", "Industrial", 0.4, 0.4, 0.98, "walnut", 9000, { seat: "square", back: "none", base: "frame", footrest: true }],
  ["stool-stackable", "Stackable Dining Stool", "dining", "Scandinavian", 0.38, 0.38, 0.45, "oak", 5500, { seat: "round", back: "none", base: "splayed", footrest: false }],
]);

// ---------------------------------------------------------------------------
// Kitchen (19)
// ---------------------------------------------------------------------------
addFamily("kitchenRun", [
  ["kitchen-cabinet-scandi", "Scandinavian Base Cabinet", "kitchen", "Scandinavian", 1.2, 0.62, 0.9, "oak", 22000, { door: "shaker", layout: "base", sink: false, hob: false, open: false }],
  ["kitchen-cabinet-modern", "Handleless Base Cabinet", "kitchen", "Modern", 1.5, 0.62, 0.9, "charcoal", 28000, { door: "handleless", layout: "base", sink: false, hob: false, open: false }],
  ["kitchen-cabinet-industrial", "Industrial Base Cabinet", "kitchen", "Industrial", 1.2, 0.62, 0.9, "walnut", 26000, { door: "slat", layout: "base", sink: false, hob: false, open: false }],
  ["kitchen-cabinet-wall", "Wall Cabinet", "kitchen", "Minimalist", 0.9, 0.36, 0.72, "linen", 15000, { door: "flat", layout: "wall", sink: false, hob: false, open: false }],
  ["kitchen-cabinet-tall-oven", "Tall Oven Housing", "kitchen", "Contemporary", 0.6, 0.62, 2.1, "walnut", 46000, { door: "glass", layout: "tall", sink: false, hob: true, open: false }],
  ["kitchen-cabinet-sink-base", "Sink Base Cabinet", "kitchen", "Contemporary", 1.0, 0.62, 0.9, "oak", 26000, { door: "shaker", layout: "base", sink: true, hob: false, open: false }],
  ["kitchen-cabinet-corner", "Corner Base Cabinet", "kitchen", "Modern", 1.0, 1.0, 0.9, "charcoal", 34000, { door: "handleless", layout: "corner", sink: false, hob: false, open: false }],
  ["pantry-open-shelving", "Open Pantry Shelving", "kitchen", "Scandinavian", 0.9, 0.4, 1.9, "oak", 20000, { door: "open", layout: "tall", sink: false, hob: false, open: true }],
]);

addFamily("kitchenIsland", [
  ["kitchen-island-breakfast", "Breakfast Bar Island", "kitchen", "Contemporary", 2.0, 0.95, 0.94, "walnut", 52000, { top: "butcher", seating: true, shelves: 0, sink: false, style: "breakfast" }],
  ["kitchen-island-waterfall", "Waterfall Island", "kitchen", "Luxury", 1.8, 0.9, 0.94, "linen", 68000, { top: "stone", seating: false, shelves: 0, sink: true, style: "waterfall" }],
  ["kitchen-island-prep", "Butcher Block Prep Island", "kitchen", "Scandinavian", 1.4, 0.72, 0.9, "oak", 36000, { top: "butcher", seating: false, shelves: 2, sink: false, style: "prep" }],
  ["kitchen-island-cart", "Industrial Kitchen Cart", "kitchen", "Industrial", 1.0, 0.6, 0.88, "charcoal", 24000, { top: "metal", seating: false, shelves: 2, sink: false, style: "cart" }],
]);

addFamily("appliance", [
  ["fridge-french-door", "French-Door Fridge", "kitchen", "Modern", 0.9, 0.72, 1.85, "charcoal", 68000, { style: "french", oven: false, hood: false, count: 2 }],
  ["fridge-retro", "Retro Fridge", "kitchen", "Contemporary", 0.7, 0.68, 1.65, "olive", 52000, { style: "retro", oven: false, hood: false, count: 1 }],
  ["freezer-chest", "Chest Freezer", "kitchen", "Industrial", 1.1, 0.62, 0.86, "linen", 36000, { style: "chest", oven: false, hood: false, count: 1 }],
  ["oven-wall", "Wall Oven", "kitchen", "Luxury", 0.6, 0.58, 0.68, "charcoal", 48000, { style: "wall-oven", oven: true, hood: false, count: 1 }],
  ["microwave-counter", "Countertop Microwave", "kitchen", "Minimalist", 0.5, 0.4, 0.32, "oak", 12000, { style: "microwave", oven: true, hood: false, count: 1 }],
  ["extractor-hood", "Chimney Extractor Hood", "kitchen", "Modern", 0.9, 0.5, 0.72, "charcoal", 24000, { style: "hood", oven: false, hood: true, count: 1 }],
  ["wine-fridge", "Wine Cooler", "kitchen", "Luxury", 0.6, 0.6, 0.85, "charcoal", 44000, { style: "wine", oven: false, hood: false, count: 1 }],
]);

// ---------------------------------------------------------------------------
// Office / study (18)
// ---------------------------------------------------------------------------
addFamily("desk", [
  ["desk-writing-scandi", "Scandinavian Writing Desk", "office", "Scandinavian", 1.2, 0.6, 0.74, "oak", 24000, { style: "writing", drawers: 2, legs: "splayed", hutch: false, cable: false }],
  ["desk-executive", "Executive Desk", "office", "Luxury", 1.8, 0.85, 0.76, "walnut", 62000, { style: "executive", drawers: 4, legs: "pedestal", hutch: false, cable: true }],
  ["desk-standing", "Standing Desk", "office", "Modern", 1.4, 0.7, 1.12, "charcoal", 46000, { style: "standing", drawers: 0, legs: "t-frame", hutch: false, cable: true }],
  ["desk-secretary", "Secretary Desk", "office", "Contemporary", 1.1, 0.55, 1.35, "walnut", 38000, { style: "secretary", drawers: 3, legs: "cabriole", hutch: true, cable: false }],
  ["desk-minimal-wall", "Wall-Mounted Desk", "office", "Minimalist", 1.1, 0.45, 0.78, "oak", 16000, { style: "floating", drawers: 1, legs: "wall", hutch: false, cable: false }],
  ["desk-industrial", "Industrial Pipe Desk", "office", "Industrial", 1.5, 0.65, 0.76, "walnut", 30000, { style: "pipe", drawers: 2, legs: "pipe", hutch: false, cable: false }],
  ["desk-corner-compact", "Compact Corner Desk", "office", "Contemporary", 1.2, 1.0, 0.75, "oak", 32000, { style: "corner", drawers: 2, legs: "panel", hutch: false, cable: true }],
]);

addFamily("officeChair", [
  ["office-chair-executive", "Executive Office Chair", "office", "Luxury", 0.68, 0.68, 1.18, "charcoal", 34000, { style: "executive", back: "high", arms: true, base: "star", headrest: true }],
  ["office-chair-mesh", "Mesh Task Chair", "office", "Modern", 0.6, 0.6, 1.02, "charcoal", 18000, { style: "mesh", back: "mesh", arms: true, base: "star", headrest: false }],
  ["office-chair-scandi", "Scandinavian Swivel Chair", "office", "Scandinavian", 0.58, 0.58, 0.88, "linen", 22000, { style: "swivel", back: "shell", arms: true, base: "star", headrest: false }],
  ["office-chair-guest", "Cantilever Guest Chair", "office", "Contemporary", 0.54, 0.56, 0.86, "olive", 16000, { style: "guest", back: "ribbed", arms: true, base: "cantilever", headrest: false }],
  ["office-chair-stool", "Drafting Stool", "office", "Industrial", 0.48, 0.48, 0.88, "walnut", 15000, { style: "drafting", back: "low", arms: false, base: "star", headrest: false }],
]);

addFamily("filingStorage", [
  ["filing-side-pedestal", "Mobile Pedestal", "office", "Modern", 0.42, 0.52, 0.62, "charcoal", 14000, { drawers: 3, type: "pedestal", lock: true, wheels: true }],
  ["filing-lateral", "Lateral Filing Cabinet", "office", "Contemporary", 0.9, 0.5, 1.1, "charcoal", 24000, { drawers: 2, type: "lateral", lock: true, wheels: false }],
  ["office-bookcase", "Office Bookcase", "office", "Industrial", 0.9, 0.36, 1.9, "oak", 18000, { drawers: 0, type: "bookcase", lock: false, wheels: false }],
  ["credenza-office", "Office Credenza", "office", "Luxury", 1.6, 0.45, 0.74, "walnut", 34000, { drawers: 3, type: "credenza", lock: true, wheels: false }],
  ["locker-tall", "Steel Locker Cabinet", "office", "Industrial", 0.5, 0.48, 1.8, "charcoal", 16000, { drawers: 1, type: "locker", lock: true, wheels: false }],
  ["printer-stand", "Printer Stand", "office", "Minimalist", 0.55, 0.45, 0.68, "oak", 12000, { drawers: 1, type: "printer", lock: false, wheels: true }],
]);

// ---------------------------------------------------------------------------
// Bathroom (14)
// ---------------------------------------------------------------------------
addFamily("bathFixture", [
  ["bathtub-freestanding", "Freestanding Bathtub", "bathroom", "Luxury", 1.7, 0.8, 0.58, "linen", 88000, { fixture: "tub", style: "freestanding", panels: false, glass: false, basins: 0, drawers: 0, mirror: false, rungs: 0 }],
  ["bathtub-clawfoot", "Clawfoot Bathtub", "bathroom", "Contemporary", 1.65, 0.75, 0.62, "linen", 68000, { fixture: "tub", style: "clawfoot", panels: false, glass: false, basins: 0, drawers: 0, mirror: false, rungs: 0 }],
  ["bathtub-corner", "Corner Bathtub", "bathroom", "Modern", 1.4, 1.4, 0.56, "linen", 72000, { fixture: "tub", style: "corner", panels: true, glass: false, basins: 0, drawers: 0, mirror: false, rungs: 0 }],
  ["shower-walkin", "Walk-In Shower", "bathroom", "Modern", 1.0, 1.0, 2.05, "charcoal", 54000, { fixture: "shower", style: "walkin", panels: false, glass: true, basins: 0, drawers: 0, mirror: false, rungs: 0 }],
  ["shower-corner", "Corner Glass Shower", "bathroom", "Minimalist", 0.9, 0.9, 2.05, "linen", 42000, { fixture: "shower", style: "corner", panels: false, glass: true, basins: 0, drawers: 0, mirror: false, rungs: 0 }],
  ["shower-bath-screen", "Bath Shower Screen", "bathroom", "Contemporary", 1.6, 0.8, 2.05, "brass", 36000, { fixture: "shower", style: "screen", panels: true, glass: true, basins: 0, drawers: 0, mirror: false, rungs: 0 }],
  ["bathroom-vanity-double", "Double Vanity", "bathroom", "Luxury", 1.6, 0.56, 0.88, "walnut", 74000, { fixture: "vanity", style: "double", panels: true, glass: false, basins: 2, drawers: 4, mirror: true, rungs: 0 }],
  ["bathroom-vanity-floating", "Floating Vanity", "bathroom", "Modern", 0.9, 0.48, 0.56, "oak", 42000, { fixture: "vanity", style: "floating", panels: false, glass: false, basins: 1, drawers: 2, mirror: false, rungs: 0 }],
  ["bathroom-vanity-scandi", "Scandinavian Vanity", "bathroom", "Scandinavian", 0.8, 0.48, 0.84, "oak", 38000, { fixture: "vanity", style: "legs", panels: false, glass: false, basins: 1, drawers: 2, mirror: true, rungs: 0 }],
  ["toilet-wall-hung", "Wall-Hung Toilet", "bathroom", "Modern", 0.4, 0.56, 0.78, "linen", 28000, { fixture: "toilet", style: "wall", panels: false, glass: false, basins: 0, drawers: 0, mirror: false, rungs: 0 }],
  ["bidet", "Bidet", "bathroom", "Contemporary", 0.38, 0.55, 0.42, "linen", 18000, { fixture: "bidet", style: "modern", panels: false, glass: false, basins: 0, drawers: 0, mirror: false, rungs: 0 }],
  ["pedestal-sink-scandi", "Scandinavian Basin", "bathroom", "Scandinavian", 0.6, 0.45, 0.86, "linen", 18000, { fixture: "basin", style: "pedestal", panels: false, glass: false, basins: 1, drawers: 0, mirror: false, rungs: 0 }],
  ["bathroom-mirror-cabinet", "Mirror Cabinet", "bathroom", "Minimalist", 0.8, 0.2, 0.75, "oak", 22000, { fixture: "mirror", style: "cabinet", panels: false, glass: true, basins: 0, drawers: 0, mirror: true, rungs: 0 }],
  ["heated-towel-ladder", "Heated Towel Ladder", "bathroom", "Luxury", 0.5, 0.22, 1.2, "brass", 14000, { fixture: "radiator", style: "ladder", panels: false, glass: false, basins: 0, drawers: 0, mirror: false, rungs: 6 }],
]);

// ---------------------------------------------------------------------------
// Storage (16)
// ---------------------------------------------------------------------------
addFamily("hallStorage", [
  ["coat-rack", "Coat Stand", "storage", "Scandinavian", 0.45, 0.45, 1.75, "oak", 12000, { style: "coat-rack", hooks: 6, shelf: false, bench: false }],
  ["hall-tree", "Hall Tree", "storage", "Contemporary", 0.9, 0.4, 1.9, "walnut", 32000, { style: "hall-tree", hooks: 4, shelf: true, bench: true }],
  ["shoe-bench", "Shoe Storage Bench", "storage", "Minimalist", 1.0, 0.36, 0.52, "oak", 16000, { style: "shoe-bench", hooks: 0, shelf: true, bench: true }],
  ["console-table", "Entryway Console", "storage", "Luxury", 1.2, 0.36, 0.8, "walnut", 26000, { style: "console", hooks: 0, shelf: true, bench: false }],
  ["blanket-box", "Upholstered Storage Ottoman", "storage", "Contemporary", 1.1, 0.55, 0.46, "clay", 18000, { style: "ottoman", hooks: 0, shelf: false, bench: true }],
  ["trunk-coffee", "Vintage Storage Trunk", "storage", "Industrial", 0.95, 0.55, 0.5, "walnut", 16000, { style: "trunk", hooks: 0, shelf: false, bench: true }],
]);

addFamily("shelving", [
  ["bookshelf-wall", "Wall-Mounted Bookcase", "storage", "Minimalist", 0.8, 0.26, 1.4, "oak", 16000, { shelves: 4, style: "wall", back: true, doors: 0 }],
  ["bookshelf-room-divider", "Room Divider Shelf", "storage", "Contemporary", 1.4, 0.35, 1.7, "walnut", 30000, { shelves: 5, style: "divider", back: false, doors: 0 }],
  ["bookshelf-glass", "Glass Display Cabinet", "storage", "Luxury", 0.9, 0.4, 1.95, "brass", 52000, { shelves: 4, style: "glass", back: true, doors: 2 }],
  ["storage-cabinet-locker", "Locker Storage Cabinet", "storage", "Industrial", 0.8, 0.45, 1.85, "charcoal", 26000, { shelves: 3, style: "locker", back: true, doors: 2 }],
  ["storage-cabinet-sliding", "Sliding Door Cabinet", "storage", "Modern", 1.4, 0.5, 0.9, "oak", 34000, { shelves: 2, style: "sliding", back: true, doors: 2 }],
  ["storage-cabinet-scandi", "Scandinavian Cabinet", "storage", "Scandinavian", 0.9, 0.42, 1.1, "oak", 24000, { shelves: 3, style: "scandi", back: true, doors: 2 }],
  ["toy-storage", "Cube Toy Storage", "storage", "Scandinavian", 0.9, 0.36, 0.82, "oak", 15000, { shelves: 3, style: "cube", back: false, doors: 0 }],
  ["corner-shelf", "Corner Shelving Unit", "storage", "Modern", 0.6, 0.6, 1.6, "charcoal", 19000, { shelves: 4, style: "corner", back: false, doors: 0 }],
  ["pantry-tall-cupboard", "Tall Storage Cupboard", "storage", "Industrial", 0.8, 0.48, 2.0, "walnut", 36000, { shelves: 4, style: "cupboard", back: true, doors: 2 }],
]);

addFamily("filingStorage", [
  ["under-stair-drawers", "Under-Stair Drawer Unit", "storage", "Minimalist", 1.2, 0.55, 0.7, "oak", 26000, { drawers: 3, type: "drawers", lock: false, wheels: false }],
]);

// ---------------------------------------------------------------------------
// Decor & Lighting (21)
// ---------------------------------------------------------------------------
addFamily("lighting", [
  ["floor-lamp-arc", "Arc Floor Lamp", "lighting", "Luxury", 0.9, 0.9, 1.95, "brass", 22000, { kind: "floor", shade: "drum", base: "marble", style: "arc", arms: 1 }],
  ["floor-lamp-tripod", "Tripod Floor Lamp", "lighting", "Scandinavian", 0.5, 0.5, 1.6, "oak", 14000, { kind: "floor", shade: "cone", base: "tripod", style: "tripod", arms: 1 }],
  ["floor-lamp-reading", "Reading Floor Lamp", "lighting", "Modern", 0.42, 0.42, 1.5, "charcoal", 12000, { kind: "floor", shade: "task", base: "round", style: "task", arms: 1 }],
  ["table-lamp-ceramic", "Ceramic Table Lamp", "lighting", "Contemporary", 0.32, 0.32, 0.62, "linen", 8500, { kind: "table", shade: "empire", base: "ceramic", style: "classic", arms: 1 }],
  ["table-lamp-mushroom", "Mushroom Table Lamp", "lighting", "Modern", 0.34, 0.34, 0.42, "clay", 7500, { kind: "table", shade: "dome", base: "stem", style: "mushroom", arms: 1 }],
  ["pendant-globe", "Globe Pendant Light", "lighting", "Scandinavian", 0.32, 0.32, 1.85, "brass", 11000, { kind: "pendant", shade: "globe", base: "cord", style: "globe", arms: 1 }],
  ["pendant-linear", "Linear Pendant Light", "lighting", "Minimalist", 1.2, 0.22, 1.85, "charcoal", 24000, { kind: "pendant", shade: "linear", base: "bar", style: "linear", arms: 1 }],
  ["chandelier-tiered", "Tiered Chandelier", "lighting", "Luxury", 0.9, 0.9, 1.95, "brass", 68000, { kind: "ceiling", shade: "candelabra", base: "canopy", style: "tiered", arms: 8 }],
  ["wall-sconce", "Wall Sconce", "lighting", "Contemporary", 0.22, 0.3, 0.48, "brass", 6500, { kind: "sconce", shade: "cone", base: "plate", style: "updown", arms: 1 }],
  ["ceiling-flush", "Flush Ceiling Light", "lighting", "Industrial", 0.45, 0.45, 0.28, "charcoal", 9500, { kind: "ceiling", shade: "drum", base: "canopy", style: "flush", arms: 1 }],
]);

addFamily("rug", [
  ["rug-scandi-wool", "Scandinavian Wool Rug", "lighting", "Scandinavian", 2.2, 1.6, 0.02, "linen", 22000, { shape: "rect", pattern: "stripe", pile: "woven", fringe: true }, { finishLabel: "Textile", keywords: ["carpet", "mat"] }],
  ["rug-terracotta", "Terracotta Kilim Rug", "lighting", "Contemporary", 2.0, 1.4, 0.02, "clay", 18000, { shape: "rect", pattern: "kilim", pile: "flat", fringe: true }, { keywords: ["carpet", "mat"] }],
  ["rug-round-jute", "Round Jute Rug", "lighting", "Minimalist", 1.8, 1.8, 0.02, "oak", 15000, { shape: "round", pattern: "braided", pile: "jute", fringe: false }, { keywords: ["carpet", "mat"] }],
  ["rug-luxury-shag", "Luxury Shag Rug", "lighting", "Luxury", 2.2, 1.6, 0.02, "olive", 38000, { shape: "rect", pattern: "plain", pile: "shag", fringe: false }, { keywords: ["carpet", "mat"] }],
  ["rug-runner", "Hallway Runner", "lighting", "Industrial", 2.4, 0.8, 0.02, "charcoal", 12000, { shape: "runner", pattern: "border", pile: "woven", fringe: false }, { keywords: ["carpet", "mat", "hallway"] }],
]);

addFamily("decor", [
  ["plant-fiddle", "Fiddle Leaf Fig", "lighting", "Contemporary", 0.55, 0.55, 1.5, "olive", 8500, { kind: "tall", leaves: 9, pot: "basket" }, { finishLabel: "Planter" }],
  ["plant-trailing", "Trailing Pothos", "lighting", "Scandinavian", 0.4, 0.4, 0.8, "linen", 4500, { kind: "trailing", leaves: 12, pot: "ceramic" }, { finishLabel: "Planter" }],
  ["plant-olive-tree", "Olive Tree Planter", "lighting", "Luxury", 0.6, 0.6, 1.65, "oak", 18000, { kind: "tree", leaves: 14, pot: "stone" }, { finishLabel: "Planter" }],
  ["mirror-arched", "Arched Wall Mirror", "lighting", "Contemporary", 0.7, 0.22, 1.4, "brass", 14000, { shape: "arch", frame: "thin" }, { finishLabel: "Frame" }],
  ["mirror-round", "Round Wall Mirror", "lighting", "Minimalist", 0.8, 0.22, 1.0, "oak", 12000, { shape: "round", frame: "bevel" }, { finishLabel: "Frame" }],
  ["fireplace-electric", "Electric Fireplace", "lighting", "Industrial", 1.2, 0.32, 0.9, "charcoal", 46000, { style: "wall", flame: true, mantel: false }, { finishLabel: "Surround", keywords: ["heater", "fire"] }],
]);

// ---------------------------------------------------------------------------
// Metadata and derived tables
// ---------------------------------------------------------------------------
export const EXPANDED_BY_ID = Object.fromEntries(EXPANDED_FURNITURE.map((item) => [item.id, item]));

export const EXPANDED_FURNITURE_HEIGHTS = Object.fromEntries(
  EXPANDED_FURNITURE.map((item) => [item.id, item.verticalHeight]),
);

export const EXPANDED_RATE_TABLE = Object.fromEntries(
  EXPANDED_FURNITURE.map((item) => [item.id, item.price]),
);

export const LEGACY_ASSET_META = {
  sofa: { style: "Contemporary", price: 42000 },
  loveseat: { style: "Contemporary", price: 28000 },
  "sectional-sofa": { style: "Contemporary", price: 68000 },
  armchair: { style: "Modern", price: 18000 },
  recliner: { style: "Contemporary", price: 32000 },
  "coffee-table": { style: "Scandinavian", price: 9500 },
  "media-console": { style: "Modern", price: 16000 },
  ottoman: { style: "Minimalist", price: 6500 },
  bed: { style: "Contemporary", price: 38000 },
  "king-bed": { style: "Luxury", price: 52000 },
  "single-bed": { style: "Scandinavian", price: 22000 },
  wardrobe: { style: "Scandinavian", price: 34000 },
  "tall-wardrobe": { style: "Modern", price: 42000 },
  nightstand: { style: "Scandinavian", price: 7500 },
  dresser: { style: "Scandinavian", price: 24000 },
  "kitchen-cabinet": { style: "Scandinavian", price: 18000 },
  "kitchen-island": { style: "Contemporary", price: 36000 },
  "pantry-cabinet": { style: "Modern", price: 22000 },
  refrigerator: { style: "Modern", price: 48000 },
  "kitchen-sink": { style: "Scandinavian", price: 12000 },
  dishwasher: { style: "Modern", price: 38000 },
  "range-cooker": { style: "Industrial", price: 42000 },
  "dining-table": { style: "Scandinavian", price: 32000 },
  "round-dining-table": { style: "Scandinavian", price: 24000 },
  "dining-chair": { style: "Contemporary", price: 6500 },
  "dining-bench": { style: "Scandinavian", price: 12000 },
  "bar-stool": { style: "Industrial", price: 5500 },
  sideboard: { style: "Contemporary", price: 26000 },
  desk: { style: "Scandinavian", price: 18000 },
  "l-shaped-desk": { style: "Modern", price: 28000 },
  "office-chair": { style: "Modern", price: 14000 },
  "filing-cabinet": { style: "Modern", price: 11000 },
  bathtub: { style: "Contemporary", price: 36000 },
  shower: { style: "Modern", price: 28000 },
  "bathroom-vanity": { style: "Scandinavian", price: 24000 },
  toilet: { style: "Modern", price: 15000 },
  "pedestal-sink": { style: "Contemporary", price: 9000 },
  "towel-radiator": { style: "Luxury", price: 7500 },
  "washing-machine": { style: "Modern", price: 32000 },
  bookshelf: { style: "Scandinavian", price: 14000 },
  "storage-cabinet": { style: "Contemporary", price: 18000 },
  "hall-bench": { style: "Contemporary", price: 11000 },
  "shoe-cabinet": { style: "Scandinavian", price: 9500 },
  "chest-of-drawers": { style: "Contemporary", price: 20000 },
  "floor-lamp": { style: "Contemporary", price: 7500 },
  "table-lamp": { style: "Contemporary", price: 3500 },
  "pendant-light": { style: "Modern", price: 9000 },
  "area-rug": { style: "Contemporary", price: 12000 },
  "round-rug": { style: "Scandinavian", price: 9500 },
  "indoor-plant": { style: "Scandinavian", price: 3500 },
  "floor-mirror": { style: "Contemporary", price: 8500 },
};

const LEGACY_FABRIC_META = new Set([
  "sofa", "loveseat", "sectional-sofa", "armchair", "recliner", "ottoman", "bed",
  "king-bed", "single-bed", "dining-chair", "dining-bench", "bar-stool",
  "hall-bench", "area-rug", "round-rug",
]);

export function withLegacyMetadata(item) {
  if (item.kind !== "furniture") return item;
  const meta = LEGACY_ASSET_META[item.id] ?? { style: "Contemporary", price: 0 };
  const fabric = LEGACY_FABRIC_META.has(item.id);
  const options = fabric
    ? FINISH_SETS.fabric
    : item.finishLabel === "Planter"
      ? FINISH_SETS.ceramic
      : FINISH_SETS.wood;
  return {
    ...item,
    style: meta.style,
    tags: unique([meta.style.toLowerCase(), item.category, item.id, item.finishLabel]),
    price: meta.price,
    materials: [
      `${item.finishLabel} finish`,
      fabric ? "Kiln-dried hardwood frame" : "Solid timber / powder-coated steel",
    ],
    finishOptions: unique([item.defaultFinish, ...options]),
  };
}


const ARCHITECTURE_META = {
  "door-single": { style: "Scandinavian", price: 26000, description: "Flush oak interior door with a streamlined lever handle." },
  "door-double": { style: "Contemporary", price: 42000, description: "Paired walnut doors with matching brass pull hardware." },
  "door-sliding": { style: "Modern", price: 48000, description: "Twin sliding panels on a recessed charcoal track." },
  "door-french": { style: "Luxury", price: 64000, description: "Glazed French doors with slim divided-light bars." },
  "door-entrance": { style: "Industrial", price: 58000, description: "Solid walnut entrance door with robust security hardware." },
  "window-standard": { style: "Contemporary", price: 28000, description: "Two-pane casement window with charcoal frames." },
  "window-sliding": { style: "Modern", price: 36000, description: "Wide sliding window on twin tracks." },
  "window-large": { style: "Minimalist", price: 52000, description: "Fixed picture window with slim charcoal framing." },
  "window-double": { style: "Scandinavian", price: 34000, description: "Twin oak casements for symmetrical facades." },
};

export function withArchitectureMetadata(item) {
  if (item.kind !== "architecture") return item;
  const meta = ARCHITECTURE_META[item.id] ?? { style: "Contemporary", price: 0, description: item.description };
  return {
    ...item,
    description: meta.description ?? item.description,
    style: meta.style,
    tags: unique([
      meta.style.toLowerCase(),
      "architecture",
      item.elementType,
      ...item.keywords,
    ]),
    price: meta.price,
    materials: [
      item.glazed ? "Tempered low-iron glass" : "Solid timber leaf",
      item.elementType === "window" ? "Powder-coated aluminium frame" : "Timber frame with steel track or hinges",
      "Brushed brass hardware",
    ],
    finishOptions: ALL_FINISHES,
  };
}

export { ALL_FINISHES };
