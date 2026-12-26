import { Circle, Ellipse, Group, Line, Rect } from "react-konva";
import { FINISH_BY_ID, getFurniture } from "../furnitureCatalog";
import ExpandedFurnitureShape from "./ExpandedFurnitureShape";

const OUTLINE = "#3a332c";
const PAPER = "#f7f2e9";
const BOOK_COLORS = ["#b05f3c", "#72735e", "#8a7560", "#c8a77e", "#52493f", "#d6c4ad", "#9a5a43"];

function fade(hex, alpha) {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function paletteFor(finish) {
  return FINISH_BY_ID[finish] ?? FINISH_BY_ID.linen;
}

function ribLines(rx, ry, count, innerFactor, outerFactor) {
  const lines = [];
  for (let index = 0; index < count; index += 1) {
    const angle = (index * Math.PI * 2) / count;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    lines.push([
      cos * rx * innerFactor,
      sin * ry * innerFactor,
      cos * rx * outerFactor,
      sin * ry * outerFactor,
    ]);
  }
  return lines;
}

function Sofa({ w, h, u, p, stroke, shadow }) {
  const armW = u * 0.15;
  const seatX = -w / 2 + armW + u * 0.065;
  const seatW = w - armW * 2 - u * 0.13;
  const gap = u * 0.035;
  const cushionW = (seatW - gap) / 2;
  const seatTop = -h / 2 + h * 0.32;
  const seatH = h * 0.55;

  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={u * 0.14}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect
        x={-w / 2 + u * 0.12}
        y={-h / 2 + u * 0.06}
        width={w - u * 0.24}
        height={h * 0.21}
        cornerRadius={u * 0.085}
        fill={p.secondary}
        stroke={fade(p.dark, 0.65)}
        strokeWidth={stroke}
      />
      <Rect
        x={-w / 2 + u * 0.055}
        y={-h / 2 + h * 0.28}
        width={armW}
        height={h * 0.63}
        cornerRadius={u * 0.075}
        fill={p.primary}
        stroke={fade(p.dark, 0.65)}
        strokeWidth={stroke}
      />
      <Rect
        x={w / 2 - armW - u * 0.055}
        y={-h / 2 + h * 0.28}
        width={armW}
        height={h * 0.63}
        cornerRadius={u * 0.075}
        fill={p.primary}
        stroke={fade(p.dark, 0.65)}
        strokeWidth={stroke}
      />
      <Rect
        x={seatX}
        y={seatTop}
        width={cushionW}
        height={seatH}
        cornerRadius={u * 0.08}
        fill={p.secondary}
        stroke={fade(p.dark, 0.55)}
        strokeWidth={stroke}
      />
      <Rect
        x={seatX + cushionW + gap}
        y={seatTop}
        width={cushionW}
        height={seatH}
        cornerRadius={u * 0.08}
        fill={p.secondary}
        stroke={fade(p.dark, 0.55)}
        strokeWidth={stroke}
      />
      <Rect
        x={seatX + cushionW * 0.18}
        y={seatTop + seatH * 0.16}
        width={cushionW * 0.32}
        height={seatH * 0.54}
        cornerRadius={u * 0.05}
        fill={p.dark}
        opacity={0.75}
        rotation={-7}
      />
      <Line
        points={[0, -h / 2 + h * 0.33, 0, h / 2 - u * 0.13]}
        stroke={fade(p.dark, 0.35)}
        strokeWidth={stroke * 0.8}
      />
    </Group>
  );
}

function Armchair({ w, h, u, p, stroke, shadow }) {
  const armW = u * 0.16;
  const seatX = -w / 2 + armW + u * 0.06;
  const seatW = w - armW * 2 - u * 0.12;
  const seatTop = -h / 2 + h * 0.33;
  const seatH = h * 0.54;

  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={u * 0.16}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect
        x={-w / 2 + u * 0.13}
        y={-h / 2 + u * 0.065}
        width={w - u * 0.26}
        height={h * 0.21}
        cornerRadius={u * 0.09}
        fill={p.secondary}
        stroke={fade(p.dark, 0.65)}
        strokeWidth={stroke}
      />
      <Rect
        x={-w / 2 + u * 0.06}
        y={-h / 2 + h * 0.29}
        width={armW}
        height={h * 0.61}
        cornerRadius={u * 0.08}
        fill={p.primary}
        stroke={fade(p.dark, 0.65)}
        strokeWidth={stroke}
      />
      <Rect
        x={w / 2 - armW - u * 0.06}
        y={-h / 2 + h * 0.29}
        width={armW}
        height={h * 0.61}
        cornerRadius={u * 0.08}
        fill={p.primary}
        stroke={fade(p.dark, 0.65)}
        strokeWidth={stroke}
      />
      <Rect
        x={seatX}
        y={seatTop}
        width={seatW}
        height={seatH}
        cornerRadius={u * 0.09}
        fill={p.secondary}
        stroke={fade(p.dark, 0.55)}
        strokeWidth={stroke}
      />
      <Circle
        x={0}
        y={seatTop + seatH * 0.5}
        radius={Math.max(1.5, u * 0.035)}
        fill={p.dark}
        opacity={0.45}
      />
    </Group>
  );
}

function CoffeeTable({ w, h, u, p, stroke, shadow }) {
  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={u * 0.12}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect
        x={-w / 2 + u * 0.075}
        y={-h / 2 + u * 0.075}
        width={w - u * 0.15}
        height={h - u * 0.15}
        cornerRadius={u * 0.075}
        fill={p.secondary}
        opacity={0.55}
        stroke={fade(p.dark, 0.55)}
        strokeWidth={stroke * 0.8}
      />
      <Line
        points={[-w * 0.34, -h * 0.13, w * 0.05, -h * 0.13]}
        stroke={fade(p.dark, 0.4)}
        strokeWidth={stroke * 0.7}
        tension={0.4}
      />
      <Line
        points={[-w * 0.28, h * 0.1, w * 0.12, h * 0.1]}
        stroke={fade(p.dark, 0.32)}
        strokeWidth={stroke * 0.7}
        tension={0.4}
      />
      <Circle
        x={w * 0.22}
        y={-h * 0.02}
        radius={u * 0.19}
        fill={PAPER}
        stroke={fade(p.dark, 0.6)}
        strokeWidth={stroke * 0.8}
      />
      <Circle x={w * 0.22} y={-h * 0.02} radius={u * 0.105} fill={p.dark} opacity={0.5} />
      <Rect
        x={-w * 0.29}
        y={h * 0.04}
        width={w * 0.2}
        height={h * 0.24}
        cornerRadius={u * 0.03}
        fill={p.dark}
        opacity={0.75}
        rotation={-8}
      />
    </Group>
  );
}

function MediaConsole({ w, h, u, p, stroke, shadow }) {
  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={u * 0.1}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      {[-1, 1].map((direction) => (
        <Rect
          key={direction}
          x={direction < 0 ? -w / 2 + u * 0.08 : u * 0.025}
          y={-h / 2 + u * 0.075}
          width={w / 2 - u * 0.105}
          height={h - u * 0.15}
          cornerRadius={u * 0.045}
          fill={p.secondary}
          opacity={0.45}
          stroke={fade(p.dark, 0.55)}
          strokeWidth={stroke * 0.8}
        />
      ))}
      <Line
        points={[0, -h / 2 + u * 0.075, 0, h / 2 - u * 0.075]}
        stroke={fade(p.dark, 0.7)}
        strokeWidth={stroke}
      />
      {[-1, 1].map((direction) =>
        [-0.22, 0.22].map((offset) => (
          <Circle
            key={`${direction}-${offset}`}
            x={direction * u * 0.16}
            y={offset * h}
            radius={Math.max(1.2, u * 0.032)}
            fill={p.dark}
          />
        )),
      )}
      <Ellipse
        x={w * 0.31}
        y={0}
        radiusX={u * 0.11}
        radiusY={u * 0.17}
        fill={PAPER}
        opacity={0.8}
        stroke={fade(p.dark, 0.55)}
        strokeWidth={stroke * 0.7}
      />
    </Group>
  );
}

function Ottoman({ w, h, u, p, stroke, shadow }) {
  const buttonRadius = Math.max(1.2, u * 0.035);
  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={h * 0.44}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect
        x={-w / 2 + u * 0.085}
        y={-h / 2 + u * 0.085}
        width={w - u * 0.17}
        height={h - u * 0.17}
        cornerRadius={h * 0.34}
        stroke={fade(p.dark, 0.5)}
        strokeWidth={stroke * 0.8}
        dash={[u * 0.07, u * 0.055]}
      />
      {[-0.22, 0.22].map((xRatio) =>
        [-0.16, 0.16].map((yRatio) => (
          <Circle
            key={`${xRatio}-${yRatio}`}
            x={w * xRatio}
            y={h * yRatio}
            radius={buttonRadius}
            fill={p.dark}
            opacity={0.55}
          />
        )),
      )}
    </Group>
  );
}

function Bed({ w, h, u, p, stroke, shadow }) {
  const pillowW = w * 0.35;
  const pillowH = h * 0.135;
  const duvetX = -w / 2 + u * 0.045;
  const duvetY = -h / 2 + h * 0.315;
  const duvetW = w - u * 0.09;
  const duvetH = h * 0.635;

  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={u * 0.04}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={u * 0.17}
        cornerRadius={[u * 0.04, u * 0.04, 0, 0]}
        fill={p.dark}
      />
      {[-1, 1].map((direction) => (
        <Rect
          key={direction}
          x={direction * w * 0.2 - pillowW / 2}
          y={-h / 2 + h * 0.105}
          width={pillowW}
          height={pillowH}
          cornerRadius={u * 0.07}
          fill={PAPER}
          stroke={fade(p.dark, 0.55)}
          strokeWidth={stroke}
        />
      ))}
      <Rect
        x={duvetX}
        y={duvetY}
        width={duvetW}
        height={duvetH}
        cornerRadius={u * 0.05}
        fill={p.secondary}
        stroke={fade(p.dark, 0.55)}
        strokeWidth={stroke}
      />
      <Rect
        x={duvetX}
        y={duvetY}
        width={duvetW}
        height={h * 0.08}
        fill={p.primary}
        opacity={0.9}
      />
      <Line
        points={[duvetX, duvetY + h * 0.08, duvetX + duvetW, duvetY + h * 0.08]}
        stroke={fade(p.dark, 0.45)}
        strokeWidth={stroke * 0.8}
      />
      {[-0.16, 0.16].map((ratio) => (
        <Line
          key={ratio}
          points={[
            w * ratio,
            duvetY + h * 0.08,
            w * ratio,
            duvetY + duvetH - h * 0.02,
          ]}
          stroke={fade(p.dark, 0.22)}
          strokeWidth={stroke * 0.7}
        />
      ))}
      <Rect
        x={duvetX}
        y={h / 2 - h * 0.145}
        width={duvetW}
        height={h * 0.085}
        fill={p.dark}
        opacity={0.8}
      />
    </Group>
  );
}

function Wardrobe({ w, h, u, p, stroke, shadow }) {
  const panelWidth = w / 2 - u * 0.085;
  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={u * 0.055}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect
        x={-w / 2 + u * 0.05}
        y={-h / 2 + u * 0.05}
        width={panelWidth}
        height={h - u * 0.1}
        cornerRadius={u * 0.025}
        fill={p.secondary}
        opacity={0.42}
        stroke={fade(p.dark, 0.55)}
        strokeWidth={stroke * 0.8}
      />
      <Rect
        x={u * 0.035}
        y={-h / 2 + u * 0.05}
        width={panelWidth}
        height={h - u * 0.1}
        cornerRadius={u * 0.025}
        fill={p.secondary}
        opacity={0.42}
        stroke={fade(p.dark, 0.55)}
        strokeWidth={stroke * 0.8}
      />
      <Line
        points={[0, -h / 2 + u * 0.05, 0, h / 2 - u * 0.05]}
        stroke={fade(p.dark, 0.75)}
        strokeWidth={stroke}
      />
      {[-1, 1].map((direction) => (
        <Rect
          key={direction}
          x={direction * u * 0.09 - u * 0.018}
          y={-h * 0.1}
          width={u * 0.036}
          height={h * 0.2}
          cornerRadius={u * 0.018}
          fill={fade(p.dark, 0.9)}
        />
      ))}
      <Line
        points={[-w * 0.32, -h * 0.26, w * 0.32, -h * 0.26]}
        stroke={fade(p.dark, 0.2)}
        strokeWidth={stroke * 0.7}
      />
      <Line
        points={[-w * 0.32, h * 0.26, w * 0.32, h * 0.26]}
        stroke={fade(p.dark, 0.2)}
        strokeWidth={stroke * 0.7}
      />
    </Group>
  );
}

function Nightstand({ w, h, u, p, stroke, shadow }) {
  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={u * 0.14}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect
        x={-w / 2 + u * 0.09}
        y={-h / 2 + u * 0.09}
        width={w - u * 0.18}
        height={h - u * 0.18}
        cornerRadius={u * 0.08}
        stroke={fade(p.dark, 0.45)}
        strokeWidth={stroke * 0.8}
      />
      <Circle
        x={0}
        y={h * 0.12}
        radius={Math.max(1.4, u * 0.07)}
        fill={p.dark}
        opacity={0.8}
      />
    </Group>
  );
}

function DiningTable({ w, h, u, p, stroke, shadow }) {
  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={u * 0.12}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect
        x={-w / 2 + u * 0.085}
        y={-h / 2 + u * 0.085}
        width={w - u * 0.17}
        height={h - u * 0.17}
        cornerRadius={u * 0.075}
        fill={p.secondary}
        opacity={0.45}
        stroke={fade(p.dark, 0.45)}
        strokeWidth={stroke * 0.8}
      />
      {[-0.27, 0.27].map((ratio) => (
        <Line
          key={ratio}
          points={[-w * 0.38, h * ratio, -w * 0.16, h * ratio]}
          stroke={fade(p.dark, 0.32)}
          strokeWidth={stroke * 0.7}
        />
      ))}
      <Circle
        x={0}
        y={0}
        radius={u * 0.16}
        fill={PAPER}
        stroke={fade(p.dark, 0.55)}
        strokeWidth={stroke * 0.8}
      />
      <Circle x={0} y={0} radius={u * 0.075} fill={p.dark} opacity={0.45} />
    </Group>
  );
}

function DiningChair({ w, h, u, p, stroke, shadow }) {
  return (
    <Group>
      <Line
        points={[-w * 0.37, -h * 0.22, -w * 0.43, h * 0.36]}
        stroke={fade(p.dark, 0.8)}
        strokeWidth={stroke}
      />
      <Line
        points={[w * 0.37, -h * 0.22, w * 0.43, h * 0.36]}
        stroke={fade(p.dark, 0.8)}
        strokeWidth={stroke}
      />
      <Rect
        x={-w * 0.36}
        y={h * 0.24}
        width={w * 0.72}
        height={h * 0.24}
        cornerRadius={u * 0.08}
        fill={p.dark}
        opacity={0.75}
        {...shadow}
      />
      <Rect
        x={-w * 0.41}
        y={-h * 0.2}
        width={w * 0.82}
        height={h * 0.54}
        cornerRadius={u * 0.18}
        fill={p.secondary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect
        x={-w * 0.42}
        y={-h * 0.47}
        width={w * 0.84}
        height={h * 0.23}
        cornerRadius={u * 0.16}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
    </Group>
  );
}

function Sideboard({ w, h, u, p, stroke, shadow }) {
  const doorWidth = w / 3 - u * 0.09;
  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={u * 0.09}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      {[-1, 0, 1].map((index) => (
        <Rect
          key={index}
          x={index * (w / 3) - doorWidth / 2}
          y={-h / 2 + u * 0.08}
          width={doorWidth}
          height={h - u * 0.16}
          cornerRadius={u * 0.04}
          fill={p.secondary}
          opacity={0.35}
          stroke={fade(p.dark, 0.5)}
          strokeWidth={stroke * 0.8}
        />
      ))}
      {[-1, 0, 1].map((index) => (
        <Circle
          key={index}
          x={index * (w / 3)}
          y={0}
          radius={Math.max(1.2, u * 0.042)}
          fill={fade(p.dark, 0.9)}
        />
      ))}
    </Group>
  );
}

function Desk({ w, h, u, p, stroke, shadow }) {
  const drawerX = w / 2 - w * 0.26;
  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={u * 0.05}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect
        x={-w / 2 + u * 0.065}
        y={-h / 2 + u * 0.065}
        width={w - u * 0.13}
        height={h - u * 0.13}
        cornerRadius={u * 0.025}
        stroke={fade(p.dark, 0.4)}
        strokeWidth={stroke * 0.75}
      />
      <Line
        points={[drawerX, -h / 2 + u * 0.07, drawerX, h / 2 - u * 0.07]}
        stroke={fade(p.dark, 0.65)}
        strokeWidth={stroke}
      />
      {[-0.2, 0.22].map((ratio) => (
        <Rect
          key={ratio}
          x={drawerX + u * 0.065}
          y={h * ratio - u * 0.025}
          width={w / 2 - drawerX - u * 0.13}
          height={u * 0.05}
          cornerRadius={u * 0.025}
          fill={p.dark}
          opacity={0.7}
        />
      ))}
      <Rect
        x={-w * 0.26}
        y={-h * 0.1}
        width={w * 0.3}
        height={h * 0.37}
        cornerRadius={u * 0.055}
        fill={p.dark}
        opacity={0.82}
      />
      <Rect
        x={-w * 0.26 + u * 0.04}
        y={h * 0.03}
        width={w * 0.3 - u * 0.08}
        height={h * 0.08}
        cornerRadius={u * 0.025}
        fill={p.secondary}
        opacity={0.3}
      />
      <Rect
        x={-w * 0.41}
        y={h * 0.06}
        width={w * 0.1}
        height={h * 0.26}
        cornerRadius={u * 0.02}
        fill={PAPER}
        opacity={0.9}
        rotation={-7}
      />
    </Group>
  );
}

function OfficeChair({ w, h, u, p, stroke, shadow }) {
  const baseLines = ribLines(w / 2, h / 2, 5, 0.12, 0.46);
  return (
    <Group>
      {baseLines.map((points, index) => (
        <Group key={index}>
          <Line
            points={[points[0], points[1], points[2], points[3]]}
            stroke={fade(OUTLINE, 0.75)}
            strokeWidth={stroke * 1.1}
          />
          <Circle
            x={points[2]}
            y={points[3]}
            radius={Math.max(1.4, u * 0.045)}
            fill={p.dark}
          />
        </Group>
      ))}
      <Rect
        x={-w * 0.39}
        y={-h * 0.12}
        width={w * 0.09}
        height={h * 0.28}
        cornerRadius={u * 0.045}
        fill={p.dark}
      />
      <Rect
        x={w * 0.3}
        y={-h * 0.12}
        width={w * 0.09}
        height={h * 0.28}
        cornerRadius={u * 0.045}
        fill={p.dark}
      />
      <Rect
        x={-w * 0.3}
        y={-h * 0.17}
        width={w * 0.6}
        height={h * 0.5}
        cornerRadius={u * 0.2}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect
        x={-w * 0.32}
        y={-h * 0.46}
        width={w * 0.64}
        height={h * 0.25}
        cornerRadius={u * 0.12}
        fill={p.secondary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Line
        points={[-w * 0.15, -h * 0.33, w * 0.15, -h * 0.33]}
        stroke={fade(p.dark, 0.45)}
        strokeWidth={stroke * 0.8}
      />
    </Group>
  );
}

function FilingCabinet({ w, h, u, p, stroke, shadow }) {
  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={u * 0.09}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      {[-1, 1].map((direction) => (
        <Group key={direction}>
          <Rect
            x={-w / 2 + u * 0.08}
            y={direction < 0 ? -h / 2 + u * 0.08 : u * 0.025}
            width={w - u * 0.16}
            height={h / 2 - u * 0.105}
            cornerRadius={u * 0.04}
            fill={p.secondary}
            opacity={0.38}
            stroke={fade(p.dark, 0.5)}
            strokeWidth={stroke * 0.8}
          />
          <Rect
            x={-w * 0.16}
            y={direction * h * 0.14 - u * 0.028}
            width={w * 0.32}
            height={u * 0.056}
            cornerRadius={u * 0.025}
            fill={p.dark}
            opacity={0.85}
          />
        </Group>
      ))}
      <Line
        points={[-w / 2 + u * 0.08, 0, w / 2 - u * 0.08, 0]}
        stroke={fade(p.dark, 0.7)}
        strokeWidth={stroke * 0.9}
      />
    </Group>
  );
}

function Bookshelf({ w, h, u, p, stroke, shadow }) {
  const cavityX = -w / 2 + u * 0.14;
  const cavityY = -h / 2 + u * 0.16;
  const cavityW = w - u * 0.28;
  const cavityH = h - u * 0.32;
  const bookCount = 9;
  const widths = [0.09, 0.075, 0.12, 0.08, 0.1, 0.07, 0.11, 0.085, 0.095];
  let cursor = cavityX + cavityW * 0.025;

  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={u * 0.07}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect
        x={cavityX}
        y={cavityY}
        width={cavityW}
        height={cavityH}
        cornerRadius={u * 0.03}
        fill={p.dark}
        opacity={0.55}
      />
      {widths.slice(0, bookCount).map((ratio, index) => {
        const bookWidth = cavityW * ratio;
        const heightRatio = 0.72 + ((index * 7) % 4) * 0.07;
        const bookHeight = cavityH * heightRatio;
        const x = cursor;
        cursor += bookWidth + cavityW * 0.012;
        return (
          <Rect
            key={index}
            x={x}
            y={cavityY + cavityH - bookHeight - cavityH * 0.03}
            width={bookWidth}
            height={bookHeight}
            cornerRadius={u * 0.015}
            fill={BOOK_COLORS[index % BOOK_COLORS.length]}
          />
        );
      })}
    </Group>
  );
}

function StorageCabinet({ w, h, u, p, stroke, shadow }) {
  const panelWidth = w / 2 - u * 0.085;
  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={u * 0.09}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect
        x={-w / 2 + u * 0.06}
        y={-h / 2 + u * 0.07}
        width={panelWidth}
        height={h - u * 0.14}
        cornerRadius={u * 0.035}
        fill={p.secondary}
        opacity={0.4}
        stroke={fade(p.dark, 0.5)}
        strokeWidth={stroke * 0.8}
      />
      <Rect
        x={u * 0.025}
        y={-h / 2 + u * 0.07}
        width={panelWidth}
        height={h - u * 0.14}
        cornerRadius={u * 0.035}
        fill={p.secondary}
        opacity={0.4}
        stroke={fade(p.dark, 0.5)}
        strokeWidth={stroke * 0.8}
      />
      {[-1, 1].map((direction) => (
        <Circle
          key={direction}
          x={direction * u * 0.115}
          y={0}
          radius={Math.max(1.3, u * 0.05)}
          fill={p.dark}
        />
      ))}
    </Group>
  );
}

function HallBench({ w, h, u, p, stroke, shadow }) {
  const cushionW = w / 2 - u * 0.18;
  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={u * 0.14}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      {[-1, 1].map((direction) => (
        <Group key={direction}>
          <Rect
            x={direction * (w / 4) - cushionW / 2}
            y={-h / 2 + u * 0.095}
            width={cushionW}
            height={h - u * 0.19}
            cornerRadius={u * 0.13}
            fill={p.secondary}
            stroke={fade(p.dark, 0.55)}
            strokeWidth={stroke * 0.8}
          />
          <Circle
            x={direction * (w / 4)}
            y={0}
            radius={Math.max(1.2, u * 0.04)}
            fill={p.dark}
            opacity={0.55}
          />
        </Group>
      ))}
      <Line
        points={[0, -h / 2 + u * 0.12, 0, h / 2 - u * 0.12]}
        stroke={fade(p.dark, 0.7)}
        strokeWidth={stroke}
      />
    </Group>
  );
}

function FloorLamp({ w, h, u, p, stroke, shadow }) {
  const rx = w / 2;
  const ry = h / 2;
  const ribs = ribLines(rx, ry, 8, 0.2, 0.68);
  return (
    <Group>
      <Ellipse
        radiusX={rx}
        radiusY={ry}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Ellipse
        radiusX={rx * 0.78}
        radiusY={ry * 0.78}
        fill={p.secondary}
        opacity={0.65}
        stroke={fade(p.dark, 0.55)}
        strokeWidth={stroke * 0.8}
      />
      {ribs.map((points, index) => (
        <Line
          key={index}
          points={points}
          stroke={fade(p.dark, 0.55)}
          strokeWidth={stroke * 0.7}
        />
      ))}
      <Circle
        radius={Math.min(rx, ry) * 0.2}
        fill={p.dark}
        stroke={OUTLINE}
        strokeWidth={stroke * 0.8}
      />
      <Circle radius={Math.min(rx, ry) * 0.075} fill={p.secondary} />
    </Group>
  );
}

function TableLamp({ w, h, u, p, stroke, shadow }) {
  const rx = w / 2;
  const ry = h / 2;
  const ribs = ribLines(rx, ry, 4, 0.22, 0.62);
  return (
    <Group>
      <Ellipse
        radiusX={rx}
        radiusY={ry}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Ellipse
        radiusX={rx * 0.7}
        radiusY={ry * 0.7}
        fill={p.secondary}
        opacity={0.7}
        stroke={fade(p.dark, 0.5)}
        strokeWidth={stroke * 0.8}
      />
      {ribs.map((points, index) => (
        <Line
          key={index}
          points={points}
          stroke={fade(p.dark, 0.5)}
          strokeWidth={stroke * 0.7}
        />
      ))}
      <Circle radius={Math.min(rx, ry) * 0.22} fill={p.dark} />
      <Circle radius={Math.min(rx, ry) * 0.08} fill={p.secondary} />
    </Group>
  );
}

function SectionalSofa({ w, h, u, p, stroke, shadow }) {
  const arm = Math.min(u * 0.16, w * 0.065);
  const mainDepth = Math.max(u * 0.32, h * 0.43);
  const chaiseW = Math.max(w * 0.34, u * 0.34);
  const seatTop = -h / 2 + u * 0.29;
  const mainSeatHeight = Math.max(u * 0.12, mainDepth - u * 0.34);
  const mainSeatStart = -w / 2 + arm + u * 0.05;
  const mainSeatEnd = w / 2 - chaiseW - u * 0.035;
  const mainSeatWidth = Math.max(u * 0.15, mainSeatEnd - mainSeatStart);
  const cushionGap = u * 0.035;
  const cushionW = Math.max(u * 0.12, (mainSeatWidth - cushionGap) / 2);

  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={mainDepth}
        cornerRadius={u * 0.1}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect
        x={w / 2 - chaiseW}
        y={-h / 2 + mainDepth - u * 0.055}
        width={chaiseW}
        height={h - mainDepth + u * 0.055}
        cornerRadius={u * 0.09}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect
        x={-w / 2 + arm}
        y={-h / 2 + u * 0.06}
        width={Math.max(u * 0.2, w - arm * 1.15 - chaiseW * 0.2)}
        height={u * 0.19}
        cornerRadius={u * 0.065}
        fill={p.secondary}
        stroke={fade(p.dark, 0.6)}
        strokeWidth={stroke}
      />
      <Rect
        x={-w / 2 + u * 0.045}
        y={seatTop}
        width={arm}
        height={mainSeatHeight + u * 0.04}
        cornerRadius={u * 0.07}
        fill={p.primary}
        stroke={fade(p.dark, 0.65)}
        strokeWidth={stroke}
      />
      {[0, 1].map((index) => (
        <Rect
          key={index}
          x={mainSeatStart + index * (cushionW + cushionGap)}
          y={seatTop}
          width={cushionW}
          height={mainSeatHeight}
          cornerRadius={u * 0.075}
          fill={p.secondary}
          stroke={fade(p.dark, 0.55)}
          strokeWidth={stroke}
        />
      ))}
      <Rect
        x={w / 2 - chaiseW + u * 0.075}
        y={seatTop}
        width={chaiseW - u * 0.15}
        height={h / 2 - seatTop - u * 0.08}
        cornerRadius={u * 0.085}
        fill={p.secondary}
        stroke={fade(p.dark, 0.55)}
        strokeWidth={stroke}
      />
      <Rect
        x={w / 2 - chaiseW + u * 0.15}
        y={-h / 2 + mainDepth + u * 0.08}
        width={chaiseW * 0.42}
        height={u * 0.22}
        cornerRadius={u * 0.06}
        fill={p.dark}
        opacity={0.75}
        rotation={-8}
      />
    </Group>
  );
}

function Recliner({ w, h, u, p, stroke, shadow }) {
  const bodyH = h * 0.7;
  const armW = u * 0.16;
  const seatW = w - armW * 2 - u * 0.1;
  const seatTop = -h / 2 + h * 0.3;
  const footY = -h / 2 + bodyH - u * 0.04;

  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={bodyH}
        cornerRadius={u * 0.13}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect
        x={-w * 0.34}
        y={footY}
        width={w * 0.68}
        height={h * 0.3}
        cornerRadius={u * 0.12}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect
        x={-w * 0.25}
        y={footY + u * 0.06}
        width={w * 0.5}
        height={h * 0.19}
        cornerRadius={u * 0.09}
        fill={p.secondary}
        stroke={fade(p.dark, 0.5)}
        strokeWidth={stroke}
      />
      <Rect
        x={-w / 2 + u * 0.13}
        y={-h / 2 + u * 0.06}
        width={w - u * 0.26}
        height={h * 0.2}
        cornerRadius={u * 0.08}
        fill={p.secondary}
        stroke={fade(p.dark, 0.6)}
        strokeWidth={stroke}
      />
      {[-1, 1].map((direction) => (
        <Rect
          key={direction}
          x={direction < 0 ? -w / 2 + u * 0.055 : w / 2 - armW - u * 0.055}
          y={-h / 2 + h * 0.27}
          width={armW}
          height={h * 0.36}
          cornerRadius={u * 0.08}
          fill={p.primary}
          stroke={fade(p.dark, 0.65)}
          strokeWidth={stroke}
        />
      ))}
      <Rect
        x={-seatW / 2}
        y={seatTop}
        width={seatW}
        height={h * 0.27}
        cornerRadius={u * 0.09}
        fill={p.secondary}
        stroke={fade(p.dark, 0.55)}
        strokeWidth={stroke}
      />
      <Line
        points={[-w * 0.36, bodyH / 2 - h / 2 - u * 0.02, w * 0.36, bodyH / 2 - h / 2 - u * 0.02]}
        stroke={fade(p.dark, 0.5)}
        strokeWidth={stroke * 0.8}
      />
    </Group>
  );
}

function SingleBed({ w, h, u, p, stroke, shadow }) {
  const pillowW = w * 0.58;
  const pillowH = h * 0.14;
  const duvetX = -w / 2 + u * 0.045;
  const duvetY = -h / 2 + h * 0.32;
  const duvetW = w - u * 0.09;
  const duvetH = h * 0.63;

  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={u * 0.04}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect x={-w / 2} y={-h / 2} width={w} height={u * 0.17} cornerRadius={[u * 0.04, u * 0.04, 0, 0]} fill={p.dark} />
      <Rect
        x={-pillowW / 2}
        y={-h / 2 + h * 0.105}
        width={pillowW}
        height={pillowH}
        cornerRadius={u * 0.075}
        fill={PAPER}
        stroke={fade(p.dark, 0.55)}
        strokeWidth={stroke}
      />
      <Rect
        x={duvetX}
        y={duvetY}
        width={duvetW}
        height={duvetH}
        cornerRadius={u * 0.05}
        fill={p.secondary}
        stroke={fade(p.dark, 0.55)}
        strokeWidth={stroke}
      />
      <Rect x={duvetX} y={duvetY} width={duvetW} height={h * 0.08} fill={p.primary} opacity={0.9} />
      <Line points={[duvetX, duvetY + h * 0.08, duvetX + duvetW, duvetY + h * 0.08]} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.8} />
      <Rect x={duvetX} y={h / 2 - h * 0.145} width={duvetW} height={h * 0.085} fill={p.dark} opacity={0.8} />
    </Group>
  );
}

function Dresser({ w, h, u, p, stroke, shadow }) {
  const cols = 2;
  const rows = 3;
  const pad = u * 0.075;
  const gap = u * 0.035;
  const panelW = (w - pad * 2 - gap * (cols - 1)) / cols;
  const panelH = (h - pad * 2 - gap * (rows - 1)) / rows;

  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={u * 0.07}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      {Array.from({ length: rows }).map((_, row) =>
        Array.from({ length: cols }).map((_, col) => {
          const x = -w / 2 + pad + col * (panelW + gap);
          const y = -h / 2 + pad + row * (panelH + gap);
          return (
            <Group key={`${row}-${col}`}>
              <Rect
                x={x}
                y={y}
                width={panelW}
                height={panelH}
                cornerRadius={u * 0.03}
                fill={p.secondary}
                opacity={0.46}
                stroke={fade(p.dark, 0.55)}
                strokeWidth={stroke * 0.8}
              />
              <Rect
                x={x + panelW / 2 - u * 0.075}
                y={y + panelH / 2 - u * 0.014}
                width={u * 0.15}
                height={u * 0.028}
                cornerRadius={u * 0.014}
                fill={p.dark}
                opacity={0.85}
              />
            </Group>
          );
        }),
      )}
    </Group>
  );
}

function RoundDiningTable({ w, h, u, p, stroke, shadow }) {
  const rx = w / 2;
  const ry = h / 2;
  return (
    <Group>
      <Ellipse radiusX={rx} radiusY={ry} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Ellipse
        radiusX={rx * 0.83}
        radiusY={ry * 0.83}
        fill={p.secondary}
        opacity={0.42}
        stroke={fade(p.dark, 0.45)}
        strokeWidth={stroke * 0.8}
      />
      <Line points={[-rx * 0.46, -ry * 0.12, rx * 0.08, -ry * 0.12]} stroke={fade(p.dark, 0.3)} strokeWidth={stroke * 0.7} />
      <Line points={[-rx * 0.36, ry * 0.14, rx * 0.2, ry * 0.14]} stroke={fade(p.dark, 0.28)} strokeWidth={stroke * 0.7} />
      <Circle radius={Math.max(1.5, u * 0.14)} fill={PAPER} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.8} />
      <Circle radius={Math.max(1, u * 0.06)} fill={p.dark} opacity={0.5} />
    </Group>
  );
}

function DiningBench({ w, h, u, p, stroke, shadow }) {
  return (
    <Group>
      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={u * 0.13}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Rect
        x={-w / 2 + u * 0.075}
        y={-h / 2 + u * 0.065}
        width={w - u * 0.15}
        height={h - u * 0.13}
        cornerRadius={u * 0.11}
        fill={p.secondary}
        stroke={fade(p.dark, 0.5)}
        strokeWidth={stroke * 0.8}
      />
      <Line points={[0, -h / 2 + u * 0.09, 0, h / 2 - u * 0.09]} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.7} />
      {[-w * 0.25, w * 0.25].map((x) => (
        <Circle key={x} x={x} radius={Math.max(1, u * 0.028)} fill={p.dark} opacity={0.45} />
      ))}
    </Group>
  );
}

function BarStool({ w, h, u, p, stroke, shadow }) {
  const radius = Math.min(w, h) / 2;
  return (
    <Group>
      <Circle radius={radius} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Circle radius={radius * 0.78} fill={p.secondary} opacity={0.55} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.8} />
      <Rect
        x={-w * 0.3}
        y={-h / 2 + u * 0.035}
        width={w * 0.6}
        height={u * 0.12}
        cornerRadius={u * 0.06}
        fill={p.dark}
        opacity={0.75}
      />
      <Circle radius={Math.max(1.2, radius * 0.1)} fill={p.dark} opacity={0.5} />
    </Group>
  );
}

function LShapedDesk({ w, h, u, p, stroke, shadow }) {
  const returnW = w * 0.38;
  const depth = h * 0.42;
  const innerX = w / 2 - returnW;
  const innerY = -h / 2 + depth;
  const inset = u * 0.045;

  return (
    <Group>
      <Line
        points={[
          -w / 2, -h / 2,
          w / 2, -h / 2,
          w / 2, h / 2,
          innerX, h / 2,
          innerX, innerY,
          -w / 2, innerY,
        ]}
        closed
        cornerRadius={u * 0.035}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />
      <Line
        points={[
          -w / 2 + u * 0.06, innerY - inset,
          innerX + inset, innerY - inset,
          innerX + inset, h / 2 - u * 0.07,
        ]}
        stroke={fade(p.dark, 0.42)}
        strokeWidth={stroke * 0.75}
        lineJoin="round"
      />
      <Rect
        x={-w * 0.38}
        y={-h / 2 + depth * 0.16}
        width={w * 0.27}
        height={depth * 0.36}
        cornerRadius={u * 0.035}
        fill={p.dark}
        opacity={0.82}
      />
      <Rect
        x={-w * 0.38 + u * 0.035}
        y={-h / 2 + depth * 0.16 + u * 0.03}
        width={w * 0.27 - u * 0.07}
        height={depth * 0.36 - u * 0.06}
        cornerRadius={u * 0.02}
        fill={p.secondary}
        opacity={0.28}
      />
      <Circle x={-w * 0.06} y={-h / 2 + depth * 0.32} radius={Math.max(1.4, u * 0.05)} fill={p.dark} opacity={0.55} />
      <Rect
        x={innerX + returnW * 0.22}
        y={h * 0.17}
        width={returnW * 0.5}
        height={h * 0.2}
        cornerRadius={u * 0.025}
        fill={PAPER}
        stroke={fade(p.dark, 0.45)}
        strokeWidth={stroke * 0.7}
        rotation={-5}
      />
      <Line
        points={[innerX + returnW * 0.3, h * 0.24, innerX + returnW * 0.6, h * 0.24]}
        stroke={fade(p.dark, 0.35)}
        strokeWidth={stroke * 0.6}
      />
      <Line
        points={[innerX + returnW * 0.3, h * 0.29, innerX + returnW * 0.56, h * 0.29]}
        stroke={fade(p.dark, 0.35)}
        strokeWidth={stroke * 0.6}
      />
    </Group>
  );
}

function Loveseat({ w, h, u, p, stroke, shadow }) {
  const armW = u * 0.16;
  const seatX = -w / 2 + armW + u * 0.055;
  const seatW = w - armW * 2 - u * 0.11;
  const gap = u * 0.03;
  const cushionW = (seatW - gap) / 2;
  const seatTop = -h / 2 + h * 0.33;
  const seatH = h * 0.53;

  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.15} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w / 2 + u * 0.11} y={-h / 2 + u * 0.06} width={w - u * 0.22} height={h * 0.21} cornerRadius={u * 0.085} fill={p.secondary} stroke={fade(p.dark, 0.6)} strokeWidth={stroke} />
      {[-1, 1].map((direction) => (
        <Rect
          key={direction}
          x={direction < 0 ? -w / 2 + u * 0.05 : w / 2 - armW - u * 0.05}
          y={-h / 2 + h * 0.28}
          width={armW}
          height={h * 0.64}
          cornerRadius={u * 0.08}
          fill={p.primary}
          stroke={fade(p.dark, 0.65)}
          strokeWidth={stroke}
        />
      ))}
      {[0, 1].map((index) => (
        <Rect
          key={index}
          x={seatX + index * (cushionW + gap)}
          y={seatTop}
          width={cushionW}
          height={seatH}
          cornerRadius={u * 0.085}
          fill={p.secondary}
          stroke={fade(p.dark, 0.55)}
          strokeWidth={stroke}
        />
      ))}
      <Rect x={seatX + cushionW * 0.2} y={seatTop + seatH * 0.18} width={cushionW * 0.34} height={seatH * 0.5} cornerRadius={u * 0.05} fill={p.dark} opacity={0.72} rotation={-7} />
    </Group>
  );
}

function KingBed({ w, h, u, p, stroke, shadow }) {
  const pillowW = w * 0.36;
  const pillowH = h * 0.13;
  const duvetX = -w / 2 + u * 0.045;
  const duvetY = -h / 2 + h * 0.315;
  const duvetW = w - u * 0.09;
  const duvetH = h * 0.635;

  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.04} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w / 2} y={-h / 2} width={w} height={u * 0.18} cornerRadius={[u * 0.04, u * 0.04, 0, 0]} fill={p.dark} />
      {[-1, 1].map((direction) => (
        <Rect
          key={direction}
          x={direction * w * 0.22 - pillowW / 2}
          y={-h / 2 + h * 0.1}
          width={pillowW}
          height={pillowH}
          cornerRadius={u * 0.07}
          fill={PAPER}
          stroke={fade(p.dark, 0.55)}
          strokeWidth={stroke}
        />
      ))}
      <Rect x={-w * 0.2} y={-h / 2 + h * 0.075} width={w * 0.4} height={h * 0.075} cornerRadius={u * 0.05} fill={p.secondary} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.7} />
      <Rect x={duvetX} y={duvetY} width={duvetW} height={duvetH} cornerRadius={u * 0.05} fill={p.secondary} stroke={fade(p.dark, 0.55)} strokeWidth={stroke} />
      <Rect x={duvetX} y={duvetY} width={duvetW} height={h * 0.08} fill={p.primary} opacity={0.9} />
      <Line points={[duvetX, duvetY + h * 0.08, duvetX + duvetW, duvetY + h * 0.08]} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.8} />
      <Line points={[0, duvetY + h * 0.08, 0, duvetY + duvetH - h * 0.06]} stroke={fade(p.dark, 0.22)} strokeWidth={stroke * 0.7} />
      <Rect x={duvetX} y={h / 2 - h * 0.145} width={duvetW} height={h * 0.085} fill={p.dark} opacity={0.8} />
      <Rect x={duvetX + duvetW * 0.62} y={h / 2 - h * 0.21} width={duvetW * 0.32} height={h * 0.16} cornerRadius={u * 0.03} fill={p.primary} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.7} rotation={-4} />
    </Group>
  );
}

function TallWardrobe({ w, h, u, p, stroke, shadow }) {
  const panelWidth = w / 2 - u * 0.075;
  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.055} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      {[0, 1].map((index) => (
        <Group key={index}>
          <Rect
            x={-w / 2 + u * 0.05 + index * (panelWidth + u * 0.0)}
            y={-h / 2 + u * 0.05}
            width={panelWidth}
            height={h - u * 0.1}
            cornerRadius={u * 0.025}
            fill={p.secondary}
            opacity={0.4}
            stroke={fade(p.dark, 0.55)}
            strokeWidth={stroke * 0.8}
          />
          <Line
            points={[
              -w / 2 + u * 0.05 + index * panelWidth + panelWidth / 2,
              -h / 2 + u * 0.09,
              -w / 2 + u * 0.05 + index * panelWidth + panelWidth / 2,
              h / 2 - u * 0.09,
            ]}
            stroke={fade(p.dark, 0.2)}
            strokeWidth={stroke * 0.7}
          />
          <Rect
            x={index === 0 ? -u * 0.055 : u * 0.02}
            y={-h * 0.12}
            width={u * 0.035}
            height={h * 0.24}
            cornerRadius={u * 0.017}
            fill={fade(p.dark, 0.9)}
          />
        </Group>
      ))}
      <Line points={[0, -h / 2 + u * 0.05, 0, h / 2 - u * 0.05]} stroke={fade(p.dark, 0.75)} strokeWidth={stroke} />
      <Rect x={-w / 2} y={h / 2 - u * 0.055} width={w} height={u * 0.055} fill={p.dark} opacity={0.5} />
    </Group>
  );
}

function KitchenCabinet({ w, h, u, p, stroke, shadow }) {
  const panelWidth = w / 2 - u * 0.08;
  const counterInset = u * 0.07;
  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.045} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w / 2 + counterInset} y={-h / 2 + counterInset} width={w - counterInset * 2} height={h - counterInset * 2} cornerRadius={u * 0.035} fill={PAPER} opacity={0.55} stroke={fade(p.dark, 0.3)} strokeWidth={stroke * 0.7} />
      {[0, 1].map((index) => (
        <Group key={index}>
          <Rect
            x={-w / 2 + u * 0.055 + index * panelWidth}
            y={-h / 2 + u * 0.06}
            width={panelWidth - u * 0.01}
            height={h - u * 0.12}
            cornerRadius={u * 0.025}
            fill={p.secondary}
            opacity={0.36}
            stroke={fade(p.dark, 0.5)}
            strokeWidth={stroke * 0.75}
          />
          <Rect
            x={index === 0 ? -u * 0.065 : panelWidth - u * 0.03}
            y={-h * 0.11}
            width={u * 0.032}
            height={h * 0.22}
            cornerRadius={u * 0.016}
            fill={fade(p.dark, 0.85)}
          />
        </Group>
      ))}
      <Line points={[0, -h / 2 + u * 0.065, 0, h / 2 - u * 0.065]} stroke={fade(p.dark, 0.7)} strokeWidth={stroke} />
    </Group>
  );
}

function KitchenIsland({ w, h, u, p, stroke, shadow }) {
  const boardX = -w * 0.32;
  const boardY = -h * 0.12;
  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.055} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w / 2 + u * 0.08} y={-h / 2 + u * 0.08} width={w - u * 0.16} height={h - u * 0.16} cornerRadius={u * 0.04} fill={p.secondary} opacity={0.42} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.75} />
      <Rect x={boardX} y={boardY} width={w * 0.32} height={h * 0.36} cornerRadius={u * 0.04} fill={PAPER} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.7} rotation={-3} />
      <Line points={[boardX + w * 0.04, boardY + h * 0.1, boardX + w * 0.28, boardY + h * 0.08]} stroke={fade(p.dark, 0.25)} strokeWidth={stroke * 0.6} />
      <Ellipse x={w * 0.25} y={-h * 0.12} radiusX={w * 0.1} radiusY={h * 0.13} fill={PAPER} opacity={0.85} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.8} />
      <Circle x={w * 0.25} y={-h * 0.12} radius={Math.min(w, h) * 0.045} fill={p.dark} opacity={0.45} />
      {[-0.28, 0, 0.28].map((ratio) => (
        <Circle key={ratio} x={w * ratio} y={h * 0.32} radius={Math.max(1.2, u * 0.028)} fill={p.dark} opacity={0.5} />
      ))}
    </Group>
  );
}

function PantryCabinet({ w, h, u, p, stroke, shadow }) {
  const panelWidth = w / 2 - u * 0.07;
  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.05} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      {[0, 1].map((index) => (
        <Group key={index}>
          <Rect
            x={-w / 2 + u * 0.045 + index * panelWidth}
            y={-h / 2 + u * 0.045}
            width={panelWidth - u * 0.01}
            height={h - u * 0.09}
            cornerRadius={u * 0.022}
            fill={p.secondary}
            opacity={0.38}
            stroke={fade(p.dark, 0.55)}
            strokeWidth={stroke * 0.8}
          />
          {[-0.2, 0.2].map((ratio) => (
            <Line
              key={ratio}
              points={[
                -w / 2 + u * 0.045 + index * panelWidth,
                h * ratio,
                -w / 2 + u * 0.045 + index * panelWidth + panelWidth - u * 0.01,
                h * ratio,
              ]}
              stroke={fade(p.dark, 0.2)}
              strokeWidth={stroke * 0.65}
            />
          ))}
          <Rect
            x={index === 0 ? -u * 0.05 : panelWidth - u * 0.03}
            y={-h * 0.1}
            width={u * 0.03}
            height={h * 0.2}
            cornerRadius={u * 0.015}
            fill={fade(p.dark, 0.9)}
          />
        </Group>
      ))}
      <Line points={[0, -h / 2 + u * 0.05, 0, h / 2 - u * 0.05]} stroke={fade(p.dark, 0.75)} strokeWidth={stroke} />
    </Group>
  );
}

function Refrigerator({ w, h, u, p, stroke, shadow }) {
  const split = h * 0.36;
  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.07} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w / 2 + u * 0.045} y={-h / 2 + u * 0.045} width={w - u * 0.09} height={split - u * 0.07} cornerRadius={u * 0.045} fill={p.secondary} opacity={0.38} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.8} />
      <Rect x={-w / 2 + u * 0.045} y={-h / 2 + split + u * 0.025} width={w - u * 0.09} height={h - split - u * 0.07} cornerRadius={u * 0.045} fill={p.secondary} opacity={0.3} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.8} />
      <Line points={[w * 0.28, -h / 2 + u * 0.1, w * 0.28, -h / 2 + split - u * 0.09]} stroke={fade(p.dark, 0.9)} strokeWidth={stroke * 1.5} lineCap="round" />
      <Line points={[w * 0.28, -h / 2 + split + u * 0.08, w * 0.28, -h / 2 + split + h * 0.17]} stroke={fade(p.dark, 0.9)} strokeWidth={stroke * 1.5} lineCap="round" />
      <Rect x={-w * 0.3} y={-h * 0.12} width={w * 0.28} height={u * 0.055} cornerRadius={u * 0.025} fill={PAPER} opacity={0.55} />
    </Group>
  );
}

function KitchenSink({ w, h, u, p, stroke, shadow }) {
  const basinW = w * 0.5;
  const basinH = h * 0.56;
  const basinX = -w / 2 + u * 0.13;
  const basinY = -basinH / 2;
  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.055} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w / 2 + u * 0.07} y={-h / 2 + u * 0.07} width={w - u * 0.14} height={h - u * 0.14} cornerRadius={u * 0.04} fill={PAPER} opacity={0.5} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.7} />
      <Rect x={basinX} y={basinY} width={basinW} height={basinH} cornerRadius={u * 0.09} fill="#cfdadb" opacity={0.75} stroke={fade(p.dark, 0.6)} strokeWidth={stroke * 0.9} />
      <Rect x={basinX + u * 0.055} y={basinY + u * 0.055} width={basinW - u * 0.11} height={basinH - u * 0.11} cornerRadius={u * 0.06} fill="#e7eeee" stroke={fade(p.dark, 0.3)} strokeWidth={stroke * 0.6} />
      <Circle x={basinX + basinW / 2} y={0} radius={Math.max(1.4, u * 0.045)} fill={p.dark} opacity={0.55} />
      <Circle x={basinX + basinW / 2} y={-basinH / 2 - u * 0.055} radius={Math.max(1.6, u * 0.05)} fill={p.dark} opacity={0.85} />
      <Line points={[basinX + basinW / 2, -basinH / 2 - u * 0.05, basinX + basinW / 2, -basinH / 2 + u * 0.1]} stroke={OUTLINE} strokeWidth={stroke * 1.3} lineCap="round" />
      {[-0.28, 0, 0.28].map((ratio) => (
        <Line key={ratio} points={[w * 0.25, h * ratio * 0.6, w * 0.42, h * ratio * 0.6]} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.65} />
      ))}
    </Group>
  );
}

function Dishwasher({ w, h, u, p, stroke, shadow }) {
  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.05} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w / 2 + u * 0.045} y={-h / 2 + u * 0.045} width={w - u * 0.09} height={u * 0.13} cornerRadius={u * 0.025} fill={p.dark} opacity={0.65} />
      {[-0.24, -0.12, 0].map((ratio) => (
        <Circle key={ratio} x={w * ratio} y={-h / 2 + u * 0.11} radius={Math.max(0.9, u * 0.018)} fill={PAPER} opacity={0.75} />
      ))}
      <Rect x={-w / 2 + u * 0.055} y={-h / 2 + u * 0.21} width={w - u * 0.11} height={h - u * 0.265} cornerRadius={u * 0.035} fill={p.secondary} opacity={0.33} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.8} />
      <Rect x={-w * 0.24} y={-h / 2 + u * 0.235} width={w * 0.48} height={u * 0.04} cornerRadius={u * 0.02} fill={fade(p.dark, 0.9)} />
      <Line points={[-w * 0.3, h * 0.16, w * 0.3, h * 0.16]} stroke={fade(p.dark, 0.25)} strokeWidth={stroke * 0.6} />
    </Group>
  );
}

function RangeCooker({ w, h, u, p, stroke, shadow }) {
  const burnerR = Math.min(w, h) * 0.115;
  const burners = [
    [-w * 0.22, -h * 0.2],
    [w * 0.22, -h * 0.2],
    [-w * 0.22, h * 0.08],
    [w * 0.22, h * 0.08],
  ];
  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.055} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w / 2 + u * 0.055} y={-h / 2 + u * 0.055} width={w - u * 0.11} height={h * 0.67} cornerRadius={u * 0.035} fill={p.dark} opacity={0.55} stroke={fade(p.dark, 0.6)} strokeWidth={stroke * 0.7} />
      {burners.map(([bx, by], index) => (
        <Group key={index}>
          <Circle x={bx} y={by} radius={burnerR} stroke={fade(OUTLINE, 0.9)} strokeWidth={stroke * 1.1} />
          <Circle x={bx} y={by} radius={burnerR * 0.55} stroke={fade(OUTLINE, 0.75)} strokeWidth={stroke * 0.9} />
          <Circle x={bx} y={by} radius={burnerR * 0.22} fill={fade(PAPER, 0.25)} />
        </Group>
      ))}
      <Rect x={-w / 2 + u * 0.06} y={h * 0.22} width={w - u * 0.12} height={h * 0.11} cornerRadius={u * 0.03} fill={p.secondary} opacity={0.45} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.75} />
      <Rect x={-w * 0.28} y={h * 0.25} width={w * 0.56} height={u * 0.035} cornerRadius={u * 0.017} fill={fade(p.dark, 0.9)} />
      {[-0.28, 0, 0.28].map((ratio) => (
        <Circle key={ratio} x={w * ratio} y={h * 0.41} radius={Math.max(1.2, u * 0.035)} fill={p.dark} opacity={0.85} />
      ))}
    </Group>
  );
}

function Bathtub({ w, h, u, p, stroke, shadow }) {
  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={Math.min(w, h) * 0.16} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w / 2 + u * 0.12} y={-h / 2 + u * 0.1} width={w - u * 0.24} height={h - u * 0.2} cornerRadius={Math.min(w, h) * 0.13} fill="#d9e4e2" stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.9} />
      <Rect x={-w / 2 + u * 0.18} y={-h / 2 + u * 0.16} width={w - u * 0.36} height={h - u * 0.32} cornerRadius={Math.min(w, h) * 0.11} fill="#edf3f1" stroke={fade(p.dark, 0.25)} strokeWidth={stroke * 0.6} />
      <Ellipse x={-w * 0.28} y={0} radiusX={u * 0.075} radiusY={u * 0.075} fill={PAPER} opacity={0.55} />
      <Circle x={w * 0.24} y={h * 0.12} radius={Math.max(1.5, u * 0.04)} fill={p.dark} opacity={0.6} />
      <Circle x={w * 0.24} y={h * 0.12} radius={Math.max(0.8, u * 0.016)} fill={PAPER} opacity={0.8} />
      <Line points={[w / 2 - u * 0.13, -u * 0.05, w / 2 - u * 0.06, -u * 0.05]} stroke={OUTLINE} strokeWidth={stroke * 1.3} lineCap="round" />
      <Line points={[w / 2 - u * 0.06, -u * 0.05, w / 2 - u * 0.06, u * 0.09]} stroke={OUTLINE} strokeWidth={stroke * 1.3} lineCap="round" />
    </Group>
  );
}

function Shower({ w, h, u, p, stroke, shadow }) {
  const inset = u * 0.1;
  const mx = w / 2 - inset;
  const my = h / 2 - inset;
  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.06} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w / 2 + inset} y={-h / 2 + inset} width={w - inset * 2} height={h - inset * 2} cornerRadius={u * 0.045} fill="#d6e1e0" stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.8} />
      <Line points={[-mx, -my, -mx + w * 0.44, -my + h * 0.44]} stroke={fade(p.dark, 0.2)} strokeWidth={stroke * 0.6} />
      <Line points={[mx, my, mx - w * 0.44, my - h * 0.44]} stroke={fade(p.dark, 0.2)} strokeWidth={stroke * 0.6} />
      <Line points={[mx, -my, mx - w * 0.34, -my]} stroke={fade(OUTLINE, 0.85)} strokeWidth={stroke * 2} lineCap="round" />
      <Line points={[mx - w * 0.34, -my, mx - w * 0.34, -my + h * 0.3]} stroke={fade(OUTLINE, 0.6)} strokeWidth={stroke * 1.4} lineCap="round" />
      <Circle x={mx - w * 0.34} y={-my + h * 0.34} radius={Math.max(1.8, u * 0.055)} fill={p.dark} opacity={0.85} />
      <Circle x={-w * 0.2} y={h * 0.2} radius={Math.max(1.5, u * 0.045)} fill={p.dark} opacity={0.55} />
      <Line points={[-w * 0.1, -h * 0.18, w * 0.16, -h * 0.18]} stroke="rgba(255,255,255,0.65)" strokeWidth={stroke * 0.8} lineCap="round" />
    </Group>
  );
}

function BathroomVanity({ w, h, u, p, stroke, shadow }) {
  const basinW = w * 0.46;
  const basinH = h * 0.5;
  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.06} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w / 2 + u * 0.06} y={-h / 2 + u * 0.06} width={w - u * 0.12} height={h - u * 0.12} cornerRadius={u * 0.04} fill={PAPER} opacity={0.55} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.75} />
      <Rect x={-basinW / 2} y={-basinH / 2} width={basinW} height={basinH} cornerRadius={Math.min(basinW, basinH) * 0.32} fill="#d7e2e1" stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.9} />
      <Circle x={0} y={h * 0.06} radius={Math.max(1.3, u * 0.038)} fill={p.dark} opacity={0.55} />
      <Circle x={0} y={-basinH / 2 - u * 0.055} radius={Math.max(1.5, u * 0.042)} fill={p.dark} opacity={0.85} />
      <Line points={[0, -basinH / 2 - u * 0.05, 0, -basinH / 2 + u * 0.09]} stroke={OUTLINE} strokeWidth={stroke * 1.25} lineCap="round" />
      <Line points={[-w / 2 + u * 0.1, h * 0.35, w / 2 - u * 0.1, h * 0.35]} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.8} />
      {[-0.3, 0.3].map((ratio) => (
        <Circle key={ratio} x={w * ratio} y={h * 0.28} radius={Math.max(1.2, u * 0.035)} fill={p.dark} opacity={0.8} />
      ))}
    </Group>
  );
}

function Toilet({ w, h, u, p, stroke, shadow }) {
  const tankH = h * 0.27;
  const bowlW = w * 0.82;
  const bowlH = h * 0.55;
  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={tankH} cornerRadius={u * 0.09} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w * 0.28} y={-h / 2 + tankH * 0.28} width={w * 0.56} height={tankH * 0.32} cornerRadius={u * 0.04} fill={p.secondary} opacity={0.5} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.7} />
      <Circle x={-w * 0.16} y={-h / 2 + tankH * 0.44} radius={Math.max(1.2, u * 0.045)} fill={p.dark} opacity={0.75} />
      <Ellipse x={0} y={h * 0.14} radiusX={bowlW / 2} radiusY={bowlH / 2} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Ellipse x={0} y={h * 0.16} radiusX={bowlW * 0.36} radiusY={bowlH * 0.36} fill="#e7eeee" stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.85} />
      <Ellipse x={0} y={h * 0.17} radiusX={bowlW * 0.2} radiusY={bowlH * 0.2} fill={p.secondary} opacity={0.4} />
    </Group>
  );
}

function PedestalSink({ w, h, u, p, stroke, shadow }) {
  const rx = w * 0.42;
  const ry = h * 0.44;
  return (
    <Group>
      <Ellipse radiusX={rx} radiusY={ry} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Ellipse radiusX={rx * 0.72} radiusY={ry * 0.72} fill="#e8efee" stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.85} />
      <Circle x={0} y={h * 0.04} radius={Math.max(1.3, u * 0.045)} fill={p.dark} opacity={0.55} />
      <Circle x={0} y={-ry - u * 0.045} radius={Math.max(1.5, u * 0.05)} fill={p.dark} opacity={0.85} />
      <Line points={[0, -ry, 0, -ry + u * 0.11]} stroke={OUTLINE} strokeWidth={stroke * 1.3} lineCap="round" />
      <Line points={[-w * 0.2, ry * 0.62, w * 0.2, ry * 0.62]} stroke={fade(p.dark, 0.25)} strokeWidth={stroke * 0.7} />
    </Group>
  );
}

function TowelRadiator({ w, h, u, p, stroke, shadow }) {
  const pipeOffset = w / 2 - u * 0.055;
  const railTop = -h * 0.32;
  const railBottom = h * 0.32;
  const ribs = 7;
  return (
    <Group>
      <Line points={[-pipeOffset, -h / 2 + u * 0.06, -pipeOffset, h / 2 - u * 0.06]} stroke={OUTLINE} strokeWidth={stroke * 1.5} lineCap="round" />
      <Line points={[pipeOffset, -h / 2 + u * 0.06, pipeOffset, h / 2 - u * 0.06]} stroke={OUTLINE} strokeWidth={stroke * 1.5} lineCap="round" />
      {Array.from({ length: ribs }).map((_, index) => {
        const x = -pipeOffset + u * 0.045 + (index * (pipeOffset * 2 - u * 0.09)) / (ribs - 1);
        return (
          <Rect
            key={index}
            x={x - u * 0.035}
            y={railTop}
            width={u * 0.07}
            height={railBottom - railTop}
            cornerRadius={u * 0.035}
            fill={p.primary}
            stroke={fade(p.dark, 0.55)}
            strokeWidth={stroke * 0.8}
            {...(index === 0 ? shadow : {})}
          />
        );
      })}
      {[-w * 0.16, w * 0.1].map((x, index) => (
        <Rect key={index} x={x} y={railTop + u * 0.04} width={w * 0.2} height={railBottom - railTop - u * 0.08} cornerRadius={u * 0.05} fill={p.secondary} opacity={0.82} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.65} rotation={index === 0 ? -2 : 2} />
      ))}
    </Group>
  );
}

function WashingMachine({ w, h, u, p, stroke, shadow }) {
  const doorR = Math.min(w, h) * 0.27;
  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.07} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w / 2 + u * 0.045} y={-h / 2 + u * 0.045} width={w - u * 0.09} height={u * 0.13} cornerRadius={u * 0.025} fill={p.dark} opacity={0.6} />
      <Circle x={-w * 0.24} y={-h / 2 + u * 0.11} radius={Math.max(1.4, u * 0.035)} fill={p.secondary} opacity={0.9} />
      <Circle x={-w * 0.1} y={-h / 2 + u * 0.11} radius={Math.max(1, u * 0.022)} fill={PAPER} opacity={0.75} />
      <Circle x={0} y={h * 0.12} radius={doorR} fill={p.secondary} opacity={0.4} stroke={OUTLINE} strokeWidth={stroke * 1.2} />
      <Circle x={0} y={h * 0.12} radius={doorR * 0.72} fill="#cdd9d9" opacity={0.75} stroke={fade(p.dark, 0.7)} strokeWidth={stroke * 0.9} />
      <Line points={[-doorR * 0.5, h * 0.12 + doorR * 0.25, doorR * 0.2, h * 0.12 - doorR * 0.4]} stroke="rgba(255,255,255,0.65)" strokeWidth={stroke * 0.9} lineCap="round" />
      <Rect x={w * 0.3} y={-h * 0.22} width={u * 0.04} height={h * 0.24} cornerRadius={u * 0.02} fill={fade(p.dark, 0.85)} />
    </Group>
  );
}

function ShoeCabinet({ w, h, u, p, stroke, shadow }) {
  const slats = 5;
  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.055} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w / 2 + u * 0.06} y={-h / 2 + u * 0.055} width={w - u * 0.12} height={h - u * 0.11} cornerRadius={u * 0.03} fill={p.secondary} opacity={0.34} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.75} />
      {Array.from({ length: slats }).map((_, index) => {
        const y = -h / 2 + u * 0.09 + (index * (h - u * 0.18)) / (slats - 1);
        return <Line key={index} points={[-w / 2 + u * 0.1, y, w / 2 - u * 0.1, y]} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.9} />;
      })}
      <Line points={[0, -h / 2 + u * 0.06, 0, h / 2 - u * 0.06]} stroke={fade(p.dark, 0.7)} strokeWidth={stroke} />
      {[-1, 1].map((direction) => (
        <Circle key={direction} x={direction * u * 0.1} y={0} radius={Math.max(1.2, u * 0.038)} fill={p.dark} opacity={0.85} />
      ))}
    </Group>
  );
}

function ChestOfDrawers({ w, h, u, p, stroke, shadow }) {
  const rows = 2;
  const cols = 2;
  const pad = u * 0.07;
  const gap = u * 0.035;
  const panelW = (w - pad * 2 - gap * (cols - 1)) / cols;
  const panelH = (h - pad * 2 - gap * (rows - 1)) / rows;
  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.065} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      {Array.from({ length: rows }).map((_, row) =>
        Array.from({ length: cols }).map((_, col) => {
          const x = -w / 2 + pad + col * (panelW + gap);
          const y = -h / 2 + pad + row * (panelH + gap);
          return (
            <Group key={`${row}-${col}`}>
              <Rect x={x} y={y} width={panelW} height={panelH} cornerRadius={u * 0.028} fill={p.secondary} opacity={0.42} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.8} />
              <Rect x={x + panelW / 2 - u * 0.075} y={y + panelH / 2 - u * 0.014} width={u * 0.15} height={u * 0.028} cornerRadius={u * 0.014} fill={p.dark} opacity={0.85} />
            </Group>
          );
        }),
      )}
      <Line points={[-w / 2 + u * 0.05, -h / 2 + u * 0.035, w / 2 - u * 0.05, -h / 2 + u * 0.035]} stroke={fade(p.dark, 0.3)} strokeWidth={stroke * 0.8} />
    </Group>
  );
}

function PendantLight({ w, h, u, p, stroke, shadow }) {
  const rx = w / 2;
  const ry = h / 2;
  const ribs = ribLines(rx, ry, 12, 0.28, 0.88);
  return (
    <Group>
      <Circle radius={Math.min(rx, ry)} fill={p.secondary} opacity={0.22} />
      <Ellipse radiusX={rx} radiusY={ry} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Ellipse radiusX={rx * 0.82} radiusY={ry * 0.82} fill={p.secondary} opacity={0.72} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.85} />
      {ribs.map((points, index) => (
        <Line key={index} points={points} stroke={fade(p.dark, 0.42)} strokeWidth={stroke * 0.7} />
      ))}
      <Circle radius={Math.min(rx, ry) * 0.34} fill={PAPER} opacity={0.78} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.8} />
      <Circle radius={Math.min(rx, ry) * 0.13} fill={p.dark} />
      <Circle radius={Math.min(rx, ry) * 0.05} fill={p.secondary} />
    </Group>
  );
}

function AreaRug({ w, h, u, p, stroke, shadow }) {
  const fringe = u * 0.045;
  const borderW = Math.max(1.2, u * 0.075);
  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.025} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w / 2 + fringe} y={-h / 2 + u * 0.055} width={w - fringe * 2} height={h - u * 0.11} cornerRadius={u * 0.015} fill={p.secondary} opacity={0.72} />
      <Rect x={-w / 2 + fringe + borderW} y={-h / 2 + u * 0.055 + borderW} width={w - (fringe + borderW) * 2} height={h - u * 0.11 - borderW * 2} cornerRadius={u * 0.01} fill={p.primary} opacity={0.8} stroke={fade(p.dark, 0.42)} strokeWidth={stroke * 0.75} />
      <Line points={[0, -h / 2 + u * 0.055 + borderW, 0, h / 2 - u * 0.055 - borderW]} stroke={fade(PAPER, 0.38)} strokeWidth={stroke * 0.75} dash={[u * 0.08, u * 0.08]} />
      {[0.34, 0.66].map((ratio) => (
        <Line key={ratio} points={[-w / 2 + fringe + borderW, -h / 2 + h * ratio, w / 2 - fringe - borderW, -h / 2 + h * ratio]} stroke={fade(PAPER, 0.32)} strokeWidth={stroke * 0.75} dash={[u * 0.09, u * 0.09]} />
      ))}
      <Line points={[0, -h * 0.22, w * 0.2, 0, 0, h * 0.22, -w * 0.2, 0]} closed fill={p.secondary} opacity={0.78} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.75} />
      <Line points={[0, -h * 0.11, w * 0.1, 0, 0, h * 0.11, -w * 0.1, 0]} closed fill={p.primary} opacity={0.85} />
      {[-0.36, 0.36].map((ratio) => (
        <Line key={ratio} points={[0, h * ratio, 0, h * (ratio + 0.07)]} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.8} />
      ))}
      {[-1, 1].map((direction) =>
        Array.from({ length: 7 }).map((_, index) => {
          const y = -h / 2 + u * 0.08 + (index * (h - u * 0.16)) / 6;
          return (
            <Line
              key={`${direction}-${index}`}
              points={[direction * (w / 2 - fringe + u * 0.006), y, (direction * w) / 2 - direction * 1, y + u * 0.02 * direction]}
              stroke={fade(p.dark, 0.5)}
              strokeWidth={stroke * 0.7}
            />
          );
        }),
      )}
    </Group>
  );
}

function RoundRug({ w, h, u, p, stroke, shadow }) {
  const rx = w / 2;
  const ry = h / 2;
  const ribs = ribLines(rx * 0.92, ry * 0.92, 16, 0.16, 0.98);
  return (
    <Group>
      <Ellipse radiusX={rx} radiusY={ry} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Ellipse radiusX={rx * 0.88} radiusY={ry * 0.88} fill={p.secondary} opacity={0.68} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.8} />
      <Ellipse radiusX={rx * 0.74} radiusY={ry * 0.74} fill={p.primary} opacity={0.72} stroke={fade(PAPER, 0.4)} strokeWidth={stroke * 0.75} dash={[u * 0.06, u * 0.06]} />
      <Ellipse radiusX={rx * 0.5} radiusY={ry * 0.5} fill={p.secondary} opacity={0.64} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.7} />
      {ribs.map((points, index) => (
        <Line key={index} points={points} stroke={fade(index % 2 === 0 ? p.dark : PAPER, 0.3)} strokeWidth={stroke * 0.65} />
      ))}
      <Circle radius={Math.min(rx, ry) * 0.16} fill={p.primary} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.8} />
      <Circle radius={Math.min(rx, ry) * 0.06} fill={p.secondary} opacity={0.9} />
    </Group>
  );
}

function IndoorPlant({ w, h, u, p, stroke, shadow }) {
  const potR = Math.min(w, h) * 0.24;
  const leafCount = 7;
  const leaves = Array.from({ length: leafCount }).map((_, index) => {
    const angle = (index * 360) / leafCount + 12;
    const radians = (angle * Math.PI) / 180;
    const dist = Math.min(w, h) * 0.28;
    return {
      x: Math.cos(radians) * dist,
      y: Math.sin(radians) * dist,
      angle,
      rx: Math.min(w, h) * 0.2,
      ry: Math.min(w, h) * 0.1,
    };
  });
  return (
    <Group>
      {leaves.map((leaf, index) => (
        <Ellipse
          key={index}
          x={leaf.x}
          y={leaf.y}
          radiusX={leaf.rx}
          radiusY={leaf.ry}
          rotation={leaf.angle}
          fill={index % 2 === 0 ? p.primary : p.secondary}
          opacity={index % 2 === 0 ? 0.92 : 0.85}
          stroke={fade(p.dark, 0.5)}
          strokeWidth={stroke * 0.8}
        />
      ))}
      <Circle radius={potR} fill={p.dark} opacity={0.55} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Circle radius={potR * 0.76} fill={p.secondary} stroke={fade(OUTLINE, 0.55)} strokeWidth={stroke * 0.8} />
      <Line points={[-potR * 0.55, 0, potR * 0.55, 0]} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.65} />
      <Line points={[0, -potR * 0.55, 0, potR * 0.55]} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.65} />
    </Group>
  );
}

function FloorMirror({ w, h, u, p, stroke, shadow }) {
  const frameW = Math.min(w * 0.8, h * 2.6);
  const frameH = h * 0.9;
  const glassW = frameW - u * 0.1;
  const glassH = frameH - u * 0.1;
  return (
    <Group>
      <Line points={[-w * 0.26, frameH / 2 + h * 0.06, -w * 0.22, frameH / 2 - h * 0.02]} stroke={fade(p.dark, 0.85)} strokeWidth={stroke * 1.4} lineCap="round" />
      <Line points={[w * 0.26, frameH / 2 + h * 0.06, w * 0.22, frameH / 2 - h * 0.02]} stroke={fade(p.dark, 0.85)} strokeWidth={stroke * 1.4} lineCap="round" />
      <Rect x={-frameW / 2} y={-frameH / 2} width={frameW} height={frameH} cornerRadius={Math.min(u * 0.16, frameW * 0.28)} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-glassW / 2} y={-glassH / 2} width={glassW} height={glassH} cornerRadius={Math.min(u * 0.12, glassW * 0.25)} fill="#d7e0df" stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.85} />
      <Line points={[-glassW * 0.26, glassH * 0.22, glassW * 0.08, -glassH * 0.28]} stroke="rgba(255,255,255,0.7)" strokeWidth={stroke * 1.1} lineCap="round" />
      <Line points={[-glassW * 0.08, glassH * 0.28, glassW * 0.24, -glassH * 0.1]} stroke="rgba(255,255,255,0.45)" strokeWidth={stroke * 0.8} lineCap="round" />
      <Rect x={-frameW * 0.16} y={-frameH / 2 + u * 0.03} width={frameW * 0.32} height={u * 0.035} cornerRadius={u * 0.017} fill={fade(p.dark, 0.45)} />
    </Group>
  );
}

const RENDERERS = {
  sofa: Sofa,
  loveseat: Loveseat,
  "sectional-sofa": SectionalSofa,
  armchair: Armchair,
  recliner: Recliner,
  "coffee-table": CoffeeTable,
  "media-console": MediaConsole,
  ottoman: Ottoman,
  bed: Bed,
  "king-bed": KingBed,
  "single-bed": SingleBed,
  wardrobe: Wardrobe,
  "tall-wardrobe": TallWardrobe,
  nightstand: Nightstand,
  dresser: Dresser,
  "kitchen-cabinet": KitchenCabinet,
  "kitchen-island": KitchenIsland,
  "pantry-cabinet": PantryCabinet,
  refrigerator: Refrigerator,
  "kitchen-sink": KitchenSink,
  dishwasher: Dishwasher,
  "range-cooker": RangeCooker,
  "dining-table": DiningTable,
  "round-dining-table": RoundDiningTable,
  "dining-chair": DiningChair,
  "dining-bench": DiningBench,
  "bar-stool": BarStool,
  sideboard: Sideboard,
  desk: Desk,
  "l-shaped-desk": LShapedDesk,
  "office-chair": OfficeChair,
  "filing-cabinet": FilingCabinet,
  bathtub: Bathtub,
  shower: Shower,
  "bathroom-vanity": BathroomVanity,
  toilet: Toilet,
  "pedestal-sink": PedestalSink,
  "towel-radiator": TowelRadiator,
  "washing-machine": WashingMachine,
  bookshelf: Bookshelf,
  "storage-cabinet": StorageCabinet,
  "hall-bench": HallBench,
  "shoe-cabinet": ShoeCabinet,
  "chest-of-drawers": ChestOfDrawers,
  "floor-lamp": FloorLamp,
  "table-lamp": TableLamp,
  "pendant-light": PendantLight,
  "area-rug": AreaRug,
  "round-rug": RoundRug,
  "indoor-plant": IndoorPlant,
  "floor-mirror": FloorMirror,
};

export default function FurnitureShape({ type, width, height, finish = "linen", item = null }) {
  if (width <= 0 || height <= 0) return null;
  const entry = item ?? getFurniture(type);
  const Renderer = RENDERERS[type];

  const u = Math.min(width, height);
  const stroke = Math.max(1, u * 0.018);
  const shadow = {
    shadowColor: "#24211d",
    shadowOpacity: 0.16,
    shadowBlur: Math.max(3, Math.min(14, u * 0.16)),
    shadowOffsetY: Math.max(1.5, u * 0.04),
  };

  if (Renderer) {
    return (
      <Renderer
        w={width}
        h={height}
        u={u}
        p={paletteFor(finish)}
        stroke={stroke}
        shadow={shadow}
      />
    );
  }

  if (entry?.family) {
    return (
      <ExpandedFurnitureShape
        item={entry}
        w={width}
        h={height}
        u={u}
        p={paletteFor(finish)}
        stroke={stroke}
        shadow={shadow}
      />
    );
  }

  return null;
}
