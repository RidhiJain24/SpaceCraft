import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Group, Layer, Line, Rect, Stage } from "react-konva";
import ItemShape from "../editor/components/ItemShape";
import SelectionOverlay from "../editor/components/SelectionOverlay";
import {
  computeResizeFromPointer,
  computeRotationFromPointer,
} from "../editor/editorUtils";
import {
  FLOOR_COLOR_BY_MATERIAL,
  PLAN_LIMITS,
  ROOM_TYPE_FILLS,
  formatNumber,
  unitLabel,
} from "./constants";
import {
  polygonBounds,
  rectContainedInPolygon,
  round3,
  snapValue,
} from "./geometry";
import {
  CustomItemShape,
  OpeningMarker,
  openingsForRoomEdges,
  solidSpans,
} from "./FloorCanvas";

const WALL_COLOR = "#3b342c";
const FLOOR_BG = "#f2ebdf";
const FLOOR_EDGE = "#b9aa95";
const SHAPE_SCALE = 48;

export default function PlanRoomCanvas({
  plan,
  room,
  readOnly = false,
  tool = "select",
  snapEnabled = true,
  selectedItemId = null,
  selectedConnectionId = null,
  onSelectItem,
  onSelectConnection,
  onClearSelection,
  onCommitPlan,
  onNotice,
}) {
  const wrapperRef = useRef(null);
  const stageRef = useRef(null);
  const [size, setSize] = useState({ width: 900, height: 600 });
  const [view, setView] = useState({ scale: 48, x: 60, y: 60 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const fitScaleRef = useRef(48);
  const fittedKeyRef = useRef("");
  const userMovedRef = useRef(false);
  const [transformItem, setTransformItem] = useState(null);
  const transformCleanupRef = useRef(null);

  const unit = plan.unit ?? "m";
  const items = room.items ?? [];
  const snapStep = snapEnabled ? PLAN_LIMITS.snap[unit] ?? 0.25 : 0;
  const selectedItem = items.find((item) => item.id === selectedItemId) ?? null;
  const edgeOpeningsMap = useMemo(() => openingsForRoomEdges(plan), [plan]);

  useEffect(() => {
    const node = wrapperRef.current;
    if (!node) return undefined;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      const width = Math.max(240, Math.round(rect.width));
      const height = Math.max(320, Math.round(rect.height));
      setSize((current) =>
        current.width === width && current.height === height
          ? current
          : { width, height },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(
    () => () => {
      transformCleanupRef.current?.();
      transformCleanupRef.current = null;
    },
    [],
  );

  const fitToRoom = useCallback(
    (targetSize = size) => {
      const bounds = polygonBounds(room.polygon ?? []);
      const roomWidth = Math.max(bounds.width, 0.1);
      const roomLength = Math.max(bounds.length, 0.1);
      const padding = Math.min(
        72,
        Math.max(28, Math.min(targetSize.width, targetSize.height) * 0.08),
      );
      const availableW = Math.max(120, targetSize.width - padding * 2);
      const availableH = Math.max(120, targetSize.height - padding * 2);
      const scale = Math.max(
        2,
        Math.min(availableW / roomWidth, availableH / roomLength),
      );
      const x =
        (targetSize.width - bounds.width * scale) / 2 - bounds.minX * scale;
      const y =
        (targetSize.height - bounds.length * scale) / 2 - bounds.minY * scale;
      fitScaleRef.current = scale;
      setView({ scale, x, y });
    },
    [room.polygon, size],
  );

  useEffect(() => {
    const key = `${room.id}:${room.x}:${room.y}:${room.width}:${room.length}:${room.polygon?.length ?? 0}`;
    if (fittedKeyRef.current !== key) {
      fittedKeyRef.current = key;
      userMovedRef.current = false;
      fitToRoom();
    } else if (!userMovedRef.current) {
      fitToRoom();
    }
  }, [fitToRoom, room.id, room.x, room.y, room.width, room.length, room.polygon?.length]);

  const setCursor = useCallback((cursor) => {
    const container = stageRef.current?.container();
    if (container) container.style.cursor = cursor || "";
  }, []);

  const worldFromClient = useCallback((clientX, clientY) => {
    const wrapper = wrapperRef.current;
    const current = viewRef.current;
    if (!wrapper) return null;
    const rect = wrapper.getBoundingClientRect();
    return {
      x: (clientX - rect.left - current.x) / current.scale,
      y: (clientY - rect.top - current.y) / current.scale,
    };
  }, []);

  const handleWheel = useCallback((event) => {
    event.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    const current = viewRef.current;
    const direction = event.evt.deltaY > 0 ? -1 : 1;
    const scaleBy = 1.12;
    const oldScale = current.scale;
    const fit = fitScaleRef.current || oldScale;
    const nextScale = Math.min(
      fit * 8,
      Math.max(fit * 0.25, oldScale * (direction > 0 ? scaleBy : 1 / scaleBy)),
    );
    userMovedRef.current = true;
    const worldX = (pointer.x - current.x) / oldScale;
    const worldY = (pointer.y - current.y) / oldScale;
    setView({
      scale: nextScale,
      x: pointer.x - worldX * nextScale,
      y: pointer.y - worldY * nextScale,
    });
  }, []);

  const zoomBy = useCallback(
    (factor) => {
      const current = viewRef.current;
      const fit = fitScaleRef.current || current.scale;
      const nextScale = Math.min(fit * 8, Math.max(fit * 0.25, current.scale * factor));
      const centerX = size.width / 2;
      const centerY = size.height / 2;
      const worldX = (centerX - current.x) / current.scale;
      const worldY = (centerY - current.y) / current.scale;
      userMovedRef.current = true;
      setView({
        scale: nextScale,
        x: centerX - worldX * nextScale,
        y: centerY - worldY * nextScale,
      });
    },
    [size.height, size.width],
  );

  const handleStageDragEnd = useCallback((event) => {
    if (event.target !== stageRef.current) return;
    userMovedRef.current = true;
    setView((current) => ({ ...current, x: event.target.x(), y: event.target.y() }));
  }, []);

  const handleStageClick = useCallback(
    (event) => {
      if (tool !== "select") return;
      if (event.target !== stageRef.current) return;
      onClearSelection?.();
    },
    [onClearSelection, tool],
  );

  const commitItemPatch = useCallback(
    (item, patch) => {
      if (readOnly) return false;
      const candidate = {
        ...plan,
        rooms: (plan.rooms ?? []).map((entry) =>
          entry.id !== room.id
            ? entry
            : {
                ...entry,
                items: (entry.items ?? []).map((existing) =>
                  existing.id === item.id ? { ...existing, ...patch } : existing,
                ),
              },
        ),
      };
      return Boolean(onCommitPlan?.(candidate));
    },
    [onCommitPlan, plan, readOnly, room.id],
  );

  const startResize = useCallback(
    (event, corner) => {
      event.cancelBubble = true;
      const native = event.evt;
      if (native.button !== undefined && native.button !== 0) return;
      if (readOnly || !selectedItem || selectedItem.locked || selectedItem.hidden) return;
      if (!wrapperRef.current) return;

      const startItem = selectedItem;
      const tempRoom = { ...room, unit };
      transformCleanupRef.current?.();
      transformCleanupRef.current = null;

      const pointerId = native.pointerId;
      let lastValid = null;
      let moved = false;
      setTransformItem(startItem);
      setCursor(corner.cursor);

      const handleMove = (moveEvent) => {
        if (moveEvent.pointerId !== pointerId) return;
        const pointer = worldFromClient(moveEvent.clientX, moveEvent.clientY);
        if (!pointer) return;
        moved = true;
        const next = computeResizeFromPointer(startItem, pointer, corner, tempRoom);
        if (!next) return;
        if (
          !rectContainedInPolygon(
            next.x,
            next.y,
            next.width,
            next.height,
            next.rotation ?? 0,
            room.polygon,
          )
        ) {
          return;
        }
        lastValid = next;
        setTransformItem(next);
      };

      const cleanup = () => {
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleCancel);
        transformCleanupRef.current = null;
      };

      const handleUp = (upEvent) => {
        if (upEvent.pointerId !== pointerId) return;
        cleanup();
        setCursor("");
        setTransformItem(null);
        const next = lastValid;
        if (!next) {
          if (moved) onNotice?.("Keep objects inside the room boundary.");
          return;
        }
        if (
          next.x === startItem.x &&
          next.y === startItem.y &&
          next.width === startItem.width &&
          next.height === startItem.height &&
          next.rotation === startItem.rotation
        ) {
          return;
        }
        if (!commitItemPatch(startItem, {
          x: next.x,
          y: next.y,
          width: next.width,
          height: next.height,
          rotation: next.rotation,
        })) {
          onNotice?.("That size doesn't fit inside this room.");
        }
      };

      const handleCancel = (cancelEvent) => {
        if (cancelEvent.pointerId !== pointerId) return;
        cleanup();
        setCursor("");
        setTransformItem(null);
      };

      transformCleanupRef.current = cleanup;
      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", handleUp);
      window.addEventListener("pointercancel", handleCancel);
    },
    [commitItemPatch, onNotice, readOnly, room, selectedItem, setCursor, unit, worldFromClient],
  );

  const startRotate = useCallback(
    (event) => {
      event.cancelBubble = true;
      const native = event.evt;
      if (native.button !== undefined && native.button !== 0) return;
      if (readOnly || !selectedItem || selectedItem.locked || selectedItem.hidden) return;
      if (!wrapperRef.current) return;

      const startItem = selectedItem;
      const tempRoom = { ...room, unit };
      transformCleanupRef.current?.();
      transformCleanupRef.current = null;

      const pointerId = native.pointerId;
      let lastValid = null;
      let moved = false;
      setTransformItem(startItem);
      setCursor("grab");

      const handleMove = (moveEvent) => {
        if (moveEvent.pointerId !== pointerId) return;
        const pointer = worldFromClient(moveEvent.clientX, moveEvent.clientY);
        if (!pointer) return;
        moved = true;
        const next = computeRotationFromPointer(startItem, pointer, tempRoom, {
          snap: moveEvent.shiftKey,
        });
        if (!next) return;
        if (
          !rectContainedInPolygon(
            next.x,
            next.y,
            next.width,
            next.height,
            next.rotation ?? 0,
            room.polygon,
          )
        ) {
          return;
        }
        lastValid = next;
        setTransformItem(next);
      };

      const cleanup = () => {
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleCancel);
        transformCleanupRef.current = null;
      };

      const handleUp = (upEvent) => {
        if (upEvent.pointerId !== pointerId) return;
        cleanup();
        setCursor("");
        setTransformItem(null);
        const next = lastValid;
        if (!next) {
          if (moved) onNotice?.("Keep objects inside the room boundary.");
          return;
        }
        if (
          next.x === startItem.x &&
          next.y === startItem.y &&
          next.width === startItem.width &&
          next.height === startItem.height &&
          next.rotation === startItem.rotation
        ) {
          return;
        }
        if (!commitItemPatch(startItem, {
          x: next.x,
          y: next.y,
          width: next.width,
          height: next.height,
          rotation: next.rotation,
        })) {
          onNotice?.("That rotation doesn't fit inside this room.");
        }
      };

      const handleCancel = (cancelEvent) => {
        if (cancelEvent.pointerId !== pointerId) return;
        cleanup();
        setCursor("");
        setTransformItem(null);
      };

      transformCleanupRef.current = cleanup;
      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", handleUp);
      window.addEventListener("pointercancel", handleCancel);
    },
    [commitItemPatch, onNotice, readOnly, room, selectedItem, setCursor, unit, worldFromClient],
  );

  const handleItemSelect = useCallback(
    (itemId) => {
      onSelectItem?.(itemId);
      onSelectConnection?.(null);
    },
    [onSelectConnection, onSelectItem],
  );

  const commitItemDrag = useCallback(
    (event, item) => {
      const node = event.target;
      if (readOnly || item.locked || item.hidden) {
        node.position({ x: item.x, y: item.y });
        return;
      }
      const restX = round3(snapValue(node.x(), snapStep || 0.01));
      const restY = round3(snapValue(node.y(), snapStep || 0.01));
      node.position({ x: restX, y: restY });
      if (
        !rectContainedInPolygon(
          restX,
          restY,
          item.width,
          item.height,
          item.rotation ?? 0,
          room.polygon,
        )
      ) {
        node.position({ x: item.x, y: item.y });
        onNotice?.("Keep objects inside the room boundary.");
        return;
      }
      if (restX === item.x && restY === item.y) return;
      if (!commitItemPatch(item, { x: restX, y: restY })) {
        node.position({ x: item.x, y: item.y });
      }
    },
    [commitItemPatch, onNotice, readOnly, room.polygon, snapStep],
  );

  const handleSelectOpening = useCallback(
    (connectionId) => {
      onSelectConnection?.(connectionId);
      onSelectItem?.(null);
    },
    [onSelectConnection, onSelectItem],
  );

  const handleBackgroundSelect = useCallback(() => {
    onSelectItem?.(null);
    onSelectConnection?.(null);
  }, [onSelectConnection, onSelectItem]);

  const bounds = useMemo(() => polygonBounds(room.polygon ?? []), [room.polygon]);
  const flatPolygon = useMemo(() => {
    const points = [];
    for (const point of room.polygon ?? []) points.push(point.x, point.y);
    return points;
  }, [room.polygon]);

  const floorColor =
    FLOOR_COLOR_BY_MATERIAL[room.flooringMaterialId] ??
    ROOM_TYPE_FILLS[room.type] ??
    "#dccdb9";

  const gridStep =
    unit === "ft" ? (view.scale < 13 ? 2 : 1) : view.scale < 26 ? 1 : 0.5;
  const gridLines = [];
  {
    const startX = Math.floor(bounds.minX / gridStep) * gridStep;
    const startY = Math.floor(bounds.minY / gridStep) * gridStep;
    const maxCount = 400;
    let used = 0;
    for (let x = startX; x <= bounds.maxX + 1e-6 && used < maxCount; x += gridStep) {
      const value = round3(x);
      gridLines.push(
        <Line
          key={`gx-${used}`}
          points={[value, bounds.minY, value, bounds.maxY]}
          stroke="rgba(36,33,29,0.075)"
          strokeWidth={1}
          strokeScaleEnabled={false}
          listening={false}
        />,
      );
      used += 1;
    }
    used = 0;
    for (let y = startY; y <= bounds.maxY + 1e-6 && used < maxCount; y += gridStep) {
      const value = round3(y);
      gridLines.push(
        <Line
          key={`gy-${used}`}
          points={[bounds.minX, value, bounds.maxX, value]}
          stroke="rgba(36,33,29,0.075)"
          strokeWidth={1}
          strokeScaleEnabled={false}
          listening={false}
        />,
      );
      used += 1;
    }
  }

  const zoomPercent = Math.round(
    (view.scale / (fitScaleRef.current || view.scale)) * 100,
  );
  const cursorClass =
    tool === "pan"
      ? "cursor-grab active:cursor-grabbing"
      : "cursor-default";
  const interactive = tool === "select";

  return (
    <div
      ref={wrapperRef}
      className={`plan-room-canvas relative h-full w-full min-h-[22rem] touch-none select-none overflow-hidden bg-[#e9e0d2] ${cursorClass}`}
      data-testid="plan-room-canvas"
      data-room-id={room.id}
      data-tool={tool}
      data-read-only={readOnly ? "true" : "false"}
      data-item-count={items.length}
      data-selected-item-id={selectedItemId ?? ""}
      data-selected-connection-id={selectedConnectionId ?? ""}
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
      >
        <Layer>
          <Rect
            name="canvas-bg"
            x={-4000 / Math.max(view.scale, 0.1)}
            y={-4000 / Math.max(view.scale, 0.1)}
            width={8000 / Math.max(view.scale, 0.1) + Math.max(bounds.width, 10)}
            height={8000 / Math.max(view.scale, 0.1) + Math.max(bounds.length, 10)}
            fill="#e9e0d2"
            listening={false}
          />

          {/* Floor shadow / base */}
          <Line
            closed
            points={flatPolygon}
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

          {/* Grid clipped to the room polygon */}
          <Group
            listening={false}
            clipFunc={(context) => {
              if (!room.polygon?.length) return;
              context.beginPath();
              room.polygon.forEach((point, index) => {
                if (index === 0) context.moveTo(point.x, point.y);
                else context.lineTo(point.x, point.y);
              });
              context.closePath();
            }}
          >
            {gridLines}
          </Group>

          {/* Room floor */}
          <Line
            closed
            points={flatPolygon}
            fill={floorColor}
            opacity={0.95}
            listening={interactive}
            onClick={(event) => {
              event.cancelBubble = true;
              handleBackgroundSelect();
            }}
            onTap={(event) => {
              event.cancelBubble = true;
              handleBackgroundSelect();
            }}
          />
          <Line
            closed
            points={flatPolygon}
            fill={ROOM_TYPE_FILLS[room.type] ?? "#dccdb9"}
            opacity={room.type ? 0.2 : 0.08}
            listening={false}
          />

          {/* Placed items (array order is back to front) */}
          {items.map((item) => {
            const locked = item.locked === true;
            const hidden = item.hidden === true;
            const isPreview =
              transformItem && transformItem.id === item.id ? transformItem : null;
            const shown = isPreview ?? item;
            return (
              <Group
                key={item.id}
                name={`room-item-${item.id}`}
                x={shown.x}
                y={shown.y}
                rotation={shown.rotation ?? 0}
                opacity={hidden ? 0.42 : 1}
                draggable={interactive && !readOnly && !locked && !hidden && !isPreview}
                listening={interactive}
                onMouseDown={(event) => {
                  event.cancelBubble = true;
                  handleItemSelect(item.id);
                }}
                onTouchStart={(event) => {
                  event.cancelBubble = true;
                  handleItemSelect(item.id);
                }}
                onDragStart={(event) => {
                  event.cancelBubble = true;
                  handleItemSelect(item.id);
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
                  commitItemDrag(event, item);
                }}
                onClick={(event) => {
                  event.cancelBubble = true;
                  handleItemSelect(item.id);
                }}
                onTap={(event) => {
                  event.cancelBubble = true;
                  handleItemSelect(item.id);
                }}
                onMouseEnter={() => {
                  if (!interactive) return;
                  setCursor(readOnly || locked || hidden ? "default" : "move");
                }}
                onMouseLeave={() => {
                  if (!interactive) return;
                  setCursor("");
                }}
              >
                {item.kind === "builtin" ? (
                  <Group
                    scaleX={1 / SHAPE_SCALE}
                    scaleY={1 / SHAPE_SCALE}
                    listening={false}
                  >
                    <ItemShape
                      type={item.type}
                      width={shown.width * SHAPE_SCALE}
                      height={shown.height * SHAPE_SCALE}
                      finish={item.properties?.finish ?? "linen"}
                    />
                  </Group>
                ) : (
                  <Group listening={false}>
                    <CustomItemShape item={shown} viewScale={view.scale} />
                  </Group>
                )}
                <Rect
                  x={-shown.width / 2}
                  y={-shown.height / 2}
                  width={shown.width}
                  height={shown.height}
                  fill="rgba(36,33,29,0.001)"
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
                    stroke={WALL_COLOR}
                    strokeWidth={5.4}
                    strokeScaleEnabled={false}
                    lineCap="square"
                    hitStrokeWidth={18}
                    listening={interactive}
                    onClick={(event) => {
                      event.cancelBubble = true;
                      handleBackgroundSelect();
                    }}
                    onTap={(event) => {
                      event.cancelBubble = true;
                      handleBackgroundSelect();
                    }}
                  />
                ))}
                {openings.map((opening) => (
                  <OpeningMarker
                    key={opening.connection.id}
                    opening={opening}
                    room={room}
                    edgeIndex={edgeIndex}
                    selected={opening.connection.id === selectedConnectionId}
                    onSelect={(connectionId) => {
                      if (interactive) handleSelectOpening(connectionId);
                    }}
                    viewScale={view.scale}
                  />
                ))}
              </Group>
            );
          })}

          {/* Resize / rotation handles for the selected object */}
          {selectedItem && tool === "select" && (
            <SelectionOverlay
              item={transformItem ?? selectedItem}
              worldScale={1}
              zoom={view.scale}
              locked={readOnly || selectedItem.locked === true || selectedItem.hidden === true}
              onResizeStart={startResize}
              onRotateStart={startRotate}
              setCursor={setCursor}
            />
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
            &minus;
          </button>
          <span
            className="min-w-[3rem] px-1 text-center font-sans text-[0.74rem] font-semibold tabular-nums text-taupe"
            data-testid="room-canvas-zoom"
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
            data-testid="room-canvas-fit"
            className="h-8 rounded-lg px-3 font-sans text-[0.74rem] font-semibold text-charcoal transition-colors hover:bg-parchment focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-terracotta"
            onClick={() => {
              userMovedRef.current = false;
              fitToRoom();
            }}
            title="Fit room to view"
          >
            Fit
          </button>
        </div>
        <span className="pointer-events-none inline-flex w-fit items-center gap-1.5 rounded-full border border-charcoal/10 bg-cream/88 px-3 py-1.5 font-sans text-[0.72rem] font-medium text-taupe backdrop-blur-sm">
          {formatNumber(room.width, 2)} &times; {formatNumber(room.length, 2)}{" "}
          {unitLabel(unit)}
        </span>
      </div>

      {/* Hint bar */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden items-center gap-2 sm:flex sm:left-4 sm:bottom-4">
        <span className="rounded-full border border-charcoal/10 bg-cream/88 px-3 py-1.5 font-sans text-[0.72rem] font-medium text-taupe backdrop-blur-sm">
          {readOnly
            ? "View only · click an object or opening to inspect it"
            : tool === "pan"
              ? "Drag to pan · scroll to zoom"
              : selectedItem
                ? "Drag to move · use handles to resize or rotate"
                : "Click an object or opening to edit it · drag to move"}
        </span>
      </div>
    </div>
  );
}
