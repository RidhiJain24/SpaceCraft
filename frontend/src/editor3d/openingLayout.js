import { getFurniture, isArchitectureCatalogItem } from "../editor/furnitureCatalog";
import { getArchitectureOffset } from "../editor/architectureUtils";
import { DOOR_HEAD, WINDOW_HEAD, WINDOW_SILL } from "./constants";

export const WALLS = ["top", "right", "bottom", "left"];

export function getWallLengthMetres(wall, room, factor) {
  const units = wall === "left" || wall === "right" ? room.length : room.width;
  return units * factor;
}

export function getElementOffsetMetres(item, room, factor) {
  return getArchitectureOffset(item, room) * factor;
}

export function isOpeningItem(item) {
  if (!item || item.hidden === true) return false;
  const catalogItem = getFurniture(item.type);
  return (
    isArchitectureCatalogItem(catalogItem) &&
    (catalogItem.elementType === "door" || catalogItem.elementType === "window")
  );
}

export function getOpeningVertical(item) {
  const catalogItem = getFurniture(item.type);
  if (!isArchitectureCatalogItem(catalogItem)) return null;
  if (catalogItem.elementType === "door") {
    return { type: "door", sill: 0, top: DOOR_HEAD, height: DOOR_HEAD };
  }
  if (catalogItem.elementType === "window") {
    return {
      type: "window",
      sill: WINDOW_SILL,
      top: WINDOW_HEAD,
      height: WINDOW_HEAD - WINDOW_SILL,
    };
  }
  return null;
}

// Returns the real wall openings for one wall, in wall-local metres measured
// along the wall from its clockwise start corner (top-left, top-right,
// bottom-right, bottom-left). Hidden elements stay excluded just like the 2D
// wall renderer.
export function getWallOpenings(wall, room, items = [], factor = 1, wallLength) {
  const length = wallLength ?? getWallLengthMetres(wall, room, factor);
  return items
    .filter((item) => item && item.wall === wall && isOpeningItem(item))
    .map((item) => {
      const vertical = getOpeningVertical(item);
      const width = Math.max(0, Number(item.width) * factor);
      const center = getElementOffsetMetres(item, room, factor);
      const rawStart = center - width / 2;
      const rawEnd = center + width / 2;
      const start = Math.max(0, Math.min(length, rawStart));
      const end = Math.max(start, Math.min(length, rawEnd));
      return {
        id: item.id,
        type: vertical.type,
        center,
        width,
        start,
        end,
        sill: vertical.sill,
        top: Math.min(vertical.top, vertical.height + vertical.sill),
      };
    })
    .filter((opening) => opening.end - opening.start > 0.004)
    .sort((a, b) => a.start - b.start);
}

// Splits a wall into solid boxes around its openings. Returns boxes in local
// wall coordinates: x along the wall, y up. `bounds` lets corner walls keep
// their full corner return while perpendicular walls stop at the return.
export function buildWallPieces(
  wallLength,
  openings = [],
  thickness,
  roomHeight,
  bounds = { start: -thickness / 2, end: wallLength + thickness / 2 },
) {
  const pieces = [];
  const limit = bounds.end;
  let cursor = bounds.start;

  for (const opening of openings) {
    let start = Math.max(0, opening.start);
    let end = Math.min(wallLength, opening.end);
    if (start < cursor) start = Math.min(end, cursor);
    if (end <= start + 1e-4) continue;

    if (start > cursor + 1e-4) {
      pieces.push({ x0: cursor, x1: start, y0: 0, y1: roomHeight });
    }
    if (opening.sill > 0.001) {
      pieces.push({ x0: start, x1: end, y0: 0, y1: Math.min(opening.sill, roomHeight) });
    }
    if (opening.top < roomHeight - 0.001) {
      pieces.push({
        x0: start,
        x1: end,
        y0: Math.max(0, opening.top),
        y1: roomHeight,
      });
    }
    cursor = Math.max(cursor, end);
  }

  if (cursor < limit - 1e-4) {
    pieces.push({ x0: cursor, x1: limit, y0: 0, y1: roomHeight });
  }

  return pieces;
}

// Baseboards only stop at full-height door openings; windows sit above them.
export function buildBaseboardSegments(wallLength, openings = [], bounds = { start: 0, end: wallLength }) {
  const doors = openings
    .filter((opening) => opening.sill <= 0.001)
    .map((opening) => ({
      start: Math.max(bounds.start, Math.min(wallLength, opening.start)),
      end: Math.min(bounds.end, Math.max(bounds.start, Math.min(wallLength, opening.end))),
    }))
    .filter((door) => door.end > door.start)
    .sort((a, b) => a.start - b.start);
  const segments = [];
  let cursor = bounds.start;

  for (const door of doors) {
    if (door.start > cursor + 1e-3) segments.push({ start: cursor, end: door.start });
    cursor = Math.max(cursor, door.end);
  }
  if (cursor < bounds.end - 1e-3) segments.push({ start: cursor, end: bounds.end });
  return segments.filter((segment) => segment.end - segment.start > 0.004);
}
