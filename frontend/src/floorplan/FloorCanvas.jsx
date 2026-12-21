import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Circle, Group, Layer, Line, Rect, Stage, Text } from "react-konva";
import ItemShape from "../editor/components/ItemShape";
import { FURNITURE_BY_ID } from "../editor/furnitureCatalog";
import {
  CONNECTION_SHORT_LABELS,
  FLOOR_COLOR_BY_MATERIAL,
  PLAN_LIMITS,
  ROOM_TYPE_FILLS,
  ROOM_TYPE_LABELS,
  formatMeasurement,
  formatNumber,
  metresToUnit,
  unitLabel,
} from "./constants";
import {
  distanceToSegment,
  edgeLength,
  edgeSegmentFloor,
  pointInPolygon,
  polygonArea,
  polygonCentroid,
  resolveConnectionGeometry,
  round3,
  snapValue,
} from "./geometry";
import { unitToMetres } from "./constants";
import { updateRoomVertexAbsolute } from "./planUtils";

const WALL_COLOR = "#3b342c";
const WALL_COLOR_SOFT = "#5b5146";
const SELECT_COLOR = "#b05f3c";
const FLOOR_BG = "#f2ebdf";
const FLOOR_EDGE = "#b9aa95";
const SHAPE_SCALE = 48;

export function openingsForRoomEdges(plan) {
  const map = new Map();
  const rooms = plan.rooms ?? [];
  const roomsById = new Map(rooms.map((room) => [room.id, room]));
  const resolved = (plan.connections ?? [])
    .map((connection) => ({ connection, geometry: resolveConnectionGeometry(connection, rooms) }))
    .filter((entry) => entry.geometry);
  for (const room of rooms) {
    const poly = room.polygon;
    for (let edgeIndex = 0; edgeIndex < poly.length; edgeIndex += 1) {
      const a = { x: room.x + poly[edgeIndex].x, y: room.y + poly[edgeIndex].y };
      const b = {
        x: room.x + poly[(edgeIndex + 1) % poly.length].x,
        y: room.y + poly[(edgeIndex + 1) % poly.length].y,
      };
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = Math.hypot(dx, dy);
      if (length < 1e-6) continue;
      const ux = dx / length;
      const uy = dy / length;
      const openings = [];
      for (const { connection, geometry } of resolved) {
        if (connection.fromRoomId !== room.id && connection.toRoomId !== room.id) continue;
        const tangent = geometry.tangent;
        if (!tangent) continue;
        // Collinearity and direction check against this edge.
        if (Math.abs(ux * tangent.y - uy * tangent.x) > 0.04) continue;
        const oa = {
          x: geometry.ax + tangent.x * geometry.start,
          y: geometry.ay + tangent.y * geometry.start,
        };
        const ob = {
          x: geometry.ax + tangent.x * geometry.end,
          y: geometry.ay + tangent.y * geometry.end,
        };
        const lineDist = Math.abs((oa.x - a.x) * uy - (oa.y - a.y) * ux);
        if (lineDist > 0.045) continue;
        const t1 = (oa.x - a.x) * ux + (oa.y - a.y) * uy;
        const t2 = (ob.x - a.x) * ux + (ob.y - a.y) * uy;
        const start = Math.max(0, Math.min(t1, t2));
        const end = Math.min(length, Math.max(t1, t2));
        if (end - start > 0.02) {
          openings.push({
            connection,
            start,
            end,
          });
        }
      }
      openings.sort((left, right) => left.start - right.start);
      if (openings.length > 0) map.set(`${room.id}:${edgeIndex}`, openings);
    }
  }
  return map;
}

export function solidSpans(length, openings) {
  const spans = [];
  let cursor = 0;
  for (const opening of openings) {
    if (opening.start > cursor + 0.005) spans.push([cursor, Math.min(opening.start, length)]);
    cursor = Math.max(cursor, opening.end);
  }
  if (cursor < length - 0.005) spans.push([cursor, length]);
  return spans;
}

export function inwardNormal(room, edgeIndex) {
  const a = room.polygon[edgeIndex];
  const b = room.polygon[(edgeIndex + 1) % room.polygon.length];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy) || 1;
  const left = { x: -dy / length, y: dx / length };
  const probeDistance = Math.min(0.12, length * 0.1);
  const probe = {
    x: (a.x + b.x) / 2 + left.x * probeDistance,
    y: (a.y + b.y) / 2 + left.y * probeDistance,
  };
  return pointInPolygon(probe, room.polygon, 1e-5) ? left : { x: -left.x, y: -left.y };
}

export function OpeningMarker({ opening, room, edgeIndex, selected, onSelect, viewScale }) {
  const a = room.polygon[edgeIndex];
  const b = room.polygon[(edgeIndex + 1) % room.polygon.length];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const n = inwardNormal(room, edgeIndex);
  const pStart = { x: a.x + ux * opening.start, y: a.y + uy * opening.start };
  const pEnd = { x: a.x + ux * opening.end, y: a.y + uy * opening.end };
  const width = opening.end - opening.start;
  const { connection } = opening;
  const handleClick = (event) => {
    event.cancelBubble = true;
    onSelect(connection.id, room.id);
  };
  const band = Math.min(0.055, width * 0.12);
  const tick = Math.min(0.12, width * 0.2);
  const swingPoints = [];
  if (connection.type === "door" || connection.type === "entrance") {
    const steps = 10;
    for (let step = 0; step <= steps; step += 1) {
      const theta = (Math.PI / 2) * (step / steps);
      swingPoints.push(
        pStart.x + ux * width * Math.cos(theta) + n.x * width * Math.sin(theta),
        pStart.y + uy * width * Math.cos(theta) + n.y * width * Math.sin(theta),
      );
    }
  }

  return (
    <Group onClick={handleClick} onTap={handleClick}>
      {(connection.type === "door" || connection.type === "entrance") && (
        <>
          <Line
            points={[pStart.x, pStart.y, pStart.x + n.x * width, pStart.y + n.y * width]}
            stroke={selected ? SELECT_COLOR : WALL_COLOR}
            strokeWidth={selected ? 2.6 : 1.7}
            strokeScaleEnabled={false}
            lineCap="round"
            listening={false}
          />
          <Line
            points={swingPoints}
            stroke={selected ? SELECT_COLOR : WALL_COLOR_SOFT}
            strokeWidth={1}
            dash={[3, 3]}
            strokeScaleEnabled={false}
            opacity={0.7}
            listening={false}
          />
          {[pStart, pEnd].map((point, index) => (
            <Line
              key={index}
              points={[
                point.x - n.x * (tick / 2),
                point.y - n.y * (tick / 2),
                point.x + n.x * (tick / 2),
                point.y + n.y * (tick / 2),
              ]}
              stroke={selected ? SELECT_COLOR : WALL_COLOR}
              strokeWidth={selected ? 3.2 : 2.4}
              strokeScaleEnabled={false}
              listening={false}
            />
          ))}
        </>
      )}
      {connection.type === "window" && (
        <>
          <Line
            closed
            points={[
              pStart.x + n.x * band,
              pStart.y + n.y * band,
              pEnd.x + n.x * band,
              pEnd.y + n.y * band,
              pEnd.x - n.x * band,
              pEnd.y - n.y * band,
              pStart.x - n.x * band,
              pStart.y - n.y * band,
            ]}
            fill="#bdd3d6"
            stroke={selected ? SELECT_COLOR : "#57757d"}
            strokeWidth={selected ? 2.2 : 1.3}
            strokeScaleEnabled={false}
            listening={false}
          />
          <Line
            points={[
              pStart.x - n.x * band * 0.2,
              pStart.y - n.y * band * 0.2,
              pEnd.x - n.x * band * 0.2,
              pEnd.y - n.y * band * 0.2,
            ]}
            stroke="#49656c"
            strokeWidth={1}
            strokeScaleEnabled={false}
            listening={false}
          />
        </>
      )}
      {connection.type === "passage" && (
        <Line
          points={[pStart.x + n.x * band, pStart.y + n.y * band, pEnd.x + n.x * band, pEnd.y + n.y * band]}
          stroke={selected ? SELECT_COLOR : WALL_COLOR_SOFT}
          strokeWidth={selected ? 2.6 : 1.7}
          strokeScaleEnabled={false}
          dash={[6, 4]}
          listening={false}
        />
      )}
      {selected && (
        <Line
          points={[pStart.x, pStart.y, pEnd.x, pEnd.y]}
          stroke={SELECT_COLOR}
          strokeWidth={2}
          strokeScaleEnabled={false}
          dash={[4, 4]}
          opacity={0.9}
          listening={false}
        />
      )}
      {/* Generous invisible hit target for selecting the opening. */}
      <Line
        points={[pStart.x, pStart.y, pEnd.x, pEnd.y]}
        stroke="rgba(0,0,0,0.001)"
        strokeWidth={Math.max(20, width * viewScale * 0.7)}
        strokeScaleEnabled={false}
        hitStrokeWidth={22}
      />
    </Group>
  );
}

export function CustomItemShape({ item, viewScale }) {
  const w = item.width;
  const h = item.height;
  const unavailable = item.modelAvailable === false;
  const showLabel = w * viewScale > 58 && h * viewScale > 30;
  const label = unavailable ? "Model unavailable" : item.label || "Custom model";
  const fontSize = 10 / Math.max(viewScale, 0.01);
  const smallFont = 8.4 / Math.max(viewScale, 0.01);
  return (
    <>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        fill={unavailable ? "#ecdcd5" : "#d9c4a5"}
        stroke={unavailable ? "#b05f3c" : "#7d6348"}
        strokeWidth={1.2}
        strokeScaleEnabled={false}
        dash={unavailable ? [5, 3] : undefined}
        opacity={item.hidden ? 0.35 : 0.96}
      />
      {!unavailable && (
        <>
          <Rect
            x={-w / 2 + w * 0.16}
            y={-h / 2 + h * 0.16}
            width={w * 0.68}
            height={h * 0.68}
            stroke="#8c7152"
            strokeWidth={0.8}
            strokeScaleEnabled={false}
            dash={[3, 3]}
            opacity={0.8}
            listening={false}
          />
          <Line
            points={[
              -w * 0.18,
              -h * 0.1,
              -w * 0.02,
              -h * 0.22,
              w * 0.18,
              -h * 0.1,
              w * 0.18,
              h * 0.14,
              -w * 0.02,
              h * 0.24,
              -w * 0.18,
              h * 0.14,
            ]}
            closed
            stroke="#6f573f"
            strokeWidth={1}
            strokeScaleEnabled={false}
            opacity={0.75}
            listening={false}
          />
        </>
      )}
      {unavailable && (
        <>
          <Line
            points={[-w / 2, -h / 2, w / 2, h / 2]}
            stroke="#b05f3c"
            strokeWidth={1}
            strokeScaleEnabled={false}
            opacity={0.45}
            listening={false}
          />
          <Line
            points={[w / 2, -h / 2, -w / 2, h / 2]}
            stroke="#b05f3c"
            strokeWidth={1}
            strokeScaleEnabled={false}
            opacity={0.45}
            listening={false}
          />
        </>
      )}
      {showLabel && (
        <Text
          x={-w / 2 + 4 / viewScale}
          y={h / 2 - 15 / viewScale}
          width={w - 8 / viewScale}
          text={label}
          fontSize={unavailable ? smallFont : smallFont}
          fontFamily="Manrope, sans-serif"
          fontStyle="600"
          fill={unavailable ? "#8f4528" : "#4b3a2a"}
          ellipsis
          wrap="none"
          listening={false}
        />
      )}
      {w * viewScale > 110 && h * viewScale > 70 && (
        <Text
          x={-w / 2}
          y={h / 2 + 4 / viewScale}
          width={w}
          align="center"
          text="Custom model"
          fontSize={fontSize * 0.78}
          fontFamily="Manrope, sans-serif"
          fill="#6d5a48"
          listening={false}
        />
      )}
    </>
  );
}

export function RoomLabel({ room, unit, viewScale, selected }) {
  const centroid = polygonCentroid(room.polygon);
  const bounds = room.polygon.reduce(
    (acc, point) => ({
      minX: Math.min(acc.minX, point.x),
      maxX: Math.max(acc.maxX, point.x),
      minY: Math.min(acc.minY, point.y),
      maxY: Math.max(acc.maxY, point.y),
    }),
    { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity },
  );
  const widthUnits = bounds.maxX - bounds.minX;
  const heightUnits = bounds.maxY - bounds.minY;
  const fits = widthUnits * viewScale > 66 && heightUnits * viewScale > 34;
  if (!fits) return null;
  const nameSize = Math.min(16, Math.max(10, 13 / Math.max(viewScale, 0.45) + 3)) / viewScale;
  const areaUnits = polygonArea(room.polygon);
  return (
    <Group x={centroid.x} y={centroid.y} listening={false}>
      <Text
        x={-widthUnits / 2}
        y={-nameSize * 0.95}
        width={widthUnits}
        align="center"
        text={room.name}
        fontSize={nameSize}
        fontFamily="Fraunces, Georgia, serif"
        fontStyle="500"
        fill={selected ? "#8f4528" : "#322c25"}
        ellipsis
        wrap="none"
      />
      <Text
        x={-widthUnits / 2}
        y={nameSize * 0.12}
        width={widthUnits}
        align="center"
        text={`${ROOM_TYPE_LABELS[room.type] ?? "Room"} · ${formatNumber(areaUnits, 1)} ${unitLabel(unit)}²`}
        fontSize={nameSize * 0.6}
        fontFamily="Manrope, sans-serif"
        fontStyle="600"
        fill={selected ? "#9b573a" : "#65584a"}
        ellipsis
        wrap="none"
      />
    </Group>
  );
}

function DraftOverlay({ points, previewPoint, viewScale }) {
  if (points.length === 0 && !previewPoint) return null;
  const all = previewPoint ? [...points, previewPoint] : points;
  const flat = [];
  for (const point of all) flat.push(point.x, point.y);
  return (
    <>
      {all.length >= 2 && (
        <Line
          points={flat}
          stroke={SELECT_COLOR}
          strokeWidth={2}
          dash={[7, 5]}
          strokeScaleEnabled={false}
          listening={false}
        />
      )}
      {points.length >= 3 && (
        <Line
          points={[points[0].x, points[0].y, points[points.length - 1].x, points[points.length - 1].y]}
          stroke={SELECT_COLOR}
          strokeWidth={1.2}
          dash={[3, 5]}
          strokeScaleEnabled={false}
          opacity={0.6}
          listening={false}
        />
      )}
      {points.map((point, index) => (
        <Circle
          key={index}
          x={point.x}
          y={point.y}
          radius={(index === 0 ? 6.5 : 4.5) / viewScale}
          fill={index === 0 ? SELECT_COLOR : "#f6f1e8"}
          stroke={SELECT_COLOR}
          strokeWidth={1.6}
          strokeScaleEnabled={false}
          listening={false}
        />
      ))}
      {points.length > 0 && (
        <Text
          x={points[0].x + 9 / viewScale}
          y={points[0].y - 20 / viewScale}
          text="Start"
          fontSize={9 / viewScale}
          fontFamily="Manrope, sans-serif"
          fill={SELECT_COLOR}
          listening={false}
        />
      )}
    </>
  );
}

export default function FloorCanvas({
  plan,
  readOnly = false,
  tool = "select",
  snapEnabled = true,
  selectedRoomId,
  selectedItemId,
  selectedConnectionId,
  selectedVertex,
  onSelectRoom,
  onSelectItem,
  onSelectConnection,
  onSelectVertex,
  onCommitPlan,
  onAddVertex,
  onCreatePolygon,
  onCancelDrawing,
  onNotice,
  drawingName = "custom room",
}) {
  const wrapperRef = useRef(null);
  const stageRef = useRef(null);
  const [size, setSize] = useState({ width: 900, height: 600 });
  const [view, setView] = useState({ scale: 44, x: 60, y: 60 });
  const fitScaleRef = useRef(44);
  const fittedKeyRef = useRef("");
  const userMovedRef = useRef(false);
  const [draftPoints, setDraftPoints] = useState([]);
  const [previewPoint, setPreviewPoint] = useState(null);
  const dragSnapshotRef = useRef(null);

  const rooms = plan.rooms ?? [];
  const unit = plan.unit ?? "m";
  const snapStep = snapEnabled ? PLAN_LIMITS.snap[unit] ?? 0.25 : 0;
  const selectedRoom = rooms.find((room) => room.id === selectedRoomId) ?? null;
  const edgeOpeningsMap = useMemo(() => openingsForRoomEdges(plan), [plan]);

  useEffect(() => {
    const node = wrapperRef.current;
    if (!node) return undefined;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      const width = Math.max(240, Math.round(rect.width));
      const height = Math.max(320, Math.round(rect.height));
      setSize((current) => (current.width === width && current.height === height ? current : { width, height }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const fitToFloor = useCallback(
    (targetSize = size) => {
      const padding = Math.min(72, Math.max(28, Math.min(targetSize.width, targetSize.height) * 0.08));
      const availableW = Math.max(120, targetSize.width - padding * 2);
      const availableH = Math.max(120, targetSize.height - padding * 2);
      const scale = Math.max(
        2,
        Math.min(availableW / Math.max(plan.width, 0.1), availableH / Math.max(plan.length, 0.1)),
      );
      const x = (targetSize.width - plan.width * scale) / 2;
      const y = (targetSize.height - plan.length * scale) / 2;
      fitScaleRef.current = scale;
      setView({ scale, x, y });
    },
    [plan.width, plan.length, size],
  );

  useEffect(() => {
    const key = `${plan.id ?? "new"}:${plan.width}:${plan.length}:${unit}`;
    if (fittedKeyRef.current !== key) {
      fittedKeyRef.current = key;
      userMovedRef.current = false;
      fitToFloor();
    } else if (!userMovedRef.current) {
      fitToFloor();
    }
  }, [fitToFloor, plan.id, plan.width, plan.length, unit]);

  useEffect(() => {
    setDraftPoints([]);
    setPreviewPoint(null);
  }, [tool]);

  // Keep the drawn draft inside the floor and remove points outside bounds.
  const worldFromStageEvent = useCallback(
    (event) => {
      const stage = event.target.getStage() ?? stageRef.current;
      const pointer = stage?.getPointerPosition();
      if (!pointer) return null;
      return {
        x: (pointer.x - view.x) / view.scale,
        y: (pointer.y - view.y) / view.scale,
      };
    },
    [view],
  );

  const snappedWorld = useCallback(
    (point) => {
      if (!point) return null;
      const step = snapStep || 0.05;
      return { x: round3(snapValue(point.x, step)), y: round3(snapValue(point.y, step)) };
    },
    [snapStep],
  );

  const addDraftPoint = useCallback(
    (event) => {
      if (tool !== "draw") return;
      if (!stageRef.current || event.target !== stageRef.current) return;
      const raw = worldFromStageEvent(event);
      if (!raw) return;
      const point = snappedWorld(raw);
      if (point.x < 0 || point.y < 0 || point.x > plan.width || point.y > plan.length) {
        onNotice?.("Points must sit inside the floor boundary.");
        return;
      }
      setDraftPoints((current) => {
        const last = current[current.length - 1];
        if (last && Math.hypot(last.x - point.x, last.y - point.y) < 0.03) return current;
        return [...current, point];
      });
    },
    [onNotice, plan.length, plan.width, snappedWorld, tool, worldFromStageEvent],
  );

  const finishDraft = useCallback(() => {
    if (draftPoints.length < 3) {
      onNotice?.("Add at least three points before finishing the room.");
      return;
    }
    const created = onCreatePolygon?.(draftPoints);
    if (created) {
      setDraftPoints([]);
      setPreviewPoint(null);
    }
  }, [draftPoints, onCreatePolygon, onNotice]);

  const cancelDraft = useCallback(() => {
    setDraftPoints([]);
    setPreviewPoint(null);
    onCancelDrawing?.();
  }, [onCancelDrawing]);

  useEffect(() => {
    if (tool !== "draw") return undefined;
    const handleKey = (event) => {
      const tag = event.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || event.target?.isContentEditable) {
        return;
      }
      if (event.key === "Escape") {
        cancelDraft();
      } else if (event.key === "Enter") {
        event.preventDefault();
        finishDraft();
      } else if (event.key === "Backspace") {
        event.preventDefault();
        setDraftPoints((current) => current.slice(0, -1));
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [cancelDraft, finishDraft, tool]);

  const handleWheel = useCallback(
    (event) => {
      event.evt.preventDefault();
      const stage = stageRef.current;
      if (!stage) return;
      const pointer = stage.getPointerPosition();
      if (!pointer) return;
      const direction = event.evt.deltaY > 0 ? -1 : 1;
      const scaleBy = 1.12;
      const oldScale = view.scale;
      const fit = fitScaleRef.current || oldScale;
      const nextScale = Math.min(fit * 8, Math.max(fit * 0.25, oldScale * (direction > 0 ? scaleBy : 1 / scaleBy)));
      userMovedRef.current = true;
      const worldX = (pointer.x - view.x) / oldScale;
      const worldY = (pointer.y - view.y) / oldScale;
      setView({
        scale: nextScale,
        x: pointer.x - worldX * nextScale,
        y: pointer.y - worldY * nextScale,
      });
    },
    [view],
  );

  const zoomBy = useCallback(
    (factor) => {
      const fit = fitScaleRef.current || view.scale;
      const nextScale = Math.min(fit * 8, Math.max(fit * 0.25, view.scale * factor));
      const centerX = size.width / 2;
      const centerY = size.height / 2;
      const worldX = (centerX - view.x) / view.scale;
      const worldY = (centerY - view.y) / view.scale;
      userMovedRef.current = true;
      setView({
        scale: nextScale,
        x: centerX - worldX * nextScale,
        y: centerY - worldY * nextScale,
      });
    },
    [size.height, size.width, view],
  );

  const handleStageDragEnd = useCallback((event) => {
    if (event.target !== stageRef.current) return;
    userMovedRef.current = true;
    setView((current) => ({ ...current, x: event.target.x(), y: event.target.y() }));
  }, []);

  const handleStageMouseMove = useCallback(
    (event) => {
      if (tool !== "draw") return;
      const raw = worldFromStageEvent(event);
      setPreviewPoint(raw ? snappedWorld(raw) : null);
    },
    [snappedWorld, tool, worldFromStageEvent],
  );

  const handleStageClick = useCallback(
    (event) => {
      if (tool === "draw") {
        addDraftPoint(event);
        return;
      }
      if (event.target === stageRef.current) {
        onSelectItem?.(null);
        onSelectConnection?.(null);
        onSelectVertex?.(null);
        onSelectRoom?.(null);
      }
    },
    [addDraftPoint, onSelectConnection, onSelectItem, onSelectRoom, onSelectVertex, tool],
  );

  const commitRoomDrag = useCallback(
    (event, room) => {
      const node = event.target;
      const maxX = Math.max(0, plan.width - room.width);
      const maxY = Math.max(0, plan.length - room.length);
      const nx = Math.min(Math.max(0, snapValue(node.x(), snapStep || 0.01)), maxX);
      const ny = Math.min(Math.max(0, snapValue(node.y(), snapStep || 0.01)), maxY);
      node.position({ x: nx, y: ny });
      const movedRoom = { ...room, x: round3(nx), y: round3(ny) };
      const candidate = {
        ...plan,
        rooms: plan.rooms.map((entry) => (entry.id === room.id ? movedRoom : entry)),
      };
      const ok = onCommitPlan?.(candidate);
      if (!ok) {
        node.position({ x: room.x, y: room.y });
      }
    },
    [onCommitPlan, plan, snapStep],
  );

  const commitItemDrag = useCallback(
    (event, room, item) => {
      const node = event.target;
      const nx = round3(snapValue(node.x(), snapStep || 0.01));
      const ny = round3(snapValue(node.y(), snapStep || 0.01));
      node.position({ x: nx, y: ny });
      const candidate = {
        ...plan,
        rooms: plan.rooms.map((entry) =>
          entry.id === room.id
            ? {
                ...entry,
                items: entry.items.map((existing) =>
                  existing.id === item.id ? { ...existing, x: nx, y: ny } : existing,
                ),
              }
            : entry,
        ),
      };
      const ok = onCommitPlan?.(candidate);
      if (!ok) node.position({ x: item.x, y: item.y });
    },
    [onCommitPlan, plan, snapStep],
  );

  const commitVertexDrag = useCallback(
    (event, room, vertexIndex) => {
      const node = event.target;
      const absPoint = { x: room.x + node.x(), y: room.y + node.y() };
      const nextRoom = updateRoomVertexAbsolute(room, vertexIndex, absPoint);
      if (!nextRoom) {
        node.position({ x: room.polygon[vertexIndex].x, y: room.polygon[vertexIndex].y });
        onNotice?.("That point would make the boundary cross itself. Try another position.");
        return;
      }
      const candidate = {
        ...plan,
        rooms: plan.rooms.map((entry) => (entry.id === room.id ? nextRoom : entry)),
      };
      const ok = onCommitPlan?.(candidate, { keepVertex: { roomId: room.id, index: vertexIndex } });
      if (!ok) {
        node.position({ x: room.polygon[vertexIndex].x, y: room.polygon[vertexIndex].y });
      }
    },
    [onCommitPlan, onNotice, plan],
  );

  const gridStep = unit === "ft" ? (view.scale < 13 ? 2 : 1) : view.scale < 26 ? 1 : 0.5;
  const gridLines = [];
  {
    const widthCount = Math.min(400, Math.ceil(plan.width / gridStep));
    const heightCount = Math.min(400, Math.ceil(plan.length / gridStep));
    for (let i = 0; i <= widthCount; i += 1) {
      const x = round3(i * gridStep);
      if (x > plan.width + 1e-6) break;
      gridLines.push(
        <Line
          key={`gx-${i}`}
          points={[x, 0, x, plan.length]}
          stroke={i % 2 === 0 ? "rgba(36,33,29,0.11)" : "rgba(36,33,29,0.055)"}
          strokeWidth={1}
          strokeScaleEnabled={false}
          listening={false}
        />,
      );
    }
    for (let i = 0; i <= heightCount; i += 1) {
      const y = round3(i * gridStep);
      if (y > plan.length + 1e-6) break;
      gridLines.push(
        <Line
          key={`gy-${i}`}
          points={[0, y, plan.width, y]}
          stroke={i % 2 === 0 ? "rgba(36,33,29,0.11)" : "rgba(36,33,29,0.055)"}
          strokeWidth={1}
          strokeScaleEnabled={false}
          listening={false}
        />,
      );
    }
  }

  const gridLabelStep = unit === "ft" ? (view.scale < 15 ? 10 : 5) : view.scale < 24 ? 2 : 1;
  const axisLabels = [];
  {
    for (let x = 0; x <= plan.width + 1e-6; x += gridLabelStep) {
      axisLabels.push(
        <Text
          key={`lx-${x}`}
          x={x}
          y={plan.length + 8 / view.scale}
          width={gridLabelStep}
          align="left"
          text={`${formatNumber(x, 1)} ${unitLabel(unit)}`}
          fontSize={9 / view.scale}
          fontFamily="Manrope, sans-serif"
          fill="#8b7d6c"
          listening={false}
        />,
      );
    }
    for (let y = 0; y <= plan.length + 1e-6; y += gridLabelStep) {
      if (y === 0) continue;
      axisLabels.push(
        <Text
          key={`ly-${y}`}
          x={-44 / view.scale}
          y={y - 4 / view.scale}
          width={40 / view.scale}
          align="right"
          text={formatNumber(y, 1)}
          fontSize={9 / view.scale}
          fontFamily="Manrope, sans-serif"
          fill="#8b7d6c"
          listening={false}
        />,
      );
    }
  }

  const zoomPercent = Math.round((view.scale / (fitScaleRef.current || view.scale)) * 100);
  const cursorClass =
    tool === "pan" ? "cursor-grab active:cursor-grabbing" : tool === "draw" ? "cursor-crosshair" : "cursor-default";

  return (
    <div
      ref={wrapperRef}
      className={`floor-canvas relative h-full w-full min-h-[22rem] overflow-hidden bg-[#e9e0d2] ${cursorClass}`}
      data-testid="floor-canvas"
      data-tool={tool}
      data-room-count={rooms.length}
      data-read-only={readOnly ? "true" : "false"}
    >
      <Stage
        ref={stageRef}
        width={size.width}
        height={size.height}
        x={view.x}
        y={view.y}
        scaleX={view.scale}
        scaleY={view.scale}
        draggable={tool === "pan"}
        onDragEnd={handleStageDragEnd}
        onWheel={handleWheel}
        onClick={handleStageClick}
        onTap={handleStageClick}
        onDblClick={(event) => {
          if (tool === "draw") finishDraft();
        }}
        onDblTap={(event) => {
          if (tool === "draw") finishDraft();
        }}
        onMouseMove={handleStageMouseMove}
        onTouchMove={handleStageMouseMove}
        onMouseLeave={() => setPreviewPoint(null)}
      >
        <Layer>
          {/* Canvas surround */}
          <Rect
            name="canvas-bg"
            x={-4000 / Math.max(view.scale, 0.1)}
            y={-4000 / Math.max(view.scale, 0.1)}
            width={8000 / Math.max(view.scale, 0.1) + plan.width}
            height={8000 / Math.max(view.scale, 0.1) + plan.length}
            fill="#e9e0d2"
            listening={false}
          />
          {/* Floor slab */}
          <Rect
            x={0}
            y={0}
            width={plan.width}
            height={plan.length}
            fill={FLOOR_BG}
            stroke={FLOOR_EDGE}
            strokeWidth={1.5}
            strokeScaleEnabled={false}
            shadowColor="#24211d"
            shadowBlur={26}
            shadowOpacity={0.12}
            shadowOffsetY={9}
            listening={false}
          />
          {gridLines}
          {/* Floor dimension labels */}
          <Line
            points={[0, -20 / view.scale, plan.width, -20 / view.scale]}
            stroke="#9c8e7d"
            strokeWidth={1}
            strokeScaleEnabled={false}
            listening={false}
          />
          <Line
            points={[0, -25 / view.scale, 0, -15 / view.scale]}
            stroke="#9c8e7d"
            strokeWidth={1}
            strokeScaleEnabled={false}
            listening={false}
          />
          <Line
            points={[plan.width, -25 / view.scale, plan.width, -15 / view.scale]}
            stroke="#9c8e7d"
            strokeWidth={1}
            strokeScaleEnabled={false}
            listening={false}
          />
          <Text
            x={plan.width / 2 - 60 / view.scale}
            y={-34 / view.scale}
            width={120 / view.scale}
            align="center"
            text={`${formatNumber(plan.width, 2)} ${unitLabel(unit)}`}
            fontSize={10.5 / view.scale}
            fontFamily="Manrope, sans-serif"
            fontStyle="600"
            fill="#6d6051"
            listening={false}
          />
          <Line
            points={[-20 / view.scale, 0, -20 / view.scale, plan.length]}
            stroke="#9c8e7d"
            strokeWidth={1}
            strokeScaleEnabled={false}
            listening={false}
          />
          <Text
            x={-24 / view.scale}
            y={plan.length / 2}
            width={plan.length}
            rotation={-90}
            align="center"
            text={`${formatNumber(plan.length, 2)} ${unitLabel(unit)}`}
            fontSize={10.5 / view.scale}
            fontFamily="Manrope, sans-serif"
            fontStyle="600"
            fill="#6d6051"
            listening={false}
          />
          {axisLabels}

          {rooms.map((room) => {
            const isSelected = room.id === selectedRoomId;
            const floorColor =
              FLOOR_COLOR_BY_MATERIAL[room.flooringMaterialId] ??
              ROOM_TYPE_FILLS[room.type] ??
              "#dccdb9";
            const flatPolygon = [];
            for (const point of room.polygon) flatPolygon.push(point.x, point.y);
            const items = room.items ?? [];
            const handlesVisible =
              !readOnly &&
              isSelected &&
              tool === "select" &&
              !selectedItemId &&
              !selectedConnectionId;
            return (
              <Group
                key={room.id}
                name={`room-${room.id}`}
                listening={tool !== "draw"}
                x={room.x}
                y={room.y}
                draggable={!readOnly && tool === "select"}
                onDragStart={(event) => {
                  dragSnapshotRef.current = { x: room.x, y: room.y };
                  if (event.target === event.currentTarget) {
                    event.cancelBubble = false;
                  }
                }}
                onDragEnd={(event) => {
                  if (event.target === event.currentTarget) {
                    commitRoomDrag(event, room);
                  }
                }}
              >
                {/* Floor polygon */}
                <Line
                  closed
                  points={flatPolygon}
                  fill={floorColor}
                  opacity={0.95}
                  onClick={(event) => {
                    event.cancelBubble = true;
                    onSelectRoom?.(room.id);
                    onSelectItem?.(null);
                    onSelectConnection?.(null);
                    onSelectVertex?.(null);
                  }}
                  onTap={(event) => {
                    event.cancelBubble = true;
                    onSelectRoom?.(room.id);
                    onSelectItem?.(null);
                    onSelectConnection?.(null);
                    onSelectVertex?.(null);
                  }}
                />
                {/* Subtle room-type wash + selected overlay */}
                <Line
                  closed
                  points={flatPolygon}
                  fill={ROOM_TYPE_FILLS[room.type] ?? "#dccdb9"}
                  opacity={room.type ? 0.22 : 0.1}
                  listening={false}
                />
                {isSelected && (
                  <>
                    <Line
                      closed
                      points={flatPolygon}
                      fill={SELECT_COLOR}
                      opacity={0.16}
                      listening={false}
                    />
                    <Line
                      closed
                      points={flatPolygon}
                      stroke={SELECT_COLOR}
                      strokeWidth={2.5}
                      strokeScaleEnabled={false}
                      dash={[9, 5]}
                      listening={false}
                    />
                  </>
                )}

                {/* Placed items */}
                {items.map((item) => {
                  const locked = item.locked === true;
                  const isItemSelected = selectedItemId === item.id;
                  const itemLabel =
                    item.label ||
                    (item.kind === "builtin" ? FURNITURE_BY_ID[item.type]?.name : "Custom model") ||
                    "Object";
                  return (
                    <Group
                      key={item.id}
                      name={`item-${item.id}`}
                      x={item.x}
                      y={item.y}
                      rotation={item.rotation ?? 0}
                      opacity={item.hidden ? 0.42 : 1}
                      draggable={!readOnly && tool === "select" && !locked}
                      onMouseDown={(event) => {
                        event.cancelBubble = true;
                      }}
                      onTouchStart={(event) => {
                        event.cancelBubble = true;
                      }}
                      onDragStart={(event) => {
                        event.cancelBubble = true;
                        onSelectRoom?.(room.id);
                        onSelectItem?.(item.id);
                        onSelectConnection?.(null);
                        onSelectVertex?.(null);
                      }}
                      onDragMove={(event) => {
                        event.cancelBubble = true;
                        if (snapStep) {
                          event.target.x(round3(snapValue(event.target.x(), snapStep)));
                          event.target.y(round3(snapValue(event.target.y(), snapStep)));
                        }
                      }}
                      onDragEnd={(event) => {
                        event.cancelBubble = true;
                        commitItemDrag(event, room, item);
                      }}
                      onClick={(event) => {
                        event.cancelBubble = true;
                        onSelectRoom?.(room.id);
                        onSelectItem?.(item.id);
                        onSelectConnection?.(null);
                        onSelectVertex?.(null);
                      }}
                      onTap={(event) => {
                        event.cancelBubble = true;
                        onSelectRoom?.(room.id);
                        onSelectItem?.(item.id);
                        onSelectConnection?.(null);
                        onSelectVertex?.(null);
                      }}
                    >
                      <Rect
                        x={-item.width / 2}
                        y={-item.height / 2}
                        width={item.width}
                        height={item.height}
                        fill="rgba(0,0,0,0.001)"
                        listening={false}
                      />
                      {item.kind === "builtin" ? (
                        <Group scaleX={1 / SHAPE_SCALE} scaleY={1 / SHAPE_SCALE} listening={false}>
                          <ItemShape
                            type={item.type}
                            width={item.width * SHAPE_SCALE}
                            height={item.height * SHAPE_SCALE}
                            finish={item.properties?.finish ?? "linen"}
                          />
                        </Group>
                      ) : (
                        <CustomItemShape item={item} viewScale={view.scale} />
                      )}
                      {isItemSelected && (
                        <Rect
                          x={-item.width / 2 - 2 / view.scale}
                          y={-item.height / 2 - 2 / view.scale}
                          width={item.width + 4 / view.scale}
                          height={item.height + 4 / view.scale}
                          stroke={SELECT_COLOR}
                          strokeWidth={1.6}
                          strokeScaleEnabled={false}
                          dash={[5, 3]}
                          listening={false}
                        />
                      )}
                      {/* Accessible title/hover hint */}
                      <Rect
                        x={-item.width / 2}
                        y={-item.height / 2}
                        width={item.width}
                        height={item.height}
                        fill="rgba(0,0,0,0)"
                        listening={false}
                        name="item-hit"
                        title={itemLabel}
                      />
                    </Group>
                  );
                })}

                {/* Walls with openings cut out */}
                {room.polygon.map((point, edgeIndex) => {
                  const next = room.polygon[(edgeIndex + 1) % room.polygon.length];
                  const dx = next.x - point.x;
                  const dy = next.y - point.y;
                  const length = Math.hypot(dx, dy);
                  if (length < 1e-6) return null;
                  const ux = dx / length;
                  const uy = dy / length;
                  const openings = edgeOpeningsMap.get(`${room.id}:${edgeIndex}`) ?? [];
                  const spans = solidSpans(length, openings);
                  return (
                    <Group key={`edge-${edgeIndex}`}>
                      {spans.map(([start, end], spanIndex) => (
                        <Line
                          key={`span-${spanIndex}`}
                          points={[
                            point.x + ux * start,
                            point.y + uy * start,
                            point.x + ux * end,
                            point.y + uy * end,
                          ]}
                          stroke={isSelected ? SELECT_COLOR : WALL_COLOR}
                          strokeWidth={isSelected ? 6 : 4.6}
                          strokeScaleEnabled={false}
                          lineCap="butt"
                          hitStrokeWidth={16}
                          onClick={(event) => {
                            event.cancelBubble = true;
                            onSelectRoom?.(room.id);
                            onSelectItem?.(null);
                            onSelectConnection?.(null);
                            onSelectVertex?.(null);
                          }}
                          onTap={(event) => {
                            event.cancelBubble = true;
                            onSelectRoom?.(room.id);
                            onSelectItem?.(null);
                            onSelectConnection?.(null);
                            onSelectVertex?.(null);
                          }}
                          onDblClick={(event) => {
                            event.cancelBubble = true;
                            if (!readOnly && tool === "select") {
                              onAddVertex?.(room.id, edgeIndex);
                            }
                          }}
                          onDblTap={(event) => {
                            event.cancelBubble = true;
                            if (!readOnly && tool === "select") {
                              onAddVertex?.(room.id, edgeIndex);
                            }
                          }}
                        />
                      ))}
                      {openings.map((opening) => {
                        // Shared-wall openings belong to both rooms' edges; draw
                        // the interactive marker once, on the owning room edge.
                        if (opening.connection.fromRoomId !== room.id) return null;
                        return (
                          <OpeningMarker
                            key={opening.connection.id}
                            opening={opening}
                            room={room}
                            edgeIndex={edgeIndex}
                            selected={opening.connection.id === selectedConnectionId}
                            onSelect={(connectionId, roomId) => {
                              onSelectRoom?.(roomId);
                              onSelectConnection?.(connectionId);
                              onSelectItem?.(null);
                              onSelectVertex?.(null);
                            }}
                            viewScale={view.scale}
                          />
                        );
                      })}
                    </Group>
                  );
                })}

                <RoomLabel room={room} unit={unit} viewScale={view.scale} selected={isSelected} />

                {handlesVisible &&
                  room.polygon.map((point, vertexIndex) => {
                    const isVertexSelected =
                      selectedVertex?.roomId === room.id && selectedVertex?.index === vertexIndex;
                    const radius = (isVertexSelected ? 7.5 : 6) / view.scale;
                    return (
                      <Circle
                        key={`vertex-${vertexIndex}`}
                        name={`vertex-${room.id}-${vertexIndex}`}
                        x={point.x}
                        y={point.y}
                        radius={radius}
                        fill={isVertexSelected ? SELECT_COLOR : "#f6f1e8"}
                        stroke={isVertexSelected ? "#8f4528" : SELECT_COLOR}
                        strokeWidth={2}
                        strokeScaleEnabled={false}
                        draggable={!readOnly && tool === "select"}
                        onMouseDown={(event) => {
                          event.cancelBubble = true;
                        }}
                        onTouchStart={(event) => {
                          event.cancelBubble = true;
                        }}
                        onDragStart={(event) => {
                          event.cancelBubble = true;
                          onSelectVertex?.({ roomId: room.id, index: vertexIndex });
                          onSelectItem?.(null);
                          onSelectConnection?.(null);
                        }}
                        onDragMove={(event) => {
                          event.cancelBubble = true;
                          const node = event.target;
                          if (snapStep) {
                            const absX = snapValue(room.x + node.x(), snapStep);
                            const absY = snapValue(room.y + node.y(), snapStep);
                            node.x(round3(absX - room.x));
                            node.y(round3(absY - room.y));
                          }
                        }}
                        onDragEnd={(event) => {
                          event.cancelBubble = true;
                          commitVertexDrag(event, room, vertexIndex);
                        }}
                        onClick={(event) => {
                          event.cancelBubble = true;
                          onSelectRoom?.(room.id);
                          onSelectVertex?.({ roomId: room.id, index: vertexIndex });
                          onSelectItem?.(null);
                          onSelectConnection?.(null);
                        }}
                        onTap={(event) => {
                          event.cancelBubble = true;
                          onSelectRoom?.(room.id);
                          onSelectVertex?.({ roomId: room.id, index: vertexIndex });
                          onSelectItem?.(null);
                          onSelectConnection?.(null);
                        }}
                        onMouseEnter={() => {
                          const stage = stageRef.current;
                          if (stage) stage.container().style.cursor = "crosshair";
                        }}
                        onMouseLeave={() => {
                          const stage = stageRef.current;
                          if (stage) stage.container().style.cursor = "";
                        }}
                      />
                    );
                  })}
              </Group>
            );
          })}

          {tool === "draw" && (
            <Group listening={false}>
              <DraftOverlay points={draftPoints} previewPoint={previewPoint} viewScale={view.scale} />
            </Group>
          )}
        </Layer>
      </Stage>

      {/* Zoom controls */}
      <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-col gap-2 sm:left-4 sm:top-4">
        <div className="pointer-events-auto flex items-center gap-0.5 rounded-xl border border-charcoal/10 bg-cream/95 p-1 shadow-[0_14px_34px_-24px_rgba(36,33,29,0.65)] backdrop-blur-sm">
          <button
            type="button"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-charcoal transition-colors hover:bg-parchment focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-terracotta"
            onClick={() => zoomBy(1 / 1.22)}
            aria-label="Zoom out"
            title="Zoom out"
          >
            −
          </button>
          <span
            className="min-w-[3rem] px-1 text-center font-sans text-[0.74rem] font-semibold tabular-nums text-taupe"
            data-testid="floor-canvas-zoom"
          >
            {zoomPercent}%
          </span>
          <button
            type="button"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-charcoal transition-colors hover:bg-parchment focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-terracotta"
            onClick={() => zoomBy(1.22)}
            aria-label="Zoom in"
            title="Zoom in"
          >
            +
          </button>
          <span className="mx-0.5 my-1.5 w-px bg-charcoal/10" aria-hidden="true" />
          <button
            type="button"
            className="h-8 rounded-lg px-3 font-sans text-[0.74rem] font-semibold text-charcoal transition-colors hover:bg-parchment focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-terracotta"
            onClick={() => {
              userMovedRef.current = false;
              fitToFloor();
            }}
            title="Fit floor to view"
          >
            Fit
          </button>
        </div>
      </div>

      {/* Draw mode banner */}
      {tool === "draw" && (
        <div
          data-testid="draw-mode-hint"
          className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex justify-center sm:inset-x-4 sm:bottom-4"
        >
          <div className="pointer-events-auto flex w-full max-w-2xl flex-col gap-3 rounded-2xl border border-charcoal/10 bg-cream/97 p-3.5 shadow-[0_22px_50px_-30px_rgba(36,33,29,0.7)] backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-4">
            <div className="min-w-0">
              <p className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-terracotta">
                Drawing {drawingName}
              </p>
              <p className="mt-1 text-[0.8rem] leading-snug text-taupe">
                Click corners ({draftPoints.length} placed). Enter or double-click to close.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="undo-draft-point"
                onClick={() => setDraftPoints((current) => current.slice(0, -1))}
                disabled={draftPoints.length === 0}
                className="inline-flex h-9 items-center rounded-xl border border-charcoal/15 bg-cream px-3 font-sans text-[0.74rem] font-semibold text-charcoal transition-colors hover:border-charcoal/35 hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Undo point
              </button>
              <button
                type="button"
                data-testid="finish-draft-room"
                onClick={finishDraft}
                disabled={draftPoints.length < 3}
                className="inline-flex h-9 items-center rounded-xl border border-espresso bg-espresso px-3.5 font-sans text-[0.74rem] font-semibold text-ivory shadow-[0_8px_18px_-12px_rgba(47,40,34,0.75)] transition-all hover:border-terracotta hover:bg-terracotta disabled:cursor-not-allowed disabled:opacity-40"
              >
                Finish room
              </button>
              <button
                type="button"
                data-testid="cancel-draw-mode"
                onClick={cancelDraft}
                className="inline-flex h-9 items-center rounded-xl border border-transparent px-3 font-sans text-[0.74rem] font-semibold text-taupe transition-colors hover:bg-parchment hover:text-charcoal"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hint bar */}
      {tool !== "draw" && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden items-center gap-2 sm:flex sm:left-4 sm:bottom-4">
          <span className="rounded-full border border-charcoal/10 bg-cream/88 px-3 py-1.5 font-sans text-[0.72rem] font-medium text-taupe backdrop-blur-sm">
            {tool === "pan"
              ? "Drag to pan · scroll to zoom"
              : "Drag rooms, objects and corner points · double-click a wall to add a point"}
          </span>
        </div>
      )}
    </div>
  );
}
