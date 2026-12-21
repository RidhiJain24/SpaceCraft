import { memo } from "react";
import { Group, Line, Rect } from "react-konva";
import { getArchitectureOffset } from "../architectureUtils";
import { isArchitectureCatalogItem, getFurniture } from "../furnitureCatalog";

const WALL_ORDER = ["top", "right", "bottom", "left"];
const WALL_FILL = "#3a342d";
const TRIM = "#cbb89d";

function mergeGaps(gaps) {
  const merged = [];
  for (const gap of gaps) {
    const current = merged[merged.length - 1];
    if (current && gap.start <= current.end + 1e-6) {
      current.end = Math.max(current.end, gap.end);
    } else {
      merged.push({ ...gap });
    }
  }
  return merged;
}

function wallSegments(wall, room, items, worldScale, wallThickness) {
  const lengthUnits = wall === "top" || wall === "bottom" ? room.width : room.length;
  const lengthPx = lengthUnits * worldScale;
  const gaps = items
    .filter((item) => {
      const catalogItem = getFurniture(item.type);
      return (
        isArchitectureCatalogItem(catalogItem) &&
        item.wall === wall &&
        item.width > 0 &&
        item.hidden !== true
      );
    })
    .map((item) => {
      const offsetPx = getArchitectureOffset(item, room) * worldScale;
      const widthPx = item.width * worldScale;
      const centerPx = wall === "bottom" || wall === "left" ? lengthPx - offsetPx : offsetPx;
      return {
        start: Math.max(0, Math.min(lengthPx, centerPx - widthPx / 2)),
        end: Math.max(0, Math.min(lengthPx, centerPx + widthPx / 2)),
      };
    })
    .filter((gap) => gap.end - gap.start > 0.01)
    .sort((a, b) => a.start - b.start);

  const merged = mergeGaps(gaps);
  const segments = [];
  let cursor = -wallThickness / 2;

  for (const gap of merged) {
    if (gap.start > cursor + 0.01) segments.push([cursor, gap.start]);
    cursor = Math.max(cursor, gap.end);
  }
  segments.push([cursor, lengthPx + wallThickness / 2]);

  return { lengthPx, segments };
}

function RoomWalls({ room, items, worldScale, zoom, wallThickness, worldWidth, worldHeight }) {
  const inverse = zoom ? 1 / zoom : 1;
  const trimWidth = Math.max(1, inverse);

  return (
    <Group listening={false} name="room-walls">
      {WALL_ORDER.map((wall) => {
        const { lengthPx, segments } = wallSegments(wall, room, items, worldScale, wallThickness);
        const horizontal = wall === "top" || wall === "bottom";

        return (
          <Group key={wall}>
            {segments.map(([start, end], index) => {
              const length = end - start;
              if (length <= 0.01) return null;

              if (horizontal) {
                return (
                  <Rect
                    key={`band-${index}`}
                    x={start}
                    y={wall === "top" ? -wallThickness / 2 : worldHeight - wallThickness / 2}
                    width={length}
                    height={wallThickness}
                    fill={WALL_FILL}
                  />
                );
              }

              return (
                <Rect
                  key={`band-${index}`}
                  x={wall === "left" ? -wallThickness / 2 : worldWidth - wallThickness / 2}
                  y={start}
                  width={wallThickness}
                  height={length}
                  fill={WALL_FILL}
                />
              );
            })}

            {segments.map(([start, end], index) => {
              const clippedStart = Math.max(0, start);
              const clippedEnd = Math.min(lengthPx, end);
              if (clippedEnd - clippedStart <= 0.01) return null;

              if (horizontal) {
                const y = wall === "top" ? wallThickness / 2 : worldHeight - wallThickness / 2;
                return (
                  <Line
                    key={`trim-${index}`}
                    points={[clippedStart, y, clippedEnd, y]}
                    stroke={TRIM}
                    strokeWidth={trimWidth}
                    strokeScaleEnabled={false}
                    perfectDrawEnabled={false}
                  />
                );
              }

              const x = wall === "left" ? wallThickness / 2 : worldWidth - wallThickness / 2;
              return (
                <Line
                  key={`trim-${index}`}
                  points={[x, clippedStart, x, clippedEnd]}
                  stroke={TRIM}
                  strokeWidth={trimWidth}
                  strokeScaleEnabled={false}
                  perfectDrawEnabled={false}
                />
              );
            })}
          </Group>
        );
      })}
    </Group>
  );
}

export default memo(RoomWalls);
