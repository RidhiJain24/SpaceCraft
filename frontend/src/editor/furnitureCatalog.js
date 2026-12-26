import { BUILTIN_FURNITURE } from "./catalog/furnitureData";
import {
  ARCHITECTURE_MIN_WIDTH,
  ARCHITECTURE_WALL_LABELS,
  ARCHITECTURE_WALL_ROTATION,
  ARCHITECTURE_WALL_STARTS,
  ARCHITECTURE_WALLS,
  BUILTIN_ARCHITECTURE,
} from "./catalog/architectureCatalog";
import { CUSTOM_OBJECTS, getCustomObject } from "./catalog/customObjects";
import {
  EXPANDED_FURNITURE,
  withArchitectureMetadata,
  withLegacyMetadata,
} from "./catalog/expandedCatalog";

export const FURNITURE_DRAG_TYPE = "application/x-spacecraft-furniture";

export const FURNITURE_MIN_SIZE = {
  m: 0.2,
  ft: 0.5,
};

export const FURNITURE_CATEGORIES = [
  { id: "living", name: "Living Room" },
  { id: "bedroom", name: "Bedroom" },
  { id: "kitchen", name: "Kitchen" },
  { id: "architecture", name: "Doors & Windows" },
  { id: "dining", name: "Dining" },
  { id: "office", name: "Office" },
  { id: "bathroom", name: "Bathroom" },
  { id: "lighting", name: "Decor & Lighting" },
  { id: "storage", name: "Storage" },
];

export const FINISHES = [
  {
    id: "linen",
    name: "Oat Linen",
    primary: "#d8c9b4",
    secondary: "#eee5d8",
    dark: "#8d7b66",
  },
  {
    id: "clay",
    name: "Terracotta Clay",
    primary: "#b66a4c",
    secondary: "#d99f85",
    dark: "#7b4430",
  },
  {
    id: "olive",
    name: "Olive Grove",
    primary: "#83846a",
    secondary: "#b8b79d",
    dark: "#525443",
  },
  {
    id: "walnut",
    name: "Walnut",
    primary: "#70533f",
    secondary: "#a3836a",
    dark: "#443126",
  },
  {
    id: "oak",
    name: "Pale Oak",
    primary: "#c7a77e",
    secondary: "#e3cfb2",
    dark: "#806546",
  },
  {
    id: "charcoal",
    name: "Charcoal",
    primary: "#46433e",
    secondary: "#77726b",
    dark: "#292724",
  },
  {
    id: "brass",
    name: "Aged Brass",
    primary: "#b2925d",
    secondary: "#dec99f",
    dark: "#705a36",
  },
];

export const FINISH_BY_ID = Object.fromEntries(FINISHES.map((finish) => [finish.id, finish]));
export const FINISH_KEYS = FINISHES.map((finish) => finish.id);

// The merged catalogue keeps built-ins, architectural elements and the (empty)
// custom registry conceptually separate while exposing one stable interface.
export const FURNITURE_CATALOG = [
  ...BUILTIN_FURNITURE.map(withLegacyMetadata),
  ...EXPANDED_FURNITURE,
  ...BUILTIN_ARCHITECTURE.map(withArchitectureMetadata),
  ...CUSTOM_OBJECTS,
];

export const FURNITURE_BY_ID = Object.fromEntries(
  FURNITURE_CATALOG.map((item) => [item.id, item]),
);

export {
  ARCHITECTURE_MIN_WIDTH,
  ARCHITECTURE_WALL_LABELS,
  ARCHITECTURE_WALL_ROTATION,
  ARCHITECTURE_WALL_STARTS,
  ARCHITECTURE_WALLS,
};

export function getFurniture(type) {
  return FURNITURE_BY_ID[type] ?? getCustomObject(type);
}

export function getCategoryName(categoryId) {
  return FURNITURE_CATEGORIES.find((category) => category.id === categoryId)?.name ?? categoryId;
}

export function isArchitectureCatalogItem(item) {
  return item?.kind === "architecture";
}

export function isArchitectureType(type) {
  return isArchitectureCatalogItem(getFurniture(type));
}

export function getObjectKind(typeOrItem) {
  if (typeOrItem && typeof typeOrItem === "object" && typeOrItem.kind) {
    return typeOrItem.kind;
  }
  const type = typeof typeOrItem === "string" ? typeOrItem : typeOrItem?.type;
  return getFurniture(type)?.kind ?? "furniture";
}

export function getRenderLayer(typeOrItem) {
  const type = typeof typeOrItem === "string" ? typeOrItem : typeOrItem?.type;
  return getFurniture(type)?.renderLayer ?? 2;
}
