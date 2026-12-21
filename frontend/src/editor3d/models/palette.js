import { FINISH_BY_ID } from "../../editor/furnitureCatalog";

export function paletteFor(finish) {
  return FINISH_BY_ID[finish] ?? FINISH_BY_ID.linen;
}

export const WOOD_DARK = "#5a4534";
export const WOOD_MID = "#8a6b50";
export const WOOD_LIGHT = "#b39878";
export const METAL = "#8f8c86";
export const STEEL = "#b7babb";
export const CHROME = "#c8cdcd";
export const HARDWARE = "#b2925d";
export const CERAMIC = "#f2ede4";
export const STONE = "#d6cfc2";
export const CHARCOAL = "#34312d";
export const BLACK = "#1f1d1b";
export const GLASS = "#cfe0df";
export const LINEN = "#f6f1e8";
export const MATTRESS = "#f1e9dc";
export const LEAF_A = "#6f7d55";
export const LEAF_B = "#586847";
export const LEAF_C = "#87956d";
export const SOIL = "#56473a";
export const BULB = "#ffe3a8";
export const BOOK_COLORS = [
  "#b05f3c",
  "#72735e",
  "#8a7560",
  "#c8a77e",
  "#52493f",
  "#d6c4ad",
  "#9a5a43",
];

export const GLASS_OPTS = {
  roughness: 0.08,
  metalness: 0.08,
  opacity: 0.32,
  transparent: true,
  depthWrite: false,
  doubleSide: true,
};
export const MIRROR_OPTS = { roughness: 0.08, metalness: 0.72 };
export const METAL_OPTS = { roughness: 0.42, metalness: 0.55 };
export const BRASS_OPTS = { roughness: 0.38, metalness: 0.6 };
export const DARK_METAL_OPTS = { roughness: 0.45, metalness: 0.45 };
export const CERAMIC_OPTS = { roughness: 0.35, metalness: 0.02 };
export const FABRIC_OPTS = { roughness: 0.92, metalness: 0 };
export const EMISSIVE_BULB = {
  roughness: 0.4,
  metalness: 0,
  emissive: "#ffca7a",
  emissiveIntensity: 1.35,
};
