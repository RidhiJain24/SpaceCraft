import { Circle, Group, Line, Rect } from "react-konva";

const CORNERS = [
  { key: "nw", sx: -1, sy: -1, cursor: "nwse-resize" },
  { key: "ne", sx: 1, sy: -1, cursor: "nesw-resize" },
  { key: "se", sx: 1, sy: 1, cursor: "nwse-resize" },
  { key: "sw", sx: -1, sy: 1, cursor: "nesw-resize" },
];

const ACCENT = "#a45332";
const LOCKED_INK = "#877460";

export default function SelectionOverlay({
  item,
  worldScale,
  zoom,
  locked = false,
  onResizeStart,
  onRotateStart,
  setCursor,
}) {
  const width = item.width * worldScale;
  const height = item.height * worldScale;
  const inverse = 1 / zoom;
  const handleSize = 9 * inverse;
  const hitSize = 24 * inverse;
  const strokeWidth = 1.5 * inverse;
  const rotateY = -height / 2 - 26 * inverse;

  if (locked) {
    return (
      <Group
        x={item.x * worldScale}
        y={item.y * worldScale}
        rotation={item.rotation}
        name="selection-overlay"
        listening={false}
      >
        <Rect
          x={-width / 2}
          y={-height / 2}
          width={width}
          height={height}
          stroke="rgba(246, 241, 232, 0.75)"
          strokeWidth={3.5 * inverse}
          listening={false}
        />
        <Rect
          x={-width / 2}
          y={-height / 2}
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
      name="selection-overlay"
    >
      <Rect
        x={-width / 2}
        y={-height / 2}
        width={width}
        height={height}
        stroke="rgba(246, 241, 232, 0.9)"
        strokeWidth={4 * inverse}
        listening={false}
      />
      <Rect
        x={-width / 2}
        y={-height / 2}
        width={width}
        height={height}
        stroke={ACCENT}
        strokeWidth={strokeWidth}
        dash={[7 * inverse, 4 * inverse]}
        listening={false}
      />

      <Line
        points={[0, -height / 2, 0, rotateY]}
        stroke="rgba(246, 241, 232, 0.9)"
        strokeWidth={3.5 * inverse}
        listening={false}
      />
      <Line
        points={[0, -height / 2, 0, rotateY]}
        stroke={ACCENT}
        strokeWidth={strokeWidth}
        listening={false}
      />

      <Circle
        x={0}
        y={rotateY}
        radius={5.6 * inverse}
        fill="#f6f1e8"
        stroke={ACCENT}
        strokeWidth={strokeWidth}
        shadowColor="#24211d"
        shadowBlur={4 * inverse}
        shadowOpacity={0.22}
        listening={false}
      />
      <Circle x={0} y={rotateY} radius={1.6 * inverse} fill={ACCENT} listening={false} />
      <Circle
        x={0}
        y={rotateY}
        radius={17 * inverse}
        fill="rgba(36, 33, 29, 0.001)"
        onPointerDown={(event) => onRotateStart(event)}
        onMouseEnter={() => setCursor("grab")}
        onMouseLeave={() => setCursor("move")}
      />

      {CORNERS.map((corner) => {
        const x = (corner.sx * width) / 2;
        const y = (corner.sy * height) / 2;
        return (
          <Group key={corner.key}>
            <Rect
              x={x - (handleSize + 3 * inverse) / 2}
              y={y - (handleSize + 3 * inverse) / 2}
              width={handleSize + 3 * inverse}
              height={handleSize + 3 * inverse}
              cornerRadius={1.5 * inverse}
              fill="#f6f1e8"
              stroke="rgba(36, 33, 29, 0.14)"
              strokeWidth={1 * inverse}
              listening={false}
            />
            <Rect
              x={x - handleSize / 2}
              y={y - handleSize / 2}
              width={handleSize}
              height={handleSize}
              cornerRadius={1.5 * inverse}
              fill="#f6f1e8"
              stroke={ACCENT}
              strokeWidth={strokeWidth}
              listening={false}
            />
            <Rect
              x={x - 1.5 * inverse}
              y={y - 1.5 * inverse}
              width={3 * inverse}
              height={3 * inverse}
              fill={ACCENT}
              listening={false}
            />
            <Rect
              x={x - hitSize / 2}
              y={y - hitSize / 2}
              width={hitSize}
              height={hitSize}
              fill="rgba(36, 33, 29, 0.001)"
              onPointerDown={(event) => onResizeStart(event, corner)}
              onMouseEnter={() => setCursor(corner.cursor)}
              onMouseLeave={() => setCursor("move")}
            />
          </Group>
        );
      })}
    </Group>
  );
}
