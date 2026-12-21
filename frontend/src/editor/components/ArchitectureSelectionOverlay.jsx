import { Group, Rect } from "react-konva";
import { getFurniture, isArchitectureCatalogItem } from "../furnitureCatalog";

const ACCENT = "#a45332";
const LOCKED_INK = "#877460";

// Architectural selections expose only width handles; openings stay on their
// wall and are repositioned by dragging along the wall or via properties.
export default function ArchitectureSelectionOverlay({
  item,
  worldScale,
  zoom,
  locked = false,
  onResizeStart,
  setCursor,
}) {
  const width = item.width * worldScale;
  const height = item.height * worldScale;
  const inverse = 1 / zoom;
  const handleSize = 9 * inverse;
  const hitSize = 24 * inverse;
  const strokeWidth = 1.5 * inverse;
  const resizeCursor = item.rotation % 180 === 0 ? "ew-resize" : "ns-resize";
  const catalogItem = getFurniture(item.type);
  const swingDoor = isArchitectureCatalogItem(catalogItem) && catalogItem.allowsSwing;
  const outSwing = item.properties?.swing === "out";

  const zoneY = swingDoor ? (outSwing ? -height : 0) : -height / 2;

  const handles = [
    { key: "start", x: -width / 2, side: -1 },
    { key: "end", x: width / 2, side: 1 },
  ];

  if (locked) {
    return (
      <Group
        x={item.x * worldScale}
        y={item.y * worldScale}
        rotation={item.rotation}
        name="architecture-selection-overlay"
        listening={false}
      >
        <Rect
          x={-width / 2}
          y={zoneY}
          width={width}
          height={height}
          stroke="rgba(246, 241, 232, 0.75)"
          strokeWidth={3.5 * inverse}
          listening={false}
        />
        <Rect
          x={-width / 2}
          y={zoneY}
          width={width}
          height={height}
          stroke={LOCKED_INK}
          strokeWidth={strokeWidth}
          dash={[3 * inverse, 3 * inverse]}
          listening={false}
        />
      </Group>
    );
  }

  return (
    <Group
      x={item.x * worldScale}
      y={item.y * worldScale}
      rotation={item.rotation}
      name="architecture-selection-overlay"
    >
      <Rect
        x={-width / 2}
        y={zoneY}
        width={width}
        height={height}
        stroke="rgba(246, 241, 232, 0.9)"
        strokeWidth={4 * inverse}
        listening={false}
      />
      <Rect
        x={-width / 2}
        y={zoneY}
        width={width}
        height={height}
        stroke={ACCENT}
        strokeWidth={strokeWidth}
        dash={[7 * inverse, 4 * inverse]}
        listening={false}
      />

      {handles.map((handle) => (
        <Group key={handle.key}>
          <Rect
            x={handle.x - (handleSize + 3 * inverse) / 2}
            y={-(handleSize + 3 * inverse) / 2}
            width={handleSize + 3 * inverse}
            height={handleSize + 3 * inverse}
            cornerRadius={1.5 * inverse}
            fill="#f6f1e8"
            stroke="rgba(36, 33, 29, 0.14)"
            strokeWidth={1 * inverse}
            listening={false}
          />
          <Rect
            x={handle.x - handleSize / 2}
            y={-handleSize / 2}
            width={handleSize}
            height={handleSize}
            cornerRadius={1.5 * inverse}
            fill="#f6f1e8"
            stroke={ACCENT}
            strokeWidth={strokeWidth}
            listening={false}
          />
          <Rect
            x={handle.x - 1.5 * inverse}
            y={-1.5 * inverse}
            width={3 * inverse}
            height={3 * inverse}
            fill={ACCENT}
            listening={false}
          />
          <Rect
            x={handle.x - hitSize / 2}
            y={-hitSize / 2}
            width={hitSize}
            height={hitSize}
            fill="rgba(36, 33, 29, 0.001)"
            onPointerDown={(event) => onResizeStart(event, handle.side)}
            onMouseEnter={() => setCursor(resizeCursor)}
            onMouseLeave={() => setCursor("move")}
          />
        </Group>
      ))}
    </Group>
  );
}
