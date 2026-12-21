import { memo } from "react";
import { Box, Sph } from "./primitives";
import { getFurniture } from "../editor/furnitureCatalog";
import { WALL_THICKNESS } from "./constants";
import { getOpeningVertical } from "./openingLayout";
import {
  GLASS,
  GLASS_OPTS,
  HARDWARE,
  METAL_OPTS,
  paletteFor,
} from "./models/palette";

const FRAME_T = 0.07;
const FRAME_D = WALL_THICKNESS + 0.05;
const FRAME_OPTS = { roughness: 0.58, metalness: 0.04 };
const DOOR_OPTS = { roughness: 0.62, metalness: 0.02 };
const THRESHOLD_OPTS = { roughness: 0.72 };
const SELECT_COLOR = "#b05f3c";
const SELECT_OPTS = {
  roughness: 0.6,
  metalness: 0,
  emissive: "#b05f3c",
  emissiveIntensity: 0.5,
};

function Frame({ width, bottom, top, p, bottomRail = false }) {
  const height = top - bottom;
  return (
    <group>
      {[-1, 1].map((side) => (
        <Box
          key={side}
          s={[FRAME_T, height, FRAME_D]}
          p={[side * (width / 2), (bottom + top) / 2, 0]}
          c={p.primary}
          o={FRAME_OPTS}
        />
      ))}
      <Box
        s={[width + FRAME_T, FRAME_T, FRAME_D]}
        p={[0, top, 0]}
        c={p.primary}
        o={FRAME_OPTS}
      />
      {bottomRail && (
        <Box
          s={[width + FRAME_T, FRAME_T, FRAME_D]}
          p={[0, bottom, 0]}
          c={p.primary}
          o={FRAME_OPTS}
        />
      )}
    </group>
  );
}

function DoorHandle({ x, y }) {
  return (
    <>
      <Sph s={[0.085, 0.085, 0.085]} p={[x, y, 0.05]} c={HARDWARE} o={METAL_OPTS} />
      <Sph s={[0.085, 0.085, 0.085]} p={[x, y, -0.05]} c={HARDWARE} o={METAL_OPTS} />
    </>
  );
}

function DoorLeaf({ leafW, leafH, p, glazed = false, strong = false }) {
  const baseY = 0.018;
  const centerY = baseY + leafH / 2;
  if (glazed) {
    const barW = Math.max(0.05, leafW - 0.18);
    return (
      <group>
        {[-1, 1].map((side) => (
          <Box
            key={`stile:${side}`}
            s={[0.09, leafH, 0.05]}
            p={[side > 0 ? leafW - 0.045 : 0.045, centerY, 0]}
            c={p.primary}
            o={DOOR_OPTS}
          />
        ))}
        {[-1, 1].map((side) => (
          <Box
            key={`rail:${side}`}
            s={[barW, 0.14, 0.05]}
            p={[leafW / 2, side > 0 ? baseY + leafH - 0.07 : baseY + 0.07, 0]}
            c={p.primary}
            o={DOOR_OPTS}
          />
        ))}
        <Box
          s={[barW, 0.045, 0.045]}
          p={[leafW / 2, centerY, 0]}
          c={p.primary}
          o={DOOR_OPTS}
        />
        <Box
          s={[barW, Math.max(0.05, leafH - 0.28), 0.018]}
          p={[leafW / 2, centerY, 0]}
          c={GLASS}
          o={GLASS_OPTS}
          cast={false}
          receive={false}
          userData={{ role: "glass" }}
        />
        <DoorHandle x={leafW - 0.09} y={Math.min(1.02, baseY + leafH * 0.5)} />
      </group>
    );
  }

  const panelW = Math.max(0.08, leafW - 0.24);
  const upperH = Math.max(0.12, leafH * 0.36);
  const lowerH = Math.max(0.1, leafH * 0.24);
  return (
    <group>
      <Box
        s={[leafW, leafH, 0.048]}
        p={[leafW / 2, centerY, 0]}
        c={p.primary}
        o={DOOR_OPTS}
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box
            s={[panelW, upperH, 0.012]}
            p={[leafW / 2, centerY + leafH * 0.16, side * 0.027]}
            c={p.secondary}
            o={{ roughness: 0.68 }}
            cast={false}
          />
          <Box
            s={[panelW, lowerH, 0.012]}
            p={[leafW / 2, centerY - leafH * 0.24, side * 0.027]}
            c={p.secondary}
            o={{ roughness: 0.68 }}
            cast={false}
          />
        </group>
      ))}
      {strong && (
        <>
          <Box
            s={[panelW + 0.06, 0.16, 0.012]}
            p={[leafW / 2, baseY + 0.14, 0.03]}
            c={p.dark}
            o={{ roughness: 0.5, metalness: 0.2 }}
            cast={false}
          />
          <Box
            s={[panelW + 0.06, 0.16, 0.012]}
            p={[leafW / 2, baseY + 0.14, -0.03]}
            c={p.dark}
            o={{ roughness: 0.5, metalness: 0.2 }}
            cast={false}
          />
        </>
      )}
      <DoorHandle x={leafW - 0.095} y={Math.min(1.02, baseY + leafH * 0.5)} />
    </group>
  );
}

function SwingLeaf({ hingeX, angle, hinge, ...leafProps }) {
  return (
    <group
      position={[hingeX, 0, 0]}
      rotation={[0, angle, 0]}
      userData={{ role: "door-leaf", hinge, swingAngle: angle }}
    >
      <DoorLeaf {...leafProps} />
    </group>
  );
}

function DoorThreshold({ width, p }) {
  return (
    <Box
      s={[width + 0.02, 0.022, WALL_THICKNESS + 0.02]}
      p={[0, 0.011, 0]}
      c={p.secondary}
      o={THRESHOLD_OPTS}
      cast={false}
    />
  );
}

function DoorElement({ item, width, opening, p }) {
  const innerW = Math.max(0.1, width - FRAME_T);
  const leafH = Math.max(0.2, opening.top - FRAME_T / 2 - 0.02);
  const swingIn = item.properties?.swing !== "out";
  const hingeEnd = item.properties?.hinge === "end";
  const openAngle = 1.14;

  if (item.type === "door-sliding") {
    const panelW = innerW * 0.52;
    const panelH = leafH;
    const panelY = 0.018 + panelH / 2;
    const xFront = -innerW / 2 + panelW / 2 - 0.01;
    const xBack = -innerW / 2 + panelW / 2 - 0.075;
    const insetW = Math.max(0.03, panelW - 0.16);
    const insetH = Math.max(0.05, panelH - 0.3);
    return (
      <group>
        <DoorThreshold width={width} p={p} />
        <Frame width={width} bottom={0} top={opening.top} p={p} />
        <Box
          s={[width, 0.045, 0.09]}
          p={[0, opening.top - FRAME_T / 2 - 0.025, 0]}
          c={p.dark}
          o={{ roughness: 0.4, metalness: 0.35 }}
        />
        {[xFront, xBack].map((x, index) => (
          <group
            key={index}
            position={[x, panelY, index === 0 ? 0.034 : -0.034]}
            userData={{ role: "sliding-panel", panel: index }}
          >
            <Box s={[panelW, panelH, 0.035]} c={p.primary} o={DOOR_OPTS} />
            {[-1, 1].map((side) => (
              <Box
                key={side}
                s={[insetW, insetH, 0.012]}
                p={[0, 0, side * 0.022]}
                c={p.secondary}
                o={{ roughness: 0.68 }}
                cast={false}
              />
            ))}
            {[-1, 1].map((side) => (
              <Box
                key={`handle:${side}`}
                s={[0.026, 0.24, 0.03]}
                p={[panelW * 0.34, 0, side * 0.042]}
                c={HARDWARE}
                o={METAL_OPTS}
              />
            ))}
          </group>
        ))}
      </group>
    );
  }

  if (item.type === "door-double" || item.type === "door-french") {
    const leafW = Math.max(0.08, (innerW - 0.035) / 2);
    const glazed = item.type === "door-french";
    return (
      <group>
        <DoorThreshold width={width} p={p} />
        <Frame width={width} bottom={0} top={opening.top} p={p} />
        <SwingLeaf
          hingeX={-innerW / 2 + 0.008}
          angle={swingIn ? -openAngle : openAngle}
          hinge="start"
          leafW={leafW}
          leafH={leafH}
          p={p}
          glazed={glazed}
        />
        <SwingLeaf
          hingeX={innerW / 2 - 0.008}
          angle={swingIn ? Math.PI + openAngle : Math.PI - openAngle}
          hinge="end"
          leafW={leafW}
          leafH={leafH}
          p={p}
          glazed={glazed}
        />
      </group>
    );
  }

  const leafW = Math.max(0.1, innerW - 0.025);
  const hingeX = hingeEnd ? innerW / 2 - 0.008 : -innerW / 2 + 0.008;
  let angle;
  if (hingeEnd) angle = swingIn ? Math.PI + openAngle : Math.PI - openAngle;
  else angle = swingIn ? -openAngle : openAngle;

  return (
    <group>
      <DoorThreshold width={width} p={p} />
      <Frame width={width} bottom={0} top={opening.top} p={p} />
      <SwingLeaf
        hingeX={hingeX}
        angle={angle}
        hinge={hingeEnd ? "end" : "start"}
        leafW={leafW}
        leafH={leafH}
        p={p}
        strong={item.type === "door-entrance"}
      />
    </group>
  );
}

function Sash({ x, y, w, h, z, p }) {
  const bar = 0.05;
  return (
    <group position={[x, y, z]} userData={{ role: "window-sash" }}>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box
            s={[w, bar, 0.04]}
            p={[0, side * (h / 2 - bar / 2), 0]}
            c={p.primary}
            o={FRAME_OPTS}
          />
          <Box
            s={[bar, Math.max(0.04, h - bar * 2), 0.04]}
            p={[side * (w / 2 - bar / 2), 0, 0]}
            c={p.primary}
            o={FRAME_OPTS}
          />
        </group>
      ))}
      <Box
        s={[Math.max(0.04, w - bar * 2), Math.max(0.04, h - bar * 2), 0.014]}
        c={GLASS}
        o={GLASS_OPTS}
        cast={false}
        receive={false}
        userData={{ role: "glass" }}
      />
    </group>
  );
}

function WindowElement({ item, width, opening, p }) {
  const sill = opening.sill;
  const top = opening.top;
  const glassW = Math.max(0.1, width - FRAME_T - 0.02);
  const glassH = Math.max(0.1, top - sill - FRAME_T - 0.02);
  const cy = (sill + top) / 2;
  const isSliding = item.type === "window-sliding";

  let mullionRatios = [0];
  let mullionW = 0.04;
  if (item.type === "window-large") mullionRatios = [-0.25, 0, 0.25];
  if (item.type === "window-double") mullionW = 0.075;

  return (
    <group>
      <Frame width={width} bottom={sill} top={top} p={p} bottomRail />
      <Box
        s={[width + 0.14, 0.04, FRAME_D + 0.09]}
        p={[0, sill - FRAME_T / 2 - 0.014, 0]}
        c={p.primary}
        o={FRAME_OPTS}
      />
      {isSliding ? (
        <>
          <Sash
            x={-glassW * 0.23}
            y={cy}
            w={glassW * 0.54}
            h={glassH}
            z={-0.036}
            p={p}
          />
          <Sash
            x={glassW * 0.23}
            y={cy}
            w={glassW * 0.54}
            h={glassH}
            z={0.036}
            p={p}
          />
          <Box
            s={[0.03, 0.12, 0.045]}
            p={[glassW * 0.02, cy, 0.082]}
            c={HARDWARE}
            o={METAL_OPTS}
          />
        </>
      ) : (
        <>
          <Box
            s={[glassW, glassH, 0.016]}
            p={[0, cy, 0]}
            c={GLASS}
            o={GLASS_OPTS}
            cast={false}
            receive={false}
            userData={{ role: "glass" }}
          />
          {mullionRatios.map((ratio) => (
            <Box
              key={ratio}
              s={[mullionW, glassH, 0.06]}
              p={[glassW * ratio, cy, 0]}
              c={p.primary}
              o={FRAME_OPTS}
              userData={{ role: "window-mullion" }}
            />
          ))}
          <Box
            s={[0.034, 0.085, 0.04]}
            p={[0, cy, FRAME_D / 2 + 0.02]}
            c={HARDWARE}
            o={METAL_OPTS}
          />
        </>
      )}
    </group>
  );
}

function ArchSelectionFrame({ width, bottom, top }) {
  const t = 0.03;
  const pad = 0.06;
  const w = width + pad * 2;
  const h = top - bottom + pad * 2;
  const cy = (bottom + top) / 2;
  const halfD = WALL_THICKNESS / 2 + 0.034;
  return (
    <group userData={{ role: "selection-frame" }}>
      {[-1, 1].map((side) => (
        <group key={side} position={[0, cy, side * halfD]}>
          <Box
            s={[w + t, t, 0.016]}
            p={[0, h / 2, 0]}
            c={SELECT_COLOR}
            o={SELECT_OPTS}
            cast={false}
            receive={false}
          />
          <Box
            s={[w + t, t, 0.016]}
            p={[0, -h / 2, 0]}
            c={SELECT_COLOR}
            o={SELECT_OPTS}
            cast={false}
            receive={false}
          />
          <Box
            s={[t, h + t, 0.016]}
            p={[-w / 2, 0, 0]}
            c={SELECT_COLOR}
            o={SELECT_OPTS}
            cast={false}
            receive={false}
          />
          <Box
            s={[t, h + t, 0.016]}
            p={[w / 2, 0, 0]}
            c={SELECT_COLOR}
            o={SELECT_OPTS}
            cast={false}
            receive={false}
          />
        </group>
      ))}
    </group>
  );
}

// Rendered inside its wall's local group, centred in the wall thickness: local
// +x runs along the wall clockwise and local +z points into the room.
export const ArchitectureElement3D = memo(function ArchitectureElement3D({
  item,
  offset,
  width,
  selected,
  onSelect,
}) {
  const catalogItem = getFurniture(item.type);
  const opening = getOpeningVertical(item);
  if (!catalogItem || !opening) return null;

  const finishId = item.properties?.finish ?? catalogItem.defaultFinish;
  const p = paletteFor(finishId);
  const handleClick = (event) => {
    if (event.delta > 4) return;
    event.stopPropagation();
    onSelect?.(item.id);
  };

  return (
    <group
      name={`architecture-${item.id}`}
      position={[offset, 0, -WALL_THICKNESS / 2]}
      onClick={handleClick}
      userData={{
        role: "architecture",
        id: item.id,
        type: item.type,
        elementType: opening.type,
        wall: item.wall,
        offsetM: offset,
        widthM: width,
        finish: finishId,
        glazed: catalogItem.glazed === true,
        swing: item.properties?.swing ?? null,
        hinge: item.properties?.hinge ?? null,
        selected: Boolean(selected),
        opening: {
          sill: opening.sill,
          top: opening.top,
        },
      }}
    >
      {opening.type === "door" ? (
        <DoorElement item={item} width={width} opening={opening} p={p} />
      ) : (
        <WindowElement item={item} width={width} opening={opening} p={p} />
      )}
      {selected && (
        <ArchSelectionFrame
          width={width}
          bottom={opening.sill}
          top={opening.top}
        />
      )}
    </group>
  );
});
