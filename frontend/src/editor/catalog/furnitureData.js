// Built-in furniture catalogue. Dimensions are canonical metres and are
// converted to the room's chosen unit when an item is placed. `renderLayer`
// controls canvas draw order (rugs sit below furniture).
//
// Keep every id, default finish and kind in sync with the server allow-list in
// backend/src/utils/editorValidation.js.

function builtin({
  id,
  name,
  category,
  width,
  height,
  finish,
  finishLabel = "Finish",
  description,
  keywords = [],
  rotation = 0,
  renderLayer = 2,
}) {
  return {
    id,
    name,
    category,
    kind: "furniture",
    source: "builtin",
    renderLayer,
    defaultWidth: width,
    defaultHeight: height,
    defaultRotation: rotation,
    defaultFinish: finish,
    finishLabel,
    description,
    keywords,
  };
}

export const BUILTIN_FURNITURE = [
  // Living Room
  builtin({ id: "sofa", name: "Sofa", category: "living", width: 2.1, height: 0.9, finish: "linen", finishLabel: "Upholstery", description: "Three-seat sofa", keywords: ["couch", "settee", "lounge"] }),
  builtin({ id: "loveseat", name: "Loveseat", category: "living", width: 1.55, height: 0.88, finish: "clay", finishLabel: "Upholstery", description: "Compact two-seat sofa", keywords: ["couch", "sofa", "small sofa", "two seat", "settee"] }),
  builtin({ id: "sectional-sofa", name: "Sectional Sofa", category: "living", width: 2.6, height: 1.85, finish: "clay", finishLabel: "Upholstery", description: "L-shaped corner sofa", keywords: ["couch", "corner sofa", "l-shape", "chaise", "lounge"] }),
  builtin({ id: "armchair", name: "Armchair", category: "living", width: 0.86, height: 0.86, finish: "linen", finishLabel: "Upholstery", description: "Lounge chair", keywords: ["chair", "seat", "lounge"] }),
  builtin({ id: "recliner", name: "Recliner", category: "living", width: 0.9, height: 1.0, finish: "olive", finishLabel: "Upholstery", description: "Reclining lounge chair", keywords: ["chair", "armchair", "reclining", "seat"] }),
  builtin({ id: "coffee-table", name: "Coffee Table", category: "living", width: 1.1, height: 0.6, finish: "oak", description: "Low living room table", keywords: ["table", "low table"] }),
  builtin({ id: "media-console", name: "Media Console", category: "living", width: 1.6, height: 0.42, finish: "walnut", description: "Slim TV console", keywords: ["tv", "cabinet", "console"] }),
  builtin({ id: "ottoman", name: "Ottoman", category: "living", width: 0.72, height: 0.52, finish: "clay", finishLabel: "Upholstery", description: "Padded footstool", keywords: ["footstool", "pouf", "stool"] }),

  // Bedroom
  builtin({ id: "bed", name: "Bed", category: "bedroom", width: 1.6, height: 2.05, finish: "linen", finishLabel: "Bedding", description: "Double bed", keywords: ["double", "mattress", "sleep"] }),
  builtin({ id: "king-bed", name: "King Bed", category: "bedroom", width: 1.95, height: 2.15, finish: "linen", finishLabel: "Bedding", description: "King-size bed", keywords: ["bed", "king", "mattress", "sleep"] }),
  builtin({ id: "single-bed", name: "Single Bed", category: "bedroom", width: 0.95, height: 2.0, finish: "olive", finishLabel: "Bedding", description: "Single bed", keywords: ["bed", "single", "twin", "mattress"] }),
  builtin({ id: "wardrobe", name: "Wardrobe", category: "bedroom", width: 1.8, height: 0.6, finish: "oak", description: "Two-door wardrobe", keywords: ["closet", "cupboard", "clothes"] }),
  builtin({ id: "tall-wardrobe", name: "Tall Wardrobe", category: "bedroom", width: 1.2, height: 0.62, finish: "walnut", description: "Tall two-door wardrobe", keywords: ["closet", "cupboard", "clothes", "armoire"] }),
  builtin({ id: "nightstand", name: "Nightstand", category: "bedroom", width: 0.48, height: 0.42, finish: "walnut", description: "Bedside table", keywords: ["bedside", "side table", "drawer"] }),
  builtin({ id: "dresser", name: "Dresser", category: "bedroom", width: 1.4, height: 0.5, finish: "oak", description: "Six-drawer dresser", keywords: ["drawers", "chest", "bedroom storage"] }),

  // Kitchen
  builtin({ id: "kitchen-cabinet", name: "Kitchen Cabinet", category: "kitchen", width: 1.2, height: 0.62, finish: "oak", description: "Base cabinet run", keywords: ["counter", "cupboard", "base unit", "kitchen"] }),
  builtin({ id: "kitchen-island", name: "Kitchen Island", category: "kitchen", width: 1.8, height: 0.9, finish: "walnut", description: "Freestanding prep island", keywords: ["island", "counter", "prep", "kitchen"] }),
  builtin({ id: "pantry-cabinet", name: "Pantry Cabinet", category: "kitchen", width: 1.0, height: 0.6, finish: "oak", description: "Tall pantry cupboard", keywords: ["larder", "food", "cupboard", "storage"] }),
  builtin({ id: "refrigerator", name: "Refrigerator", category: "kitchen", width: 0.75, height: 0.72, finish: "charcoal", description: "Fridge freezer", keywords: ["fridge", "freezer", "appliance"] }),
  builtin({ id: "kitchen-sink", name: "Kitchen Sink", category: "kitchen", width: 0.8, height: 0.6, finish: "oak", description: "Single-bowl sink unit", keywords: ["sink", "basin", "tap", "counter"] }),
  builtin({ id: "dishwasher", name: "Dishwasher", category: "kitchen", width: 0.6, height: 0.6, finish: "charcoal", description: "Under-counter dishwasher", keywords: ["appliance", "washer", "dishes", "kitchen"] }),
  builtin({ id: "range-cooker", name: "Range Cooker", category: "kitchen", width: 0.6, height: 0.62, finish: "charcoal", description: "Freestanding oven and hob", keywords: ["oven", "stove", "hob", "cooker", "appliance"] }),

  // Dining
  builtin({ id: "dining-table", name: "Dining Table", category: "dining", width: 1.8, height: 0.9, finish: "oak", description: "Six-seat dining table", keywords: ["table", "kitchen", "dinner"] }),
  builtin({ id: "round-dining-table", name: "Round Dining Table", category: "dining", width: 1.2, height: 1.2, finish: "walnut", description: "Round four-seat table", keywords: ["table", "circular", "dinner", "bistro"] }),
  builtin({ id: "dining-chair", name: "Dining Chair", category: "dining", width: 0.48, height: 0.52, finish: "clay", finishLabel: "Upholstery", description: "Upholstered dining chair", keywords: ["chair", "seat", "kitchen"] }),
  builtin({ id: "dining-bench", name: "Dining Bench", category: "dining", width: 1.4, height: 0.4, finish: "oak", description: "Backless dining bench", keywords: ["bench", "seat", "table"] }),
  builtin({ id: "bar-stool", name: "Bar Stool", category: "dining", width: 0.4, height: 0.4, finish: "walnut", finishLabel: "Seat", description: "Round counter stool", keywords: ["stool", "counter", "high chair", "bar"] }),
  builtin({ id: "sideboard", name: "Sideboard", category: "dining", width: 1.6, height: 0.45, finish: "walnut", description: "Low dining storage", keywords: ["buffet", "cabinet", "credenza", "cupboard"] }),

  // Office
  builtin({ id: "desk", name: "Desk", category: "office", width: 1.35, height: 0.65, finish: "oak", description: "Writing desk with drawers", keywords: ["workspace", "table", "study"] }),
  builtin({ id: "l-shaped-desk", name: "L-Shaped Desk", category: "office", width: 1.6, height: 1.5, finish: "walnut", description: "Corner work desk", keywords: ["corner desk", "workspace", "table", "study"] }),
  builtin({ id: "office-chair", name: "Office Chair", category: "office", width: 0.62, height: 0.62, finish: "charcoal", finishLabel: "Upholstery", description: "Swivel task chair", keywords: ["desk chair", "swivel", "workspace"] }),
  builtin({ id: "filing-cabinet", name: "Filing Cabinet", category: "office", width: 0.45, height: 0.55, finish: "charcoal", description: "Two-drawer pedestal", keywords: ["drawer", "pedestal", "files", "storage"] }),

  // Bathroom
  builtin({ id: "bathtub", name: "Bathtub", category: "bathroom", width: 1.7, height: 0.75, finish: "linen", finishLabel: "Surround", description: "Built-in bathtub", keywords: ["bath", "tub", "bathing"] }),
  builtin({ id: "shower", name: "Shower", category: "bathroom", width: 0.9, height: 0.9, finish: "linen", finishLabel: "Tray finish", description: "Shower tray with glass screen", keywords: ["shower tray", "glass", "wet room"] }),
  builtin({ id: "bathroom-vanity", name: "Bathroom Vanity", category: "bathroom", width: 1.0, height: 0.55, finish: "oak", description: "Vanity unit with basin", keywords: ["sink", "basin", "cupboard", "washstand"] }),
  builtin({ id: "toilet", name: "Toilet", category: "bathroom", width: 0.4, height: 0.68, finish: "linen", finishLabel: "Ceramic", description: "Close-coupled toilet", keywords: ["wc", "loo", "bathroom"] }),
  builtin({ id: "pedestal-sink", name: "Pedestal Sink", category: "bathroom", width: 0.52, height: 0.44, finish: "linen", finishLabel: "Ceramic", description: "Compact pedestal basin", keywords: ["basin", "washbasin", "bathroom sink"] }),
  builtin({ id: "towel-radiator", name: "Towel Radiator", category: "bathroom", width: 0.55, height: 0.2, finish: "brass", description: "Wall-hung heated towel rail", keywords: ["towel rail", "heater", "warmer", "bathroom"] }),
  builtin({ id: "washing-machine", name: "Washing Machine", category: "bathroom", width: 0.6, height: 0.6, finish: "charcoal", description: "Front-loading washer", keywords: ["washer", "laundry", "appliance"] }),

  // Storage
  builtin({ id: "bookshelf", name: "Bookshelf", category: "storage", width: 1.0, height: 0.34, finish: "oak", description: "Open bookcase", keywords: ["bookcase", "shelf", "books"] }),
  builtin({ id: "storage-cabinet", name: "Storage Cabinet", category: "storage", width: 0.9, height: 0.45, finish: "walnut", description: "Two-door cabinet", keywords: ["cupboard", "locker", "cabinet"] }),
  builtin({ id: "hall-bench", name: "Hall Bench", category: "storage", width: 1.1, height: 0.4, finish: "clay", finishLabel: "Upholstery", description: "Storage bench", keywords: ["bench", "entryway", "seat"] }),
  builtin({ id: "shoe-cabinet", name: "Shoe Cabinet", category: "storage", width: 0.9, height: 0.35, finish: "oak", description: "Slim shoe cupboard", keywords: ["shoes", "entryway", "hallway", "cupboard"] }),
  builtin({ id: "chest-of-drawers", name: "Chest of Drawers", category: "storage", width: 1.0, height: 0.48, finish: "walnut", description: "Four-drawer chest", keywords: ["drawers", "chest", "storage", "bedroom"] }),

  // Decor & Lighting ("lighting" keeps the original category id)
  builtin({ id: "floor-lamp", name: "Floor Lamp", category: "lighting", width: 0.44, height: 0.44, finish: "brass", finishLabel: "Shade", description: "Standing lamp", keywords: ["lamp", "light", "standing"] }),
  builtin({ id: "table-lamp", name: "Table Lamp", category: "lighting", width: 0.3, height: 0.3, finish: "brass", finishLabel: "Shade", description: "Bedside or console lamp", keywords: ["lamp", "light", "bedside"] }),
  builtin({ id: "pendant-light", name: "Pendant Light", category: "lighting", width: 0.46, height: 0.46, finish: "brass", finishLabel: "Shade", description: "Round hanging pendant", keywords: ["light", "pendant", "hanging", "ceiling"] }),
  builtin({ id: "area-rug", name: "Area Rug", category: "lighting", width: 2.4, height: 1.6, finish: "clay", finishLabel: "Textile", description: "Rectangular woven rug", keywords: ["rug", "carpet", "mat", "textile"], renderLayer: 0 }),
  builtin({ id: "round-rug", name: "Round Rug", category: "lighting", width: 1.8, height: 1.8, finish: "olive", finishLabel: "Textile", description: "Circular woven rug", keywords: ["rug", "carpet", "mat", "circle", "textile"], renderLayer: 0 }),
  builtin({ id: "indoor-plant", name: "Indoor Plant", category: "lighting", width: 0.55, height: 0.55, finish: "olive", finishLabel: "Planter", description: "Potted indoor plant", keywords: ["plant", "planter", "pot", "greenery"] }),
  builtin({ id: "floor-mirror", name: "Floor Mirror", category: "lighting", width: 0.62, height: 0.24, finish: "walnut", finishLabel: "Frame", description: "Leaning cheval mirror", keywords: ["mirror", "looking glass", "dressing"] }),
];
