export const OUTLINE = "#3a332c";
export const PAPER = "#f7f2e9";
export const BOOK_COLORS = [
  "#b05f3c",
  "#72735e",
  "#8a7560",
  "#c8a77e",
  "#52493f",
  "#d6c4ad",
  "#9a5a43",
];

export function fade(hex, alpha) {
  const value = String(hex).replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function clampRatio(value, min, max) {
  return Math.min(max, Math.max(min, Number(value) || 0));
}

export function roundedRectPoints(x, y, width, height, r) {
  const radius = Math.min(r, width / 2, height / 2);
  return [
    x + radius, y,
    x + width - radius, y,
    x + width, y + radius,
    x + width, y + height - radius,
    x + width - radius, y + height,
    x + radius, y + height,
    x, y + height - radius,
    x, y + radius,
  ];
}
