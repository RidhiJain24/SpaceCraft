import {
  ARCHITECTURE_MIN_WIDTH,
  ARCHITECTURE_WALL_ROTATION,
  ARCHITECTURE_WALLS,
  getFurniture,
  isArchitectureCatalogItem,
} from "./furnitureCatalog";
import { createObjectId } from "./objectId";

const METRES_PER_FOOT = 0.3048;
const EPSILON = 1e-6;
const GEOMETRY_TOLERANCE = 1e-3;

const WALL_TANGENT = {
  top: { x: 1, y: 0 },
  right: { x: 0, y: 1 },
  bottom: { x: -1, y: 0 },
  left: { x: 0, y: -1 },
};

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function roundTo(value, digits = 3) {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function floorTo(value, digits = 3) {
  const factor = 10 ** digits;
  return Math.floor((value + 1e-9) * factor) / factor;
}

function metresToUnit(metres, unit) {
  return unit === "ft" ? metres / METRES_PER_FOOT : metres;
}

function normalizeDegrees(value) {
  const wrapped = ((Number(value) % 360) + 360) % 360;
  return wrapped === 360 ? 0 : roundTo(wrapped, 3);
}

export function getArchitectureMinWidth(unit) {
  return ARCHITECTURE_MIN_WIDTH[unit] ?? ARCHITECTURE_MIN_WIDTH.m;
}

export function isValidWall(wall) {
  return ARCHITECTURE_WALLS.includes(wall);
}

export function getWallRotation(wall) {
  return ARCHITECTURE_WALL_ROTATION[wall] ?? 0;
}

export function getWallLength(wall, room) {
  return wall === "left" || wall === "right" ? room.length : room.width;
}

export function getPerpendicularRoomDepth(wall, room) {
  return wall === "left" || wall === "right" ? room.width : room.length;
}

export function getArchitectureHeight(catalogItem, width, unit) {
  if (!catalogItem) return 0;
  if (catalogItem.heightRule === "width") return roundTo(width);
  if (catalogItem.heightRule === "halfWidth") return roundTo(width / 2);
  const fixedDepth = catalogItem.fixedDepth ?? 0.2;
  return roundTo(metresToUnit(fixedDepth, unit));
}

export function getArchitectureDimensions(catalogItem, unit) {
  const width = roundTo(metresToUnit(catalogItem.defaultWidth, unit));
  return { width, height: getArchitectureHeight(catalogItem, width, unit) };
}

export function getWallPoint(wall, offset, room) {
  if (wall === "right") return { x: room.width, y: roundTo(offset) };
  if (wall === "bottom") return { x: roundTo(room.width - offset), y: room.length };
  if (wall === "left") return { x: 0, y: roundTo(room.length - offset) };
  return { x: roundTo(offset), y: 0 };
}

export function getArchitectureOffset(item, room) {
  if (item.wall === "right") return roundTo(item.y);
  if (item.wall === "bottom") return roundTo(room.width - item.x);
  if (item.wall === "left") return roundTo(room.length - item.y);
  return roundTo(item.x);
}

export function getArchitectureSpan(item, room) {
  const offset = getArchitectureOffset(item, room);
  const width = roundTo(Number(item.width) || 0);
  return {
    start: roundTo(offset - width / 2),
    end: roundTo(offset + width / 2),
    center: offset,
    width,
  };
}

export function spansOverlap(a, b) {
  return Math.min(a.end, b.end) - Math.max(a.start, b.start) > EPSILON;
}

export function getWallBlockers(wall, room, items = [], ignoreId = null) {
  return items
    .filter(
      (item) =>
        item &&
        item.id !== ignoreId &&
        item.wall === wall &&
        isArchitectureCatalogItem(getFurniture(item.type)),
    )
    .map((item) => getArchitectureSpan(item, room))
    .sort((a, b) => a.start - b.start);
}

function mergeSpans(spans) {
  const merged = [];
  for (const span of spans) {
    const current = merged[merged.length - 1];
    if (current && span.start <= current.end + EPSILON) {
      current.end = Math.max(current.end, span.end);
    } else {
      merged.push({ start: span.start, end: span.end });
    }
  }
  return merged;
}

export function getFreeWallSegments(wall, room, items = [], ignoreId = null) {
  const wallLength = getWallLength(wall, room);
  const blockers = mergeSpans(getWallBlockers(wall, room, items, ignoreId));
  const segments = [];
  let cursor = 0;

  for (const blocker of blockers) {
    const start = clamp(blocker.start, 0, wallLength);
    const end = clamp(blocker.end, 0, wallLength);
    if (start > cursor + EPSILON) {
      segments.push({ start: cursor, end: Math.min(start, wallLength) });
    }
    cursor = Math.max(cursor, end);
  }

  if (cursor < wallLength - EPSILON) {
    segments.push({ start: cursor, end: wallLength });
  }

  return segments.filter((segment) => segment.end - segment.start > EPSILON);
}

function maxWidthForType(catalogItem, room, wall) {
  const wallLength = getWallLength(wall, room);
  const roomDepth = getPerpendicularRoomDepth(wall, room);
  if (catalogItem.heightRule === "width") return Math.min(wallLength, roomDepth);
  if (catalogItem.heightRule === "halfWidth") return Math.min(wallLength, roomDepth * 2);
  const fixedDepth = metresToUnit(catalogItem.fixedDepth ?? 0.2, room.unit);
  return fixedDepth > roomDepth + GEOMETRY_TOLERANCE ? 0 : wallLength;
}

export function getArchitectureMaxWidth(item, room, items = []) {
  const catalogItem = getFurniture(item.type);
  if (!isArchitectureCatalogItem(catalogItem)) return 0;

  const wallLength = getWallLength(item.wall, room);
  const offset = getArchitectureOffset(item, room);
  const blockers = mergeSpans(getWallBlockers(item.wall, room, items, item.id));

  let maxWidth = Math.min(
    wallLength,
    maxWidthForType(catalogItem, room, item.wall),
    2 * Math.min(offset, wallLength - offset),
  );

  let freeStart = 0;
  let freeEnd = wallLength;

  for (const blocker of blockers) {
    if (blocker.end <= offset + EPSILON) {
      freeStart = Math.max(freeStart, blocker.end);
    } else if (blocker.start >= offset - EPSILON) {
      freeEnd = Math.min(freeEnd, blocker.start);
    } else {
      return 0;
    }
  }

  maxWidth = Math.min(maxWidth, 2 * Math.min(offset - freeStart, freeEnd - offset));
  if (!Number.isFinite(maxWidth) || maxWidth < getArchitectureMinWidth(room.unit)) return 0;
  return floorTo(maxWidth);
}

export function buildArchitectureItem(catalogItem, room, options = {}) {
  if (!isArchitectureCatalogItem(catalogItem)) return null;

  const wall = isValidWall(options.wall) ? options.wall : "top";
  const defaultDimensions = getArchitectureDimensions(catalogItem, room.unit);
  const width = roundTo(
    Math.max(getArchitectureMinWidth(room.unit), Number(options.width) || defaultDimensions.width),
  );
  const offset = roundTo(options.offset ?? width / 2);
  const point = getWallPoint(wall, offset, room);
  const properties = {
    finish: options.finish ?? catalogItem.defaultFinish ?? "linen",
  };

  if (catalogItem.allowsSwing) {
    properties.swing = options.swing === "out" ? "out" : "in";
  }
  if (catalogItem.allowsHinge) {
    properties.hinge = options.hinge === "end" ? "end" : "start";
  }

  const item = {
    id: options.id ?? createObjectId(),
    type: catalogItem.id,
    name: catalogItem.name,
    x: point.x,
    y: point.y,
    width,
    height: getArchitectureHeight(catalogItem, width, room.unit),
    rotation: getWallRotation(wall),
    wall,
    properties,
  };

  const customLabel =
    typeof options.label === "string"
      ? options.label
          .replace(/[\u0000-\u001F\u007F]/g, " ")
          .trim()
          .replace(/\s+/g, " ")
      : "";
  if (customLabel && customLabel !== catalogItem.name) {
    item.label = customLabel;
  }
  if (options.hidden === true) item.hidden = true;
  if (options.locked === true) item.locked = true;

  return item;
}

function wallFromRotation(rotation) {
  const normalized = normalizeDegrees(rotation);
  if (normalized === 90) return "right";
  if (normalized === 180) return "bottom";
  if (normalized === 270) return "left";
  return "top";
}

export function normalizeArchitectureItem(item, room) {
  const catalogItem = getFurniture(item.type);
  if (!isArchitectureCatalogItem(catalogItem)) return item;

  const wall = isValidWall(item.wall) ? item.wall : wallFromRotation(item.rotation);
  const wallLength = getWallLength(wall, room);
  const defaultWidth = getArchitectureDimensions(catalogItem, room.unit).width;
  const typeMax = maxWidthForType(catalogItem, room, wall);
  const maxWidth = Math.max(
    getArchitectureMinWidth(room.unit),
    floorTo(Math.min(wallLength, typeMax)),
  );
  const width = roundTo(
    clamp(Number(item.width) || defaultWidth, getArchitectureMinWidth(room.unit), maxWidth),
  );
  const rawOffset = getArchitectureOffset({ ...item, wall }, room);
  const offset = roundTo(
    clamp(
      Number.isFinite(rawOffset) ? rawOffset : width / 2,
      width / 2,
      Math.max(width / 2, wallLength - width / 2),
    ),
  );

  return buildArchitectureItem(catalogItem, room, {
    id: item.id,
    wall,
    offset,
    width,
    finish: item.properties?.finish,
    swing: item.properties?.swing,
    hinge: item.properties?.hinge,
    label: item.label,
    hidden: item.hidden,
    locked: item.locked,
  });
}

export function canPlaceArchitecture(candidate, room, items = [], options = {}) {
  const catalogItem = getFurniture(candidate?.type);
  if (!isArchitectureCatalogItem(catalogItem)) return false;
  if (!isValidWall(candidate.wall)) return false;

  const wallLength = getWallLength(candidate.wall, room);
  const width = roundTo(Number(candidate.width));
  const height = roundTo(Number(candidate.height));
  const minWidth = getArchitectureMinWidth(room.unit);

  if (!Number.isFinite(width) || !Number.isFinite(height)) return false;
  if (width < minWidth - EPSILON) return false;
  if (normalizeDegrees(candidate.rotation) !== getWallRotation(candidate.wall)) return false;

  const expectedHeight = getArchitectureHeight(catalogItem, width, room.unit);
  if (Math.abs(height - expectedHeight) > GEOMETRY_TOLERANCE) return false;
  if (height > getPerpendicularRoomDepth(candidate.wall, room) + GEOMETRY_TOLERANCE) return false;

  const span = getArchitectureSpan(candidate, room);
  if (span.start < -EPSILON || span.end > wallLength + EPSILON) return false;

  const expectedPoint = getWallPoint(candidate.wall, span.center, room);
  if (
    Math.abs(candidate.x - expectedPoint.x) > GEOMETRY_TOLERANCE ||
    Math.abs(candidate.y - expectedPoint.y) > GEOMETRY_TOLERANCE
  ) {
    return false;
  }

  const ignoreId = options.ignoreId ?? candidate.id;
  const blockers = getWallBlockers(candidate.wall, room, items, ignoreId);
  return !blockers.some((blocker) => spansOverlap(span, blocker));
}

export function findFreeSlotOnWall(catalogItem, room, items = [], options = {}) {
  if (!isArchitectureCatalogItem(catalogItem)) return null;

  const wall = isValidWall(options.wall) ? options.wall : "top";
  const wallLength = getWallLength(wall, room);
  const minWidth = getArchitectureMinWidth(room.unit);
  const typeMax = maxWidthForType(catalogItem, room, wall);
  if (typeMax <= 0) return null;

  const maxWidth = floorTo(Math.min(wallLength, typeMax));
  if (maxWidth < minWidth - EPSILON) return null;

  const defaultWidth = getArchitectureDimensions(catalogItem, room.unit).width;
  let width = roundTo(Number(options.width) || defaultWidth);

  if (options.allowShrink !== false) {
    width = roundTo(clamp(width, minWidth, maxWidth));
  } else if (width < minWidth - EPSILON || width > maxWidth + EPSILON) {
    return null;
  } else {
    width = roundTo(clamp(width, minWidth, maxWidth));
  }

  const widthMm = Math.round(width * 1000);
  const segments = getFreeWallSegments(wall, room, items, options.ignoreId);
  const preferredOffset = Number.isFinite(options.preferredOffset)
    ? options.preferredOffset
    : wallLength / 2;
  const preferredMm = Math.round(preferredOffset * 1000);

  let best = null;

  for (const segment of segments) {
    const startMm = Math.round(segment.start * 1000);
    const endMm = Math.round(segment.end * 1000);
    const minCenterMm = Math.ceil(startMm + widthMm / 2 - EPSILON);
    const maxCenterMm = Math.floor(endMm - widthMm / 2 + EPSILON);
    if (minCenterMm > maxCenterMm) continue;

    const centerMm = clamp(preferredMm, minCenterMm, maxCenterMm);
    const distance =
      preferredMm < minCenterMm
        ? minCenterMm - preferredMm
        : preferredMm > maxCenterMm
          ? preferredMm - maxCenterMm
          : 0;

    if (best && distance >= best.distance) continue;

    const candidate = buildArchitectureItem(catalogItem, room, {
      id: options.id,
      wall,
      offset: centerMm / 1000,
      width,
      finish: options.finish,
      swing: options.swing,
      hinge: options.hinge,
      label: options.label,
      hidden: options.hidden,
      locked: options.locked,
    });

    if (candidate && canPlaceArchitecture(candidate, room, items, { ignoreId: options.ignoreId })) {
      best = { candidate, distance };
    }
  }

  return best?.candidate ?? null;
}

export function getWallTangent(wall) {
  return WALL_TANGENT[wall] ?? WALL_TANGENT.top;
}

function projectPointToWalls(point, room) {
  const x = Number(point?.x) || 0;
  const y = Number(point?.y) || 0;
  const topX = clamp(x, 0, room.width);
  const rightY = clamp(y, 0, room.length);
  const bottomX = clamp(x, 0, room.width);
  const leftY = clamp(y, 0, room.length);

  return [
    {
      wall: "top",
      offset: topX,
      distance: Math.hypot(x - topX, y),
    },
    {
      wall: "right",
      offset: rightY,
      distance: Math.hypot(x - room.width, y - rightY),
    },
    {
      wall: "bottom",
      offset: room.width - bottomX,
      distance: Math.hypot(x - bottomX, y - room.length),
    },
    {
      wall: "left",
      offset: room.length - leftY,
      distance: Math.hypot(x, y - leftY),
    },
  ].sort((a, b) => a.distance - b.distance);
}

export function findArchitectureDropPlacement(
  catalogItem,
  room,
  items,
  point,
  options = {},
) {
  if (!isArchitectureCatalogItem(catalogItem)) return null;

  for (const entry of projectPointToWalls(point, room)) {
    const placement = findFreeSlotOnWall(catalogItem, room, items, {
      ...options,
      wall: entry.wall,
      preferredOffset: entry.offset,
    });
    if (placement) return placement;
  }

  return null;
}

export function findFirstArchitectureSlot(catalogItem, room, items, options = {}) {
  if (!isArchitectureCatalogItem(catalogItem)) return null;

  for (const wall of ARCHITECTURE_WALLS) {
    const placement = findFreeSlotOnWall(catalogItem, room, items, {
      ...options,
      wall,
      preferredOffset: getWallLength(wall, room) / 2,
    });
    if (placement) return placement;
  }

  return null;
}

export function moveArchitectureAlongWall(item, offset, room, items = []) {
  const catalogItem = getFurniture(item.type);
  if (!isArchitectureCatalogItem(catalogItem)) return item;

  const next = findFreeSlotOnWall(catalogItem, room, items, {
    wall: item.wall,
    preferredOffset: offset,
    width: item.width,
    allowShrink: false,
    ignoreId: item.id,
    id: item.id,
    finish: item.properties?.finish,
    swing: item.properties?.swing,
    hinge: item.properties?.hinge,
    label: item.label,
    hidden: item.hidden,
    locked: item.locked,
  });

  return next ?? item;
}

export function resizeArchitectureWidth(item, width, room, items = []) {
  const catalogItem = getFurniture(item.type);
  if (!isArchitectureCatalogItem(catalogItem)) return item;

  const parsed = Number(width);
  if (!Number.isFinite(parsed)) return item;

  const minWidth = getArchitectureMinWidth(room.unit);
  const maxWidth = Math.max(minWidth, getArchitectureMaxWidth(item, room, items));
  const nextWidth = roundTo(clamp(parsed, minWidth, maxWidth));
  const candidate = buildArchitectureItem(catalogItem, room, {
    id: item.id,
    wall: item.wall,
    offset: getArchitectureOffset(item, room),
    width: nextWidth,
    finish: item.properties?.finish,
    swing: item.properties?.swing,
    hinge: item.properties?.hinge,
    label: item.label,
    hidden: item.hidden,
    locked: item.locked,
  });

  return candidate && canPlaceArchitecture(candidate, room, items, { ignoreId: item.id })
    ? candidate
    : item;
}

export function resizeArchitectureFromPointer(item, pointer, room, items = []) {
  const tangent = getWallTangent(item.wall);
  const localX =
    (pointer.x - item.x) * tangent.x + (pointer.y - item.y) * tangent.y;
  return resizeArchitectureWidth(item, Math.abs(localX) * 2, room, items);
}

export function changeArchitectureWall(item, wall, room, items = []) {
  if (!isValidWall(wall)) return null;
  if (wall === item.wall) return item;

  const catalogItem = getFurniture(item.type);
  if (!isArchitectureCatalogItem(catalogItem)) return null;

  const oldLength = getWallLength(item.wall, room);
  const newLength = getWallLength(wall, room);
  const ratio = oldLength > 0 ? getArchitectureOffset(item, room) / oldLength : 0.5;

  return findFreeSlotOnWall(catalogItem, room, items, {
    wall,
    preferredOffset: ratio * newLength,
    width: item.width,
    allowShrink: false,
    ignoreId: item.id,
    id: item.id,
    finish: item.properties?.finish,
    swing: item.properties?.swing,
    hinge: item.properties?.hinge,
    label: item.label,
    hidden: item.hidden,
    locked: item.locked,
  });
}

export function duplicateArchitectureItem(item, room, items = []) {
  const catalogItem = getFurniture(item.type);
  if (!isArchitectureCatalogItem(catalogItem)) return null;

  const id = createObjectId();
  const gap = room.unit === "ft" ? 0.5 : 0.15;
  const offset = getArchitectureOffset(item, room);
  const sameWall = findFreeSlotOnWall(catalogItem, room, items, {
    wall: item.wall,
    preferredOffset: offset + item.width + gap,
    width: item.width,
    allowShrink: false,
    id,
    finish: item.properties?.finish,
    swing: item.properties?.swing,
    hinge: item.properties?.hinge,
    label: item.label,
  });
  if (sameWall) return sameWall;

  for (const wall of ARCHITECTURE_WALLS) {
    if (wall === item.wall) continue;
    const placement = findFreeSlotOnWall(catalogItem, room, items, {
      wall,
      preferredOffset: getWallLength(wall, room) / 2,
      width: item.width,
      allowShrink: false,
      id,
      finish: item.properties?.finish,
      swing: item.properties?.swing,
      hinge: item.properties?.hinge,
      label: item.label,
    });
    if (placement) return placement;
  }

  return null;
}

export function snapArchitectureDrag(item, pointer, room, items = []) {
  const catalogItem = getFurniture(item.type);
  if (!isArchitectureCatalogItem(catalogItem)) return null;

  return findArchitectureDropPlacement(catalogItem, room, items, pointer, {
    width: item.width,
    allowShrink: false,
    ignoreId: item.id,
    id: item.id,
    finish: item.properties?.finish,
    swing: item.properties?.swing,
    hinge: item.properties?.hinge,
    label: item.label,
    hidden: item.hidden,
    locked: item.locked,
  });
}

// Allowed range for the wall-centre offset so the element stays on the wall and
// cannot cross an adjacent opening. Used by the properties field bounds.
export function getArchitectureOffsetBounds(item, room, items = []) {
  const wallLength = getWallLength(item.wall, room);
  const width = roundTo(Number(item.width) || 0);
  const offset = getArchitectureOffset(item, room);
  let min = width / 2;
  let max = wallLength - width / 2;

  for (const blocker of getWallBlockers(item.wall, room, items, item.id)) {
    if (blocker.end <= offset - width / 2 + EPSILON) {
      min = Math.max(min, blocker.end + width / 2);
    } else if (blocker.start >= offset + width / 2 - EPSILON) {
      max = Math.min(max, blocker.start - width / 2);
    }
  }

  return {
    min: roundTo(Math.max(width / 2, min)),
    max: roundTo(Math.min(wallLength - width / 2, Math.max(width / 2, max))),
  };
}
