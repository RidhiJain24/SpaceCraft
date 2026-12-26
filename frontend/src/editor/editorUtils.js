import {
  FURNITURE_CATALOG,
  FURNITURE_MIN_SIZE,
  getCategoryName,
  getFurniture,
  isArchitectureCatalogItem,
} from "./furnitureCatalog";
import {
  duplicateArchitectureItem,
  getArchitectureDimensions,
  getWallRotation,
  isValidWall,
  normalizeArchitectureItem,
} from "./architectureUtils";
import { createObjectId } from "./objectId";

export const WORLD_SCALE = { m: 64, ft: 20 };
export const ROOM_LIMITS = {
  m: { min: 1, max: 30, step: 0.1 },
  ft: { min: 3, max: 100, step: 0.5 },
};
export const MIN_ZOOM = 0.08;
export const MAX_ZOOM = 4;
export const MAX_FIT_ZOOM = 2.4;
export const FIT_EPSILON = 0.002;

const METRES_PER_FOOT = 0.3048;
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;

export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export function roundTo(value, digits = 3) {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function getWorldScale(unit) {
  return WORLD_SCALE[unit] ?? WORLD_SCALE.m;
}

export function unitLabel(unit) {
  return unit === "ft" ? "ft" : "m";
}

export function unitName(unit) {
  return unit === "ft" ? "feet" : "metres";
}

export function metresToUnit(metres, unit) {
  return unit === "ft" ? metres / METRES_PER_FOOT : metres;
}

export function unitToMetres(value, unit) {
  return unit === "ft" ? value * METRES_PER_FOOT : value;
}

export function getCatalogDimensions(catalogItem, unit) {
  if (isArchitectureCatalogItem(catalogItem)) {
    return getArchitectureDimensions(catalogItem, unit);
  }

  return {
    width: roundTo(metresToUnit(catalogItem.defaultWidth, unit), 3),
    height: roundTo(metresToUnit(catalogItem.defaultHeight, unit), 3),
  };
}

export function formatNumber(value, maxDecimals = 2) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return value
    .toFixed(maxDecimals)
    .replace(/(\.\d*?[1-9])0+$/, "$1")
    .replace(/\.0+$/, "");
}

export function formatMeasurement(value, unit, maxDecimals = 2) {
  return `${formatNumber(value, maxDecimals)} ${unitLabel(unit)}`;
}

export function formatRoomSize(room) {
  if (!room) return "—";
  return `${formatNumber(room.width)} × ${formatNumber(room.length)} ${unitLabel(room.unit)}`;
}

export function normalizeRotation(angle) {
  const wrapped = ((angle % 360) + 360) % 360;
  const rounded = roundTo(wrapped, 2);
  return rounded === 360 || rounded === 0 ? 0 : roundTo(rounded, 3);
}

export function rotateVector(x, y, degrees) {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return {
    x: x * cos - y * sin,
    y: x * sin + y * cos,
  };
}

export function getRotatedHalfExtents(width, height, rotation) {
  const radians = (rotation * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));

  return {
    halfWidth: (width * cos + height * sin) / 2,
    halfHeight: (width * sin + height * cos) / 2,
  };
}

export function dimensionsFitAtRotation(width, height, rotation, room) {
  const { halfWidth, halfHeight } = getRotatedHalfExtents(width, height, rotation);
  return (
    halfWidth * 2 <= room.width - FIT_EPSILON &&
    halfHeight * 2 <= room.length - FIT_EPSILON
  );
}

function scaledToRoom(width, height, rotation, room) {
  const minSize = FURNITURE_MIN_SIZE[room.unit] ?? FURNITURE_MIN_SIZE.m;
  let nextWidth = Math.max(width, minSize);
  let nextHeight = Math.max(height, minSize);

  const extents = getRotatedHalfExtents(nextWidth, nextHeight, rotation);
  const factor = Math.min(
    1,
    (room.width - FIT_EPSILON * 2) / (extents.halfWidth * 2),
    (room.length - FIT_EPSILON * 2) / (extents.halfHeight * 2),
  );

  if (factor < 1) {
    nextWidth = Math.max(minSize, nextWidth * factor);
    nextHeight = Math.max(minSize, nextHeight * factor);
  }

  nextWidth = roundTo(nextWidth, 3);
  nextHeight = roundTo(nextHeight, 3);

  // Rounding up by a fraction of a millimetre should never push a piece out.
  for (let pass = 0; pass < 4; pass += 1) {
    const check = getRotatedHalfExtents(nextWidth, nextHeight, rotation);
    if (
      check.halfWidth * 2 <= room.width - FIT_EPSILON &&
      check.halfHeight * 2 <= room.length - FIT_EPSILON
    ) {
      break;
    }
    nextWidth = Math.max(minSize, roundTo(nextWidth - 0.001, 3));
    nextHeight = Math.max(minSize, roundTo(nextHeight - 0.001, 3));
  }

  return { width: nextWidth, height: nextHeight };
}

export function clampCenterToRoom(item, room) {
  const { halfWidth, halfHeight } = getRotatedHalfExtents(item.width, item.height, item.rotation);
  const minX = halfWidth;
  const maxX = Math.max(halfWidth, room.width - halfWidth);
  const minY = halfHeight;
  const maxY = Math.max(halfHeight, room.length - halfHeight);

  return {
    ...item,
    x: roundTo(clamp(item.x, minX, maxX), 3),
    y: roundTo(clamp(item.y, minY, maxY), 3),
  };
}

export function fitItemToRoom(item, room) {
  const rotation = normalizeRotation(item.rotation);
  const { width, height } = scaledToRoom(item.width, item.height, rotation, room);
  return clampCenterToRoom(
    {
      ...item,
      width,
      height,
      rotation,
    },
    room,
  );
}

export function canRotateInRoom(item, rotation, room) {
  return dimensionsFitAtRotation(item.width, item.height, rotation, room);
}

export function getMaxFurnitureDimension(item, dimension, room) {
  const radians = (item.rotation * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  const availableWidth = room.width - FIT_EPSILON * 2;
  const availableLength = room.length - FIT_EPSILON * 2;
  const minSize = FURNITURE_MIN_SIZE[room.unit] ?? FURNITURE_MIN_SIZE.m;

  let max = Number.POSITIVE_INFINITY;

  if (dimension === "width") {
    if (cos > 1e-6) max = Math.min(max, (availableWidth - item.height * sin) / cos);
    if (sin > 1e-6) max = Math.min(max, (availableLength - item.height * cos) / sin);
  } else {
    if (sin > 1e-6) max = Math.min(max, (availableWidth - item.width * cos) / sin);
    if (cos > 1e-6) max = Math.min(max, (availableLength - item.width * sin) / cos);
  }

  if (!Number.isFinite(max)) max = Math.max(room.width, room.length);
  const floored = Math.floor((max + 1e-9) * 1000) / 1000;
  const current = dimension === "width" ? item.width : item.height;

  return Math.max(minSize, floored, current);
}

export function rotateFurnitureItem(item, rotation, room) {
  const normalized = normalizeRotation(rotation);
  if (!canRotateInRoom(item, normalized, room)) return null;
  return clampCenterToRoom({ ...item, rotation: normalized }, room);
}

export function createFurnitureId() {
  return createObjectId();
}

export function createFurniturePlacement(catalogItem, unit, coordinates = {}) {
  const dimensions = getCatalogDimensions(catalogItem, unit);
  return {
    id: createFurnitureId(),
    type: catalogItem.id,
    name: catalogItem.name,
    x: coordinates.x ?? 0,
    y: coordinates.y ?? 0,
    width: dimensions.width,
    height: dimensions.height,
    rotation: catalogItem.defaultRotation ?? 0,
    properties: { finish: catalogItem.defaultFinish },
  };
}

export function addFurnitureToRoom(catalogItem, room, coordinates) {
  const placement = createFurniturePlacement(catalogItem, room.unit, coordinates);
  return fitItemToRoom(placement, room);
}

export function moveFurnitureItem(item, x, y, room) {
  return clampCenterToRoom({ ...item, x: roundTo(x, 3), y: roundTo(y, 3) }, room);
}

export function resizeFurnitureItem(item, width, height, room) {
  return fitItemToRoom({ ...item, width, height }, room);
}

export function computeResizeFromPointer(startItem, pointer, corner, room) {
  const { sx, sy } = corner;
  const minSize = FURNITURE_MIN_SIZE[room.unit] ?? FURNITURE_MIN_SIZE.m;

  const localPointer = rotateVector(
    pointer.x - startItem.x,
    pointer.y - startItem.y,
    -startItem.rotation,
  );
  const anchorLocal = {
    x: (-sx * startItem.width) / 2,
    y: (-sy * startItem.height) / 2,
  };

  let width = Math.max(minSize, (localPointer.x - anchorLocal.x) * sx);
  let height = Math.max(minSize, (localPointer.y - anchorLocal.y) * sy);
  width = Math.min(width, room.width);
  height = Math.min(height, room.length);

  const extents = getRotatedHalfExtents(width, height, startItem.rotation);
  const factor = Math.min(
    1,
    (room.width - FIT_EPSILON * 2) / (extents.halfWidth * 2),
    (room.length - FIT_EPSILON * 2) / (extents.halfHeight * 2),
  );
  if (factor < 1) {
    width = Math.max(minSize, width * factor);
    height = Math.max(minSize, height * factor);
  }

  width = roundTo(width, 3);
  height = roundTo(height, 3);

  const anchorOffset = rotateVector(anchorLocal.x, anchorLocal.y, startItem.rotation);
  const anchorWorld = {
    x: startItem.x + anchorOffset.x,
    y: startItem.y + anchorOffset.y,
  };
  const centerOffset = rotateVector((sx * width) / 2, (sy * height) / 2, startItem.rotation);

  return fitItemToRoom(
    {
      ...startItem,
      x: anchorWorld.x + centerOffset.x,
      y: anchorWorld.y + centerOffset.y,
      width,
      height,
    },
    room,
  );
}

export function computeRotationFromPointer(item, pointer, room, { snap = false } = {}) {
  let degrees =
    (Math.atan2(pointer.y - item.y, pointer.x - item.x) * 180) / Math.PI + 90;

  if (snap) degrees = Math.round(degrees / 15) * 15;
  degrees = roundTo(degrees, 1);

  return rotateFurnitureItem(item, degrees, room);
}

export function cleanObjectLabel(rawValue) {
  if (typeof rawValue !== "string") return "";
  return rawValue
    .replace(new RegExp(CONTROL_CHARS.source, "g"), " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function getCustomLabel(item, catalogItem = null) {
  const catalog = catalogItem ?? getFurniture(item?.type);
  const label = cleanObjectLabel(item?.label);
  if (!label || label === catalog?.name) return "";
  return label;
}

export function getLayerMetadata(item, catalogItem = null) {
  const catalog = catalogItem ?? getFurniture(item?.type);
  const customLabel = getCustomLabel(item, catalog);

  return {
    label: customLabel,
    hidden: item?.hidden === true,
    locked: item?.locked === true,
  };
}

function layerMetadataPayload(item, catalogItem) {
  const meta = getLayerMetadata(item, catalogItem);
  const payload = {};
  if (meta.label) payload.label = meta.label;
  if (meta.hidden) payload.hidden = true;
  if (meta.locked) payload.locked = true;
  return payload;
}

export function duplicateFurnitureItem(item, room, items = []) {
  if (isArchitectureCatalogItem(getFurniture(item.type))) {
    return duplicateArchitectureItem(item, room, items);
  }

  const { hidden: _hidden, locked: _locked, ...copyable } = item;
  const offset = room.unit === "ft" ? 0.75 : 0.25;
  const offsets = [
    [offset, offset],
    [-offset, -offset],
    [offset, -offset],
    [-offset, offset],
  ];

  for (const [dx, dy] of offsets) {
    const candidate = fitItemToRoom(
      { ...copyable, id: createFurnitureId(), x: item.x + dx, y: item.y + dy },
      room,
    );
    if (candidate.x !== item.x || candidate.y !== item.y) return candidate;
  }

  return fitItemToRoom({ ...copyable, id: createFurnitureId() }, room);
}

// The server derives display names from its own catalogue allow-list, so the
// persistence payload only carries the editable fields. Architectural elements
// add their wall and the properties that their type supports; furniture keeps
// its original payload shape. Stacking order is the array order itself; layer
// name/visibility/lock metadata is only sent when it differs from defaults.
export function serializeFurniture(items = []) {
  return items.map((item) => {
    const catalogItem = getFurniture(item.type);
    const finish = item.properties?.finish ?? catalogItem?.defaultFinish ?? "linen";
    const layer = layerMetadataPayload(item, catalogItem);

    if (isArchitectureCatalogItem(catalogItem)) {
      const wall = isValidWall(item.wall) ? item.wall : "top";
      const properties = { finish };

      if (catalogItem.allowsSwing) {
        properties.swing = item.properties?.swing === "out" ? "out" : "in";
      }
      if (catalogItem.allowsHinge) {
        properties.hinge = item.properties?.hinge === "end" ? "end" : "start";
      }

      return {
        id: item.id,
        type: item.type,
        x: roundTo(item.x, 3),
        y: roundTo(item.y, 3),
        width: roundTo(item.width, 3),
        height: roundTo(item.height, 3),
        rotation: normalizeRotation(item.rotation),
        wall,
        properties,
        ...layer,
      };
    }

    return {
      id: item.id,
      type: item.type,
      x: roundTo(item.x, 3),
      y: roundTo(item.y, 3),
      width: roundTo(item.width, 3),
      height: roundTo(item.height, 3),
      rotation: normalizeRotation(item.rotation),
      properties: { finish },
      ...layer,
    };
  });
}

export function furnitureSnapshotKey(items = []) {
  return JSON.stringify(serializeFurniture(items));
}

export function normalizeRoomForClient(room) {
  if (!room) return null;
  return {
    name: room.name,
    width: Number(room.width),
    length: Number(room.length),
    unit: room.unit === "ft" ? "ft" : "m",
  };
}

export function normalizeFurnitureForClient(furniture = [], room = null) {
  return furniture
    .filter((item) => item && typeof item === "object" && getFurniture(item.type))
    .map((item) => {
      const catalogItem = getFurniture(item.type);
      const finish = item.properties?.finish ?? catalogItem?.defaultFinish ?? "linen";
      const layer = getLayerMetadata(item, catalogItem);
      const layerFields = {};
      if (layer.label) layerFields.label = layer.label;
      if (layer.hidden) layerFields.hidden = true;
      if (layer.locked) layerFields.locked = true;

      if (isArchitectureCatalogItem(catalogItem)) {
        if (room) {
          const normalized = normalizeArchitectureItem(
            {
              id: item.id,
              type: item.type,
              wall: item.wall,
              x: Number(item.x) || 0,
              y: Number(item.y) || 0,
              width:
                Number(item.width) || getArchitectureDimensions(catalogItem, room.unit).width,
              height: Number(item.height) || 0,
              rotation: Number(item.rotation) || 0,
              properties: {
                finish,
                swing: item.properties?.swing,
                hinge: item.properties?.hinge,
              },
              ...layerFields,
            },
            room,
          );
          if (normalized) return normalized;
        }

        const wall = isValidWall(item.wall) ? item.wall : "top";
        const properties = { finish };
        if (catalogItem.allowsSwing) {
          properties.swing = item.properties?.swing === "out" ? "out" : "in";
        }
        if (catalogItem.allowsHinge) {
          properties.hinge = item.properties?.hinge === "end" ? "end" : "start";
        }

        return {
          id: item.id,
          type: item.type,
          name: catalogItem.name,
          ...layerFields,
          x: Number(item.x) || 0,
          y: Number(item.y) || 0,
          width: Number(item.width) || catalogItem.defaultWidth,
          height: Number(item.height) || catalogItem.defaultHeight,
          rotation: getWallRotation(wall),
          wall,
          properties,
        };
      }

      return {
        id: item.id,
        type: item.type,
        name: catalogItem?.name ?? item.name,
        ...layerFields,
        x: Number(item.x) || 0,
        y: Number(item.y) || 0,
        width: Number(item.width) || 1,
        height: Number(item.height) || 1,
        rotation: normalizeRotation(Number(item.rotation) || 0),
        properties: { finish },
      };
    });
}

export function convertDimensionInput(rawValue, fromUnit, toUnit) {
  if (fromUnit === toUnit) return rawValue;
  const trimmed = String(rawValue ?? "").trim();
  if (!trimmed) return "";
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return rawValue;
  return String(roundTo(metresToUnit(unitToMetres(parsed, fromUnit), toUnit), 2));
}

export function validateRoomSetup({ name, width, length, unit }) {
  const errors = {};
  const normalizedName = String(name ?? "").trim().replace(/\s+/g, " ");

  if (!normalizedName) {
    errors.name = "Room name is required.";
  } else if (normalizedName.length > 80) {
    errors.name = "Room name must be 80 characters or fewer.";
  } else if (CONTROL_CHARS.test(normalizedName)) {
    errors.name = "Room name contains invalid characters.";
  }

  if (unit !== "m" && unit !== "ft") {
    errors.unit = "Choose metres or feet.";
  }

  const limits = ROOM_LIMITS[unit] ?? ROOM_LIMITS.m;
  const parsed = {};

  for (const [key, label] of [
    ["width", "Width"],
    ["length", "Length"],
  ]) {
    const raw = key === "width" ? width : length;
    const trimmed = String(raw ?? "").trim();
    if (!trimmed) {
      errors[key] = `${label} is required.`;
      continue;
    }
    const value = Number(trimmed);
    if (!Number.isFinite(value)) {
      errors[key] = `${label} must be a number.`;
      continue;
    }
    if (value <= 0) {
      errors[key] = `${label} must be greater than zero.`;
      continue;
    }
    if (value < limits.min || value > limits.max) {
      errors[key] = `${label} must be between ${limits.min} and ${limits.max} ${unitName(unit)}.`;
      continue;
    }
    parsed[key] = roundTo(value, 3);
  }

  if (Object.keys(errors).length > 0) return { values: null, errors };

  return {
    values: {
      name: normalizedName,
      width: parsed.width,
      length: parsed.length,
      unit,
    },
    errors,
  };
}

export function searchFurniture(query, categoryId = "all") {
  const needle = query.trim().toLowerCase();

  return FURNITURE_CATALOG.filter((item) => {
    if (categoryId !== "all" && item.category !== categoryId) return false;
    if (!needle) return true;

    const haystack = [
      item.name,
      item.description,
      getCategoryName(item.category),
      item.style,
      item.family,
      item.finishLabel,
      ...(item.keywords ?? []),
      ...(item.tags ?? []),
      ...(item.materials ?? []),
      ...(item.finishOptions ?? []),
      ...Object.values(item.traits ?? {}).map(String),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(needle);
  });
}
