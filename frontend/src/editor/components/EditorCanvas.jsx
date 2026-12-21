import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Group, Layer, Line, Rect, Stage, Text } from "react-konva";
import {
  FURNITURE_DRAG_TYPE,
  getFurniture,
  isArchitectureCatalogItem,
} from "../furnitureCatalog";
import {
  findArchitectureDropPlacement,
  getArchitectureOffset,
  resizeArchitectureFromPointer,
  snapArchitectureDrag,
} from "../architectureUtils";
import {
  MAX_FIT_ZOOM,
  MAX_ZOOM,
  MIN_ZOOM,
  clamp,
  computeResizeFromPointer,
  computeRotationFromPointer,
  fitItemToRoom,
  formatNumber,
  formatRoomSize,
  getCatalogDimensions,
  getWorldScale,
  moveFurnitureItem,
  unitLabel,
} from "../editorUtils";
import ArchitectureSelectionOverlay from "./ArchitectureSelectionOverlay";
import ItemShape from "./ItemShape";
import RoomGrid from "./RoomGrid";
import RoomWalls from "./RoomWalls";
import SelectionOverlay from "./SelectionOverlay";
import { getDisplayName, getLayerTypeLabel } from "../layerUtils";
import {
  EyeOffIcon,
  FitIcon,
  LockIcon,
  MinusIcon,
  PlusIcon,
} from "../../components/ui/Icons";

function computeFitCamera(size, worldWidth, worldHeight) {
  if (!size.width || !size.height) return null;

  const padding = clamp(
    Math.min(size.width, size.height) * 0.09,
    24,
    size.width < 640 ? 34 : 68,
  );
  const availableWidth = Math.max(40, size.width - padding * 2);
  const availableHeight = Math.max(40, size.height - padding * 2);

  const rawScale = Math.min(availableWidth / worldWidth, availableHeight / worldHeight);
  const scale = clamp(Math.min(rawScale, MAX_FIT_ZOOM), MIN_ZOOM, MAX_ZOOM);

  return {
    scale,
    x: (size.width - worldWidth * scale) / 2,
    y: (size.height - worldHeight * scale) / 2,
  };
}

function readDraggedType(dataTransfer) {
  try {
    const direct = dataTransfer.getData(FURNITURE_DRAG_TYPE);
    if (direct && getFurniture(direct)) return direct;
    const plain = dataTransfer.getData("text/plain");
    if (plain && getFurniture(plain)) return plain;
  } catch {
    return null;
  }
  return null;
}

export default function EditorCanvas({
  room,
  items,
  selectedId,
  draggedType,
  onSelect,
  onAddFurnitureAt,
  onNotice,
  onOpenLibrary,
  onMoveStart,
  onMoveLive,
  onMoveEnd,
  onTransformStart,
  onTransformLive,
  onTransformEnd,
}) {
  const wrapperRef = useRef(null);
  const stageRef = useRef(null);
  const cameraRef = useRef(null);
  const prevSizeRef = useRef(null);
  const hasFittedRef = useRef(false);
  const panCleanupRef = useRef(null);
  const transformCleanupRef = useRef(null);

  const [size, setSize] = useState({ width: 0, height: 0 });
  const [camera, setCamera] = useState(null);
  const [dropPreview, setDropPreview] = useState(null);

  cameraRef.current = camera;

  const unit = room.unit;
  const worldScale = getWorldScale(unit);
  const worldWidth = room.width * worldScale;
  const worldHeight = room.length * worldScale;

  const selectedItem = items.find((item) => item.id === selectedId) ?? null;
  const selectedCatalogItem = selectedItem ? getFurniture(selectedItem.type) : null;
  const selectedIsArchitecture = isArchitectureCatalogItem(selectedCatalogItem);
  const selectedLocked = selectedItem?.locked === true;
  // Array order is the explicit global stacking order: later items draw on top.
  const renderedItems = useMemo(
    () => items.filter((item) => item.hidden !== true),
    [items],
  );
  const hiddenCount = useMemo(
    () => items.reduce((count, item) => count + (item.hidden === true ? 1 : 0), 0),
    [items],
  );

  const setCursor = useCallback((cursor) => {
    const container = stageRef.current?.container();
    if (container) container.style.cursor = cursor;
  }, []);

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return undefined;

    const measure = () => {
      const rect = element.getBoundingClientRect();
      const width = Math.max(0, Math.round(rect.width));
      const height = Math.max(0, Math.round(rect.height));
      setSize((previous) =>
        previous.width === width && previous.height === height
          ? previous
          : { width, height },
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!size.width || !size.height) return;

    if (!hasFittedRef.current) {
      hasFittedRef.current = true;
      prevSizeRef.current = size;
      const nextCamera = computeFitCamera(size, worldWidth, worldHeight);
      cameraRef.current = nextCamera;
      setCamera(nextCamera);
      return;
    }

    const previous = prevSizeRef.current;
    if (previous && (previous.width !== size.width || previous.height !== size.height)) {
      prevSizeRef.current = size;
      setCamera((current) => {
        if (!current) return current;
        const next = {
          ...current,
          x: current.x + (size.width - previous.width) / 2,
          y: current.y + (size.height - previous.height) / 2,
        };
        cameraRef.current = next;
        return next;
      });
    }
  }, [size, worldWidth, worldHeight]);

  useEffect(() => {
    if (!draggedType) setDropPreview(null);
  }, [draggedType]);

  useEffect(
    () => () => {
      panCleanupRef.current?.();
      transformCleanupRef.current?.();
    },
    [],
  );

  const fitView = () => {
    const nextCamera = computeFitCamera(size, worldWidth, worldHeight);
    if (!nextCamera) return;
    cameraRef.current = nextCamera;
    setCamera(nextCamera);
  };

  const zoomAtPoint = useCallback((nextScale, pointX, pointY) => {
    setCamera((current) => {
      if (!current) return current;
      const scale = clamp(nextScale, MIN_ZOOM, MAX_ZOOM);
      if (scale === current.scale) return current;

      const worldX = (pointX - current.x) / current.scale;
      const worldY = (pointY - current.y) / current.scale;
      const next = {
        scale,
        x: pointX - worldX * scale,
        y: pointY - worldY * scale,
      };
      cameraRef.current = next;
      return next;
    });
  }, []);

  const zoomBy = (factor) => {
    const current = cameraRef.current;
    if (!current) return;
    zoomAtPoint(current.scale * factor, size.width / 2, size.height / 2);
  };

  const handleWheel = (event) => {
    event.evt.preventDefault();

    const stage = stageRef.current;
    const pointer = stage?.getPointerPosition();
    const current = cameraRef.current;
    if (!pointer || !current) return;

    const delta = clamp(event.evt.deltaY, -160, 160);
    const factor = Math.exp(-delta * (event.evt.ctrlKey ? 0.009 : 0.0018));
    zoomAtPoint(current.scale * factor, pointer.x, pointer.y);
  };

  const startPan = (event) => {
    const target = event.target;
    const stage = stageRef.current;
    const isBackground = target === stage || target === target.getStage();
    const isFloor = typeof target.name === "function" && target.name() === "pan-surface";
    if (!isBackground && !isFloor) return;

    const native = event.evt;
    if (native.pointerType === "mouse" && native.button !== 0 && native.button !== 1) return;
    if (native.isPrimary === false) return;
    if (native.button === 1) native.preventDefault();

    const startCamera = cameraRef.current;
    if (!startCamera) return;

    panCleanupRef.current?.();

    const pointerId = native.pointerId;
    const startX = native.clientX;
    const startY = native.clientY;
    let moved = false;

    const handleMove = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;

      if (!moved && Math.hypot(dx, dy) > 2) {
        moved = true;
        setCursor("grabbing");
      }
      if (!moved) return;

      setCamera((current) => {
        if (!current) return current;
        const next = { ...current, x: startCamera.x + dx, y: startCamera.y + dy };
        cameraRef.current = next;
        return next;
      });
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleCancel);
      panCleanupRef.current = null;
    };

    const handleUp = (upEvent) => {
      if (upEvent.pointerId !== pointerId) return;
      cleanup();
      if (moved) setCursor("grab");
      else if (isFloor) onSelect(null);
    };

    const handleCancel = (cancelEvent) => {
      if (cancelEvent.pointerId !== pointerId) return;
      cleanup();
      if (moved) setCursor("grab");
    };

    panCleanupRef.current = cleanup;
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleCancel);
  };

  const startResize = (event, corner) => {
    event.cancelBubble = true;
    const native = event.evt;
    if (native.button !== undefined && native.button !== 0) return;
    if (!selectedItem || selectedItem.locked || selectedItem.hidden) return;

    const startItem = selectedItem;
    const pointerId = native.pointerId;
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    transformCleanupRef.current?.();
    transformCleanupRef.current = null;
    onTransformStart();

    const handleMove = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      const current = cameraRef.current;
      const rect = wrapper.getBoundingClientRect();
      if (!current) return;

      const worldX = (moveEvent.clientX - rect.left - current.x) / current.scale;
      const worldY = (moveEvent.clientY - rect.top - current.y) / current.scale;
      const pointer = { x: worldX / worldScale, y: worldY / worldScale };
      const next = computeResizeFromPointer(startItem, pointer, corner, room);
      onTransformLive(startItem.id, next);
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
      setCursor("grab");
      onTransformEnd();
    };

    const handleCancel = (cancelEvent) => {
      if (cancelEvent.pointerId !== pointerId) return;
      cleanup();
      setCursor("grab");
      onTransformEnd();
    };

    transformCleanupRef.current = cleanup;
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleCancel);
  };

  const startRotate = (event) => {
    event.cancelBubble = true;
    const native = event.evt;
    if (native.button !== undefined && native.button !== 0) return;
    if (!selectedItem || selectedItem.locked || selectedItem.hidden) return;

    const startItem = selectedItem;
    const pointerId = native.pointerId;
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    transformCleanupRef.current?.();
    transformCleanupRef.current = null;
    onTransformStart();

    const handleMove = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      const current = cameraRef.current;
      const rect = wrapper.getBoundingClientRect();
      if (!current) return;

      const worldX = (moveEvent.clientX - rect.left - current.x) / current.scale;
      const worldY = (moveEvent.clientY - rect.top - current.y) / current.scale;
      const pointer = { x: worldX / worldScale, y: worldY / worldScale };
      const next = computeRotationFromPointer(startItem, pointer, room, {
        snap: moveEvent.shiftKey,
      });
      if (next) onTransformLive(startItem.id, next);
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
      setCursor("grab");
      onTransformEnd();
    };

    const handleCancel = (cancelEvent) => {
      if (cancelEvent.pointerId !== pointerId) return;
      cleanup();
      setCursor("grab");
      onTransformEnd();
    };

    transformCleanupRef.current = cleanup;
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleCancel);
  };

  const startArchitectureResize = (event) => {
    event.cancelBubble = true;
    const native = event.evt;
    if (native.button !== undefined && native.button !== 0) return;
    if (!selectedItem || selectedItem.locked || selectedItem.hidden || !selectedIsArchitecture) return;

    const startItem = selectedItem;
    const pointerId = native.pointerId;
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    transformCleanupRef.current?.();
    transformCleanupRef.current = null;
    onTransformStart();
    let lastWidth = startItem.width;

    const handleMove = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      const current = cameraRef.current;
      const rect = wrapper.getBoundingClientRect();
      if (!current) return;

      const worldX = (moveEvent.clientX - rect.left - current.x) / current.scale;
      const worldY = (moveEvent.clientY - rect.top - current.y) / current.scale;
      const pointer = { x: worldX / worldScale, y: worldY / worldScale };
      const next = resizeArchitectureFromPointer(startItem, pointer, room, items);
      if (next && next.width !== lastWidth) {
        lastWidth = next.width;
        onTransformLive(startItem.id, next);
      }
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
      setCursor("grab");
      onTransformEnd();
    };

    const handleCancel = (cancelEvent) => {
      if (cancelEvent.pointerId !== pointerId) return;
      cleanup();
      setCursor("grab");
      onTransformEnd();
    };

    transformCleanupRef.current = cleanup;
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleCancel);
  };

  const handleArchitecturePointerDown = (event, item) => {
    event.cancelBubble = true;
    const native = event.evt;
    onSelect(item.id);
    if (item.locked || item.hidden) return;
    if (native.button !== undefined && native.button !== 0) return;
    if (native.isPrimary === false) return;

    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    transformCleanupRef.current?.();
    transformCleanupRef.current = null;

    const pointerId = native.pointerId;
    const startX = native.clientX;
    const startY = native.clientY;
    let moved = false;
    let started = false;
    let lastValid = null;

    const removeListeners = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleCancel);
      transformCleanupRef.current = null;
    };

    const handleMove = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      if (!moved && Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) <= 3) {
        return;
      }
      moved = true;

      const current = cameraRef.current;
      const rect = wrapper.getBoundingClientRect();
      if (!current) return;

      const worldX = (moveEvent.clientX - rect.left - current.x) / current.scale;
      const worldY = (moveEvent.clientY - rect.top - current.y) / current.scale;
      const placement = snapArchitectureDrag(
        item,
        { x: worldX / worldScale, y: worldY / worldScale },
        room,
        items,
      );

      if (placement) {
        if (!started) {
          started = true;
          onTransformStart();
        }
        lastValid = placement;
        setCursor("grabbing");
        onTransformLive(item.id, placement);
      } else {
        setCursor("not-allowed");
      }
    };

    const handleUp = (upEvent) => {
      if (upEvent.pointerId !== pointerId) return;
      removeListeners();
      setCursor("move");
      if (started) onTransformEnd();
      if (moved && !lastValid) {
        onNotice?.(
          "No free wall space there. Openings must stay on a wall without overlapping.",
        );
      }
    };

    const handleCancel = (cancelEvent) => {
      if (cancelEvent.pointerId !== pointerId) return;
      removeListeners();
      setCursor("move");
      if (started) onTransformEnd();
    };

    transformCleanupRef.current = removeListeners;
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleCancel);
  };

  const previewAtPoint = (type, clientX, clientY) => {
    const catalogItem = getFurniture(type);
    const wrapper = wrapperRef.current;
    const current = cameraRef.current;
    if (!catalogItem || !wrapper || !current) return null;

    const rect = wrapper.getBoundingClientRect();
    const worldX = (clientX - rect.left - current.x) / current.scale;
    const worldY = (clientY - rect.top - current.y) / current.scale;
    const roomX = worldX / worldScale;
    const roomY = worldY / worldScale;

    if (isArchitectureCatalogItem(catalogItem)) {
      const placement = findArchitectureDropPlacement(catalogItem, room, items, {
        x: roomX,
        y: roomY,
      });
      if (!placement) return null;
      return {
        type: placement.type,
        finish: placement.properties?.finish ?? catalogItem.defaultFinish,
        swing: placement.properties?.swing,
        hinge: placement.properties?.hinge,
        x: placement.x,
        y: placement.y,
        width: placement.width,
        height: placement.height,
        rotation: placement.rotation,
        wall: placement.wall,
        offset: getArchitectureOffset(placement, room),
      };
    }

    const dimensions = getCatalogDimensions(catalogItem, unit);
    const fitted = fitItemToRoom(
      {
        id: "drop-preview",
        type: catalogItem.id,
        name: catalogItem.name,
        x: roomX,
        y: roomY,
        width: dimensions.width,
        height: dimensions.height,
        rotation: catalogItem.defaultRotation ?? 0,
        properties: { finish: catalogItem.defaultFinish },
      },
      room,
    );

    return {
      type: catalogItem.id,
      finish: catalogItem.defaultFinish,
      x: fitted.x,
      y: fitted.y,
      width: fitted.width,
      height: fitted.height,
      rotation: fitted.rotation,
    };
  };

  const handleDragOver = (event) => {
    const type = draggedType || readDraggedType(event.dataTransfer);
    if (!type || !getFurniture(type)) return;

    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";

    const preview = previewAtPoint(type, event.clientX, event.clientY);
    if (!preview) {
      setDropPreview((previous) => (previous ? null : previous));
      return;
    }

    setDropPreview((previous) =>
      previous &&
      previous.type === preview.type &&
      previous.x === preview.x &&
      previous.y === preview.y &&
      previous.width === preview.width &&
      previous.height === preview.height &&
      previous.rotation === preview.rotation &&
      previous.wall === preview.wall
        ? previous
        : preview,
    );
  };

  const handleDragLeave = (event) => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    setDropPreview(null);
  };

  const handleDrop = (event) => {
    const type = draggedType || readDraggedType(event.dataTransfer);
    const catalogItem = type ? getFurniture(type) : null;
    if (!catalogItem) {
      setDropPreview(null);
      return;
    }

    event.preventDefault();
    const preview = previewAtPoint(type, event.clientX, event.clientY);
    setDropPreview(null);
    if (preview) {
      onAddFurnitureAt(type, preview);
    } else if (isArchitectureCatalogItem(catalogItem)) {
      onNotice?.(
        "No free wall space for this element. Try another wall or resize existing openings.",
      );
    }
  };

  const handleItemDragStart = (item) => {
    if (item.locked) return;
    setCursor("grabbing");
    onMoveStart();
  };

  const handleItemDragMove = (event, item) => {
    if (item.locked) return;
    const node = event.target;
    const next = moveFurnitureItem(item, node.x() / worldScale, node.y() / worldScale, room);
    node.x(next.x * worldScale);
    node.y(next.y * worldScale);
    onMoveLive(item.id, next.x, next.y);
  };

  const handleItemDragEnd = (event, item) => {
    const node = event.target;
    if (item.locked) {
      node.x(item.x * worldScale);
      node.y(item.y * worldScale);
      setCursor("not-allowed");
      return;
    }
    const next = moveFurnitureItem(item, node.x() / worldScale, node.y() / worldScale, room);
    node.x(next.x * worldScale);
    node.y(next.y * worldScale);
    onMoveEnd(item.id, next.x, next.y);
    setCursor("move");
  };

  const inverse = camera ? 1 / camera.scale : 1;
  const wallThickness = Math.max(5, worldScale * 0.085);
  const topOffset = 18 * inverse + wallThickness / 2;
  const leftOffset = 18 * inverse + wallThickness / 2;
  const zoomPercent = camera ? Math.round(camera.scale * 100) : 100;

  const renderPlacedItem = (item) => {
    const architecture = isArchitectureCatalogItem(getFurniture(item.type));
    const sharedShape = (
      <ItemShape
        type={item.type}
        width={item.width * worldScale}
        height={item.height * worldScale}
        finish={item.properties?.finish}
        swing={item.properties?.swing}
        hinge={item.properties?.hinge}
        wallThickness={wallThickness}
      />
    );

    if (architecture) {
      const span = item.width * worldScale;
      const depth = Math.max(item.height * worldScale, wallThickness);
      return (
        <Group
          key={item.id}
          name="architecture-item"
          x={item.x * worldScale}
          y={item.y * worldScale}
          rotation={item.rotation}
          onPointerDown={(event) => handleArchitecturePointerDown(event, item)}
          onMouseEnter={() => setCursor(item.locked ? "not-allowed" : "move")}
          onMouseLeave={() => setCursor("grab")}
        >
          <Rect
            x={-span / 2}
            y={-depth / 2}
            width={span}
            height={depth}
            fill="rgba(36,33,29,0.001)"
          />
          {sharedShape}
        </Group>
      );
    }

    return (
      <Group
        key={item.id}
        name="furniture-item"
        x={item.x * worldScale}
        y={item.y * worldScale}
        rotation={item.rotation}
        draggable={!item.locked}
        onPointerDown={(event) => {
          event.cancelBubble = true;
          onSelect(item.id);
        }}
        onDragStart={() => handleItemDragStart(item)}
        onDragMove={(event) => handleItemDragMove(event, item)}
        onDragEnd={(event) => handleItemDragEnd(event, item)}
        onMouseEnter={() => setCursor(item.locked ? "not-allowed" : "move")}
        onMouseLeave={() => setCursor("grab")}
      >
        {sharedShape}
      </Group>
    );
  };

  return (
    <div
      ref={wrapperRef}
      className="editor-canvas relative h-full w-full touch-none select-none overflow-hidden bg-[#e9e0d2]"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div
        className="pointer-events-none absolute inset-0 border border-charcoal/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
        aria-hidden="true"
      />

      {size.width > 0 && size.height > 0 && camera && (
        <Stage
          ref={stageRef}
          width={size.width}
          height={size.height}
          onWheel={handleWheel}
          onPointerDown={startPan}
          onContextMenu={(event) => event.evt.preventDefault()}
        >
          <Layer
            x={camera.x}
            y={camera.y}
            scaleX={camera.scale}
            scaleY={camera.scale}
          >
            <Rect
              name="pan-surface"
              x={0}
              y={0}
              width={worldWidth}
              height={worldHeight}
              fill="#faf6ef"
              shadowColor="#24211d"
              shadowBlur={Math.max(18, worldScale * 0.45)}
              shadowOpacity={0.2}
              shadowOffsetY={Math.max(6, worldScale * 0.12)}
            />

            <Group
              clipX={0}
              clipY={0}
              clipWidth={worldWidth}
              clipHeight={worldHeight}
              listening={false}
            >
              <RoomGrid
                worldWidth={worldWidth}
                worldHeight={worldHeight}
                worldScale={worldScale}
                unit={unit}
              />
            </Group>

            <RoomWalls
              room={room}
              items={items}
              worldScale={worldScale}
              zoom={camera.scale}
              wallThickness={wallThickness}
              worldWidth={worldWidth}
              worldHeight={worldHeight}
            />

            <Group listening={false}>
              <Line
                points={[0, -topOffset, worldWidth, -topOffset]}
                stroke="#9a8975"
                strokeWidth={inverse}
              />
              <Line
                points={[0, -topOffset - 4 * inverse, 0, -topOffset + 4 * inverse]}
                stroke="#9a8975"
                strokeWidth={inverse}
              />
              <Line
                points={[
                  worldWidth,
                  -topOffset - 4 * inverse,
                  worldWidth,
                  -topOffset + 4 * inverse,
                ]}
                stroke="#9a8975"
                strokeWidth={inverse}
              />
              <Text
                x={0}
                y={-topOffset - 21 * inverse}
                width={worldWidth}
                align="center"
                text={`${formatNumber(room.width)} ${unitLabel(unit)}`}
                fontSize={11 * inverse}
                fontFamily="Manrope, sans-serif"
                fill="#7c6b59"
              />

              <Line
                points={[-leftOffset, 0, -leftOffset, worldHeight]}
                stroke="#9a8975"
                strokeWidth={inverse}
              />
              <Line
                points={[-leftOffset - 4 * inverse, 0, -leftOffset + 4 * inverse, 0]}
                stroke="#9a8975"
                strokeWidth={inverse}
              />
              <Line
                points={[
                  -leftOffset - 4 * inverse,
                  worldHeight,
                  -leftOffset + 4 * inverse,
                  worldHeight,
                ]}
                stroke="#9a8975"
                strokeWidth={inverse}
              />
              <Text
                x={-leftOffset - 21 * inverse}
                y={worldHeight}
                width={worldHeight}
                rotation={-90}
                align="center"
                text={`${formatNumber(room.length)} ${unitLabel(unit)}`}
                fontSize={11 * inverse}
                fontFamily="Manrope, sans-serif"
                fill="#7c6b59"
              />
            </Group>

            {renderedItems.map(renderPlacedItem)}

            {dropPreview && (
              <Group
                x={dropPreview.x * worldScale}
                y={dropPreview.y * worldScale}
                rotation={dropPreview.rotation}
                opacity={0.62}
                listening={false}
              >
                <ItemShape
                  type={dropPreview.type}
                  width={dropPreview.width * worldScale}
                  height={dropPreview.height * worldScale}
                  finish={dropPreview.finish}
                  swing={dropPreview.swing}
                  hinge={dropPreview.hinge}
                  wallThickness={wallThickness}
                />
                {dropPreview.wall ? (
                  <Rect
                    x={(-dropPreview.width * worldScale) / 2}
                    y={-wallThickness / 2}
                    width={dropPreview.width * worldScale}
                    height={wallThickness}
                    stroke="#a45332"
                    strokeWidth={1.5 * inverse}
                    dash={[6 * inverse, 4 * inverse]}
                  />
                ) : (
                  <Rect
                    x={(-dropPreview.width * worldScale) / 2}
                    y={(-dropPreview.height * worldScale) / 2}
                    width={dropPreview.width * worldScale}
                    height={dropPreview.height * worldScale}
                    stroke="#a45332"
                    strokeWidth={1.5 * inverse}
                    dash={[6 * inverse, 4 * inverse]}
                  />
                )}
              </Group>
            )}

            {selectedItem &&
              selectedItem.hidden !== true &&
              (selectedIsArchitecture ? (
                <ArchitectureSelectionOverlay
                  item={selectedItem}
                  worldScale={worldScale}
                  zoom={camera.scale}
                  locked={selectedLocked}
                  onResizeStart={startArchitectureResize}
                  setCursor={setCursor}
                />
              ) : (
                <SelectionOverlay
                  item={selectedItem}
                  worldScale={worldScale}
                  zoom={camera.scale}
                  locked={selectedLocked}
                  onResizeStart={startResize}
                  onRotateStart={startRotate}
                  setCursor={setCursor}
                />
              ))}
          </Layer>
        </Stage>
      )}

      {camera && (
        <div className="pointer-events-none absolute left-4 top-4 z-10 hidden max-w-[calc(100%-2rem)] flex-col items-start gap-2 sm:flex">
          <div className="flex max-w-full items-stretch overflow-hidden rounded-xl border border-charcoal/10 bg-cream/95 shadow-[0_14px_34px_-26px_rgba(36,33,29,0.6)] backdrop-blur-sm">
            <span className="w-1 shrink-0 bg-terracotta" aria-hidden="true" />
            <div className="flex min-w-0 items-center gap-2.5 px-3 py-2">
              <span className="max-w-[11rem] truncate font-display text-[1.05rem] font-medium leading-none tracking-[-0.02em] text-charcoal">
                {room.name}
              </span>
              <span className="h-3.5 w-px shrink-0 bg-charcoal/12" aria-hidden="true" />
              <span className="shrink-0 font-sans text-[0.74rem] font-medium text-taupe">
                {formatRoomSize(room)}
              </span>
            </div>
          </div>

          {hiddenCount > 0 && (
            <p className="inline-flex items-center gap-1.5 rounded-full border border-charcoal/10 bg-cream/90 px-2.5 py-1 font-sans text-[0.7rem] font-medium text-taupe backdrop-blur-sm">
              <EyeOffIcon className="h-3.5 w-3.5" />
              {hiddenCount} hidden {hiddenCount === 1 ? "layer" : "layers"}
            </p>
          )}

          {selectedItem && (
            <div className="flex max-w-full items-center gap-2 rounded-full border border-charcoal/10 bg-cream/95 py-1.5 pl-2.5 pr-2 shadow-[0_12px_28px_-24px_rgba(36,33,29,0.55)] backdrop-blur-sm">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  selectedItem.hidden
                    ? "bg-taupe"
                    : selectedLocked
                      ? "bg-charcoal"
                      : "bg-terracotta"
                }`}
                aria-hidden="true"
              />
              <span className="max-w-[11rem] truncate font-sans text-[0.76rem] font-semibold text-charcoal">
                {getDisplayName(selectedItem)}
              </span>
              <span className="shrink-0 font-sans text-[0.7rem] font-medium text-taupe">
                {getLayerTypeLabel(selectedItem)}
              </span>
              {selectedItem.hidden && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-linen px-2 py-0.5 font-sans text-[0.64rem] font-semibold text-taupe">
                  <EyeOffIcon className="h-3 w-3" />
                  Hidden
                </span>
              )}
              {selectedLocked && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-espresso px-2 py-0.5 font-sans text-[0.64rem] font-semibold text-ivory">
                  <LockIcon className="h-3 w-3" />
                  Locked
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {items.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4 sm:p-8">
          <div className="pointer-events-none w-full max-w-[19rem] rounded-2xl border border-charcoal/10 bg-cream/95 p-6 text-center shadow-[0_24px_60px_-30px_rgba(36,33,29,0.5)] backdrop-blur-sm">
            <span
              className="mx-auto mb-3 block h-1 w-9 rounded-full bg-terracotta"
              aria-hidden="true"
            />
            <p className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-terracotta">
              Empty room
            </p>
            <h2 className="mt-2.5 font-display text-[1.85rem] font-normal leading-[1.05] tracking-[-0.025em] text-charcoal">
              Start with a <span className="italic text-terracotta">piece.</span>
            </h2>
            <p className="mt-3 text-[0.84rem] leading-relaxed text-taupe">
              Drag furniture from the library onto the floor plan, or tap the plus button to
              place it in the centre.
            </p>
            <p className="mt-3 hidden font-sans text-[0.72rem] font-medium text-taupe xl:block">
              The library is open on your left
            </p>
            <button
              type="button"
              onClick={onOpenLibrary}
              className="pointer-events-auto mt-5 inline-flex h-10 items-center justify-center rounded-xl border border-espresso bg-espresso px-5 font-sans text-[0.78rem] font-semibold text-ivory shadow-[0_8px_18px_-12px_rgba(47,40,34,0.75)] transition-all duration-200 hover:border-terracotta hover:bg-terracotta focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta xl:hidden"
            >
              Open furniture library
            </button>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-4 left-4 z-10 hidden xl:block">
        <p className="inline-flex items-center rounded-full border border-charcoal/10 bg-cream/80 px-3 py-1.5 font-sans text-[0.72rem] font-medium text-taupe backdrop-blur-sm">
          Drag floor to pan · Scroll to zoom
        </p>
      </div>

      <div className="absolute bottom-4 right-4 z-20 flex items-stretch gap-0.5 rounded-xl border border-charcoal/10 bg-cream/95 p-1 shadow-[0_16px_36px_-24px_rgba(36,33,29,0.55)] backdrop-blur-sm">
        <button
          type="button"
          onClick={() => zoomBy(1 / 1.2)}
          aria-label="Zoom out"
          title="Zoom out"
          disabled={!camera || camera.scale <= MIN_ZOOM + 0.001}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-charcoal transition-colors duration-200 hover:bg-parchment focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-terracotta disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
        >
          <MinusIcon className="h-4 w-4" />
        </button>
        <span
          className="flex w-12 items-center justify-center font-sans text-[0.74rem] font-semibold tabular-nums text-taupe"
          aria-label={`Zoom ${zoomPercent} percent`}
        >
          {zoomPercent}%
        </span>
        <button
          type="button"
          onClick={() => zoomBy(1.2)}
          aria-label="Zoom in"
          title="Zoom in"
          disabled={!camera || camera.scale >= MAX_ZOOM - 0.001}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-charcoal transition-colors duration-200 hover:bg-parchment focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-terracotta disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
        >
          <PlusIcon className="h-4 w-4" />
        </button>
        <span className="mx-0.5 my-1.5 w-px bg-charcoal/10" aria-hidden="true" />
        <button
          type="button"
          onClick={fitView}
          title="Fit room to screen"
          className="flex h-9 items-center gap-1.5 rounded-lg px-3 font-sans text-[0.74rem] font-semibold text-charcoal transition-colors duration-200 hover:bg-parchment focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-terracotta"
        >
          <FitIcon className="h-4 w-4" />
          <span>Fit</span>
        </button>
      </div>
    </div>
  );
}
