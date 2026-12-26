const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const METRES_PER_FOOT = 0.3048;

export const ROOM_UNITS = ["m", "ft"];

export const ROOM_LIMITS = {
  m: { min: 1, max: 30 },
  ft: { min: 3, max: 100 },
};

export const FURNITURE_MIN_SIZE = {
  m: 0.2,
  ft: 0.5,
};

export const ARCHITECTURE_MIN_WIDTH = {
  m: 0.6,
  ft: 2,
};

export const ARCHITECTURE_WALLS = ["top", "right", "bottom", "left"];

export const ARCHITECTURE_WALL_ROTATION = {
  top: 0,
  right: 90,
  bottom: 180,
  left: 270,
};

export const MAX_FURNITURE_ITEMS = 80;

export const FINISH_KEYS = ["linen", "clay", "olive", "walnut", "oak", "charcoal", "brass"];

function furniture(name, defaultFinish) {
  return { name, defaultFinish, kind: "furniture" };
}

function doorWindow(type, definition) {
  return {
    kind: "architecture",
    defaultFinish: "oak",
    fixedDepth: null,
    allowsSwing: false,
    allowsHinge: false,
    ...definition,
    type,
  };
}

// This is the server's allow-list. The visual catalogue lives in the frontend;
// the server only trusts known types and derives display names from here.
// Architectural elements keep their own kind and wall-placement metadata.
export const FURNITURE_CATALOG = {
  sofa: furniture("Sofa", "linen"),
  loveseat: furniture("Loveseat", "clay"),
  "sectional-sofa": furniture("Sectional Sofa", "clay"),
  armchair: furniture("Armchair", "linen"),
  recliner: furniture("Recliner", "olive"),
  "coffee-table": furniture("Coffee Table", "oak"),
  "media-console": furniture("Media Console", "walnut"),
  ottoman: furniture("Ottoman", "clay"),

  bed: furniture("Bed", "linen"),
  "king-bed": furniture("King Bed", "linen"),
  "single-bed": furniture("Single Bed", "olive"),
  wardrobe: furniture("Wardrobe", "oak"),
  "tall-wardrobe": furniture("Tall Wardrobe", "walnut"),
  nightstand: furniture("Nightstand", "walnut"),
  dresser: furniture("Dresser", "oak"),

  "kitchen-cabinet": furniture("Kitchen Cabinet", "oak"),
  "kitchen-island": furniture("Kitchen Island", "walnut"),
  "pantry-cabinet": furniture("Pantry Cabinet", "oak"),
  refrigerator: furniture("Refrigerator", "charcoal"),
  "kitchen-sink": furniture("Kitchen Sink", "oak"),
  dishwasher: furniture("Dishwasher", "charcoal"),
  "range-cooker": furniture("Range Cooker", "charcoal"),

  "door-single": doorWindow("door-single", {
    name: "Single Door",
    elementType: "door",
    defaultFinish: "oak",
    heightRule: "width",
    allowsSwing: true,
    allowsHinge: true,
  }),
  "door-double": doorWindow("door-double", {
    name: "Double Door",
    elementType: "door",
    defaultFinish: "walnut",
    heightRule: "halfWidth",
    allowsSwing: true,
  }),
  "door-sliding": doorWindow("door-sliding", {
    name: "Sliding Door",
    elementType: "door",
    defaultFinish: "charcoal",
    heightRule: "fixed",
    fixedDepth: 0.22,
  }),
  "door-french": doorWindow("door-french", {
    name: "French Doors",
    elementType: "door",
    defaultFinish: "oak",
    heightRule: "halfWidth",
    allowsSwing: true,
  }),
  "door-entrance": doorWindow("door-entrance", {
    name: "Main Entrance Door",
    elementType: "door",
    defaultFinish: "walnut",
    heightRule: "width",
    allowsSwing: true,
    allowsHinge: true,
  }),
  "window-standard": doorWindow("window-standard", {
    name: "Standard Window",
    elementType: "window",
    defaultFinish: "charcoal",
    heightRule: "fixed",
    fixedDepth: 0.24,
  }),
  "window-sliding": doorWindow("window-sliding", {
    name: "Sliding Window",
    elementType: "window",
    defaultFinish: "charcoal",
    heightRule: "fixed",
    fixedDepth: 0.24,
  }),
  "window-large": doorWindow("window-large", {
    name: "Large Window",
    elementType: "window",
    defaultFinish: "charcoal",
    heightRule: "fixed",
    fixedDepth: 0.28,
  }),
  "window-double": doorWindow("window-double", {
    name: "Double Window",
    elementType: "window",
    defaultFinish: "oak",
    heightRule: "fixed",
    fixedDepth: 0.24,
  }),

  "dining-table": furniture("Dining Table", "oak"),
  "round-dining-table": furniture("Round Dining Table", "walnut"),
  "dining-chair": furniture("Dining Chair", "clay"),
  "dining-bench": furniture("Dining Bench", "oak"),
  "bar-stool": furniture("Bar Stool", "walnut"),
  sideboard: furniture("Sideboard", "walnut"),

  desk: furniture("Desk", "oak"),
  "l-shaped-desk": furniture("L-Shaped Desk", "walnut"),
  "office-chair": furniture("Office Chair", "charcoal"),
  "filing-cabinet": furniture("Filing Cabinet", "charcoal"),

  bathtub: furniture("Bathtub", "linen"),
  shower: furniture("Shower", "linen"),
  "bathroom-vanity": furniture("Bathroom Vanity", "oak"),
  toilet: furniture("Toilet", "linen"),
  "pedestal-sink": furniture("Pedestal Sink", "linen"),
  "towel-radiator": furniture("Towel Radiator", "brass"),
  "washing-machine": furniture("Washing Machine", "charcoal"),

  bookshelf: furniture("Bookshelf", "oak"),
  "storage-cabinet": furniture("Storage Cabinet", "walnut"),
  "hall-bench": furniture("Hall Bench", "clay"),
  "shoe-cabinet": furniture("Shoe Cabinet", "oak"),
  "chest-of-drawers": furniture("Chest of Drawers", "walnut"),

  "floor-lamp": furniture("Floor Lamp", "brass"),
  "table-lamp": furniture("Table Lamp", "brass"),
  "pendant-light": furniture("Pendant Light", "brass"),
  "area-rug": furniture("Area Rug", "clay"),
  "round-rug": furniture("Round Rug", "olive"),
  "indoor-plant": furniture("Indoor Plant", "olive"),
  "floor-mirror": furniture("Floor Mirror", "walnut"),

  // Living (expanded catalogue)
  "sofa-scandi": furniture("Scandinavian Sofa", "linen"),
  "sofa-modern-low": furniture("Modern Low Sofa", "charcoal"),
  "sofa-luxury-velvet": furniture("Luxury Velvet Sofa", "clay"),
  "sofa-industrial": furniture("Industrial Loft Sofa", "olive"),
  "sofa-minimal": furniture("Minimalist Slipcover Sofa", "linen"),
  "sofa-curved-contemporary": furniture("Contemporary Curve Sofa", "olive"),
  "armchair-wing": furniture("Wingback Armchair", "clay"),
  "armchair-scandi": furniture("Scandinavian Lounge Chair", "oak"),
  "armchair-modern-swivel": furniture("Modern Swivel Armchair", "charcoal"),
  "armchair-industrial": furniture("Industrial Canvas Chair", "olive"),
  "armchair-minimal": furniture("Minimalist Sling Chair", "linen"),
  "armchair-contemporary": furniture("Contemporary Club Chair", "linen"),
  "coffee-table-round-oak": furniture("Round Oak Coffee Table", "oak"),
  "coffee-table-marble": furniture("Marble Luxe Coffee Table", "brass"),
  "coffee-table-nesting": furniture("Nesting Coffee Tables", "walnut"),
  "coffee-table-industrial": furniture("Industrial Cart Coffee Table", "charcoal"),
  "media-console-scandi": furniture("Scandinavian Media Unit", "oak"),
  "media-console-fluted": furniture("Fluted Walnut Media Console", "walnut"),
  "tv-wall-unit": furniture("Modular Wall TV Unit", "charcoal"),
  "media-console-industrial": furniture("Industrial Steel Media Console", "charcoal"),
  "bookcase-ladder": furniture("Ladder Bookshelf", "oak"),
  "bookcase-arch": furniture("Arched Display Cabinet", "walnut"),
  "wall-shelf-floating": furniture("Floating Wall Shelf", "oak"),
  "bookcase-cube": furniture("Cube Storage Shelf", "oak"),
  "side-table-c": furniture("C-Shaped Side Table", "walnut"),
  "side-table-drum": furniture("Drum Side Table", "brass"),

  // Bedroom (expanded catalogue)
  "bed-platform-oak": furniture("Scandinavian Platform Bed", "oak"),
  "bed-upholstered": furniture("Upholstered Panel Bed", "linen"),
  "bed-canopy": furniture("Canopy Four-Poster Bed", "walnut"),
  "bed-storage": furniture("Storage Drawer Bed", "oak"),
  "bed-daybed": furniture("Daybed with Bolster", "linen"),
  "bed-sleigh": furniture("Sleigh Bed", "walnut"),
  "bed-bunk": furniture("Compact Bunk Bed", "oak"),
  "wardrobe-sliding-modern": furniture("Modern Sliding Wardrobe", "charcoal"),
  "wardrobe-scandi": furniture("Scandinavian Wardrobe", "oak"),
  "wardrobe-armoire": furniture("Luxury Armoire", "walnut"),
  "wardrobe-open": furniture("Open Clothing Rack", "oak"),
  "wardrobe-corner": furniture("Corner Wardrobe", "linen"),
  "wardrobe-industrial": furniture("Industrial Steel Locker", "charcoal"),
  "nightstand-scandi": furniture("Scandinavian Nightstand", "oak"),
  "nightstand-floating": furniture("Floating Nightstand", "walnut"),
  "nightstand-round": furniture("Round Pedestal Nightstand", "walnut"),
  "nightstand-luxury": furniture("Luxe Mirror Nightstand", "brass"),
  "dresser-scandi": furniture("Scandinavian Six-Drawer Dresser", "oak"),
  "dresser-tall": furniture("Tall Chest Dresser", "walnut"),
  "dresser-mirror": furniture("Dresser with Mirror", "oak"),
  "dresser-low": furniture("Low Wide Dresser", "linen"),
  "dresser-industrial": furniture("Industrial Steel Dresser", "charcoal"),

  // Dining (expanded catalogue)
  "dining-table-oval": furniture("Oval Dining Table", "walnut"),
  "dining-table-trestle": furniture("Trestle Dining Table", "oak"),
  "dining-table-extending": furniture("Extending Dining Table", "oak"),
  "dining-table-scandi-round": furniture("Scandinavian Round Table", "oak"),
  "dining-table-marble": furniture("Marble Dining Table", "brass"),
  "dining-table-glass": furniture("Glass Dining Table", "charcoal"),
  "dining-table-bistro": furniture("Bistro Table", "charcoal"),
  "dining-table-square": furniture("Square Dining Table", "walnut"),
  "dining-chair-wishbone": furniture("Wishbone Dining Chair", "oak"),
  "dining-chair-upholstered": furniture("Upholstered Dining Chair", "clay"),
  "dining-chair-industrial": furniture("Industrial Metal Chair", "charcoal"),
  "dining-chair-cantilever": furniture("Cantilever Dining Chair", "charcoal"),
  "dining-chair-ladder": furniture("Ladder-Back Chair", "walnut"),
  "dining-chair-arm": furniture("Carver Dining Chair", "linen"),
  "dining-chair-minimal": furniture("Minimalist Dining Chair", "oak"),
  "dining-chair-cane": furniture("Cane Back Dining Chair", "walnut"),
  "bench-upholstered": furniture("Upholstered Dining Bench", "clay"),
  "bench-storage": furniture("Storage Dining Bench", "oak"),
  "bench-trestle": furniture("Trestle Dining Bench", "walnut"),
  "bench-curved": furniture("Curved Back Bench", "linen"),
  "stool-counter-swivel": furniture("Swivel Counter Stool", "charcoal"),
  "stool-boucle": furniture("Bouclé Bar Stool", "linen"),
  "stool-industrial": furniture("Industrial Bar Stool", "walnut"),
  "stool-stackable": furniture("Stackable Dining Stool", "oak"),

  // Kitchen (expanded catalogue)
  "kitchen-cabinet-scandi": furniture("Scandinavian Base Cabinet", "oak"),
  "kitchen-cabinet-modern": furniture("Handleless Base Cabinet", "charcoal"),
  "kitchen-cabinet-industrial": furniture("Industrial Base Cabinet", "walnut"),
  "kitchen-cabinet-wall": furniture("Wall Cabinet", "linen"),
  "kitchen-cabinet-tall-oven": furniture("Tall Oven Housing", "walnut"),
  "kitchen-cabinet-sink-base": furniture("Sink Base Cabinet", "oak"),
  "kitchen-cabinet-corner": furniture("Corner Base Cabinet", "charcoal"),
  "pantry-open-shelving": furniture("Open Pantry Shelving", "oak"),
  "kitchen-island-breakfast": furniture("Breakfast Bar Island", "walnut"),
  "kitchen-island-waterfall": furniture("Waterfall Island", "linen"),
  "kitchen-island-prep": furniture("Butcher Block Prep Island", "oak"),
  "kitchen-island-cart": furniture("Industrial Kitchen Cart", "charcoal"),
  "fridge-french-door": furniture("French-Door Fridge", "charcoal"),
  "fridge-retro": furniture("Retro Fridge", "olive"),
  "freezer-chest": furniture("Chest Freezer", "linen"),
  "oven-wall": furniture("Wall Oven", "charcoal"),
  "microwave-counter": furniture("Countertop Microwave", "oak"),
  "extractor-hood": furniture("Chimney Extractor Hood", "charcoal"),
  "wine-fridge": furniture("Wine Cooler", "charcoal"),

  // Office (expanded catalogue)
  "desk-writing-scandi": furniture("Scandinavian Writing Desk", "oak"),
  "desk-executive": furniture("Executive Desk", "walnut"),
  "desk-standing": furniture("Standing Desk", "charcoal"),
  "desk-secretary": furniture("Secretary Desk", "walnut"),
  "desk-minimal-wall": furniture("Wall-Mounted Desk", "oak"),
  "desk-industrial": furniture("Industrial Pipe Desk", "walnut"),
  "desk-corner-compact": furniture("Compact Corner Desk", "oak"),
  "office-chair-executive": furniture("Executive Office Chair", "charcoal"),
  "office-chair-mesh": furniture("Mesh Task Chair", "charcoal"),
  "office-chair-scandi": furniture("Scandinavian Swivel Chair", "linen"),
  "office-chair-guest": furniture("Cantilever Guest Chair", "olive"),
  "office-chair-stool": furniture("Drafting Stool", "walnut"),
  "filing-side-pedestal": furniture("Mobile Pedestal", "charcoal"),
  "filing-lateral": furniture("Lateral Filing Cabinet", "charcoal"),
  "office-bookcase": furniture("Office Bookcase", "oak"),
  "credenza-office": furniture("Office Credenza", "walnut"),
  "locker-tall": furniture("Steel Locker Cabinet", "charcoal"),
  "printer-stand": furniture("Printer Stand", "oak"),

  // Bathroom (expanded catalogue)
  "bathtub-freestanding": furniture("Freestanding Bathtub", "linen"),
  "bathtub-clawfoot": furniture("Clawfoot Bathtub", "linen"),
  "bathtub-corner": furniture("Corner Bathtub", "linen"),
  "shower-walkin": furniture("Walk-In Shower", "charcoal"),
  "shower-corner": furniture("Corner Glass Shower", "linen"),
  "shower-bath-screen": furniture("Bath Shower Screen", "brass"),
  "bathroom-vanity-double": furniture("Double Vanity", "walnut"),
  "bathroom-vanity-floating": furniture("Floating Vanity", "oak"),
  "bathroom-vanity-scandi": furniture("Scandinavian Vanity", "oak"),
  "toilet-wall-hung": furniture("Wall-Hung Toilet", "linen"),
  "bidet": furniture("Bidet", "linen"),
  "pedestal-sink-scandi": furniture("Scandinavian Basin", "linen"),
  "bathroom-mirror-cabinet": furniture("Mirror Cabinet", "oak"),
  "heated-towel-ladder": furniture("Heated Towel Ladder", "brass"),

  // Storage (expanded catalogue)
  "coat-rack": furniture("Coat Stand", "oak"),
  "hall-tree": furniture("Hall Tree", "walnut"),
  "shoe-bench": furniture("Shoe Storage Bench", "oak"),
  "console-table": furniture("Entryway Console", "walnut"),
  "blanket-box": furniture("Upholstered Storage Ottoman", "clay"),
  "trunk-coffee": furniture("Vintage Storage Trunk", "walnut"),
  "bookshelf-wall": furniture("Wall-Mounted Bookcase", "oak"),
  "bookshelf-room-divider": furniture("Room Divider Shelf", "walnut"),
  "bookshelf-glass": furniture("Glass Display Cabinet", "brass"),
  "storage-cabinet-locker": furniture("Locker Storage Cabinet", "charcoal"),
  "storage-cabinet-sliding": furniture("Sliding Door Cabinet", "oak"),
  "storage-cabinet-scandi": furniture("Scandinavian Cabinet", "oak"),
  "toy-storage": furniture("Cube Toy Storage", "oak"),
  "corner-shelf": furniture("Corner Shelving Unit", "charcoal"),
  "pantry-tall-cupboard": furniture("Tall Storage Cupboard", "walnut"),
  "under-stair-drawers": furniture("Under-Stair Drawer Unit", "oak"),

  // Lighting (expanded catalogue)
  "floor-lamp-arc": furniture("Arc Floor Lamp", "brass"),
  "floor-lamp-tripod": furniture("Tripod Floor Lamp", "oak"),
  "floor-lamp-reading": furniture("Reading Floor Lamp", "charcoal"),
  "table-lamp-ceramic": furniture("Ceramic Table Lamp", "linen"),
  "table-lamp-mushroom": furniture("Mushroom Table Lamp", "clay"),
  "pendant-globe": furniture("Globe Pendant Light", "brass"),
  "pendant-linear": furniture("Linear Pendant Light", "charcoal"),
  "chandelier-tiered": furniture("Tiered Chandelier", "brass"),
  "wall-sconce": furniture("Wall Sconce", "brass"),
  "ceiling-flush": furniture("Flush Ceiling Light", "charcoal"),
  "rug-scandi-wool": furniture("Scandinavian Wool Rug", "linen"),
  "rug-terracotta": furniture("Terracotta Kilim Rug", "clay"),
  "rug-round-jute": furniture("Round Jute Rug", "oak"),
  "rug-luxury-shag": furniture("Luxury Shag Rug", "olive"),
  "rug-runner": furniture("Hallway Runner", "charcoal"),
  "plant-fiddle": furniture("Fiddle Leaf Fig", "olive"),
  "plant-trailing": furniture("Trailing Pothos", "linen"),
  "plant-olive-tree": furniture("Olive Tree Planter", "oak"),
  "mirror-arched": furniture("Arched Wall Mirror", "brass"),
  "mirror-round": furniture("Round Wall Mirror", "oak"),
  "fireplace-electric": furniture("Electric Fireplace", "charcoal"),
};

const FURNITURE_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const CONTAINMENT_EPSILON = 0.006;
const ARCHITECTURE_TOLERANCE = 0.002;
const SPAN_OVERLAP_EPSILON = 0.0015;

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function round(value, precision = 3) {
  const factor = 10 ** precision;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function normalizeText(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function unitName(unit) {
  return unit === "ft" ? "feet" : "metres";
}

function metresToUnit(metres, unit) {
  return unit === "ft" ? metres / METRES_PER_FOOT : metres;
}

export function rotatedHalfExtents(width, height, rotationDegrees) {
  const radians = (rotationDegrees * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));

  return {
    halfWidth: (width * cos + height * sin) / 2,
    halfHeight: (width * sin + height * cos) / 2,
  };
}

export function validateRoomConfig(input) {
  const errors = {};

  if (!isPlainObject(input)) {
    return { value: null, errors: { room: "Room details are required." } };
  }

  const allowedRoomKeys = new Set(["name", "width", "length", "unit"]);
  if (Object.keys(input).some((key) => !allowedRoomKeys.has(key))) {
    errors.room = "room contains unsupported fields.";
  }

  const name = normalizeText(input.name);
  if (!name) {
    errors["room.name"] = "Room name is required.";
  } else if (name.length > 80) {
    errors["room.name"] = "Room name must be 80 characters or fewer.";
  } else if (CONTROL_CHARS.test(name)) {
    errors["room.name"] = "Room name contains invalid characters.";
  }

  const unit = input.unit;
  if (!ROOM_UNITS.includes(unit)) {
    errors["room.unit"] = "Choose feet or metres.";
  }

  const limits = ROOM_LIMITS[unit] ?? ROOM_LIMITS.m;
  const dimensions = {};

  for (const key of ["width", "length"]) {
    const value = input[key];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      errors[`room.${key}`] = `${key === "width" ? "Width" : "Length"} must be a number.`;
      continue;
    }
    if (value < limits.min || value > limits.max) {
      errors[`room.${key}`] = `${key === "width" ? "Width" : "Length"} must be between ${
        limits.min
      } and ${limits.max} ${unitName(unit)}.`;
      continue;
    }
    dimensions[key] = round(value);
  }

  if (Object.keys(errors).length > 0) return { value: null, errors };

  return {
    value: {
      name,
      width: dimensions.width,
      length: dimensions.length,
      unit,
    },
    errors,
  };
}

function architectureHeight(catalogEntry, width, unit) {
  if (catalogEntry.heightRule === "width") return round(width);
  if (catalogEntry.heightRule === "halfWidth") return round(width / 2);
  return round(metresToUnit(catalogEntry.fixedDepth ?? 0.2, unit));
}

function wallLength(wall, room) {
  return wall === "left" || wall === "right" ? room.length : room.width;
}

function wallDepth(wall, room) {
  return wall === "left" || wall === "right" ? room.width : room.length;
}

function wallPoint(wall, offset, room) {
  if (wall === "right") return { x: room.width, y: offset };
  if (wall === "bottom") return { x: round(room.width - offset), y: room.length };
  if (wall === "left") return { x: 0, y: round(room.length - offset) };
  return { x: offset, y: 0 };
}

function validateFurnitureProperties(input, catalogEntry, label) {
  let finish = catalogEntry.defaultFinish;
  if (input.properties === undefined) return { properties: { finish } };
  if (!isPlainObject(input.properties)) return { error: `${label} has invalid properties.` };

  const propertyKeys = Object.keys(input.properties);
  if (propertyKeys.some((key) => key !== "finish")) {
    return { error: `${label} has unsupported properties.` };
  }
  if (input.properties.finish !== undefined) {
    if (!FINISH_KEYS.includes(input.properties.finish)) {
      return { error: `${label} has an unknown finish.` };
    }
    finish = input.properties.finish;
  }
  return { properties: { finish } };
}

function validateArchitectureProperties(input, catalogEntry, label) {
  const allowedPropertyKeys = new Set(["finish"]);
  if (catalogEntry.allowsSwing) allowedPropertyKeys.add("swing");
  if (catalogEntry.allowsHinge) allowedPropertyKeys.add("hinge");

  let finish = catalogEntry.defaultFinish;
  let swing = catalogEntry.allowsSwing ? "in" : null;
  let hinge = catalogEntry.allowsHinge ? "start" : null;

  if (input.properties !== undefined) {
    if (!isPlainObject(input.properties)) return { error: `${label} has invalid properties.` };
    const propertyKeys = Object.keys(input.properties);
    if (propertyKeys.some((key) => !allowedPropertyKeys.has(key))) {
      return { error: `${label} has unsupported properties.` };
    }
    if (input.properties.finish !== undefined) {
      if (!FINISH_KEYS.includes(input.properties.finish)) {
        return { error: `${label} has an unknown finish.` };
      }
      finish = input.properties.finish;
    }
    if (input.properties.swing !== undefined) {
      if (input.properties.swing !== "in" && input.properties.swing !== "out") {
        return { error: `${label} has an invalid swing direction.` };
      }
      swing = input.properties.swing;
    }
    if (input.properties.hinge !== undefined) {
      if (input.properties.hinge !== "start" && input.properties.hinge !== "end") {
        return { error: `${label} has an invalid hinge side.` };
      }
      hinge = input.properties.hinge;
    }
  }

  const properties = { finish };
  if (swing) properties.swing = swing;
  if (hinge) properties.hinge = hinge;
  return { properties };
}

function validateFurnitureItemGeometry(input, catalogEntry, label, room) {
  const numericFields = ["x", "y", "width", "height", "rotation"];
  for (const field of numericFields) {
    if (typeof input[field] !== "number" || !Number.isFinite(input[field])) {
      return { error: `${label} has an invalid ${field} value.` };
    }
  }

  const minSize = FURNITURE_MIN_SIZE[room.unit];
  const width = round(input.width);
  const height = round(input.height);
  if (width < minSize || height < minSize) {
    return {
      error: `${label} must be at least ${minSize} ${
        room.unit === "m" ? "metres" : "feet"
      } wide and deep.`,
    };
  }

  if (input.rotation < 0 || input.rotation > 360) {
    return { error: `${label} has an invalid rotation.` };
  }

  const rotation = round(input.rotation % 360);
  const x = round(input.x);
  const y = round(input.y);
  const { halfWidth, halfHeight } = rotatedHalfExtents(width, height, rotation);

  const fitsHorizontally =
    x - halfWidth >= -CONTAINMENT_EPSILON &&
    x + halfWidth <= room.width + CONTAINMENT_EPSILON;
  const fitsVertically =
    y - halfHeight >= -CONTAINMENT_EPSILON &&
    y + halfHeight <= room.length + CONTAINMENT_EPSILON;

  if (!fitsHorizontally || !fitsVertically) {
    return { error: `${label} extends outside the room.` };
  }

  return { x, y, width, height, rotation };
}

function validateArchitectureItemGeometry(input, catalogEntry, label, room) {
  const numericFields = ["x", "y", "width", "height", "rotation"];
  for (const field of numericFields) {
    if (typeof input[field] !== "number" || !Number.isFinite(input[field])) {
      return { error: `${label} has an invalid ${field} value.` };
    }
  }

  const wall = input.wall;
  if (!ARCHITECTURE_WALLS.includes(wall)) {
    return { error: `${label} has an invalid wall.` };
  }

  const minWidth = ARCHITECTURE_MIN_WIDTH[room.unit];
  const width = round(input.width);
  if (width < minWidth) {
    return { error: `${label} must be at least ${minWidth} ${unitName(room.unit)} wide.` };
  }

  if (input.rotation < 0 || input.rotation > 360) {
    return { error: `${label} has an invalid rotation.` };
  }
  const rotation = round(input.rotation % 360);
  if (rotation !== ARCHITECTURE_WALL_ROTATION[wall]) {
    return { error: `${label} must be rotated to match its wall.` };
  }

  const height = round(input.height);
  const expectedHeight = architectureHeight(catalogEntry, width, room.unit);
  if (height <= 0 || Math.abs(height - expectedHeight) > ARCHITECTURE_TOLERANCE) {
    return { error: `${label} has an invalid height for its width.` };
  }

  const depth = wallDepth(wall, room);
  if (height > depth + CONTAINMENT_EPSILON) {
    return { error: `${label} extends outside the room.` };
  }

  const length = wallLength(wall, room);
  const x = round(input.x);
  const y = round(input.y);

  let rawOffset;
  if (wall === "top") rawOffset = x;
  else if (wall === "right") rawOffset = y;
  else if (wall === "bottom") rawOffset = room.width - x;
  else rawOffset = room.length - y;

  const offset = round(rawOffset);
  const point = wallPoint(wall, offset, room);
  if (
    Math.abs(x - point.x) > CONTAINMENT_EPSILON ||
    Math.abs(y - point.y) > CONTAINMENT_EPSILON
  ) {
    return { error: `${label} must sit on its wall.` };
  }

  const start = offset - width / 2;
  const end = offset + width / 2;
  if (start < -CONTAINMENT_EPSILON || end > length + CONTAINMENT_EPSILON) {
    return { error: `${label} extends outside the wall.` };
  }

  return {
    x: point.x,
    y: point.y,
    width,
    height,
    rotation,
    wall,
    span: { wall, start, end },
  };
}

function validateLayerMetadata(input, catalogEntry, label) {
  const meta = {};

  if (input.label !== undefined) {
    if (typeof input.label !== "string") {
      return { error: `${label} has an invalid object name.` };
    }
    if (CONTROL_CHARS.test(input.label)) {
      return { error: `${label} object name contains invalid characters.` };
    }
    const customLabel = normalizeText(input.label);
    if (customLabel.length > 80) {
      return { error: `${label} object name must be 80 characters or fewer.` };
    }
    if (customLabel && customLabel !== catalogEntry.name) {
      meta.label = customLabel;
    }
  }

  if (input.hidden !== undefined && typeof input.hidden !== "boolean") {
    return { error: `${label} has an invalid hidden flag.` };
  }
  if (input.locked !== undefined && typeof input.locked !== "boolean") {
    return { error: `${label} has an invalid locked flag.` };
  }
  if (input.hidden === true) meta.hidden = true;
  if (input.locked === true) meta.locked = true;

  return { meta };
}

function validateFurnitureItem(input, index, room, context) {
  const label = `Furniture item ${index + 1}`;
  if (!isPlainObject(input)) return { error: `${label} is invalid.` };

  const catalogEntry =
    typeof input.type === "string" && Object.hasOwn(FURNITURE_CATALOG, input.type)
      ? FURNITURE_CATALOG[input.type]
      : null;
  const isArchitecture = catalogEntry?.kind === "architecture";

  const allowedKeys = new Set([
    "id",
    "type",
    "x",
    "y",
    "width",
    "height",
    "rotation",
    "properties",
    "label",
    "hidden",
    "locked",
  ]);
  if (isArchitecture) allowedKeys.add("wall");

  const unknownKeys = Object.keys(input).filter((key) => !allowedKeys.has(key));
  if (unknownKeys.length > 0) return { error: `${label} contains unsupported fields.` };

  const id = typeof input.id === "string" ? input.id.trim() : "";
  if (!FURNITURE_ID_PATTERN.test(id)) return { error: `${label} has an invalid identifier.` };
  if (context.seenIds.has(id)) {
    return { error: `${label} duplicates another furniture identifier.` };
  }

  if (!catalogEntry) return { error: `${label} has an unknown furniture type.` };

  const metadataResult = validateLayerMetadata(input, catalogEntry, label);
  if (metadataResult.error) return metadataResult;
  const metadata = metadataResult.meta;

  if (!isArchitecture) {
    const geometry = validateFurnitureItemGeometry(input, catalogEntry, label, room);
    if (geometry.error) return geometry;

    const propertiesResult = validateFurnitureProperties(input, catalogEntry, label);
    if (propertiesResult.error) return propertiesResult;

    context.seenIds.add(id);
    return {
      value: {
        id,
        type: input.type,
        name: catalogEntry.name,
        ...metadata,
        x: geometry.x,
        y: geometry.y,
        width: geometry.width,
        height: geometry.height,
        rotation: geometry.rotation,
        properties: propertiesResult.properties,
      },
    };
  }

  const geometry = validateArchitectureItemGeometry(input, catalogEntry, label, room);
  if (geometry.error) return geometry;

  const propertiesResult = validateArchitectureProperties(input, catalogEntry, label);
  if (propertiesResult.error) return propertiesResult;

  const wallSpans = context.wallSpans.get(geometry.wall) ?? [];
  const overlaps = wallSpans.some(
    (span) =>
      Math.min(span.end, geometry.span.end) - Math.max(span.start, geometry.span.start) >
      SPAN_OVERLAP_EPSILON,
  );
  if (overlaps) {
    return { error: `${label} overlaps another element on the same wall.` };
  }
  wallSpans.push({ start: geometry.span.start, end: geometry.span.end });
  context.wallSpans.set(geometry.wall, wallSpans);
  context.seenIds.add(id);

  return {
    value: {
      id,
      type: input.type,
      name: catalogEntry.name,
      ...metadata,
      x: geometry.x,
      y: geometry.y,
      width: geometry.width,
      height: geometry.height,
      rotation: geometry.rotation,
      wall: geometry.wall,
      properties: propertiesResult.properties,
    },
  };
}

export function validateFurnitureList(input, room) {
  if (!Array.isArray(input)) {
    return { value: null, error: "Furniture must be a list." };
  }
  if (input.length > MAX_FURNITURE_ITEMS) {
    return {
      value: null,
      error: `A room can hold up to ${MAX_FURNITURE_ITEMS} furniture items.`,
    };
  }

  const context = { seenIds: new Set(), wallSpans: new Map() };
  const items = [];

  for (let index = 0; index < input.length; index += 1) {
    const result = validateFurnitureItem(input[index], index, room, context);
    if (result.error) return { value: null, error: result.error };
    items.push(result.value);
  }

  return { value: items, error: null };
}
