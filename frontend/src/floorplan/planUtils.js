import {
  CONNECTION_SHORT_LABELS,
  DEFAULT_MATERIAL_IDS,
  DEFAULT_MATERIALS,
  INTERIOR_CONNECTION_TYPES,
  PLAN_LIMITS,
  ROOM_TYPE_IDS,
  createId,
  defaultPricing,
  formatMeasurement,
  metresToUnit,
} from "./constants";
import {
  computeSharedWalls,
  edgeLength,
  edgeMidpointFloor,
  edgeSegmentFloor,
  getSharedSegments,
  isSimplePolygon,
  normalizeAbsolutePolygon,
  normalizeRoomGeometry,
  openingSpan,
  polygonArea,
  polygonBounds,
  polygonCentroid,
  polygonPerimeter,
  polygonsOverlapInterior,
  rectContainedInPolygon,
  resolveConnectionGeometry,
  roomPolygonFloor,
  round3,
  snapValue,
  validateLocalPlan,
} from "./geometry";
import { getCatalogDimensions } from "../editor/editorUtils";
import { FURNITURE_BY_ID, FINISH_KEYS } from "../editor/furnitureCatalog";

export function createEmptyPlan(overrides = {}) {
  return {
    name: "Untitled floor plan",
    unit: "m",
    width: 12,
    length: 10,
    rooms: [],
    connections: [],
    pricing: defaultPricing(),
    budget: { total: 0, roomBudgets: {} },
    ...overrides,
  };
}

// Ensure records loaded from disk have every pricing/budget/material key the
// editor expects. The server already normalizes these; this keeps local state
// resilient if an older response is missing an optional field.
export function hydratePlan(raw) {
  const base = createEmptyPlan();
  if (!raw) return base;
  const pricing = raw.pricing ?? {};
  const connectionRates = {
    ...base.pricing.connectionRates,
    ...(pricing.connectionRates ?? {}),
  };
  const materials =
    Array.isArray(pricing.materials) && pricing.materials.length > 0
      ? pricing.materials.map((material) => ({ ...material }))
      : base.pricing.materials;
  // Older plans may not have assigned every finish category yet. Self-heal the
  // material list so their rooms validate and can be saved again.
  const presentCategories = new Set(materials.map((material) => material.category));
  for (const material of DEFAULT_MATERIALS) {
    if (!presentCategories.has(material.category) && !materials.some((entry) => entry.id === material.id)) {
      materials.push({ ...material });
      presentCategories.add(material.category);
    }
  }
  const resolveRoomFinish = (value, category) => {
    if (materials.some((material) => material.id === value && material.category === category)) {
      return value;
    }
    const preferred = DEFAULT_MATERIAL_IDS[category];
    if (materials.some((material) => material.id === preferred && material.category === category)) {
      return preferred;
    }
    return (
      materials.find((material) => material.category === category)?.id ??
      DEFAULT_MATERIAL_IDS[category]
    );
  };
  return {
    ...raw,
    name: raw.name ?? base.name,
    unit: raw.unit ?? "m",
    width: raw.width ?? base.width,
    length: raw.length ?? base.length,
    rooms: (raw.rooms ?? []).map((room) => {
      const polygon = Array.isArray(room.polygon) ? room.polygon : [];
      const bounds = polygon.length > 0 ? polygonBounds(polygon) : null;
      return {
        ...room,
        width:
          typeof room.width === "number" && Number.isFinite(room.width)
            ? room.width
            : bounds?.width ?? room.width,
        length:
          typeof room.length === "number" && Number.isFinite(room.length)
            ? room.length
            : bounds?.length ?? room.length,
        area:
          typeof room.area === "number" && Number.isFinite(room.area)
            ? room.area
            : polygon.length > 0
              ? round3(polygonArea(polygon))
              : room.area,
        flooringMaterialId: resolveRoomFinish(room.flooringMaterialId, "flooring"),
        wallMaterialId: resolveRoomFinish(room.wallMaterialId, "wall"),
        ceilingMaterialId: resolveRoomFinish(room.ceilingMaterialId, "ceiling"),
        items: (room.items ?? []).map((item) => {
          const next = {
            ...item,
            rotation: item.rotation ?? 0,
          };
          if (item.kind === "builtin") {
            const catalogDefault = FURNITURE_BY_ID[item.type]?.defaultFinish;
            const currentFinish = item.properties?.finish;
            const finish = FINISH_KEYS.includes(currentFinish)
              ? currentFinish
              : FINISH_KEYS.includes(catalogDefault)
                ? catalogDefault
                : "linen";
            return {
              ...next,
              properties: { ...(item.properties ?? {}), finish },
            };
          }
          return next;
        }),
      };
    }),
    connections: raw.connections ?? [],
    pricing: {
      ...base.pricing,
      ...pricing,
      connectionRates,
      materials,
      unitRates: { ...(pricing.unitRates ?? {}) },
    },
    budget: {
      total: raw.budget?.total ?? 0,
      roomBudgets: { ...(raw.budget?.roomBudgets ?? {}) },
    },
  };
}

export function defaultFinishes() {
  return {
    flooringMaterialId: DEFAULT_MATERIAL_IDS.flooring,
    wallMaterialId: DEFAULT_MATERIAL_IDS.wall,
    ceilingMaterialId: DEFAULT_MATERIAL_IDS.ceiling,
  };
}

// Convert every stored length in a plan between metres and feet. Rates stay
// per square metre / per item (matching server-side estimation), and budgets
// keep their currency amounts.
export function convertPlanToUnit(plan, nextUnit) {
  if (!plan || plan.unit === nextUnit) return plan;
  const ratio = nextUnit === "ft" ? 1 / 0.3048 : 0.3048;
  const conv = (value) => round3(value * ratio);
  return {
    ...plan,
    unit: nextUnit,
    width: conv(plan.width),
    length: conv(plan.length),
    rooms: (plan.rooms ?? []).map((room) => ({
      ...room,
      x: conv(room.x),
      y: conv(room.y),
      width: conv(room.width),
      length: conv(room.length),
      area: round3((room.area ?? polygonArea(room.polygon)) * ratio * ratio),
      polygon: (room.polygon ?? []).map((point) => ({
        x: round3(point.x * ratio),
        y: round3(point.y * ratio),
      })),
      items: (room.items ?? []).map((item) => ({
        ...item,
        x: conv(item.x),
        y: conv(item.y),
        width: conv(item.width),
        height: conv(item.height),
      })),
    })),
    connections: (plan.connections ?? []).map((connection) => ({
      ...connection,
      x: conv(connection.x),
      y: conv(connection.y),
      width: conv(connection.width),
    })),
    estimate: undefined,
    sharedWalls: undefined,
  };
}

export function findOpeningOnPlan(plan, connectionId) {
  const connection = (plan.connections ?? []).find((entry) => entry.id === connectionId);
  if (!connection) return null;
  const rooms = plan.rooms ?? [];
  const geometry = resolveConnectionGeometry(connection, rooms);
  if (!geometry) return null;
  const length = Math.hypot(geometry.bx - geometry.ax, geometry.by - geometry.ay);
  const tangent = geometry.tangent ?? {
    x: (geometry.bx - geometry.ax) / (length || 1),
    y: (geometry.by - geometry.ay) / (length || 1),
  };
  const start = Math.max(0, Math.min(length, geometry.along - connection.width / 2));
  const end = Math.max(0, Math.min(length, geometry.along + connection.width / 2));
  return { connection, geometry, length, tangent, start, end };
}

export function setOpeningAlong(plan, connectionId, along, widthOverride) {
  const found = findOpeningOnPlan(plan, connectionId);
  if (!found) return { error: "That opening no longer sits on a wall." };
  const width = widthOverride ?? found.connection.width;
  const maxAlong = Math.max(width / 2, found.length - width / 2);
  if (found.length < width - 0.001) {
    return { error: "This opening is wider than the wall it sits on." };
  }
  const clampedAlong = Math.max(width / 2, Math.min(maxAlong, along));
  const x = round3(found.geometry.ax + found.tangent.x * clampedAlong);
  const y = round3(found.geometry.ay + found.tangent.y * clampedAlong);
  return updateConnectionWithValidation(plan, connectionId, { x, y, width });
}

export function roomShapePoints(shape, width, length) {
  const w = round3(width);
  const l = round3(length);
  if (shape === "square") {
    return [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: w },
      { x: 0, y: w },
    ];
  }
  if (shape === "lshape") {
    const armX = round3(Math.max(w * 0.48, w - w * 0.42));
    const armY = round3(Math.max(l * 0.5, l * 0.55));
    return [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: armY },
      { x: armX, y: armY },
      { x: armX, y: l },
      { x: 0, y: l },
    ];
  }
  return [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: l },
    { x: 0, y: l },
  ];
}

export function createRoom({
  name = "New room",
  type = "living",
  shape = "rectangle",
  width,
  length,
  x = 0,
  y = 0,
  polygon,
  existingIds = [],
}) {
  let id = createId("room");
  while (existingIds.includes(id)) id = createId("room");
  let normalized;
  if (Array.isArray(polygon) && polygon.length >= 3) {
    normalized = normalizeAbsolutePolygon(polygon);
  } else {
    const w = shape === "square" ? width : width;
    const l = shape === "square" ? width : length;
    const points = roomShapePoints(shape, w, l).map((point) => ({
      x: point.x + x,
      y: point.y + y,
    }));
    normalized = normalizeAbsolutePolygon(points);
  }
  if (!normalized) return null;
  return {
    id,
    name: name.trim() || "New room",
    type: ROOM_TYPE_IDS.includes(type) ? type : "custom",
    x: normalized.x,
    y: normalized.y,
    width: normalized.width,
    length: normalized.length,
    area: normalized.area,
    polygon: normalized.polygon,
    ...defaultFinishes(),
    items: [],
  };
}

export function findFreeRectPosition(plan, width, length, { step, padding = 0 } = {}) {
  if (width > plan.width || length > plan.length) return null;
  const unitStep = step ?? (plan.unit === "ft" ? 0.5 : 0.25);
  const preview = (x, y) => ({
    id: "preview-room-0001",
    name: "Preview",
    type: "living",
    x,
    y,
    width,
    length,
    polygon: [
      { x: 0, y: 0 },
      { x: width, y: 0 },
      { x: width, y: length },
      { x: 0, y: length },
    ],
    items: [],
  });
  const maxX = Math.max(0, plan.width - width);
  const maxY = Math.max(0, plan.length - length);
  for (let row = 0; ; row += 1) {
    const yy = Math.min(round3(row * unitStep), round3(maxY));
    for (let col = 0; ; col += 1) {
      let xx = Math.min(round3(col * unitStep), round3(maxX));
      if (padding > 0) {
        xx = Math.min(Math.max(padding, xx), Math.max(padding, maxX - padding));
      }
      const candidate = preview(xx, yy);
      if (!plan.rooms?.some((room) => polygonsOverlapInterior(candidate, room))) {
        return { x: round3(candidate.x), y: round3(yy) };
      }
      if (xx >= maxX - 1e-9 || col * unitStep >= maxX) break;
    }
    if (yy >= maxY - 1e-9 || row * unitStep >= maxY) break;
  }
  return null;
}

export function roomPreviewRect(plan, shape, width, length) {
  const w = shape === "square" ? width : width;
  const l = shape === "square" ? width : length;
  const spot = findFreeRectPosition(plan, w, l);
  return spot;
}

export function buildRoomFromDialog(plan, options) {
  const shape = options.shape ?? "rectangle";
  const width = shape === "square" ? options.width : options.width;
  const length = shape === "square" ? options.width : options.length;
  const existingIds = (plan.rooms ?? []).map((room) => room.id);
  const autoSpot =
    options.x === undefined || options.y === undefined
      ? findFreeRectPosition(plan, width, length)
      : { x: options.x, y: options.y };
  if (!autoSpot) return { error: "There isn't enough open floor space for that room. Enlarge the floor or move existing rooms first." };
  const room = createRoom({
    name: options.name,
    type: options.type,
    shape,
    width,
    length,
    x: autoSpot.x,
    y: autoSpot.y,
    existingIds,
  });
  if (!room) return { error: "We couldn't build that room shape." };
  return { room };
}

export function findCatalogPlacement(room, width, height, unit, { rotation = null, step } = {}) {
  const minSize = PLAN_LIMITS.itemMinSize[unit] ?? PLAN_LIMITS.itemMinSize.m;
  if (width < minSize || height < minSize) return null;
  const rotations = rotation === null ? [0, 90] : [rotation];
  const gridStep = step ?? (unit === "ft" ? 0.5 : 0.125);
  const bounds = polygonBounds(room.polygon);
  for (const rot of rotations) {
    const radians = (rot * Math.PI) / 180;
    const cos = Math.abs(Math.cos(radians));
    const sin = Math.abs(Math.sin(radians));
    const halfW = (width * cos + height * sin) / 2;
    const halfH = (width * sin + height * cos) / 2;
    const startX = bounds.minX + halfW;
    const endX = bounds.maxX - halfW;
    const startY = bounds.minY + halfH;
    const endY = bounds.maxY - halfH;
    if (endX < startX - 1e-6 || endY < startY - 1e-6) continue;
    const candidates = [];
    const center = polygonCentroid(room.polygon);
    candidates.push({
      x: Math.min(Math.max(center.x, startX), endX),
      y: Math.min(Math.max(center.y, startY), endY),
    });
    if (rectContainedInPolygon(center.x, center.y, width, height, rot, room.polygon) &&
      center.x >= startX - 1e-6 && center.x <= endX + 1e-6 &&
      center.y >= startY - 1e-6 && center.y <= endY + 1e-6) {
      return { x: round3(center.x), y: round3(center.y), rotation: rot };
    }
    // Use a coarse stride that still visits every grid cell for normal rooms,
    // and switches to a bounded diagonal/row scan for very large rooms.
    const cols = Math.max(1, Math.ceil((endX - startX) / gridStep));
    const rows = Math.max(1, Math.ceil((endY - startY) / gridStep));
    const stride = Math.max(1, Math.ceil(Math.sqrt((cols * rows) / 2400)));
    for (let row = 0; row <= rows; row += stride) {
      for (let col = 0; col <= cols; col += stride) {
        const x = Math.min(endX, startX + col * gridStep);
        const y = Math.min(endY, startY + row * gridStep);
        if (x < startX - 1e-6 || y < startY - 1e-6) continue;
        if (rectContainedInPolygon(x, y, width, height, rot, room.polygon)) {
          return { x: round3(x), y: round3(y), rotation: rot };
        }
      }
    }
    // Also test the far edges explicitly in case the stride skipped them.
    for (const x of [startX, endX, (startX + endX) / 2]) {
      for (const y of [startY, endY, (startY + endY) / 2]) {
        if (rectContainedInPolygon(x, y, width, height, rot, room.polygon)) {
          return { x: round3(x), y: round3(y), rotation: rot };
        }
      }
    }
  }
  return null;
}

export function addCatalogItemToRoom(room, type, unit) {
  const catalogItem = FURNITURE_BY_ID[type];
  if (!catalogItem || catalogItem.kind !== "furniture") return null;
  if ((room.items?.length ?? 0) >= PLAN_LIMITS.maxItemsPerRoom) {
    return { error: `This room already holds ${PLAN_LIMITS.maxItemsPerRoom} objects.` };
  }
  const dims = getCatalogDimensions(catalogItem, unit);
  let placement = findCatalogPlacement(room, dims.width, dims.height, unit);
  if (!placement) {
    return { error: `There isn't enough free floor space in ${room.name} for a ${catalogItem.name.toLowerCase()}. Enlarge the room or edit its boundary first.` };
  }
  const item = {
    id: createId("item"),
    kind: "builtin",
    type,
    x: placement.x,
    y: placement.y,
    width: round3(dims.width),
    height: round3(dims.height),
    rotation: placement.rotation,
    properties: { finish: catalogItem.defaultFinish },
  };
  return { item };
}

export function addCustomItemToRoom(room, model, unit) {
  if (!model?.id) return { error: "Choose a model from your library." };
  if ((room.items?.length ?? 0) >= PLAN_LIMITS.maxItemsPerRoom) {
    return { error: `This room already holds ${PLAN_LIMITS.maxItemsPerRoom} objects.` };
  }
  const baseMetres = 1.2;
  let width = round3(metresToUnit(baseMetres, unit));
  let height = width;
  for (const factor of [1, 0.85, 0.7, 0.55, 0.4]) {
    width = round3(metresToUnit(baseMetres, unit) * factor);
    height = width;
    const placement = findCatalogPlacement(room, width, height, unit);
    if (placement) {
      return {
        item: {
          id: createId("item"),
          kind: "custom",
          modelId: model.id,
          label: model.name,
          x: placement.x,
          y: placement.y,
          width,
          height,
          rotation: placement.rotation,
          modelAvailable: true,
        },
      };
    }
  }
  return { error: `There isn't enough free floor space in ${room.name} for this model. Enlarge the room or make space first.` };
}

export function duplicateItemInRoom(room, item, unit) {
  if (!item) return null;
  const existing = room.items ?? [];
  if (existing.length >= PLAN_LIMITS.maxItemsPerRoom) return { error: `This room already holds ${PLAN_LIMITS.maxItemsPerRoom} objects.` };
  const offsets = [
    [0.25, 0.25],
    [-0.25, 0.25],
    [0.25, -0.25],
    [-0.25, -0.25],
    [0.5, 0],
    [0, 0.5],
    [-0.5, 0],
    [0, -0.5],
  ];
  for (const [dx, dy] of offsets) {
    const x = round3(item.x + dx);
    const y = round3(item.y + dy);
    if (rectContainedInPolygon(x, y, item.width, item.height, item.rotation, room.polygon)) {
      const copy = {
        ...item,
        id: createId("item"),
        x,
        y,
        label: item.label ? `${item.label} copy`.slice(0, 80) : undefined,
        properties: item.properties ? { ...item.properties } : undefined,
      };
      if (!copy.label) delete copy.label;
      return { item: copy };
    }
  }
  const placement = findCatalogPlacement(room, item.width, item.height, unit, { rotation: item.rotation });
  if (placement) {
    return {
      item: {
        ...item,
        id: createId("item"),
        x: placement.x,
        y: placement.y,
        label: item.label ? `${item.label} copy`.slice(0, 80) : undefined,
        properties: item.properties ? { ...item.properties } : undefined,
      },
    };
  }
  return { error: "There isn't enough free floor space to duplicate this object." };
}

export function duplicateRoomInPlan(plan, roomId) {
  const room = (plan.rooms ?? []).find((entry) => entry.id === roomId);
  if (!room) return { error: "Room not found." };
  if ((plan.rooms ?? []).length >= PLAN_LIMITS.maxRooms) {
    return { error: `A floor plan can hold at most ${PLAN_LIMITS.maxRooms} rooms.` };
  }
  const step = plan.unit === "ft" ? 0.5 : 0.25;
  const maxX = Math.round((plan.width - room.width) * 1000) / 1000;
  const maxY = Math.round((plan.length - room.length) * 1000) / 1000;
  const tryPosition = (x, y) => {
    if (x < -0.01 || y < -0.01 || x > maxX + 0.01 || y > maxY + 0.01) return null;
    const candidateBase = {
      ...room,
      id: createId("room"),
      name: `${room.name} copy`.slice(0, 80),
      x: round3(x),
      y: round3(y),
      items: (room.items ?? []).map((item) => ({ ...item, id: createId("item") })),
    };
    if (new Set(candidateBase.items.map((item) => item.id)).size !== candidateBase.items.length) return null;
    const overlaps = plan.rooms.some((other) => polygonsOverlapInterior(candidateBase, other));
    if (overlaps) return null;
    const validation = validateLocalPlan({ ...plan, rooms: [...plan.rooms, candidateBase] });
    if (!validation.valid) return null;
    return candidateBase;
  };
  // Try nearby offsets first.
  for (const [dx, dy] of [
    [room.width, 0],
    [0, room.length],
    [step, step],
    [-step, step],
    [step, -step],
  ]) {
    const x = snapValue(room.x + dx, step);
    const y = snapValue(room.y + dy, step);
    const candidate = tryPosition(x, y);
    if (candidate) return { room: candidate };
  }
  // Then scan the floor.
  for (let row = 0; ; row += 1) {
    const y = Math.min(round3(row * step), maxY);
    for (let col = 0; ; col += 1) {
      const x = Math.min(round3(col * step), maxX);
      const candidate = tryPosition(x, y);
      if (candidate) return { room: candidate };
      if (x >= maxX - 1e-9 || col * step >= maxX) break;
    }
    if (y >= maxY - 1e-9 || row * step >= maxY) break;
  }
  return { error: "There isn't enough open floor space to duplicate this room. Enlarge the floor or move rooms first." };
}

export function addVertexAtEdgeMidpoint(room, edgeIndex) {
  const a = room.polygon[edgeIndex];
  const b = room.polygon[(edgeIndex + 1) % room.polygon.length];
  if (!a || !b) return null;
  if (room.polygon.length >= PLAN_LIMITS.maxVerticesPerRoom) return null;
  const abs = roomPolygonFloor(room);
  const mid = { x: round3((abs[edgeIndex].x + abs[(edgeIndex + 1) % abs.length].x) / 2), y: round3((abs[edgeIndex].y + abs[(edgeIndex + 1) % abs.length].y) / 2) };
  const nextAbs = [...abs];
  nextAbs.splice(edgeIndex + 1, 0, mid);
  const normalized = normalizeAbsolutePolygon(nextAbs);
  if (!normalized) return null;
  return {
    ...room,
    x: normalized.x,
    y: normalized.y,
    width: normalized.width,
    length: normalized.length,
    area: normalized.area,
    polygon: normalized.polygon,
  };
}

export function removeVertexFromRoom(room, vertexIndex) {
  if (room.polygon.length <= 3) return null;
  const abs = roomPolygonFloor(room).filter((_, index) => index !== vertexIndex);
  if (abs.length < 3) return null;
  const normalized = normalizeAbsolutePolygon(abs);
  if (!normalized) return null;
  const candidatePolygon = normalized.polygon;
  if (!isSimplePolygon(candidatePolygon)) return null;
  return {
    ...room,
    x: normalized.x,
    y: normalized.y,
    width: normalized.width,
    length: normalized.length,
    area: normalized.area,
    polygon: candidatePolygon,
  };
}

export function updateRoomVertexAbsolute(room, vertexIndex, absPoint) {
  const abs = roomPolygonFloor(room);
  if (vertexIndex < 0 || vertexIndex >= abs.length) return null;
  abs[vertexIndex] = { x: round3(absPoint.x), y: round3(absPoint.y) };
  const normalized = normalizeAbsolutePolygon(abs);
  if (!normalized || !isSimplePolygon(normalized.polygon)) return null;
  return {
    ...room,
    x: normalized.x,
    y: normalized.y,
    width: normalized.width,
    length: normalized.length,
    area: normalized.area,
    polygon: normalized.polygon,
  };
}

export function updateRoomEdge(room, edgeIndex, { length, angle }) {
  const points = room.polygon;
  const i = edgeIndex;
  const j = (edgeIndex + 1) % points.length;
  if (!points[i] || !points[j]) return null;
  const startAbs = { x: room.x + points[i].x, y: room.y + points[i].y };
  const nextLength = length === undefined ? edgeLength(room, i) : length;
  const nextAngle =
    angle === undefined
      ? (Math.atan2(points[j].y - points[i].y, points[j].x - points[i].x) * 180) / Math.PI
      : angle;
  if (!Number.isFinite(nextLength) || nextLength <= 0 || !Number.isFinite(nextAngle)) return null;
  const radians = (nextAngle * Math.PI) / 180;
  const abs = roomPolygonFloor(room);
  abs[j] = {
    x: round3(startAbs.x + nextLength * Math.cos(radians)),
    y: round3(startAbs.y + nextLength * Math.sin(radians)),
  };
  const normalized = normalizeAbsolutePolygon(abs);
  if (!normalized || !isSimplePolygon(normalized.polygon)) return null;
  return {
    ...room,
    x: normalized.x,
    y: normalized.y,
    width: normalized.width,
    length: normalized.length,
    area: normalized.area,
    polygon: normalized.polygon,
  };
}

export function moveRoomInPlan(room, x, y) {
  const normalized = normalizeRoomGeometry({ ...room, x: round3(x), y: round3(y) });
  return normalized;
}

export function updateItemInRoom(room, itemId, patch) {
  return {
    ...room,
    items: (room.items ?? []).map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
  };
}

// Scale a room's polygon to new overall bounds while keeping its local shape
// (rectangle, L-shape or custom polygon). Position x / y stays anchored.
export function resizeRoom(room, nextWidth, nextLength) {
  if (!room || !Number.isFinite(nextWidth) || !Number.isFinite(nextLength)) return null;
  const bounds = polygonBounds(room.polygon);
  if (bounds.width <= 1e-6 || bounds.length <= 1e-6) return null;
  if (nextWidth <= 0 || nextLength <= 0) return null;
  const sx = nextWidth / bounds.width;
  const sy = nextLength / bounds.length;
  const polygon = room.polygon.map((point) => ({
    x: round3(point.x * sx),
    y: round3(point.y * sy),
  }));
  if (!isSimplePolygon(polygon)) return null;
  const nextBounds = polygonBounds(polygon);
  return {
    ...room,
    width: round3(nextBounds.width),
    length: round3(nextBounds.length),
    area: round3(polygonArea(polygon)),
    polygon,
  };
}

// Resize a room inside a plan and move openings owned by / attached to that
// room with its boundary. Without this, shrinking or stretching a room leaves
// its doors and windows behind on the old wall and validation rejects the edit.
export function resizeRoomInPlan(plan, roomId, nextWidth, nextLength) {
  const room = (plan?.rooms ?? []).find((entry) => entry.id === roomId);
  if (!room) return { error: "Select a room first." };
  const bounds = polygonBounds(room.polygon ?? []);
  if (bounds.width <= 1e-6 || bounds.length <= 1e-6) {
    return { error: "That room size isn't valid for this boundary." };
  }
  if (!Number.isFinite(nextWidth) || !Number.isFinite(nextLength) || nextWidth <= 0 || nextLength <= 0) {
    return { error: "Room dimensions must be positive numbers." };
  }
  const nextRoom = resizeRoom(room, nextWidth, nextLength);
  if (!nextRoom) {
    return { error: "That room size isn't valid for this boundary." };
  }
  const sx = nextWidth / bounds.width;
  const sy = nextLength / bounds.length;
  const connections = (plan.connections ?? []).map((connection) => {
    if (connection.fromRoomId !== roomId && connection.toRoomId !== roomId) {
      return connection;
    }
    if (typeof connection.x !== "number" || typeof connection.y !== "number") {
      return connection;
    }
    return {
      ...connection,
      x: round3(room.x + (connection.x - room.x) * sx),
      y: round3(room.y + (connection.y - room.y) * sy),
    };
  });
  return {
    room: nextRoom,
    plan: {
      ...plan,
      rooms: (plan.rooms ?? []).map((entry) =>
        entry.id === roomId ? nextRoom : entry,
      ),
      connections,
    },
  };
}

export function clampRoomTransform(plan, room) {
  return room;
}

// ---------------------------------------------------------------------------
// Openings
// ---------------------------------------------------------------------------

function defaultOpeningWidth(type, unit) {
  const metres = type === "door" || type === "entrance" ? 0.9 : 1.2;
  return round3(metresToUnit(metres, unit));
}

export function sharedWallsForRoom(plan, roomId) {
  return computeSharedWalls(plan.rooms ?? []).filter(
    (wall) => wall.roomA === roomId || wall.roomB === roomId,
  );
}

export function exteriorEdgesForRoom(plan, room) {
  const others = (plan.rooms ?? []).filter((other) => other.id !== room.id);
  const shared = [];
  for (const other of others) {
    for (const segment of getSharedSegments(room, other)) shared.push(segment);
  }
  const edges = [];
  for (let edgeIndex = 0; edgeIndex < room.polygon.length; edgeIndex += 1) {
    const segment = edgeSegmentFloor(room, edgeIndex);
    const length = edgeLength(room, edgeIndex);
    // Determine how much of this edge is shared with other rooms.
    let sharedLength = 0;
    for (const sharedSeg of shared) {
      const aDx = segment.bx - segment.ax;
      const aDy = segment.by - segment.ay;
      const aLen = Math.hypot(aDx, aDy) || 1;
      const ux = aDx / aLen;
      const uy = aDy / aLen;
      const sDx = sharedSeg.bx - sharedSeg.ax;
      const sDy = sharedSeg.by - sharedSeg.ay;
      const sLen = Math.hypot(sDx, sDy);
      if (sLen < 1e-6) continue;
      if (Math.abs(ux * (sDy / sLen) - uy * (sDx / sLen)) > 0.03) continue;
      const d1 = Math.abs((sharedSeg.ax - segment.ax) * uy - (sharedSeg.ay - segment.ay) * ux);
      if (d1 > 0.04) continue;
      const t1 = (sharedSeg.ax - segment.ax) * ux + (sharedSeg.ay - segment.ay) * uy;
      const t2 = (sharedSeg.bx - segment.ax) * ux + (sharedSeg.by - segment.ay) * uy;
      const lo = Math.max(0, Math.min(t1, t2));
      const hi = Math.min(aLen, Math.max(t1, t2));
      if (hi > lo) sharedLength += hi - lo;
    }
    const freeLength = length - sharedLength;
    const minOpening = PLAN_LIMITS.minOpeningWidth[plan.unit] ?? PLAN_LIMITS.minOpeningWidth.m;
    if (freeLength >= minOpening + 0.02) {
      edges.push({
        edgeIndex,
        segment,
        length,
        freeLength: round3(freeLength),
        midpoint: edgeMidpointFloor(room, edgeIndex),
      });
    }
  }
  return edges;
}

function candidateAlongSegment(segment, width, fraction) {
  const dx = segment.bx - segment.ax;
  const dy = segment.by - segment.ay;
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) return null;
  const half = width / 2;
  if (length < width + 0.02) return null;
  const margin = half + 0.015;
  const usable = length - margin * 2;
  const along = margin + usable * fraction;
  const ux = dx / length;
  const uy = dy / length;
  return {
    x: round3(segment.ax + ux * along),
    y: round3(segment.ay + uy * along),
    along,
    length,
  };
}

const FRACTION_ORDER = [0.5, 0.35, 0.65, 0.22, 0.78, 0.12, 0.88, 0.05, 0.95];

function tryConnectionPlacements(plan, { type, fromRoomId, toRoomId, segment, widthOverride }) {
  const maxWidth = PLAN_LIMITS.maxOpeningWidth[plan.unit] ?? PLAN_LIMITS.maxOpeningWidth.m;
  const minWidth = PLAN_LIMITS.minOpeningWidth[plan.unit] ?? PLAN_LIMITS.minOpeningWidth.m;
  const length = Math.hypot(segment.bx - segment.ax, segment.by - segment.ay);
  let width = Math.min(widthOverride ?? defaultOpeningWidth(type, plan.unit), maxWidth);
  width = Math.min(width, round3(length - 0.04));
  if (width < minWidth) {
    return { error: `This wall is too short for a ${CONNECTION_SHORT_LABELS[type].toLowerCase()} (needs at least ${formatMeasurement(minWidth, plan.unit)}).` };
  }
  let lastError = "";
  for (const fraction of FRACTION_ORDER) {
    const pos = candidateAlongSegment(segment, width, fraction);
    if (!pos) continue;
    const connection = {
      id: createId("conn"),
      type,
      fromRoomId,
      ...(INTERIOR_CONNECTION_TYPES.includes(type) ? { toRoomId } : {}),
      x: pos.x,
      y: pos.y,
      width,
    };
    const validation = validateLocalPlan({ ...plan, connections: [...(plan.connections ?? []), connection] });
    if (validation.valid) return { connection };
    lastError = validation.errors[0]?.message ?? lastError;
  }
  return { error: lastError || `There isn't enough free wall space for another ${CONNECTION_SHORT_LABELS[type].toLowerCase()} here.` };
}

export function addExteriorOpening(plan, roomId, edgeIndex, type) {
  const room = (plan.rooms ?? []).find((entry) => entry.id === roomId);
  if (!room) return { error: "Select a room first." };
  if (!["entrance", "window"].includes(type)) return { error: "Choose an entrance or window." };
  if ((plan.connections?.length ?? 0) >= PLAN_LIMITS.maxConnections) {
    return { error: `A floor plan can hold at most ${PLAN_LIMITS.maxConnections} openings.` };
  }
  const segment = edgeSegmentFloor(room, edgeIndex);
  const result = tryConnectionPlacements(plan, {
    type,
    fromRoomId: roomId,
    segment,
  });
  if (result.error) return result;
  return {
    plan: { ...plan, connections: [...(plan.connections ?? []), result.connection] },
    connection: result.connection,
  };
}

export function addInteriorOpening(plan, sharedWall, type) {
  if (!["door", "passage"].includes(type)) return { error: "Choose a door or passage." };
  if ((plan.connections?.length ?? 0) >= PLAN_LIMITS.maxConnections) {
    return { error: `A floor plan can hold at most ${PLAN_LIMITS.maxConnections} openings.` };
  }
  const segment = {
    ax: sharedWall.ax,
    ay: sharedWall.ay,
    bx: sharedWall.bx,
    by: sharedWall.by,
  };
  const result = tryConnectionPlacements(plan, {
    type,
    fromRoomId: sharedWall.roomA,
    toRoomId: sharedWall.roomB,
    segment,
  });
  if (result.error) return result;
  return {
    plan: { ...plan, connections: [...(plan.connections ?? []), result.connection] },
    connection: result.connection,
  };
}

export function updateConnectionWithValidation(plan, connectionId, patch) {
  const existing = (plan.connections ?? []).find((connection) => connection.id === connectionId);
  if (!existing) return { error: "Opening not found." };
  const next = { ...existing, ...patch };
  if (!INTERIOR_CONNECTION_TYPES.includes(next.type)) delete next.toRoomId;
  const candidate = {
    ...plan,
    connections: (plan.connections ?? []).map((connection) =>
      connection.id === connectionId ? next : connection,
    ),
  };
  const validation = validateLocalPlan(candidate);
  if (!validation.valid) return { error: validation.errors[0]?.message ?? "That opening isn't valid there." };
  return { plan: candidate, connection: next };
}

export function deleteConnection(plan, connectionId) {
  return {
    ...plan,
    connections: (plan.connections ?? []).filter((connection) => connection.id !== connectionId),
  };
}

export function deleteRoomFromPlan(plan, roomId) {
  const roomIds = new Set(
    (plan.rooms ?? []).filter((room) => room.id !== roomId).map((room) => room.id),
  );
  const roomBudgets = {};
  for (const [key, value] of Object.entries(plan.budget?.roomBudgets ?? {})) {
    if (roomIds.has(key)) roomBudgets[key] = value;
  }
  return {
    ...plan,
    rooms: (plan.rooms ?? []).filter((room) => room.id !== roomId),
    connections: (plan.connections ?? []).filter(
      (connection) =>
        connection.fromRoomId !== roomId &&
        !(connection.toRoomId === roomId && !roomIds.has(connection.fromRoomId)),
    ),
    budget: { ...plan.budget, roomBudgets },
  };
}

// Exterior edges that are safe to place openings on for display in the panel.
export function countConnectionsForRoom(plan, roomId) {
  return (plan.connections ?? []).filter(
    (connection) => connection.fromRoomId === roomId || connection.toRoomId === roomId,
  );
}

// Basic draft checks used while drawing a custom polygon.
export function draftPolygonFeedback(points, plan, existingRooms = []) {
  if (points.length < 3) return { valid: false, message: "Add at least three points to close the room." };
  const normalized = normalizeAbsolutePolygon(points);
  if (!normalized) return { valid: false, message: "Those points don't form a room." };
  const poly = normalized.polygon;
  if (!isSimplePolygon(poly)) return { valid: false, message: "Boundary crosses or overlaps itself." };
  const minEdge = PLAN_LIMITS.minRoomEdge[plan.unit] ?? PLAN_LIMITS.minRoomEdge.m;
  const minEdgeLength = PLAN_LIMITS.minRoomEdge[plan.unit] ?? 0.3;
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if (Math.hypot(b.x - a.x, b.y - a.y) < minEdgeLength) {
      return { valid: false, message: `Each wall needs to be at least ${formatMeasurement(minEdge, plan.unit)} long.` };
    }
  }
  const eps = 0.012;
  if (
    normalized.x < -eps ||
    normalized.y < -eps ||
    normalized.x + normalized.width > plan.width + eps ||
    normalized.y + normalized.length > plan.length + eps
  ) {
    return { valid: false, message: "Stay inside the floor boundary." };
  }
  const preview = { id: "draft-polygon-0001", x: normalized.x, y: normalized.y, polygon: poly };
  if (existingRooms.some((room) => polygonsOverlapInterior(preview, room))) {
    return { valid: false, message: "This room would overlap an existing room." };
  }
  const areaSqm = polygonArea(poly) * (plan.unit === "ft" ? 0.3048 ** 2 : 1);
  if (areaSqm < PLAN_LIMITS.minRoomAreaSqm) return { valid: false, message: "This room needs a larger usable area." };
  return { valid: true, message: "Ready to close the room.", normalized };
}

export function computeRoomStats(room) {
  return {
    area: round3(polygonArea(room.polygon)),
    perimeter: round3(polygonPerimeter(room.polygon)),
    bounds: polygonBounds(room.polygon),
  };
}

export function validationGates(plan) {
  return validateLocalPlan(plan);
}
