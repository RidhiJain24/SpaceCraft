import { Circle, Group, Line, Rect } from "react-konva";
import { FINISH_BY_ID, getFurniture, isArchitectureCatalogItem } from "../furnitureCatalog";

const OUTLINE = "#332d27";
const GLASS = "#d6e4e4";
const GLASS_DEEP = "#bcd3d4";

function fade(hex, alpha) {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function paletteFor(finish) {
  return FINISH_BY_ID[finish] ?? FINISH_BY_ID.oak;
}

function arcPoints(cx, cy, radius, startDeg, endDeg, steps = 20) {
  const points = [];
  for (let index = 0; index <= steps; index += 1) {
    const angle = ((startDeg + ((endDeg - startDeg) * index) / steps) * Math.PI) / 180;
    points.push(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
  }
  return points;
}

function DoorLeaf({ x, y, length, angle, thickness, p, stroke, glazed = false, strong = false }) {
  return (
    <Group x={x} y={y} rotation={angle}>
      <Rect
        x={0}
        y={-thickness / 2}
        width={length}
        height={thickness}
        cornerRadius={thickness * 0.22}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
      />
      {glazed ? (
        <Rect
          x={thickness * 0.85}
          y={-thickness * 0.2}
          width={Math.max(0, length - thickness * 1.7)}
          height={thickness * 0.4}
          cornerRadius={thickness * 0.1}
          fill={GLASS}
          opacity={0.95}
        />
      ) : null}
      {strong && !glazed ? (
        <Line
          points={[length * 0.84, -thickness / 2, length * 0.84, thickness / 2]}
          stroke={fade(p.secondary, 0.85)}
          strokeWidth={Math.max(0.8, thickness * 0.24)}
        />
      ) : null}
    </Group>
  );
}

function DoorThreshold({ w, stroke, p }) {
  return (
    <Line
      points={[-w / 2, 0, w / 2, 0]}
      stroke={fade(p.dark, 0.35)}
      strokeWidth={Math.max(0.8, stroke * 0.7)}
      dash={[Math.max(2, w * 0.035), Math.max(2, w * 0.03)]}
    />
  );
}

function DoorJambs({ w, wallThickness, p, stroke }) {
  const tick = Math.max(2, wallThickness * 0.55);
  return (
    <Group listening={false}>
      {[-1, 1].map((side) => (
        <Line
          key={side}
          points={[side * (w / 2), -tick, side * (w / 2), tick]}
          stroke={fade(p.dark, 0.85)}
          strokeWidth={Math.max(1.1, stroke)}
        />
      ))}
    </Group>
  );
}

function SingleSwingDoor({ w, u, p, stroke, swing, hinge, wallThickness, strong = false }) {
  const hingeAtStart = hinge !== "end";
  const hingeX = hingeAtStart ? -w / 2 : w / 2;
  const closedAngle = hingeAtStart ? 0 : 180;
  const openAngle = swing === "in" ? 90 : hingeAtStart ? -90 : 270;
  const leafAngle = swing === "in" ? 90 : -90;
  const thickness = Math.max(1.8, w * 0.055);
  const arcRadius = w;
  const arcStroke = Math.max(0.9, stroke * 0.8);

  return (
    <Group>
      <DoorThreshold w={w} stroke={stroke} p={p} />
      <DoorJambs w={w} wallThickness={wallThickness} p={p} stroke={stroke} />
      <Line
        points={arcPoints(hingeX, 0, arcRadius, closedAngle, openAngle)}
        stroke={fade(p.dark, 0.72)}
        strokeWidth={arcStroke}
        dash={[Math.max(2, u * 0.045), Math.max(2, u * 0.032)]}
        lineCap="round"
      />
      <DoorLeaf
        x={hingeX}
        y={0}
        length={arcRadius}
        angle={leafAngle}
        thickness={thickness}
        p={p}
        stroke={stroke}
        strong={strong}
      />
      <Circle
        x={hingeX}
        y={0}
        radius={Math.max(1.3, thickness * 0.78)}
        fill={p.dark}
        stroke={OUTLINE}
        strokeWidth={Math.max(0.7, stroke * 0.6)}
      />
    </Group>
  );
}

function DoubleSwingDoor({ w, u, p, stroke, swing, wallThickness, glazed = false }) {
  const leafLength = w / 2;
  const thickness = Math.max(1.7, w * 0.036);
  const arcStroke = Math.max(0.9, stroke * 0.8);
  const leftClosed = 0;
  const rightClosed = 180;
  const leftOpen = swing === "in" ? 90 : -90;
  const rightOpen = swing === "in" ? 90 : 270;
  const leafAngle = swing === "in" ? 90 : -90;

  return (
    <Group>
      <DoorThreshold w={w} stroke={stroke} p={p} />
      <DoorJambs w={w} wallThickness={wallThickness} p={p} stroke={stroke} />
      <Line
        points={arcPoints(-w / 2, 0, leafLength, leftClosed, leftOpen)}
        stroke={fade(p.dark, 0.72)}
        strokeWidth={arcStroke}
        dash={[Math.max(2, u * 0.045), Math.max(2, u * 0.032)]}
        lineCap="round"
      />
      <Line
        points={arcPoints(w / 2, 0, leafLength, rightClosed, rightOpen)}
        stroke={fade(p.dark, 0.72)}
        strokeWidth={arcStroke}
        dash={[Math.max(2, u * 0.045), Math.max(2, u * 0.032)]}
        lineCap="round"
      />
      <DoorLeaf
        x={-w / 2}
        y={0}
        length={leafLength}
        angle={leafAngle}
        thickness={thickness}
        p={p}
        stroke={stroke}
        glazed={glazed}
      />
      <DoorLeaf
        x={w / 2}
        y={0}
        length={leafLength}
        angle={leafAngle}
        thickness={thickness}
        p={p}
        stroke={stroke}
        glazed={glazed}
      />
      {[-w / 2, w / 2].map((hingeX) => (
        <Circle
          key={hingeX}
          x={hingeX}
          y={0}
          radius={Math.max(1.2, thickness * 0.85)}
          fill={p.dark}
          stroke={OUTLINE}
          strokeWidth={Math.max(0.7, stroke * 0.6)}
        />
      ))}
    </Group>
  );
}

function SlidingDoor({ w, h, p, stroke, wallThickness }) {
  const panelHeight = Math.max(2.6, Math.min(h * 0.42, w * 0.085));
  const panelWidth = w * 0.56;
  const trackOffset = panelHeight * 0.62;

  return (
    <Group>
      <Line
        points={[-w / 2, -panelHeight, w / 2, -panelHeight]}
        stroke={fade(p.dark, 0.45)}
        strokeWidth={Math.max(0.8, stroke * 0.7)}
      />
      <Line
        points={[-w / 2, panelHeight, w / 2, panelHeight]}
        stroke={fade(p.dark, 0.45)}
        strokeWidth={Math.max(0.8, stroke * 0.7)}
      />
      <DoorJambs w={w} wallThickness={wallThickness} p={p} stroke={stroke} />
      <Rect
        x={-w / 2}
        y={-trackOffset - panelHeight / 2}
        width={panelWidth}
        height={panelHeight}
        cornerRadius={Math.max(0.6, panelHeight * 0.16)}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
      />
      <Rect
        x={w / 2 - panelWidth}
        y={trackOffset - panelHeight / 2}
        width={panelWidth}
        height={panelHeight}
        cornerRadius={Math.max(0.6, panelHeight * 0.16)}
        fill={p.secondary}
        stroke={OUTLINE}
        strokeWidth={stroke}
      />
      <Rect
        x={-w * 0.08}
        y={-trackOffset - panelHeight * 0.16}
        width={w * 0.16}
        height={panelHeight * 0.32}
        cornerRadius={panelHeight * 0.12}
        fill={p.dark}
        opacity={0.75}
      />
      <Rect
        x={-w * 0.08}
        y={trackOffset - panelHeight * 0.16}
        width={w * 0.16}
        height={panelHeight * 0.32}
        cornerRadius={panelHeight * 0.12}
        fill={p.dark}
        opacity={0.75}
      />
    </Group>
  );
}

function WindowFrame({ w, h, p, stroke, wallThickness }) {
  const frameHeight = Math.max(
    wallThickness * 1.12,
    Math.min(h * 0.9, wallThickness * 2.05),
  );
  const pad = Math.max(stroke * 0.8, frameHeight * 0.16);
  const glassHeight = Math.max(1, frameHeight - pad * 2);
  const glassY = -glassHeight / 2;
  const glassWidth = w - pad * 2;
  const glassX = -glassWidth / 2;

  return { frameHeight, pad, glassHeight, glassY, glassWidth, glassX };
}

function Window({ w, h, p, stroke, wallThickness, variant }) {
  const { frameHeight, pad, glassHeight, glassY, glassWidth, glassX } = WindowFrame({
    w,
    h,
    p,
    stroke,
    wallThickness,
  });
  const frameY = -frameHeight / 2;
  const divider = Math.max(1.1, stroke * 1.05);

  return (
    <Group>
      <Rect
        x={-w / 2}
        y={frameY}
        width={w}
        height={frameHeight}
        cornerRadius={Math.max(0.8, stroke * 0.7)}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
      />

      {variant === "double" ? (
        (() => {
          const gap = Math.max(stroke * 2.2, w * 0.025);
          const paneWidth = (glassWidth - gap) / 2;
          return [-1, 1].map((side) => (
            <Rect
              key={side}
              x={side < 0 ? glassX : gap / 2}
              y={glassY}
              width={paneWidth}
              height={glassHeight}
              cornerRadius={Math.max(0.4, stroke * 0.35)}
              fill={GLASS}
              stroke={fade(p.dark, 0.7)}
              strokeWidth={Math.max(0.7, stroke * 0.65)}
            />
          ));
        })()
      ) : variant === "sliding" ? (
        <Group>
          <Rect
            x={-w / 2 + pad}
            y={glassY}
            width={glassWidth * 0.55}
            height={glassHeight}
            cornerRadius={Math.max(0.4, stroke * 0.35)}
            fill={GLASS}
            stroke={fade(p.dark, 0.75)}
            strokeWidth={Math.max(0.8, stroke * 0.7)}
          />
          <Rect
            x={w / 2 - pad - glassWidth * 0.55}
            y={glassY}
            width={glassWidth * 0.55}
            height={glassHeight}
            cornerRadius={Math.max(0.4, stroke * 0.35)}
            fill={GLASS_DEEP}
            opacity={0.92}
            stroke={fade(p.dark, 0.75)}
            strokeWidth={Math.max(0.8, stroke * 0.7)}
          />
          <Line
            points={[
              -w * 0.1,
              0,
              -w * 0.16,
              -glassHeight * 0.2,
            ]}
            stroke={fade(p.dark, 0.65)}
            strokeWidth={Math.max(0.8, stroke * 0.55)}
            lineCap="round"
            lineJoin="round"
          />
          <Line
            points={[
              -w * 0.1,
              0,
              -w * 0.16,
              glassHeight * 0.2,
            ]}
            stroke={fade(p.dark, 0.65)}
            strokeWidth={Math.max(0.8, stroke * 0.55)}
            lineCap="round"
            lineJoin="round"
          />
          <Line
            points={[w * 0.1, 0, w * 0.16, -glassHeight * 0.2]}
            stroke={fade(p.dark, 0.65)}
            strokeWidth={Math.max(0.8, stroke * 0.55)}
            lineCap="round"
            lineJoin="round"
          />
          <Line
            points={[w * 0.1, 0, w * 0.16, glassHeight * 0.2]}
            stroke={fade(p.dark, 0.65)}
            strokeWidth={Math.max(0.8, stroke * 0.55)}
            lineCap="round"
            lineJoin="round"
          />
        </Group>
      ) : (
        <Group>
          <Rect
            x={glassX}
            y={glassY}
            width={glassWidth}
            height={glassHeight}
            cornerRadius={Math.max(0.4, stroke * 0.35)}
            fill={GLASS}
            stroke={fade(p.dark, 0.7)}
            strokeWidth={Math.max(0.75, stroke * 0.65)}
          />
          {(variant === "large" ? [-0.25, 0, 0.25] : [0]).map((ratio) => (
            <Line
              key={ratio}
              points={[w * ratio, glassY, w * ratio, glassY + glassHeight]}
              stroke={fade(p.primary, 0.95)}
              strokeWidth={divider}
            />
          ))}
          <Line
            points={[glassX + glassWidth * 0.12, glassY + glassHeight * 0.28, glassX + glassWidth * 0.38, glassY + glassHeight * 0.72]}
            stroke="rgba(255,255,255,0.55)"
            strokeWidth={Math.max(1, stroke * 0.7)}
            lineCap="round"
          />
        </Group>
      )}
    </Group>
  );
}

export default function ArchitectureShape({
  type,
  width,
  height,
  finish = "oak",
  swing = "in",
  hinge = "start",
  wallThickness = 5,
}) {
  const catalogItem = getFurniture(type);
  if (!isArchitectureCatalogItem(catalogItem) || width <= 0 || height <= 0) return null;

  const p = paletteFor(finish);
  const u = Math.max(1, Math.min(width, Math.max(height, width * 0.16)));
  const stroke = Math.max(0.9, Math.min(2.2, width * 0.026));
  const safeSwing = swing === "out" ? "out" : "in";
  const safeHinge = hinge === "end" ? "end" : "start";

  if (type === "door-single" || type === "door-entrance") {
    return (
      <SingleSwingDoor
        w={width}
        u={u}
        p={p}
        stroke={stroke}
        swing={safeSwing}
        hinge={safeHinge}
        wallThickness={wallThickness}
        strong={type === "door-entrance"}
      />
    );
  }

  if (type === "door-double" || type === "door-french") {
    return (
      <DoubleSwingDoor
        w={width}
        u={u}
        p={p}
        stroke={stroke}
        swing={safeSwing}
        wallThickness={wallThickness}
        glazed={type === "door-french"}
      />
    );
  }

  if (type === "door-sliding") {
    return <SlidingDoor w={width} h={height} p={p} stroke={stroke} wallThickness={wallThickness} />;
  }

  if (type === "window-standard") {
    return (
      <Window w={width} h={height} p={p} stroke={stroke} wallThickness={wallThickness} variant="standard" />
    );
  }

  if (type === "window-sliding") {
    return (
      <Window w={width} h={height} p={p} stroke={stroke} wallThickness={wallThickness} variant="sliding" />
    );
  }

  if (type === "window-large") {
    return (
      <Window w={width} h={height} p={p} stroke={stroke} wallThickness={wallThickness} variant="large" />
    );
  }

  if (type === "window-double") {
    return (
      <Window w={width} h={height} p={p} stroke={stroke} wallThickness={wallThickness} variant="double" />
    );
  }

  return null;
}
