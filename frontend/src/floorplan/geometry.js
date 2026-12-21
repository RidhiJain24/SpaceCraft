import {
  ALTERNATIVE_TYPES,
  CONNECTION_LABELS,
  CONNECTION_TYPES,
  CURRENCIES,
  FLOOR_LIMITS,
  FLOOR_UNITS,
  INTERIOR_CONNECTION_TYPES,
  MATERIAL_CATEGORIES,
  MATERIAL_CATEGORY_LABELS,
  PLAN_LIMITS,
  ROOM_TYPE_IDS,
  unitToMetres,
} from "./constants";
import { FINISH_KEYS, FURNITURE_BY_ID } from "../editor/furnitureCatalog";

const ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const MODEL_ID_PATTERN = /^[0-9a-f]{24}$/;
const MATERIAL_ID_PATTERN = /^[A-Za-z0-9_-]{2,64}$/;
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;

export function round3(value) {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

export function snapValue(value, step = 0) {
  if (!step) return round3(value);
  return round3(Math.round(value / step) * step);
}

export function polygonSignedArea(points = []) {
  let area = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area / 2;
}

export function polygonArea(points = []) {
  return Math.abs(polygonSignedArea(points));
}

export function polygonPerimeter(points = []) {
  let total = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}

export function polygonBounds(points = []) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    if (point.x < minX) minX = point.x;
    if (point.y < minY) minY = point.y;
    if (point.x > maxX) maxX = point.x;
    if (point.y > maxY) maxY = point.y;
  }
  if (!Number.isFinite(minX)) return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, length: 0 };
  return { minX, minY, maxX, maxY, width: maxX - minX, length: maxY - minY };
}

export function polygonCentroid(points = []) {
  const bounds = polygonBounds(points);
  return { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 };
}

function cross(ax, ay, bx, by, cx, cy) {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

function pointOnSegment(px, py, a, b, tolerance = 1e-6) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq < 1e-12) return Math.hypot(px - a.x, py - a.y) <= tolerance;
  const t = ((px - a.x) * dx + (py - a.y) * dy) / lengthSq;
  if (t < -tolerance || t > 1 + tolerance) return false;
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy)) <= tolerance;
}

function orientation(a, b, c, tolerance = 1e-7) {
  const value = cross(a.x, a.y, b.x, b.y, c.x, c.y);
  if (Math.abs(value) <= tolerance) return 0;
  return value > 0 ? 1 : -1;
}

export function segmentsIntersect(a, b, c, d, tolerance = 1e-6) {
  const o1 = orientation(a, b, c, tolerance);
  const o2 = orientation(a, b, d, tolerance);
  const o3 = orientation(c, d, a, tolerance);
  const o4 = orientation(c, d, b, tolerance);
  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && pointOnSegment(c.x, c.y, a, b, tolerance)) return true;
  if (o2 === 0 && pointOnSegment(d.x, d.y, a, b, tolerance)) return true;
  if (o3 === 0 && pointOnSegment(a.x, a.y, c, d, tolerance)) return true;
  if (o4 === 0 && pointOnSegment(b.x, b.y, c, d, tolerance)) return true;
  return false;
}

function segmentsProperlyIntersect(a, b, c, d, tolerance = 1e-7) {
  const o1 = orientation(a, b, c, tolerance);
  const o2 = orientation(a, b, d, tolerance);
  const o3 = orientation(c, d, a, tolerance);
  const o4 = orientation(c, d, b, tolerance);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

export function pointInPolygon(point, polygon, tolerance = 1e-7) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i];
    const b = polygon[j];
    const intersects =
      a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y || 1e-15) + a.x;
    if (intersects) inside = !inside;
  }
  if (inside) return true;
  for (let i = 0; i < polygon.length; i += 1) {
    if (pointOnSegment(point.x, point.y, polygon[i], polygon[(i + 1) % polygon.length], tolerance)) {
      return true;
    }
  }
  return false;
}

export function pointStrictlyInsidePolygon(point, polygon, tolerance = 1e-5) {
  if (!pointInPolygon(point, polygon, tolerance)) return false;
  for (let i = 0; i < polygon.length; i += 1) {
    if (pointOnSegment(point.x, point.y, polygon[i], polygon[(i + 1) % polygon.length], tolerance)) {
      return false;
    }
  }
  return true;
}

export function isSimplePolygon(points = [], tolerance = 1e-6) {
  const count = points.length;
  if (count < 3) return false;
  for (let i = 0; i < count; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % count];
    if (Math.hypot(b.x - a.x, b.y - a.y) <= tolerance) return false;
    for (let j = i + 1; j < count; j += 1) {
      if (j === i + 1 || (i === 0 && j === count - 1)) continue;
      const c = points[j];
      const d = points[(j + 1) % count];
      if (segmentsIntersect(a, b, c, d, tolerance)) return false;
    }
  }
  return polygonArea(points) > tolerance;
}

export function roomPolygonFloor(room) {
  return (room.polygon ?? []).map((point) => ({
    x: round3(room.x + point.x),
    y: round3(room.y + point.y),
  }));
}

function boundsForPoints(points) {
  const bounds = polygonBounds(points);
  return { width: bounds.width, length: bounds.length };
}

// Convert absolute floor points into the room-local contract used by the API:
// polygon points are rounded, shifted so min x / min y are zero, and the shift
// is folded back into room.x / room.y.
export function normalizeAbsolutePolygon(absPoints = []) {
  const rounded = absPoints.map((point) => ({ x: round3(point.x), y: round3(point.y) }));
  if (rounded.length === 0) return null;
  const bounds = polygonBounds(rounded);
  const shifted = rounded.map((point) => ({
    x: round3(point.x - bounds.minX),
    y: round3(point.y - bounds.minY),
  }));
  return {
    x: round3(bounds.minX),
    y: round3(bounds.minY),
    polygon: shifted,
    width: round3(bounds.width),
    length: round3(bounds.length),
    area: round3(polygonArea(shifted)),
  };
}

export function normalizeRoomGeometry(room) {
  const abs = roomPolygonFloor(room);
  const normalized = normalizeAbsolutePolygon(abs);
  if (!normalized) return room;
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

function polygonsIdentical(a, b, tolerance = 1e-3) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (Math.hypot(a[i].x - b[i].x, a[i].y - b[i].y) > tolerance) return false;
  }
  return true;
}

export function polygonsOverlapInterior(roomA, roomB) {
  const polyA = roomPolygonFloor(roomA);
  const polyB = roomPolygonFloor(roomB);
  if (polyA.length < 3 || polyB.length < 3) return false;
  if (polygonsIdentical(polyA, polyB)) return true;

  for (let i = 0; i < polyA.length; i += 1) {
    const a = polyA[i];
    const b = polyA[(i + 1) % polyA.length];
    for (let j = 0; j < polyB.length; j += 1) {
      const c = polyB[j];
      const d = polyB[(j + 1) % polyB.length];
      if (segmentsProperlyIntersect(a, b, c, d)) return true;
    }
  }

  const probes = [];
  for (const point of polyA) probes.push({ point, against: polyB });
  for (const point of polyB) probes.push({ point, against: polyA });
  for (let i = 0; i < polyA.length; i += 1) {
    const a = polyA[i];
    const b = polyA[(i + 1) % polyA.length];
    probes.push({ point: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, against: polyB });
  }
  for (let i = 0; i < polyB.length; i += 1) {
    const a = polyB[i];
    const b = polyB[(i + 1) % polyB.length];
    probes.push({ point: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, against: polyA });
  }
  return probes.some(({ point, against }) => pointStrictlyInsidePolygon(point, against));
}

export function getSharedSegments(roomA, roomB, tolerance = 0.03) {
  const polyA = roomPolygonFloor(roomA);
  const polyB = roomPolygonFloor(roomB);
  const segments = [];
  for (let i = 0; i < polyA.length; i += 1) {
    const a1 = polyA[i];
    const a2 = polyA[(i + 1) % polyA.length];
    const aDx = a2.x - a1.x;
    const aDy = a2.y - a1.y;
    const aLen = Math.hypot(aDx, aDy);
    if (aLen < 1e-6) continue;
    const ux = aDx / aLen;
    const uy = aDy / aLen;
    for (let j = 0; j < polyB.length; j += 1) {
      const b1 = polyB[j];
      const b2 = polyB[(j + 1) % polyB.length];
      const bDx = b2.x - b1.x;
      const bDy = b2.y - b1.y;
      const bLen = Math.hypot(bDx, bDy);
      if (bLen < 1e-6) continue;
      const bUx = bDx / bLen;
      const bUy = bDy / bLen;
      if (Math.abs(ux * bUy - uy * bUx) > 0.015) continue;
      const dist1 = Math.abs(cross(a1.x, a1.y, a2.x, a2.y, b1.x, b1.y)) / aLen;
      const dist2 = Math.abs(cross(a1.x, a1.y, a2.x, a2.y, b2.x, b2.y)) / aLen;
      if (dist1 > tolerance + 0.02 || dist2 > tolerance + 0.02) continue;
      const t1 = (b1.x - a1.x) * ux + (b1.y - a1.y) * uy;
      const t2 = (b2.x - a1.x) * ux + (b2.y - a1.y) * uy;
      const start = Math.max(0, Math.min(t1, t2));
      const end = Math.min(aLen, Math.max(t1, t2));
      if (end - start <= 0.04) continue;
      const sx = round3(a1.x + ux * start);
      const sy = round3(a1.y + uy * start);
      const ex = round3(a1.x + ux * end);
      const ey = round3(a1.y + uy * end);
      segments.push({
        ax: sx,
        ay: sy,
        bx: ex,
        by: ey,
        length: round3(Math.hypot(ex - sx, ey - sy)),
        roomA: roomA.id,
        roomB: roomB.id,
        edgeIndexA: i,
      });
    }
  }
  return segments;
}

export function computeSharedWalls(rooms = []) {
  const result = [];
  for (let i = 0; i < rooms.length; i += 1) {
    for (let j = i + 1; j < rooms.length; j += 1) {
      const segments = getSharedSegments(rooms[i], rooms[j]);
      for (const segment of segments) {
        result.push({
          id: `shared-${rooms[i].id}-${rooms[j].id}-${result.length + 1}`,
          ...segment,
        });
      }
    }
  }
  return result;
}

export function segmentContainsOpening(segment, centerX, centerY, width, tolerance = 0.012) {
  const dx = segment.bx - segment.ax;
  const dy = segment.by - segment.ay;
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) return null;
  const ux = dx / length;
  const uy = dy / length;
  const relX = centerX - segment.ax;
  const relY = centerY - segment.ay;
  const along = relX * ux + relY * uy;
  const perpendicular = Math.abs(relX * uy - relY * ux);
  if (perpendicular > tolerance) return null;
  const start = along - width / 2;
  const end = along + width / 2;
  const eps = 0.015;
  if (start < -eps || end > length + eps) return null;
  return { start, end, along, length };
}

export function openingSpan(segment, start, end) {
  const dx = segment.bx - segment.ax;
  const dy = segment.by - segment.ay;
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) return null;
  const ux = dx / length;
  const uy = dy / length;
  return {
    ax: segment.ax + ux * start,
    ay: segment.ay + uy * start,
    bx: segment.ax + ux * end,
    by: segment.ay + uy * end,
  };
}

export function openingSpansOverlap(spanA, spanB, minOverlap = 0.02, tolerance = 0.04) {
  if (!spanA || !spanB) return false;
  const aDx = spanA.bx - spanA.ax;
  const aDy = spanA.by - spanA.ay;
  const aLen = Math.hypot(aDx, aDy);
  if (aLen < 1e-6) return false;
  const ux = aDx / aLen;
  const uy = aDy / aLen;
  const bDx = spanB.bx - spanB.ax;
  const bDy = spanB.by - spanB.ay;
  const bLen = Math.hypot(bDx, bDy);
  if (bLen < 1e-6) return false;
  if (Math.abs(ux * (bDy / bLen) - uy * (bDx / bLen)) > 0.03) return false;
  const dist1 = Math.abs((spanB.ax - spanA.ax) * uy - (spanB.ay - spanA.ay) * ux);
  const dist2 = Math.abs((spanB.bx - spanA.ax) * uy - (spanB.by - spanA.ay) * ux);
  if (dist1 > tolerance || dist2 > tolerance) return false;
  const t1 = (spanB.ax - spanA.ax) * ux + (spanB.ay - spanA.ay) * uy;
  const t2 = (spanB.bx - spanA.ax) * ux + (spanB.by - spanA.ay) * uy;
  return Math.min(aLen, Math.max(t1, t2)) - Math.max(0, Math.min(t1, t2)) > minOverlap;
}

export function rotatedRectCorners(x, y, width, height, rotationDegrees) {
  const radians = (rotationDegrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return [
    [-width / 2, -height / 2],
    [width / 2, -height / 2],
    [width / 2, height / 2],
    [-width / 2, height / 2],
  ].map(([lx, ly]) => ({
    x: x + lx * cos - ly * sin,
    y: y + lx * sin + ly * cos,
  }));
}

export function rectContainedInPolygon(x, y, width, height, rotation, polygon, tolerance = 0.02) {
  if (!polygon || polygon.length < 3) return false;
  const corners = rotatedRectCorners(x, y, width, height, rotation);
  const rectTolerance = tolerance + 0.01;
  for (const corner of corners) {
    if (!pointInPolygon(corner, polygon, rectTolerance)) return false;
  }
  for (let i = 0; i < 4; i += 1) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (!pointInPolygon(mid, polygon, rectTolerance)) return false;
  }
  for (let i = 0; i < 4; i += 1) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    for (let j = 0; j < polygon.length; j += 1) {
      const c = polygon[j];
      const d = polygon[(j + 1) % polygon.length];
      if (segmentsProperlyIntersect(a, b, c, d, 1e-5)) return false;
    }
  }
  return true;
}

export function edgeLength(room, edgeIndex) {
  const a = room.polygon[edgeIndex];
  const b = room.polygon[(edgeIndex + 1) % room.polygon.length];
  if (!a || !b) return 0;
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function edgeAngleDegrees(room, edgeIndex) {
  const a = room.polygon[edgeIndex];
  const b = room.polygon[(edgeIndex + 1) % room.polygon.length];
  if (!a || !b) return 0;
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
}

export function edgeMidpointFloor(room, edgeIndex) {
  const a = room.polygon[edgeIndex];
  const b = room.polygon[(edgeIndex + 1) % room.polygon.length];
  return {
    x: round3(room.x + (a.x + b.x) / 2),
    y: round3(room.y + (a.y + b.y) / 2),
  };
}

export function edgeSegmentFloor(room, edgeIndex) {
  const a = room.polygon[edgeIndex];
  const b = room.polygon[(edgeIndex + 1) % room.polygon.length];
  return {
    ax: round3(room.x + a.x),
    ay: round3(room.y + a.y),
    bx: round3(room.x + b.x),
    by: round3(room.y + b.y),
  };
}

export function distanceToSegment(point, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq < 1e-12) return { distance: Math.hypot(point.x - a.x, point.y - a.y), t: 0 };
  const t = Math.min(1, Math.max(0, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSq));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return { distance: Math.hypot(point.x - projX, point.y - projY), t, x: projX, y: projY };
}

export function resolveConnectionGeometry(connection, rooms = []) {
  const roomsById = new Map(rooms.map((room) => [room.id, room]));
  const fromRoom = roomsById.get(connection.fromRoomId);
  if (!fromRoom) return null;
  if (INTERIOR_CONNECTION_TYPES.includes(connection.type)) {
    const toRoom = roomsById.get(connection.toRoomId);
    if (!toRoom) return null;
    for (const shared of getSharedSegments(fromRoom, toRoom)) {
      const projection = segmentContainsOpening(
        shared,
        connection.x,
        connection.y,
        connection.width,
      );
      if (projection) {
        return {
          ...shared,
          role: "interior",
          fromRoom,
          toRoom,
          start: projection.start,
          end: projection.end,
          along: projection.along,
          tangent: (() => {
            const len = Math.hypot(shared.bx - shared.ax, shared.by - shared.ay) || 1;
            return { x: (shared.bx - shared.ax) / len, y: (shared.by - shared.ay) / len };
          })(),
        };
      }
    }
    return null;
  }
  const boundary = roomPolygonFloor(fromRoom);
  for (let i = 0; i < boundary.length; i += 1) {
    const segment = {
      ax: boundary[i].x,
      ay: boundary[i].y,
      bx: boundary[(i + 1) % boundary.length].x,
      by: boundary[(i + 1) % boundary.length].y,
    };
    const projection = segmentContainsOpening(
      segment,
      connection.x,
      connection.y,
      connection.width,
    );
    if (projection) {
      const len = Math.hypot(segment.bx - segment.ax, segment.by - segment.ay) || 1;
      return {
        ...segment,
        role: "exterior",
        fromRoom,
        toRoom: null,
        edgeIndex: i,
        start: projection.start,
        end: projection.end,
        along: projection.along,
        tangent: { x: (segment.bx - segment.ax) / len, y: (segment.by - segment.ay) / len },
      };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Full local validation (mirrors the server contract closely enough to keep
// local state saveable; the server remains authoritative).
// ---------------------------------------------------------------------------

export function validateLocalPlan(plan) {
  const errors = [];
  const add = (key, message, extra = {}) => errors.push({ key, message, ...extra });
  if (!plan || typeof plan !== "object") {
    add("body", "Floor plan data is missing.");
    return { valid: false, errors };
  }

  const name = typeof plan.name === "string" ? plan.name.trim() : "";
  if (!name) add("name", "Floor plan name is required.");
  else if (name.length > 80) add("name", "Floor plan name must be 80 characters or fewer.");

  const unit = plan.unit;
  if (!FLOOR_UNITS.includes(unit)) add("unit", "Choose metres or feet.");
  const limits = FLOOR_LIMITS[unit] ?? FLOOR_LIMITS.m;
  for (const [field, label] of [
    ["width", "Floor width"],
    ["length", "Floor length"],
  ]) {
    const value = plan[field];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      add(field, `${label} must be a number.`);
    } else if (value < limits.min || value > limits.max) {
      add(field, `${label} must be between ${limits.min} and ${limits.max} ${unit === "ft" ? "feet" : "metres"}.`);
    }
  }

  const rooms = Array.isArray(plan.rooms) ? plan.rooms : [];
  if (rooms.length > PLAN_LIMITS.maxRooms) {
    add("rooms", `A floor plan can hold at most ${PLAN_LIMITS.maxRooms} rooms.`);
  }
  const minEdge = PLAN_LIMITS.minRoomEdge[unit] ?? PLAN_LIMITS.minRoomEdge.m;
  const minItemSize = PLAN_LIMITS.itemMinSize[unit] ?? PLAN_LIMITS.itemMinSize.m;
  const seenRoomIds = new Set();
  const seenItemIds = new Set();
  let totalVertices = 0;
  let totalItems = 0;
  const materialsByCategory = { flooring: new Set(), wall: new Set(), ceiling: new Set() };
  for (const material of plan.pricing?.materials ?? []) {
    if (materialsByCategory[material.category]) materialsByCategory[material.category].add(material.id);
  }

  rooms.forEach((room, roomIndex) => {
    const rKey = `room.${room?.id ?? roomIndex}`;
    if (!room || typeof room !== "object") {
      add(rKey, `Room ${roomIndex + 1} is invalid.`);
      return;
    }
    if (!ID_PATTERN.test(room.id ?? "")) add(`${rKey}.id`, "Room identifier is invalid.");
    if (seenRoomIds.has(room.id)) add(`${rKey}.id`, "Room identifiers must be unique.");
    seenRoomIds.add(room.id);
    const roomName = typeof room.name === "string" ? room.name.trim() : "";
    if (!roomName) add(`${rKey}.name`, "Every room needs a name.");
    else if (roomName.length > 80) add(`${rKey}.name`, "Room names must be 80 characters or fewer.");
    if (!ROOM_TYPE_IDS.includes(room.type)) add(`${rKey}.type`, "Choose a room type.");
    if (typeof room.x !== "number" || typeof room.y !== "number" || !Number.isFinite(room.x) || !Number.isFinite(room.y)) {
      add(`${rKey}.bounds`, `${roomName || "Room"} needs a valid floor position.`);
    }
    const polygon = Array.isArray(room.polygon) ? room.polygon : [];
    if (polygon.length < 3) {
      add(`${rKey}.polygon`, `${roomName || "Room"} needs at least three boundary points.`);
      return;
    }
    if (polygon.length > PLAN_LIMITS.maxVerticesPerRoom) {
      add(`${rKey}.polygon`, `A room can have at most ${PLAN_LIMITS.maxVerticesPerRoom} boundary points.`);
    }
    totalVertices += polygon.length;
    if (totalVertices > PLAN_LIMITS.maxTotalVertices) {
      add("rooms", `A floor plan can hold at most ${PLAN_LIMITS.maxTotalVertices} boundary points.`);
    }
    if (!isSimplePolygon(polygon)) {
      add(`${rKey}.polygon`, `${roomName || "Room"} boundary crosses or overlaps itself.`);
    }
    const areaSqm = unitToMetres(1, unit) ** 2 * polygonArea(polygon);
    const bounds = polygonBounds(polygon);
    if (areaSqm < PLAN_LIMITS.minRoomAreaSqm) {
      add(`${rKey}.bounds`, `${roomName || "Room"} needs a larger usable floor area.`);
    }
    if (bounds.width < minEdge || bounds.length < minEdge) {
      add(`${rKey}.bounds`, `${roomName || "Room"} is too small to be a room.`);
    }
    polygon.forEach((point, edgeIndex) => {
      const next = polygon[(edgeIndex + 1) % polygon.length];
      if (Math.hypot(next.x - point.x, next.y - point.y) < minEdge) {
        add(
          `${rKey}.polygon`,
          `${roomName || "Room"} has a wall shorter than ${minEdge} ${unit === "ft" ? "feet" : "metres"}.`,
        );
      }
    });
    const eps = 0.012;
    const absBounds = {
      minX: room.x + bounds.minX,
      minY: room.y + bounds.minY,
      maxX: room.x + bounds.maxX,
      maxY: room.y + bounds.maxY,
    };
    if (
      typeof plan.width === "number" &&
      typeof plan.length === "number" &&
      (absBounds.minX < -eps ||
        absBounds.minY < -eps ||
        absBounds.maxX > plan.width + eps ||
        absBounds.maxY > plan.length + eps)
    ) {
      add(`${rKey}.bounds`, `${roomName || "Room"} must stay inside the floor dimensions.`);
    }
    if (!materialsByCategory.flooring.has(room.flooringMaterialId)) {
      add(`${rKey}.flooringMaterialId`, `${roomName || "Room"} needs a valid flooring material.`);
    }
    if (!materialsByCategory.wall.has(room.wallMaterialId)) {
      add(`${rKey}.wallMaterialId`, `${roomName || "Room"} needs a valid wall finish.`);
    }
    if (!materialsByCategory.ceiling.has(room.ceilingMaterialId)) {
      add(`${rKey}.ceilingMaterialId`, `${roomName || "Room"} needs a valid ceiling finish.`);
    }
    const items = Array.isArray(room.items) ? room.items : [];
    if (items.length > PLAN_LIMITS.maxItemsPerRoom) {
      add(`${rKey}.items`, `${roomName || "Room"} can hold at most ${PLAN_LIMITS.maxItemsPerRoom} objects.`);
    }
    totalItems += items.length;
    if (totalItems > PLAN_LIMITS.maxTotalItems) {
      add("rooms", `A floor plan can hold at most ${PLAN_LIMITS.maxTotalItems} objects.`);
    }
    items.forEach((item, itemIndex) => {
      const iKey = `item.${item?.id ?? `${room.id}-${itemIndex}`}`;
      if (!item || typeof item !== "object") {
        add(iKey, "Object is invalid.");
        return;
      }
      if (!ID_PATTERN.test(item.id ?? "")) add(`${iKey}.id`, "Object identifier is invalid.");
      if (seenItemIds.has(item.id)) add(`${iKey}.id`, "Object identifiers must be unique across the plan.");
      seenItemIds.add(item.id);
      for (const field of ["x", "y", "width", "height", "rotation"]) {
        if (typeof item[field] !== "number" || !Number.isFinite(item[field])) {
          add(`${iKey}.${field}`, "Object dimensions and position must be numbers.");
        }
      }
      if (typeof item.width === "number" && typeof item.height === "number") {
        if (item.width < minItemSize || item.height < minItemSize) {
          add(`${iKey}.size`, `Objects must be at least ${minItemSize} ${unit === "ft" ? "feet" : "metres"} wide and deep.`);
        } else if (
          typeof item.x === "number" &&
          typeof item.y === "number" &&
          typeof item.rotation === "number" &&
          !rectContainedInPolygon(item.x, item.y, item.width, item.height, item.rotation, polygon)
        ) {
          add(
            `${iKey}.bounds`,
            `${item.label || (item.kind === "custom" ? "Custom model" : FURNITURE_BY_ID[item.type]?.name || "Object")} extends outside ${roomName || "the room"}.`,
          );
        }
      }
      if (item.kind === "custom") {
        if (!MODEL_ID_PATTERN.test(item.modelId ?? "")) {
          add(`${iKey}.modelId`, "Custom model reference is invalid.");
        }
      } else {
        const catalogEntry = FURNITURE_BY_ID[item.type];
        if (!catalogEntry || catalogEntry.kind !== "furniture") {
          add(`${iKey}.type`, "Unknown furniture item.");
        }
        const finish = item.properties?.finish;
        if (finish !== undefined && !FINISH_KEYS.includes(finish)) {
          add(`${iKey}.finish`, "Unknown finish.");
        }
        if (catalogEntry?.kind === "architecture") {
          add(`${iKey}.type`, "Use an opening connection for doors and windows.");
        }
      }
      if (typeof item.label === "string" && (item.label.length > 80 || CONTROL_CHARS.test(item.label))) {
        add(`${iKey}.label`, "Object name must be 80 characters or fewer.");
      }
    });
  });

  // Room overlap check.
  let overlapFound = false;
  for (let i = 0; i < rooms.length && !overlapFound; i += 1) {
    for (let j = i + 1; j < rooms.length; j += 1) {
      if (polygonsOverlapInterior(rooms[i], rooms[j])) {
        add(
          "rooms.overlap",
          `${rooms[i].name} and ${rooms[j].name} overlap. Move or resize one room so they share a wall without overlapping.`,
        );
        overlapFound = true;
        break;
      }
    }
  }

  // Connections.
  const connections = Array.isArray(plan.connections) ? plan.connections : [];
  if (connections.length > PLAN_LIMITS.maxConnections) {
    add("connections", `A floor plan can hold at most ${PLAN_LIMITS.maxConnections} openings.`);
  }
  const roomsById = new Map(rooms.map((room) => [room.id, room]));
  const seenConnectionIds = new Set();
  const interiorOpenings = [];
  const exteriorOpenings = [];
  const minOpening = PLAN_LIMITS.minOpeningWidth[unit] ?? PLAN_LIMITS.minOpeningWidth.m;
  const maxOpening = PLAN_LIMITS.maxOpeningWidth[unit] ?? PLAN_LIMITS.maxOpeningWidth.m;

  connections.forEach((connection, index) => {
    const cKey = `connection.${connection?.id ?? index}`;
    if (!connection || typeof connection !== "object") {
      add(cKey, "Opening is invalid.");
      return;
    }
    if (!ID_PATTERN.test(connection.id ?? "")) add(`${cKey}.id`, "Opening identifier is invalid.");
    if (seenConnectionIds.has(connection.id)) add(`${cKey}.id`, "Opening identifiers must be unique.");
    seenConnectionIds.add(connection.id);
    if (!CONNECTION_TYPES.includes(connection.type)) {
      add(`${cKey}.type`, "Choose a valid opening type.");
      return;
    }
    const fromRoom = roomsById.get(connection.fromRoomId);
    if (!fromRoom) {
      add(`${cKey}.fromRoomId`, "Opening must belong to an existing room.");
      return;
    }
    const isInterior = INTERIOR_CONNECTION_TYPES.includes(connection.type);
    let toRoom = null;
    if (isInterior) {
      toRoom = roomsById.get(connection.toRoomId);
      if (!toRoom || toRoom.id === fromRoom.id) {
        add(`${cKey}.toRoomId`, `${CONNECTION_LABELS[connection.type]} needs two different rooms.`);
        return;
      }
    } else if (connection.toRoomId !== undefined && connection.toRoomId !== null) {
      add(`${cKey}.toRoomId`, `${CONNECTION_LABELS[connection.type]} belongs to a single room.`);
      return;
    }
    for (const field of ["x", "y", "width"]) {
      if (typeof connection[field] !== "number" || !Number.isFinite(connection[field])) {
        add(`${cKey}.${field}`, "Opening position and width must be numbers.");
      }
    }
    if (typeof connection.width === "number" && (connection.width < minOpening || connection.width > maxOpening)) {
      add(`${cKey}.width`, `Opening width must be between ${minOpening} and ${maxOpening} ${unit === "ft" ? "feet" : "metres"}.`);
    }
    if (
      typeof connection.x === "number" &&
      typeof connection.y === "number" &&
      (connection.x < 0 || connection.y < 0 || connection.x > plan.width || connection.y > plan.length)
    ) {
      add(`${cKey}.xy`, "Opening must sit inside the floor.");
    }
    if (errors.some((error) => error.key.startsWith(`${cKey}.`) && error.key !== `${cKey}.width`)) return;
    if (typeof connection.width !== "number" || typeof connection.x !== "number" || typeof connection.y !== "number") return;
    const tolerance = PLAN_LIMITS.tolerance ?? 0.012;
    if (isInterior) {
      const shared = getSharedSegments(fromRoom, toRoom);
      let matched = null;
      for (const segment of shared) {
        const projection = segmentContainsOpening(segment, connection.x, connection.y, connection.width, tolerance);
        if (projection) {
          matched = { segment, ...projection };
          break;
        }
      }
      if (!matched) {
        add(
          `${cKey}.wall`,
          `A connecting ${connection.type} must sit on a shared wall between ${fromRoom.name} and ${toRoom.name}.`,
        );
        return;
      }
      const footprint = openingSpan(matched.segment, matched.start, matched.end);
      const pairKey = [fromRoom.id, toRoom.id].sort().join("|");
      if (interiorOpenings.some((prev) => prev.pairKey === pairKey && openingSpansOverlap(prev.footprint, footprint))) {
        add(`${cKey}.overlap`, "Two openings overlap on the same shared wall.");
        return;
      }
      interiorOpenings.push({ pairKey, footprint });
    } else {
      const boundary = roomPolygonFloor(fromRoom);
      let matchedEdge = null;
      for (let i = 0; i < boundary.length; i += 1) {
        const segment = {
          ax: boundary[i].x,
          ay: boundary[i].y,
          bx: boundary[(i + 1) % boundary.length].x,
          by: boundary[(i + 1) % boundary.length].y,
        };
        const projection = segmentContainsOpening(segment, connection.x, connection.y, connection.width, tolerance);
        if (projection) {
          matchedEdge = { segment, ...projection, edgeIndex: i };
          break;
        }
      }
      if (!matchedEdge) {
        add(
          `${cKey}.wall`,
          `An exterior ${connection.type} must sit on the boundary wall of ${fromRoom.name}.`,
        );
        return;
      }
      for (const other of rooms) {
        if (other.id === fromRoom.id) continue;
        for (const shared of getSharedSegments(fromRoom, other)) {
          const sharedSpan = openingSpan(shared, 0, shared.length);
          const candidateSpan = openingSpan(matchedEdge.segment, matchedEdge.start, matchedEdge.end);
          if (openingSpansOverlap(sharedSpan, candidateSpan, 0.04)) {
            add(
              `${cKey}.wall`,
              `An exterior ${connection.type} must sit on an exterior wall, not a wall shared with ${other.name}.`,
            );
            return;
          }
        }
      }
      const footprint = openingSpan(matchedEdge.segment, matchedEdge.start, matchedEdge.end);
      if (exteriorOpenings.some((prev) => prev.roomId === fromRoom.id && openingSpansOverlap(prev.footprint, footprint))) {
        add(`${cKey}.overlap`, "Two openings overlap on the same wall.");
        return;
      }
      exteriorOpenings.push({ roomId: fromRoom.id, footprint });
    }
  });

  // Pricing sanity (server validates the full pricing contract).
  const pricing = plan.pricing;
  if (!pricing || typeof pricing !== "object") {
    add("pricing", "Pricing settings are missing.");
  } else {
    if (!CURRENCIES.includes(pricing.currency)) add("pricing.currency", "Choose a supported currency.");
    for (const [field, label] of [
      ["laborRatePerSqm", "Labour rate"],
      ["laborFixed", "Fixed labour charge"],
      ["electricalRatePerSqm", "Electrical rate"],
    ]) {
      if (typeof pricing[field] !== "number" || !Number.isFinite(pricing[field]) || pricing[field] < 0) {
        add(`pricing.${field}`, `${label} must be a non-negative number.`);
      }
    }
    if (typeof pricing.miscPercent !== "number" || !Number.isFinite(pricing.miscPercent) || pricing.miscPercent < 0 || pricing.miscPercent > 100) {
      add("pricing.miscPercent", "Miscellaneous allowance must be between 0 and 100 percent.");
    }
    for (const type of CONNECTION_TYPES) {
      const rate = pricing.connectionRates?.[type];
      if (typeof rate !== "number" || !Number.isFinite(rate) || rate < 0) {
        add(`pricing.connectionRates.${type}`, "Opening rates must be non-negative numbers.");
      }
    }
    if (!Array.isArray(pricing.materials) || pricing.materials.length === 0) {
      add("pricing.materials", "Keep at least one material.");
    } else {
      const materialIds = new Set();
      pricing.materials.forEach((material, index) => {
        if (!material || !MATERIAL_ID_PATTERN.test(material.id ?? "")) {
          add(`pricing.materials.${index}`, "Material identifier is invalid.");
        } else if (materialIds.has(material.id)) {
          add(`pricing.materials.${index}`, "Material identifiers must be unique.");
        }
        materialIds.add(material?.id);
        if (!material?.name?.trim()) add(`pricing.materials.${index}`, "Material name is required.");
        if (!MATERIAL_CATEGORIES.includes(material?.category)) add(`pricing.materials.${index}`, "Material category is invalid.");
        if (typeof material?.rate !== "number" || !Number.isFinite(material.rate) || material.rate < 0) {
          add(`pricing.materials.${index}`, "Material rate must be a non-negative number.");
        }
      });
      const rateKeys = Object.keys(pricing.unitRates ?? {});
      if (rateKeys.length > PLAN_LIMITS.maxRateKeys) {
        add("pricing.unitRates", "Too many custom item prices.");
      }
      for (const [key, value] of Object.entries(pricing.unitRates ?? {})) {
        if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
          add(`pricing.unitRates.${key}`, "Item prices must be non-negative numbers.");
        }
      }
    }
  }

  // Budget sanity.
  const budget = plan.budget;
  if (!budget || typeof budget !== "object") {
    add("budget", "Budget details are missing.");
  } else {
    if (typeof budget.total !== "number" || !Number.isFinite(budget.total) || budget.total < 0) {
      add("budget.total", "Total budget must be a non-negative number.");
    }
    for (const [roomId, amount] of Object.entries(budget.roomBudgets ?? {})) {
      if (!roomsById.has(roomId)) {
        add("budget.roomBudgets", "Room budgets reference a room that no longer exists.");
        break;
      }
      if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0) {
        add("budget.roomBudgets", "Room budgets must be non-negative numbers.");
        break;
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

export function validationErrorMap(validation) {
  const map = {};
  if (!validation?.errors) return map;
  for (const error of validation.errors) {
    if (!map[error.key]) map[error.key] = error.message;
  }
  return map;
}

export function buildPlanPayload(plan) {
  return {
    name: plan.name,
    unit: plan.unit,
    width: plan.width,
    length: plan.length,
    rooms: (plan.rooms ?? []).map((room) => ({
      id: room.id,
      name: room.name,
      type: room.type,
      x: room.x,
      y: room.y,
      polygon: room.polygon.map((point) => ({ x: point.x, y: point.y })),
      flooringMaterialId: room.flooringMaterialId,
      wallMaterialId: room.wallMaterialId,
      ceilingMaterialId: room.ceilingMaterialId,
      items: (room.items ?? []).map((item) => {
        const base = {
          id: item.id,
          kind: item.kind,
          x: item.x,
          y: item.y,
          width: item.width,
          height: item.height,
          rotation: item.rotation ?? 0,
        };
        if (item.label) base.label = item.label;
        if (item.hidden) base.hidden = true;
        if (item.locked) base.locked = true;
        if (item.kind === "custom") {
          base.modelId = item.modelId;
        } else {
          base.type = item.type;
          base.properties = { finish: item.properties?.finish ?? "linen" };
        }
        return base;
      }),
    })),
    connections: (plan.connections ?? []).map((connection) => ({
      id: connection.id,
      type: connection.type,
      fromRoomId: connection.fromRoomId,
      ...(INTERIOR_CONNECTION_TYPES.includes(connection.type)
        ? { toRoomId: connection.toRoomId }
        : {}),
      x: connection.x,
      y: connection.y,
      width: connection.width,
    })),
    pricing: {
      currency: plan.pricing.currency,
      laborMode: plan.pricing.laborMode,
      laborRatePerSqm: plan.pricing.laborRatePerSqm,
      laborFixed: plan.pricing.laborFixed,
      miscPercent: plan.pricing.miscPercent,
      electricalRatePerSqm: plan.pricing.electricalRatePerSqm,
      connectionRates: { ...plan.pricing.connectionRates },
      materials: (plan.pricing.materials ?? []).map((material) => ({ ...material })),
      unitRates: { ...(plan.pricing.unitRates ?? {}) },
    },
    budget: {
      total: plan.budget?.total ?? 0,
      roomBudgets: { ...(plan.budget?.roomBudgets ?? {}) },
    },
  };
}

export function suggestionReplacementType(type) {
  return ALTERNATIVE_TYPES[type] ?? null;
}

export function materialCategoryLabel(category) {
  return MATERIAL_CATEGORY_LABELS[category] ?? category;
}
