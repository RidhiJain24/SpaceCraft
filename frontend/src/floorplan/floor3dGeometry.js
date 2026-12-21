import {
  CEILING_COLOR_BY_MATERIAL,
  FLOOR_COLOR_BY_MATERIAL,
  INTERIOR_CONNECTION_TYPES,
  WALL_COLOR_BY_MATERIAL,
  unitToMetres,
} from "./constants";
import {
  computeSharedWalls,
  polygonBounds,
  polygonCentroid,
  resolveConnectionGeometry,
} from "./geometry";
import {
  DOOR_HEAD,
  ROOM_HEIGHT,
  WALL_THICKNESS,
  WINDOW_HEAD,
  WINDOW_SILL,
} from "../editor3d/constants";

const DEFAULT_FLOOR_COLOR = "#c9ad88";
const DEFAULT_WALL_COLOR = "#ebe2d5";
const DEFAULT_CEILING_COLOR = "#f3ede2";

const OPENING_VERTICALS = {
  door: { sill: 0, top: DOOR_HEAD, leaf: "interior" },
  entrance: { sill: 0, top: Math.min(ROOM_HEIGHT - 0.02, DOOR_HEAD + 0.06), leaf: "entrance" },
  passage: { sill: 0, top: Math.min(ROOM_HEIGHT - 0.08, 2.24), leaf: null },
  window: { sill: WINDOW_SILL, top: WINDOW_HEAD, leaf: null },
};

function r3(value) {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

export function floorColorFor(room) {
  return FLOOR_COLOR_BY_MATERIAL[room?.flooringMaterialId] ?? DEFAULT_FLOOR_COLOR;
}

export function wallColorFor(room) {
  return WALL_COLOR_BY_MATERIAL[room?.wallMaterialId] ?? DEFAULT_WALL_COLOR;
}

export function ceilingColorFor(room) {
  return CEILING_COLOR_BY_MATERIAL[room?.ceilingMaterialId] ?? DEFAULT_CEILING_COLOR;
}

function roomCentroidFloor(room) {
  const centroid = polygonCentroid(room.polygon ?? []);
  return { x: room.x + centroid.x, y: room.y + centroid.y };
}

// Projects one connection onto a wall segment. Returns the opening interval in
// metres measured from the rendered wall's start point, plus its vertical
// dimensions. Returns null when the connection does not sit on this wall.
function projectOpening(connection, wall, rooms, factor) {
  const vertical = OPENING_VERTICALS[connection.type];
  if (!vertical) return null;
  const resolved = resolveConnectionGeometry(connection, rooms);
  if (!resolved) return null;
  const px = connection.x * factor;
  const pz = connection.y * factor;
  const rx = px - wall.ax;
  const rz = pz - wall.az;
  const along = rx * wall.ux + rz * wall.uz;
  const perp = Math.abs(wall.ux * rz - wall.uz * rx);
  if (perp > 0.09) return null;
  const tangent = resolved.tangent;
  if (
    tangent &&
    Math.abs(
      (tangent.x * wall.ux + tangent.y * wall.uz) /
        (Math.hypot(tangent.x, tangent.y) || 1),
    ) < 0.97
  ) {
    return null;
  }
  const widthM = connection.width * factor;
  const start = Math.max(0, along - widthM / 2);
  const end = Math.min(wall.lengthM, along + widthM / 2);
  if (end - start < 0.06) return null;
  if (along + widthM / 2 < -0.08 || along - widthM / 2 > wall.lengthM + 0.08) return null;
  return {
    id: connection.id,
    connectionType: connection.type,
    leaf: vertical.leaf,
    start: r3(start),
    end: r3(end),
    width: r3(end - start),
    center: r3((start + end) / 2),
    sill: vertical.sill,
    top: Math.min(vertical.top, ROOM_HEIGHT),
  };
}

function attachOpenings(wall, connections, rooms, factor) {
  const openings = [];
  const seen = new Set();
  for (const connection of connections) {
    if (!connection || seen.has(connection.id)) continue;
    const opening = projectOpening(connection, wall, rooms, factor);
    if (!opening) continue;
    seen.add(connection.id);
    openings.push(opening);
  }
  openings.sort((a, b) => a.start - b.start);
  return { ...wall, openings };
}

// Builds a world-metre wall record from plan-unit endpoints.
function baseWall({ id, kind, ax, ay, bx, by, factor, roomId = null, roomA = null, roomB = null, colorA, colorB = null, sideA = 1, thickness = WALL_THICKNESS }) {
  const axM = ax * factor;
  const azM = ay * factor;
  const bxM = bx * factor;
  const bzM = by * factor;
  const dx = bxM - axM;
  const dz = bzM - azM;
  const lengthM = Math.hypot(dx, dz);
  if (lengthM < 0.02) return null;
  const ux = dx / lengthM;
  const uz = dz / lengthM;
  return {
    id,
    kind,
    roomId,
    roomA,
    roomB,
    ax: axM,
    az: azM,
    bx: bxM,
    bz: bzM,
    midX: (axM + bxM) / 2,
    midZ: (azM + bzM) / 2,
    lengthM: r3(lengthM),
    ux,
    uz,
    rotationY: -Math.atan2(uz, ux),
    heightM: ROOM_HEIGHT,
    thicknessM: thickness,
    colorA: colorA ?? DEFAULT_WALL_COLOR,
    colorB,
    sideA,
    openings: [],
  };
}

// Given an edge A->B (plan units) and shared wall segments touching the room,
// returns intervals covered by shared walls, projected onto that edge.
function sharedCoverageOnEdge(roomId, edgeA, edgeB, sharedForRoom) {
  const dx = edgeB.x - edgeA.x;
  const dy = edgeB.y - edgeA.y;
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) return [];
  const ux = dx / length;
  const uy = dy / length;
  const intervals = [];
  for (const shared of sharedForRoom) {
    const sdx = shared.bx - shared.ax;
    const sdy = shared.by - shared.ay;
    const sLen = Math.hypot(sdx, sdy);
    if (sLen < 1e-6) continue;
    // Must run parallel to the edge.
    if (Math.abs((sdx / sLen) * uy - (sdy / sLen) * ux) > 0.03) continue;
    const midX = (shared.ax + shared.bx) / 2;
    const midY = (shared.ay + shared.by) / 2;
    const perp = Math.abs((midX - edgeA.x) * uy - (midY - edgeA.y) * ux);
    if (perp > 0.05) continue;
    const t1 = (shared.ax - edgeA.x) * ux + (shared.ay - edgeA.y) * uy;
    const t2 = (shared.bx - edgeA.x) * ux + (shared.by - edgeA.y) * uy;
    const lo = Math.max(0, Math.min(t1, t2));
    const hi = Math.min(length, Math.max(t1, t2));
    if (hi > lo + 0.001) intervals.push([lo, hi]);
  }
  return intervals;
}

function mergeIntervals(intervals) {
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [lo, hi] of sorted) {
    const last = merged[merged.length - 1];
    if (last && lo <= last[1] + 1e-4) last[1] = Math.max(last[1], hi);
    else merged.push([lo, hi]);
  }
  return merged;
}

function subtractIntervals(intervals, length) {
  const merged = mergeIntervals(intervals);
  const free = [];
  let cursor = 0;
  for (const [lo, hi] of merged) {
    if (lo > cursor + 1e-4) free.push([cursor, lo]);
    cursor = Math.max(cursor, hi);
  }
  if (cursor < length - 1e-4) free.push([cursor, length]);
  return free;
}

function outlineOfRoom(room, factor) {
  const points = (room.polygon ?? []).map((point) => ({
    x: (room.x + point.x) * factor,
    z: (room.y + point.y) * factor,
  }));
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const point of points) {
    if (point.x < minX) minX = point.x;
    if (point.x > maxX) maxX = point.x;
    if (point.z < minZ) minZ = point.z;
    if (point.z > maxZ) maxZ = point.z;
  }
  const centroid = polygonCentroid(room.polygon ?? []);
  return {
    id: room.id,
    name: room.name,
    points,
    minX,
    maxX,
    minZ,
    maxZ,
    centerX: (room.x + centroid.x) * factor,
    centerZ: (room.y + centroid.y) * factor,
  };
}

// Builds the complete 3D scene description for a floor plan:
// - target rooms with floor polygons in world metres
// - deduplicated walls (each shared boundary rendered once in floor mode)
// - openings projected onto the walls that carry them
export function buildFloor3DSceneData(plan, { mode = "floor", roomId = null } = {}) {
  const unit = plan?.unit === "ft" ? "ft" : "m";
  const factor = unitToMetres(1, unit) || 1;
  const allRooms = Array.isArray(plan?.rooms) ? plan.rooms : [];
  const connections = Array.isArray(plan?.connections) ? plan.connections : [];
  const roomsById = new Map(allRooms.map((room) => [room.id, room]));
  const targetRoom = mode === "room" ? roomsById.get(roomId) ?? null : null;
  const targetRooms =
    mode === "room" ? (targetRoom ? [targetRoom] : []) : allRooms;

  const roomOutlines = targetRooms.map((room) => ({
    ...outlineOfRoom(room, factor),
    room,
    floorColor: floorColorFor(room),
    wallColor: wallColorFor(room),
    ceilingColor: ceilingColorFor(room),
  }));

  const allShared = computeSharedWalls(allRooms);
  const walls = [];
  const usedIds = new Set();
  const addWall = (wall, connectionPool) => {
    if (!wall) return;
    if (usedIds.has(wall.id)) return;
    usedIds.add(wall.id);
    const withOpenings = attachOpenings(wall, connectionPool, allRooms, factor);
    walls.push(withOpenings);
  };

  const interiorConnections = connections.filter((connection) =>
    INTERIOR_CONNECTION_TYPES.includes(connection.type),
  );
  const exteriorConnections = connections.filter(
    (connection) => connection.type === "entrance" || connection.type === "window",
  );

  if (mode === "room") {
    if (!targetRoom) {
      return {
        factor,
        unit,
        mode,
        roomId,
        rooms: [],
        walls: [],
        bounds: fallbackBounds(plan, factor),
        counts: { rooms: 0, walls: 0, sharedWalls: 0, exteriorWalls: 0, openings: 0 },
      };
    }
    const room = targetRoom;
    const roomShared = allShared.filter(
      (wall) => wall.roomA === room.id || wall.roomB === room.id,
    );
    const roomInteriorConnections = interiorConnections.filter(
      (connection) =>
        connection.fromRoomId === room.id || connection.toRoomId === room.id,
    );
    const roomExteriorConnections = exteriorConnections.filter(
      (connection) => connection.fromRoomId === room.id,
    );
    const polygon = room.polygon ?? [];
    const wallColor = wallColorFor(room);
    for (let edgeIndex = 0; edgeIndex < polygon.length; edgeIndex += 1) {
      const nextIndex = (edgeIndex + 1) % polygon.length;
      const a = { x: room.x + polygon[edgeIndex].x, y: room.y + polygon[edgeIndex].y };
      const b = { x: room.x + polygon[nextIndex].x, y: room.y + polygon[nextIndex].y };
      const edgeLength = Math.hypot(b.x - a.x, b.y - a.y);
      if (edgeLength < 1e-6) continue;
      const sharedIntervals = mergeIntervals(
        sharedCoverageOnEdge(room.id, a, b, roomShared),
      );
      const exteriorSpans = subtractIntervals(sharedIntervals, edgeLength);
      const ux = (b.x - a.x) / edgeLength;
      const uy = (b.y - a.y) / edgeLength;

      for (let s = 0; s < sharedIntervals.length; s += 1) {
        const [lo, hi] = sharedIntervals[s];
        addWall(
          baseWall({
            id: `room-${room.id}-shared-${edgeIndex}-${s}-${lo.toFixed(2)}`,
            kind: "shared-room",
            ax: a.x + ux * lo,
            ay: a.y + uy * lo,
            bx: a.x + ux * hi,
            by: a.y + uy * hi,
            factor,
            roomId: room.id,
            roomA: room.id,
            colorA: wallColor,
          }),
          roomInteriorConnections,
        );
      }
      for (let s = 0; s < exteriorSpans.length; s += 1) {
        const [lo, hi] = exteriorSpans[s];
        addWall(
          baseWall({
            id: `room-${room.id}-ext-${edgeIndex}-${s}`,
            kind: "exterior",
            ax: a.x + ux * lo,
            ay: a.y + uy * lo,
            bx: a.x + ux * hi,
            by: a.y + uy * hi,
            factor,
            roomId: room.id,
            colorA: wallColor,
          }),
          roomExteriorConnections,
        );
      }
    }
  } else {
    // Whole-floor mode: each shared boundary once, every exterior wall span once.
    const seenShared = new Set();
    for (const shared of allShared) {
      const key = [
        `${r3(shared.ax)},${r3(shared.ay)}`,
        `${r3(shared.bx)},${r3(shared.by)}`,
      ]
        .map((entry) => entry.split(",").map(Number))
        .sort((p, q) => p[0] - q[0] || p[1] - q[1])
        .map((pair) => pair.join(","))
        .join("|");
      if (seenShared.has(key)) continue;
      seenShared.add(key);
      const roomA = roomsById.get(shared.roomA);
      const roomB = roomsById.get(shared.roomB);
      if (!roomA || !roomB) continue;
      const dx = shared.bx - shared.ax;
      const dy = shared.by - shared.ay;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy;
      const ny = ux;
      const midX = (shared.ax + shared.bx) / 2;
      const midY = (shared.ay + shared.by) / 2;
      const centroidA = roomCentroidFloor(roomA);
      const side =
        (centroidA.x - midX) * nx + (centroidA.y - midY) * ny >= 0 ? 1 : -1;
      const pairConnections = interiorConnections.filter((connection) => {
        const from = connection.fromRoomId;
        const to = connection.toRoomId;
        return (
          (from === roomA.id && to === roomB.id) ||
          (from === roomB.id && to === roomA.id)
        );
      });
      addWall(
        baseWall({
          id: `shared-${roomA.id}-${roomB.id}-${shared.ax}-${shared.ay}`,
          kind: "shared",
          ax: shared.ax,
          ay: shared.ay,
          bx: shared.bx,
          by: shared.by,
          factor,
          roomA: roomA.id,
          roomB: roomB.id,
          colorA: wallColorFor(roomA),
          colorB: wallColorFor(roomB),
          sideA: side,
        }),
        pairConnections,
      );
    }

    for (const room of allRooms) {
      const roomShared = allShared.filter(
        (wall) => wall.roomA === room.id || wall.roomB === room.id,
      );
      const roomExteriorConnections = exteriorConnections.filter(
        (connection) => connection.fromRoomId === room.id,
      );
      const polygon = room.polygon ?? [];
      const wallColor = wallColorFor(room);
      for (let edgeIndex = 0; edgeIndex < polygon.length; edgeIndex += 1) {
        const nextIndex = (edgeIndex + 1) % polygon.length;
        const a = { x: room.x + polygon[edgeIndex].x, y: room.y + polygon[edgeIndex].y };
        const b = { x: room.x + polygon[nextIndex].x, y: room.y + polygon[nextIndex].y };
        const edgeLength = Math.hypot(b.x - a.x, b.y - a.y);
        if (edgeLength < 1e-6) continue;
        const sharedIntervals = mergeIntervals(
          sharedCoverageOnEdge(room.id, a, b, roomShared),
        );
        const exteriorSpans = subtractIntervals(sharedIntervals, edgeLength);
        const ux = (b.x - a.x) / edgeLength;
        const uy = (b.y - a.y) / edgeLength;
        for (let s = 0; s < exteriorSpans.length; s += 1) {
          const [lo, hi] = exteriorSpans[s];
          addWall(
            baseWall({
              id: `ext-${room.id}-${edgeIndex}-${s}`,
              kind: "exterior",
              ax: a.x + ux * lo,
              ay: a.y + uy * lo,
              bx: a.x + ux * hi,
              by: a.y + uy * hi,
              factor,
              roomId: room.id,
              colorA: wallColor,
            }),
            roomExteriorConnections,
          );
        }
      }
    }
  }

  const bounds =
    roomOutlines.length > 0
      ? boundsFromOutlines(roomOutlines)
      : fallbackBounds(plan, factor);

  const openingCount = walls.reduce((sum, wall) => sum + wall.openings.length, 0);

  return {
    factor,
    unit,
    mode,
    roomId,
    rooms: roomOutlines,
    walls,
    bounds,
    counts: {
      rooms: roomOutlines.length,
      walls: walls.length,
      sharedWalls: walls.filter((wall) => wall.kind === "shared" || wall.kind === "shared-room")
        .length,
      exteriorWalls: walls.filter((wall) => wall.kind === "exterior").length,
      openings: openingCount,
    },
  };
}

function boundsFromOutlines(outlines) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const outline of outlines) {
    minX = Math.min(minX, outline.minX);
    maxX = Math.max(maxX, outline.maxX);
    minZ = Math.min(minZ, outline.minZ);
    maxZ = Math.max(maxZ, outline.maxZ);
  }
  if (!Number.isFinite(minX)) return fallbackBounds(null, 1);
  const widthM = Math.max(0.5, maxX - minX);
  const lengthM = Math.max(0.5, maxZ - minZ);
  const radius = 0.5 * Math.hypot(widthM, lengthM + ROOM_HEIGHT);
  return {
    minX,
    maxX,
    minZ,
    maxZ,
    widthM,
    lengthM,
    centerX: (minX + maxX) / 2,
    centerZ: (minZ + maxZ) / 2,
    center: [(minX + maxX) / 2, ROOM_HEIGHT * 0.4, (minZ + maxZ) / 2],
    radius: Math.max(radius, 1.4),
  };
}

function fallbackBounds(plan, factor) {
  const widthM = (Number(plan?.width) || 12) * factor;
  const lengthM = (Number(plan?.length) || 10) * factor;
  const radius = 0.5 * Math.hypot(widthM, lengthM + ROOM_HEIGHT);
  return {
    minX: 0,
    maxX: widthM,
    minZ: 0,
    maxZ: lengthM,
    widthM,
    lengthM,
    centerX: widthM / 2,
    centerZ: lengthM / 2,
    center: [widthM / 2, ROOM_HEIGHT * 0.4, lengthM / 2],
    radius: Math.max(radius, 1.4),
  };
}

export { ROOM_HEIGHT, WALL_THICKNESS };
