// Shared dimensions and unit helpers for the 3D room viewer. Everything in the
// 3D scene is expressed in real-world metres; the 2D editor keeps room and
// furniture coordinates in the room's chosen unit (metres or feet).
export const METRES_PER_FOOT = 0.3048;

export function unitToMetres(value, unit) {
  const numeric = Number(value) || 0;
  return unit === "ft" ? numeric * METRES_PER_FOOT : numeric;
}

export const ROOM_HEIGHT = 2.7;
export const WALL_THICKNESS = 0.16;
export const FLOOR_THICKNESS = 0.12;

export const DOOR_HEAD = 2.08;
export const WINDOW_SILL = 0.92;
export const WINDOW_HEAD = 2.16;

import { EXPANDED_FURNITURE_HEIGHTS } from "../editor/catalog/expandedCatalog";

// Vertical furniture heights are not stored in the 2D plan, so each catalogue
// type gets a realistic default height (metres) used only for the 3D preview.
export const FURNITURE_HEIGHTS = {
  // Living
  sofa: 0.86,
  loveseat: 0.84,
  "sectional-sofa": 0.86,
  armchair: 0.84,
  recliner: 0.96,
  "coffee-table": 0.42,
  "media-console": 0.52,
  ottoman: 0.42,
  // Bedroom
  bed: 0.56,
  "king-bed": 0.58,
  "single-bed": 0.54,
  wardrobe: 2.1,
  "tall-wardrobe": 2.2,
  nightstand: 0.55,
  dresser: 0.86,
  // Kitchen
  "kitchen-cabinet": 0.9,
  "kitchen-island": 0.92,
  "pantry-cabinet": 2.0,
  refrigerator: 1.85,
  "kitchen-sink": 0.9,
  dishwasher: 0.86,
  "range-cooker": 0.92,
  // Dining
  "dining-table": 0.76,
  "round-dining-table": 0.76,
  "dining-chair": 0.88,
  "dining-bench": 0.46,
  "bar-stool": 0.78,
  sideboard: 0.82,
  // Office
  desk: 0.76,
  "l-shaped-desk": 0.76,
  "office-chair": 0.96,
  "filing-cabinet": 0.65,
  // Bathroom
  bathtub: 0.56,
  shower: 2.05,
  "bathroom-vanity": 0.86,
  toilet: 0.78,
  "pedestal-sink": 0.86,
  "towel-radiator": 1.05,
  "washing-machine": 0.86,
  // Storage
  bookshelf: 1.85,
  "storage-cabinet": 0.95,
  "hall-bench": 0.48,
  "shoe-cabinet": 0.85,
  "chest-of-drawers": 0.96,
  // Decor & Lighting
  "floor-lamp": 1.65,
  "table-lamp": 0.55,
  "pendant-light": 1.75,
  "area-rug": 0.02,
  "round-rug": 0.02,
  "indoor-plant": 0.98,
  "floor-mirror": 1.68,
  ...EXPANDED_FURNITURE_HEIGHTS,
};

export const DEFAULT_FURNITURE_HEIGHT = 0.82;

export function getFurnitureHeight(type) {
  return FURNITURE_HEIGHTS[type] ?? DEFAULT_FURNITURE_HEIGHT;
}
