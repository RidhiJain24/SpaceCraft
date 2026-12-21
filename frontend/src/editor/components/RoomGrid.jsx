import { memo } from "react";
import { Group, Line } from "react-konva";

const MINOR_STEP = { m: 0.5, ft: 1 };
const MAJOR_EVERY = { m: 2, ft: 3 };

function RoomGrid({ worldWidth, worldHeight, worldScale, unit }) {
  const minorReal = MINOR_STEP[unit] ?? 0.5;
  const majorEvery = MAJOR_EVERY[unit] ?? 2;
  const minorPx = minorReal * worldScale;

  const vertical = [];
  const horizontal = [];

  for (let index = 1; index * minorPx < worldWidth - 0.01; index += 1) {
    const position = index * minorPx;
    const major = index % majorEvery === 0;
    vertical.push(
      <Line
        key={`v-${index}`}
        points={[position, 0, position, worldHeight]}
        stroke={major ? "rgba(36, 33, 29, 0.13)" : "rgba(36, 33, 29, 0.055)"}
        strokeWidth={major ? 1.25 : 1}
        strokeScaleEnabled={false}
        perfectDrawEnabled={false}
        listening={false}
      />,
    );
  }

  for (let index = 1; index * minorPx < worldHeight - 0.01; index += 1) {
    const position = index * minorPx;
    const major = index % majorEvery === 0;
    horizontal.push(
      <Line
        key={`h-${index}`}
        points={[0, position, worldWidth, position]}
        stroke={major ? "rgba(36, 33, 29, 0.13)" : "rgba(36, 33, 29, 0.055)"}
        strokeWidth={major ? 1.25 : 1}
        strokeScaleEnabled={false}
        perfectDrawEnabled={false}
        listening={false}
      />,
    );
  }

  return (
    <Group listening={false}>
      {vertical}
      {horizontal}
    </Group>
  );
}

export default memo(RoomGrid);
