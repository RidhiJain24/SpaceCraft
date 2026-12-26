import { Box, Cone, Cyl, Frustum, Sph } from "../primitives";
import { ROOM_HEIGHT } from "../constants";
import {
  BLACK,
  BULB,
  DARK_METAL_OPTS,
  EMISSIVE_BULB,
  FABRIC_OPTS,
  GLASS,
  GLASS_OPTS,
  HARDWARE,
  LEAF_A,
  LEAF_B,
  LEAF_C,
  LINEN,
  MIRROR_OPTS,
  SOIL,
  STEEL,
  WOOD_DARK,
  WOOD_LIGHT,
  WOOD_MID,
  paletteFor,
} from "./palette";
import {
  BRASS_OPTS,
  COUNTER_OPTS,
  MATTE_OPTS,
  STEEL_OPTS,
  SurfaceStack,
  Vessel,
  WOOD_OPTS,
} from "./expandedCommon";

const LAMP_SHADE_OPTS = { roughness: 0.88, metalness: 0, opacity: 0.96, transparent: true };
const GLOW_OPTS = { roughness: 0.35, metalness: 0, emissive: "#ffcf8a", emissiveIntensity: 1.1 };

function Shade({ kind, W, D, H, color, p, y }) {
  const dia = Math.min(W, D);
  if (kind === "globe") {
    return (
      <group position={[0, y, 0]}>
        <Sph s={[W * 0.94, H, D * 0.94]} p={[0, 0, 0]} c={color ?? LINEN} o={LAMP_SHADE_OPTS} cast={false} />
        <Sph s={[W * 0.7, H * 0.72, D * 0.7]} p={[0, -H * 0.05, 0]} c={BULB} o={EMISSIVE_BULB} cast={false} />
        <Cyl s={[dia * 0.22, 0.045, dia * 0.22]} p={[0, H * 0.49, 0]} c={p.dark} o={BRASS_OPTS} />
      </group>
    );
  }
  if (kind === "drum") {
    return (
      <group position={[0, y, 0]}>
        <Cyl s={[dia * 0.94, H, dia * 0.94]} p={[0, 0, 0]} c={color ?? p.primary} o={LAMP_SHADE_OPTS} cast={false} />
        <Cyl s={[dia * 0.86, H * 0.9, dia * 0.86]} p={[0, 0, 0]} c={BULB} o={GLOW_OPTS} cast={false} />
        <Cyl s={[dia * 0.96, 0.022, dia * 0.96]} p={[0, H / 2, 0]} c={p.dark} o={MATTE_OPTS} cast={false} />
        <Cyl s={[dia * 0.96, 0.022, dia * 0.96]} p={[0, -H / 2, 0]} c={p.dark} o={MATTE_OPTS} cast={false} />
      </group>
    );
  }
  if (kind === "dome") {
    return (
      <group position={[0, y, 0]}>
        <Sph s={[dia, H * 0.82, dia]} p={[0, 0, 0]} c={color ?? p.primary} o={LAMP_SHADE_OPTS} cast={false} />
        <Cyl s={[dia * 0.88, 0.035, dia * 0.88]} p={[0, -H * 0.28, 0]} c={BULB} o={GLOW_OPTS} cast={false} />
        <Cyl s={[dia * 0.98, 0.022, dia * 0.98]} p={[0, -H * 0.39, 0]} c={p.dark} o={MATTE_OPTS} cast={false} />
      </group>
    );
  }
  if (kind === "linear") {
    return (
      <group position={[0, y, 0]}>
        <Box s={[W, 0.06, 0.09]} p={[0, 0, 0]} c={p.dark} o={DARK_METAL_OPTS} />
        <Box s={[W - 0.04, 0.022, 0.07]} p={[0, -0.038, 0]} c={BULB} o={EMISSIVE_BULB} cast={false} />
        {[-0.38, -0.12, 0.14, 0.38].map((ratio) => (
          <group key={ratio} position={[W * ratio, -0.075, 0]}>
            <Cyl s={[0.012, 0.06, 0.012]} p={[0, 0.025, 0]} c={p.dark} o={DARK_METAL_OPTS} />
            <Sph s={[0.085, 0.11, 0.085]} p={[0, -0.025, 0]} c={BULB} o={EMISSIVE_BULB} cast={false} />
          </group>
        ))}
      </group>
    );
  }
  if (kind === "task") {
    return (
      <group position={[0, y, 0]}>
        <Frustum s={[dia * 0.98, H, dia * 0.98]} p={[0, 0, 0]} r={[0, 0, 0]} c={color ?? p.primary} o={LAMP_SHADE_OPTS} cast={false} />
        <Cyl s={[dia * 0.74, 0.03, dia * 0.74]} p={[0, -H * 0.43, 0]} c={BULB} o={GLOW_OPTS} cast={false} />
        <Cyl s={[dia * 0.2, 0.045, dia * 0.2]} p={[0, H * 0.48, 0]} c={p.dark} o={DARK_METAL_OPTS} />
      </group>
    );
  }
  if (kind === "cone") {
    return (
      <group position={[0, y, 0]}>
        <Cone s={[dia * 0.98, H, dia * 0.98]} p={[0, 0, 0]} r={[Math.PI, 0, 0]} c={color ?? p.primary} o={LAMP_SHADE_OPTS} cast={false} />
        <Cyl s={[dia * 0.95, 0.018, dia * 0.95]} p={[0, -H / 2 + 0.01, 0]} c={p.dark} o={MATTE_OPTS} cast={false} />
        <Sph s={[Math.min(W, D) * 0.3, 0.12, Math.min(W, D) * 0.3]} p={[0, -H * 0.3, 0]} c={BULB} o={EMISSIVE_BULB} cast={false} />
      </group>
    );
  }
  // Empire shade (default)
  return (
    <group position={[0, y, 0]}>
      <Frustum s={[dia * 0.98, H, dia * 0.98]} p={[0, 0, 0]} c={color ?? p.primary} o={LAMP_SHADE_OPTS} cast={false} />
      <Cyl s={[dia * 0.82, 0.02, dia * 0.82]} p={[0, H / 2, 0]} c={p.dark} o={MATTE_OPTS} cast={false} />
      <Cyl s={[dia * 0.98, 0.02, dia * 0.98]} p={[0, -H / 2, 0]} c={p.dark} o={MATTE_OPTS} cast={false} />
      <Cyl s={[dia * 0.7, H * 0.68, dia * 0.7]} p={[0, 0, 0]} c={BULB} o={GLOW_OPTS} cast={false} />
    </group>
  );
}

export function ExpandedLighting3D({ W, D, H, finish, roomHeight = ROOM_HEIGHT, t = {} }) {
  const p = paletteFor(finish);
  const kind = t.kind ?? "floor";
  const shade = t.shade ?? "drum";
  const base = t.base ?? "round";
  const style = t.style ?? "classic";
  const arms = Math.max(1, Number(t.arms) || 1);
  const r = Math.min(W, D) / 2;

  if (kind === "table") {
    const shadeH = Math.max(0.16, H * 0.38);
    const shadeY = H - shadeH / 2;
    const bodyH = shadeY - shadeH / 2 - 0.02;
    return (
      <group>
        {style === "mushroom" ? (
          <>
            <Cyl s={[W * 0.64, 0.035, D * 0.64]} p={[0, 0.018, 0]} c={p.dark} o={COUNTER_OPTS} />
            <Cyl s={[0.05, bodyH - 0.03, 0.05]} p={[0, 0.03 + (bodyH - 0.03) / 2, 0]} c={p.dark} o={BRASS_OPTS} />
            <Shade kind="dome" W={W} D={D} H={shadeH * 1.2} color={p.primary} p={p} y={shadeY} />
          </>
        ) : (
          <>
            <Cyl s={[W * 0.62, 0.045, D * 0.62]} p={[0, 0.023, 0]} c={base === "marble" ? "#e6e1d8" : p.dark} o={COUNTER_OPTS} />
            {base === "ceramic" ? (
              <>
                <Sph s={[W * 0.46, bodyH * 0.82, D * 0.46]} p={[0, 0.045 + bodyH * 0.42, 0]} c={p.primary} o={COUNTER_OPTS} />
                <Cyl s={[W * 0.18, bodyH * 0.3, D * 0.18]} p={[0, 0.045 + bodyH * 0.88, 0]} c={p.primary} o={COUNTER_OPTS} />
                <Cyl s={[W * 0.24, 0.025, D * 0.24]} p={[0, 0.045 + bodyH * 0.52, 0]} c={p.secondary} o={COUNTER_OPTS} />
              </>
            ) : base === "tripod" ? (
              <>
                {[0, 120, 240].map((deg) => {
                  const rad = (deg * Math.PI) / 180;
                  return (
                    <Cyl
                      key={deg}
                      s={[0.026, bodyH + 0.06, 0.026]}
                      p={[Math.cos(rad) * W * 0.18, bodyH * 0.48, Math.sin(rad) * W * 0.18]}
                      r={[Math.sin(rad) * 0.22, 0, -Math.cos(rad) * 0.22]}
                      c={p.dark}
                      o={WOOD_OPTS}
                    />
                  );
                })}
                <Sph s={[W * 0.3, 0.09, D * 0.3]} p={[0, bodyH * 0.72, 0]} c={p.secondary} o={COUNTER_OPTS} />
              </>
            ) : (
              <>
                <Cyl s={[W * 0.12, bodyH * 0.25, D * 0.12]} p={[0, 0.045 + bodyH * 0.12, 0]} c={p.dark} o={COUNTER_OPTS} />
                <Sph s={[W * 0.32, bodyH * 0.5, D * 0.32]} p={[0, 0.045 + bodyH * 0.48, 0]} c={p.primary} o={COUNTER_OPTS} />
                <Cyl s={[0.022, bodyH * 0.3, 0.022]} p={[0, 0.045 + bodyH * 0.86, 0]} c={HARDWARE} o={BRASS_OPTS} />
              </>
            )}
            <Shade kind={shade} W={W} D={D} H={shadeH} color={p.primary} p={p} y={shadeY} />
          </>
        )}
      </group>
    );
  }

  if (kind === "pendant" || kind === "ceiling") {
    const mount = roomHeight || ROOM_HEIGHT;
    if (shade === "linear" || style === "linear") {
      const y = mount - 0.62;
      return (
        <group>
          <Cyl s={[0.11, 0.03, 0.11]} p={[-W * 0.3, mount - 0.015, 0]} c={p.dark} o={DARK_METAL_OPTS} />
          <Cyl s={[0.11, 0.03, 0.11]} p={[W * 0.3, mount - 0.015, 0]} c={p.dark} o={DARK_METAL_OPTS} />
          <Cyl s={[0.014, mount - y - 0.05, 0.014]} p={[-W * 0.3, y + 0.02 + (mount - y - 0.05) / 2, 0]} c={BLACK} o={DARK_METAL_OPTS} />
          <Cyl s={[0.014, mount - y - 0.05, 0.014]} p={[W * 0.3, y + 0.02 + (mount - y - 0.05) / 2, 0]} c={BLACK} o={DARK_METAL_OPTS} />
          <Box s={[W * 0.9, 0.035, 0.035]} p={[0, y + 0.06, 0]} c={p.dark} o={DARK_METAL_OPTS} />
          <Shade kind="linear" W={W * 0.86} D={D} H={0.12} color={p.primary} p={p} y={y} />
        </group>
      );
    }
    if (shade === "candelabra" || style === "tiered") {
      const topTier = mount - 0.72;
      const lowTier = mount - 1.02;
      return (
        <group>
          <Cyl s={[0.16, 0.035, 0.16]} p={[0, mount - 0.018, 0]} c={p.dark} o={BRASS_OPTS} />
          <Cyl s={[0.02, 0.28, 0.02]} p={[0, mount - 0.16, 0]} c={HARDWARE} o={BRASS_OPTS} />
          <Cyl s={[0.075, 0.05, 0.075]} p={[0, mount - 0.31, 0]} c={p.dark} o={BRASS_OPTS} />
          <Cyl s={[0.02, 0.4, 0.02]} p={[0, mount - 0.52, 0]} c={HARDWARE} o={BRASS_OPTS} />
          <Cyl s={[W * 0.46, 0.028, W * 0.46]} p={[0, topTier, 0]} c={HARDWARE} o={BRASS_OPTS} />
          <Cyl s={[W * 0.86, 0.028, W * 0.86]} p={[0, lowTier, 0]} c={HARDWARE} o={BRASS_OPTS} />
          <Cyl s={[W * 0.74, 0.022, W * 0.74]} p={[0, lowTier + 0.02, 0]} c={p.dark} o={BRASS_OPTS} />
          {Array.from({ length: arms }, (_, i) => {
            const top = i % 2 === 0;
            const ring = top ? 4 : arms - 4;
            const idx = top ? i / 2 : Math.floor(i / 2);
            const rad = (idx / Math.max(1, ring)) * Math.PI * 2 + (top ? 0.4 : 0);
            const rr = top ? W * 0.42 : W * 0.8;
            const y = top ? topTier + 0.06 : lowTier + 0.06;
            return (
              <group key={i} position={[Math.sin(rad) * rr, y, Math.cos(rad) * rr]}>
                <Cyl s={[0.024, 0.08, 0.024]} p={[0, -0.02, 0]} c={HARDWARE} o={BRASS_OPTS} />
                <Cyl s={[0.055, 0.035, 0.055]} p={[0, 0.03, 0]} c={p.dark} o={BRASS_OPTS} />
                <Sph s={[0.07, 0.1, 0.07]} p={[0, 0.1, 0]} c={BULB} o={EMISSIVE_BULB} cast={false} />
                <Sph s={[0.035, 0.09, 0.035]} p={[0, -0.11, 0]} c="#f3e6c8" o={{ roughness: 0.1, metalness: 0.1, opacity: 0.72, transparent: true }} cast={false} />
              </group>
            );
          })}
        </group>
      );
    }
    if (shade === "globe" || style === "globe") {
      const drop = Math.min(1.2, Math.max(0.65, H - 0.55));
      const y = mount - drop;
      return (
        <group>
          <Cyl s={[0.1, 0.03, 0.1]} p={[0, mount - 0.015, 0]} c={p.dark} o={BRASS_OPTS} />
          <Cyl s={[0.014, drop - 0.14, 0.014]} p={[0, y + 0.07 + (drop - 0.14) / 2, 0]} c={BLACK} o={DARK_METAL_OPTS} />
          <Cyl s={[0.05, 0.09, 0.05]} p={[0, y + 0.18, 0]} c={p.dark} o={BRASS_OPTS} />
          <Shade kind="globe" W={W} D={D} H={Math.min(0.36, W)} color={p.primary} p={p} y={y} />
        </group>
      );
    }
    // Drum pendant / flush ceiling
    const flush = style === "flush" || kind === "ceiling";
    const shadeH = Math.min(0.24, H * 0.85);
    const drop = flush ? shadeH + 0.05 : Math.min(1.15, Math.max(0.6, H - 0.55));
    const y = mount - drop;
    return (
      <group>
        <Cyl s={[Math.min(W, D) * 0.72, 0.04, Math.min(W, D) * 0.72]} p={[0, mount - 0.02, 0]} c={p.dark} o={COUNTER_OPTS} />
        {!flush && (
          <>
            <Cyl s={[0.014, drop - shadeH, 0.014]} p={[0, mount - 0.04 - (drop - shadeH) / 2, 0]} c={BLACK} o={DARK_METAL_OPTS} />
            <Cyl s={[0.055, 0.07, 0.055]} p={[0, y + shadeH / 2 + 0.04, 0]} c={p.dark} o={DARK_METAL_OPTS} />
          </>
        )}
        <Shade kind={shade === "globe" ? "globe" : "drum"} W={W} D={D} H={shadeH} color={p.primary} p={p} y={y} />
      </group>
    );
  }

  if (kind === "sconce") {
    const mountY = 1.55;
    return (
      <group position={[0, mountY, 0]}>
        <Box s={[0.11, 0.18, 0.035]} p={[0, 0, -D * 0.28]} c={p.dark} o={BRASS_OPTS} />
        <Box s={[0.03, 0.03, D * 0.72]} p={[0, 0.02, 0]} c={HARDWARE} o={BRASS_OPTS} />
        <Sph s={[0.07, 0.07, 0.07]} p={[0, 0.02, D * 0.3]} c={HARDWARE} o={BRASS_OPTS} />
        <Cyl s={[0.035, 0.06, 0.035]} p={[0, 0.06, -D * 0.24]} c={p.dark} o={BRASS_OPTS} />
        <Shade kind={shade === "globe" ? "globe" : "cone"} W={W} D={Math.min(D * 1.5, 0.28)} H={Math.max(0.16, H * 0.62)} color={p.primary} p={p} y={0.05} />
      </group>
    );
  }

  // Floor lamps
  const shadeH = shade === "task" ? 0.17 : 0.3;
  const poleTop = H - shadeH * 0.8;
  if (style === "arc") {
    const baseX = -W * 0.28;
    const endX = W * 0.2;
    const midY = H - 0.1;
    return (
      <group>
        <Cyl s={[Math.min(W, D) * 0.46, 0.055, Math.min(W, D) * 0.46]} p={[baseX, 0.028, 0]} c="#e4dfd6" o={COUNTER_OPTS} />
        <Cyl s={[0.045, 0.06, 0.045]} p={[baseX, 0.085, 0]} c={p.dark} o={BRASS_OPTS} />
        <Cyl s={[0.028, midY - 0.07, 0.028]} p={[baseX, 0.07 + (midY - 0.07) / 2, 0]} r={[0, 0, -0.08]} c={HARDWARE} o={BRASS_OPTS} />
        <Cyl s={[0.026, W * 0.5, 0.026]} p={[(baseX + endX) / 2, midY + 0.03, 0]} r={[0, 0, Math.PI / 2 - 0.28]} c={HARDWARE} o={BRASS_OPTS} />
        <Cyl s={[0.024, 0.42, 0.024]} p={[endX + 0.04, midY - 0.02, 0]} r={[0, 0, 0.34]} c={HARDWARE} o={BRASS_OPTS} />
        <Cyl s={[0.02, 0.09, 0.02]} p={[endX + 0.08, midY - 0.22, 0]} c={HARDWARE} o={BRASS_OPTS} />
        <Shade kind={shade} W={W * 0.42} D={W * 0.42} H={shadeH * 0.8} color={p.primary} p={p} y={midY - 0.26 - shadeH * 0.4} />
      </group>
    );
  }
  if (style === "tripod" || base === "tripod") {
    return (
      <group>
        {[0, 120, 240].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const legLen = poleTop * 1.06;
          return (
            <group key={deg} rotation={[0, rad, 0]}>
              <Cyl
                s={[0.038, legLen, 0.038]}
                p={[0, legLen * 0.48, W * 0.18]}
                r={[-0.21, 0, 0]}
                c={p.dark}
                o={WOOD_OPTS}
              />
              <Cyl s={[0.026, 0.03, 0.026]} p={[0, 0.012, W * 0.32]} c={BLACK} o={DARK_METAL_OPTS} />
            </group>
          );
        })}
        <Cyl s={[W * 0.44, 0.09, W * 0.44]} p={[0, poleTop * 0.92, 0]} c={p.secondary} o={WOOD_OPTS} />
        <Cyl s={[0.04, 0.05, 0.04]} p={[0, poleTop + 0.01, 0]} c={p.dark} o={WOOD_OPTS} />
        <Shade kind={shade} W={W * 0.94} D={D * 0.94} H={shadeH} color={p.primary} p={p} y={H - shadeH / 2} />
      </group>
    );
  }
  if (style === "task" || shade === "task") {
    return (
      <group>
        <Cyl s={[W * 0.72, 0.045, D * 0.72]} p={[0, 0.022, 0]} c={BLACK} o={DARK_METAL_OPTS} />
        <Cyl s={[0.03, H - 0.45, 0.03]} p={[0, 0.045 + (H - 0.45) / 2, 0]} c={HARDWARE} o={BRASS_OPTS} />
        <Sph s={[0.06, 0.06, 0.06]} p={[0, H - 0.4, 0]} c={HARDWARE} o={BRASS_OPTS} />
        <Cyl s={[0.028, 0.42, 0.028]} p={[0.14, H - 0.38, 0]} r={[0, 0, -0.5]} c={HARDWARE} o={BRASS_OPTS} />
        <Cyl s={[0.024, 0.16, 0.024]} p={[0.28, H - 0.26, 0]} c={HARDWARE} o={BRASS_OPTS} />
        <group position={[0.3, H - 0.17, 0]} rotation={[0, 0, -0.5]}>
          <Shade kind="task" W={0.3} D={0.28} H={0.19} color={p.primary} p={p} y={0} />
        </group>
        <Cyl s={[0.32, 0.02, 0.32]} p={[0.32, H - 0.025, 0]} c={p.dark} o={MATTE_OPTS} />
      </group>
    );
  }
  // Classic floor lamp
  return (
    <group>
      <Cyl s={[W * 0.74, 0.055, D * 0.74]} p={[0, 0.028, 0]} c={p.dark} o={DARK_METAL_OPTS} />
      <Cyl s={[W * 0.52, 0.04, D * 0.52]} p={[0, 0.075, 0]} c={HARDWARE} o={BRASS_OPTS} />
      <Cyl s={[0.03, poleTop - 0.05, 0.03]} p={[0, 0.07 + (poleTop - 0.05) / 2, 0]} c={p.dark} o={BRASS_OPTS} />
      <Sph s={[0.075, 0.09, 0.075]} p={[0, poleTop * 0.58, 0]} c={p.primary} o={BRASS_OPTS} />
      <Cyl s={[0.045, 0.07, 0.045]} p={[0, poleTop, 0]} c={p.dark} o={BRASS_OPTS} />
      <Shade kind={shade} W={W} D={D} H={shadeH} color={p.primary} p={p} y={H - shadeH / 2} />
    </group>
  );
}

// ===========================================================================
// Rugs
// ===========================================================================
export function ExpandedRug3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const shape = t.shape ?? "rect";
  const pattern = t.pattern ?? "plain";
  const pile = t.pile ?? "woven";
  const fringe = Boolean(t.fringe);
  const thick = Math.max(0.012, Math.min(H, pile === "shag" ? 0.036 : pile === "flat" ? 0.014 : 0.02));
  const round = shape === "round";
  const flatOpts = { roughness: pile === "flat" ? 0.85 : 1, metalness: 0 };

  if (round) {
    const dia = Math.min(W, D);
    return (
      <group>
        <Cyl s={[dia, thick, dia]} p={[0, thick / 2, 0]} c={p.primary} o={flatOpts} cast={false} />
        {pattern === "braided" ? (
          <>
            {[0.86, 0.7, 0.54, 0.38, 0.22].map((ratio, i) => (
              <Cyl key={ratio} s={[dia * ratio, 0.005, dia * ratio]} p={[0, thick + 0.002, 0]} c={i % 2 ? p.secondary : p.dark} o={flatOpts} cast={false} />
            ))}
            {Array.from({ length: 14 }, (_, i) => {
              const rad = (i / 14) * Math.PI * 2;
              return (
                <Cyl
                  key={i}
                  s={[0.022, dia * 0.9, 0.022]}
                  p={[Math.cos(rad) * dia * 0.25, thick + 0.002, Math.sin(rad) * dia * 0.25]}
                  r={[0, -rad, Math.PI / 2]}
                  c={p.secondary}
                  o={flatOpts}
                  cast={false}
                />
              );
            })}
          </>
        ) : (
          <>
            <Cyl s={[dia * 0.82, 0.004, dia * 0.82]} p={[0, thick + 0.002, 0]} c={p.secondary} o={flatOpts} cast={false} />
            <Cyl s={[dia * 0.64, 0.004, dia * 0.64]} p={[0, thick + 0.004, 0]} c={p.primary} o={flatOpts} cast={false} />
            {pattern === "border" && (
              <Cyl s={[dia * 0.92, 0.003, dia * 0.92]} p={[0, thick + 0.005, 0]} c={p.dark} o={flatOpts} cast={false} />
            )}
          </>
        )}
        {pile === "shag" &&
          Array.from({ length: 20 }, (_, i) => {
            const rad = (i / 20) * Math.PI * 2;
            const rr = i % 2 ? dia * 0.28 : dia * 0.4;
            return (
              <Sph
                key={i}
                s={[0.08, 0.035, 0.08]}
                p={[Math.cos(rad) * rr, thick + 0.012, Math.sin(rad) * rr]}
                c={i % 2 ? p.primary : p.secondary}
                o={flatOpts}
                cast={false}
              />
            );
          })}
      </group>
    );
  }

  const runner = shape === "runner";
  const baseW = W;
  const baseD = D;
  return (
    <group>
      <Box s={[baseW, thick, baseD]} p={[0, thick / 2, 0]} c={p.primary} o={flatOpts} cast={false} />
      {/* Inner field */}
      <Box s={[baseW * 0.9, 0.004, baseD * 0.88]} p={[0, thick + 0.002, 0]} c={p.secondary} o={flatOpts} cast={false} />
      {pattern === "stripe" && (
        <>
          {Array.from({ length: runner ? 6 : 5 }, (_, i) => (
            <Box
              key={i}
              s={[baseW * 0.035, 0.004, baseD * 0.86]}
              p={[-baseW * 0.36 + (baseW * 0.72 * i) / (runner ? 5 : 4), thick + 0.004, 0]}
              c={i % 2 ? p.dark : p.primary}
              o={flatOpts}
              cast={false}
            />
          ))}
        </>
      )}
      {pattern === "kilim" && (
        <>
          {[-0.28, 0, 0.28].map((ratio) => (
            <group key={ratio} position={[baseW * ratio, thick + 0.004, 0]}>
              <Box s={[baseW * 0.11, 0.005, baseW * 0.11]} p={[0, 0, 0]} r={[0, Math.PI / 4, 0]} c={p.dark} o={flatOpts} cast={false} />
              <Box s={[baseW * 0.06, 0.006, baseW * 0.06]} p={[0, 0.001, 0]} r={[0, Math.PI / 4, 0]} c={p.primary} o={flatOpts} cast={false} />
            </group>
          ))}
          {[-1, 1].map((side) => (
            <Box key={side} s={[0.04, 0.004, baseD * 0.86]} p={[side * baseW * 0.44, thick + 0.003, 0]} c={p.dark} o={flatOpts} cast={false} />
          ))}
        </>
      )}
      {pattern === "border" && (
        <>
          {[-1, 1].map((side) => (
            <group key={side}>
              <Box s={[0.06, 0.004, baseD * 0.9]} p={[side * baseW * 0.43, thick + 0.004, 0]} c={p.dark} o={flatOpts} cast={false} />
              <Box s={[baseW * 0.86, 0.004, 0.06]} p={[0, thick + 0.004, side * baseD * 0.4]} c={p.dark} o={flatOpts} cast={false} />
            </group>
          ))}
        </>
      )}
      {pattern === "plain" && (
        <Box s={[baseW * 0.72, 0.004, baseD * 0.7]} p={[0, thick + 0.004, 0]} c={p.dark} o={{ ...flatOpts, opacity: 0.25, transparent: true }} cast={false} />
      )}
      {pile === "shag" &&
        Array.from({ length: 24 }, (_, i) => (
          <Sph
            key={i}
            s={[0.09, 0.035, 0.09]}
            p={[-baseW * 0.4 + (baseW * 0.8 * ((i * 7) % 24)) / 23, thick + 0.01, -baseD * 0.38 + (baseD * 0.76 * ((i * 11) % 24)) / 23]}
            c={i % 3 === 0 ? p.secondary : p.primary}
            o={flatOpts}
            cast={false}
          />
        ))}
      {pile === "jute" && (
        <>
          {Array.from({ length: 8 }, (_, i) => (
            <Box key={i} s={[baseW * 0.92, 0.005, 0.014]} p={[0, thick + 0.003, -baseD * 0.44 + (baseD * 0.88 * i) / 7]} c={p.dark} o={{ ...flatOpts, opacity: 0.35 }} cast={false} />
          ))}
        </>
      )}
      {fringe && (
        <>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * (baseW / 2 + 0.045), thick / 2, 0]}>
              {Array.from({ length: runner ? 18 : 20 }, (_, i) => (
                <Cyl
                  key={i}
                  s={[0.008, 0.09, 0.008]}
                  p={[0, 0, -baseD * 0.45 + (baseD * 0.9 * i) / (runner ? 17 : 19)]}
                  r={[0, 0, Math.PI / 2]}
                  c={LINEN}
                  o={MATTE_OPTS}
                  cast={false}
                />
              ))}
            </group>
          ))}
        </>
      )}
    </group>
  );
}

// ===========================================================================
// Decorative pieces: plants, mirrors, fireplace
// ===========================================================================
function FinialPot({ kind, finish, potH, potD }) {
  const p = paletteFor(finish);
  if (kind === "basket") {
    return (
      <group>
        <Frustum s={[potD, potH, potD]} p={[0, potH / 2, 0]} r={[Math.PI, 0, 0]} c="#b3956d" o={MATTE_OPTS} />
        {[0.18, 0.36, 0.54, 0.72].map((ratio) => (
          <Cyl key={ratio} s={[potD * (0.86 + ratio * 0.12), 0.025, potD * (0.86 + ratio * 0.12)]} p={[0, potH * ratio, 0]} c="#8c6f4e" o={MATTE_OPTS} />
        ))}
        <Cyl s={[potD * 1.02, 0.045, potD * 1.02]} p={[0, potH - 0.02, 0]} c="#9d7f5a" o={MATTE_OPTS} />
      </group>
    );
  }
  if (kind === "stone") {
    return (
      <group>
        <Cyl s={[potD, potH, potD]} p={[0, potH / 2, 0]} c="#c9c2b6" o={COUNTER_OPTS} />
        <Cyl s={[potD * 0.92, 0.035, potD * 0.92]} p={[0, potH + 0.005, 0]} c="#8f897f" o={COUNTER_OPTS} />
        <Cyl s={[potD * 0.82, 0.02, potD * 0.82]} p={[0, potH + 0.018, 0]} c={SOIL} o={MATTE_OPTS} />
      </group>
    );
  }
  // Ceramic / coloured glazed pot
  return (
    <group>
      <Frustum s={[potD, potH, potD]} p={[0, potH / 2, 0]} r={[Math.PI, 0, 0]} c={p.primary} o={COUNTER_OPTS} />
      <Sph s={[potD * 0.98, potH * 0.55, potD * 0.98]} p={[0, potH * 0.46, 0]} c={p.primary} o={COUNTER_OPTS} />
      <Cyl s={[potD * 0.86, 0.04, potD * 0.86]} p={[0, potH - 0.015, 0]} c={p.secondary} o={COUNTER_OPTS} />
      <Cyl s={[potD * 0.76, 0.02, potD * 0.76]} p={[0, potH + 0.002, 0]} c={SOIL} o={MATTE_OPTS} />
    </group>
  );
}

function LeafSpray({ count, spread, yStart, yEnd, seed = 1, leafSize = 0.16, colorSet = [LEAF_A, LEAF_B, LEAF_C] }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const a = (i * 137.5 * Math.PI) / 180;
        const t = count <= 1 ? 1 : i / (count - 1);
        const y = yStart + (yEnd - yStart) * t;
        const rr = spread * (0.35 + t * 0.65) * (0.65 + ((i + seed) % 3) * 0.15);
        const lx = Math.cos(a) * rr;
        const lz = Math.sin(a) * rr;
        const len = leafSize * (0.7 + ((i + seed) % 4) * 0.12);
        return (
          <group key={i} position={[lx, y, lz]} rotation={[Math.sin(a) * 0.5, -a, 0.55 + Math.cos(a) * 0.35]}>
            <Sph
              s={[len * 0.5, len * 0.12, len]}
              p={[0, 0, len * 0.42]}
              c={colorSet[i % colorSet.length]}
              o={{ roughness: 0.9 }}
            />
            <Cyl s={[0.012, len * 0.9, 0.012]} p={[0, 0, len * 0.38]} r={[Math.PI / 2, 0, 0]} c="#5a6544" o={MATTE_OPTS} />
          </group>
        );
      })}
    </>
  );
}

export function ExpandedDecor3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const kind = t.kind;

  if (t.flame || (t.style === "wall" && t.mantel !== undefined)) {
    // Electric media fireplace
    const cabH = H * 0.78;
    const insetW = W * 0.58;
    const insetH = H * 0.34;
    return (
      <group>
        <Box s={[W, cabH, D]} p={[0, cabH / 2, 0]} c={p.dark} o={WOOD_OPTS} />
        <Box s={[W - 0.04, cabH - 0.06, 0.025]} p={[0, cabH / 2, D / 2 + 0.012]} c={p.primary} o={WOOD_OPTS} />
        {Array.from({ length: 12 }, (_, i) => (
          <Box
            key={i}
            s={[0.026, cabH - 0.1, 0.02]}
            p={[-W * 0.43 + (W * 0.86 * i) / 11, cabH / 2, D / 2 + 0.03]}
            c={i % 2 ? p.primary : p.secondary}
            o={WOOD_OPTS}
          />
        ))}
        {/* Firebox */}
        <Box s={[insetW, insetH, 0.04]} p={[0, cabH * 0.54, D / 2 + 0.032]} c="#151413" o={{ roughness: 0.2, metalness: 0.35 }} />
        <Box s={[insetW - 0.04, insetH - 0.04, 0.02]} p={[0, cabH * 0.54, D / 2 + 0.055]} c="#241c16" o={MATTE_OPTS} />
        {Array.from({ length: 7 }, (_, i) => (
          <Cone
            key={i}
            s={[0.09 + (i % 3) * 0.025, 0.1 + (i % 4) * 0.035, 0.05]}
            p={[-insetW * 0.36 + (insetW * 0.72 * i) / 6, cabH * 0.5 + 0.025, D / 2 + 0.064]}
            c={i % 2 ? "#ffb259" : "#ff913d"}
            o={{ roughness: 0.4, metalness: 0, emissive: "#ff913d", emissiveIntensity: 1.25 }}
            cast={false}
          />
        ))}
        <Box s={[insetW - 0.07, 0.03, 0.035]} p={[0, cabH * 0.585, D / 2 + 0.068]} c="#3f2a1a" o={MATTE_OPTS} />
        {Array.from({ length: 5 }, (_, i) => (
          <Sph key={i} s={[0.085, 0.035, 0.045]} p={[-insetW * 0.32 + (insetW * 0.64 * i) / 4, cabH * 0.5, D / 2 + 0.075]} c="#2e2118" o={MATTE_OPTS} />
        ))}
        <Box s={[insetW + 0.02, 0.018, 0.05]} p={[0, cabH * 0.54 + insetH / 2, D / 2 + 0.04]} c={HARDWARE} o={BRASS_OPTS} />
        <Box s={[insetW + 0.02, 0.018, 0.05]} p={[0, cabH * 0.54 - insetH / 2, D / 2 + 0.04]} c={HARDWARE} o={BRASS_OPTS} />
        {/* Floating mantel shelf */}
        <Box s={[W + 0.08, 0.07, D + 0.07]} p={[0, cabH + 0.035, 0.015]} c={p.dark} o={WOOD_OPTS} />
        <Box s={[W + 0.04, 0.025, D + 0.03]} p={[0, cabH + 0.082, 0.01]} c={p.primary} o={WOOD_OPTS} />
        {[-1, 1].map((sx) =>
          [-1, 1].map((sz) => (
            <Box key={`${sx}:${sz}`} s={[0.06, 0.06, 0.06]} p={[sx * (W / 2 - 0.06), 0.03, sz * (D / 2 - 0.06)]} c={BLACK} o={DARK_METAL_OPTS} />
          )),
        )}
        <Vessel x={-W * 0.34} y={cabH + 0.095} z={0} r={0.06} h={0.2} c={p.secondary} />
        <Vessel x={-W * 0.24} y={cabH + 0.095} z={0.03} r={0.045} h={0.15} c={p.primary} />
        <SurfaceStack x={W * 0.28} y={cabH + 0.095} z={0} w={0.3} d={0.2} rot={0.08} />
      </group>
    );
  }

  if (kind === "tall" || kind === "trailing" || kind === "tree") {
    const potH = Math.min(0.38, H * 0.24);
    const potD = Math.min(W, D) * 0.58;
    const leaves = Math.max(5, Number(t.leaves) || 9);
    if (kind === "trailing") {
      const shelfY = H * 0.55;
      return (
        <group>
          {/* Tall plant stand */}
          {[0, 120, 240].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <Cyl
                key={deg}
                s={[0.028, H * 0.78, 0.028]}
                p={[Math.cos(rad) * W * 0.22, H * 0.39, Math.sin(rad) * W * 0.22]}
                r={[Math.sin(rad) * 0.16, 0, -Math.cos(rad) * 0.16]}
                c={p.dark}
                o={WOOD_OPTS}
              />
            );
          })}
          <Cyl s={[W * 0.82, 0.035, D * 0.82]} p={[0, H * 0.58, 0]} c={p.dark} o={WOOD_OPTS} />
          <group position={[0, H * 0.58, 0]}>
            <FinialPot kind={t.pot} finish={finish} potH={potH} potD={potD} />
            <LeafSpray count={leaves} spread={W * 0.42} yStart={potH * 0.85} yEnd={H - H * 0.58 - 0.04} leafSize={0.15} seed={3} />
            {/* Trailing vines cascading over stand edges */}
            {Array.from({ length: 5 }, (_, i) => {
              const rad = (i / 5) * Math.PI * 2 + 0.4;
              const dx = Math.cos(rad);
              const dz = Math.sin(rad);
              const reach = Math.min(W, D) * 0.42;
              const drop = 0.22 + (i % 3) * 0.1;
              return (
                <group key={i}>
                  <Cyl
                    s={[0.012, drop + reach * 0.5, 0.012]}
                    p={[dx * reach * 0.72, potH + 0.04 - (drop + reach * 0.5) * 0.38, dz * reach * 0.72]}
                    r={[dz * 0.8, 0, -dx * 0.8]}
                    c="#5d6a48"
                    o={MATTE_OPTS}
                  />
                  {Array.from({ length: 4 }, (_, j) => (
                    <Sph
                      key={j}
                      s={[0.105, 0.035, 0.085]}
                      p={[dx * (reach * (0.56 + j * 0.11)), potH - 0.05 - j * drop * 0.28, dz * (reach * (0.56 + j * 0.11))]}
                      r={[0.3 * dz, -rad, 0.4]}
                      c={j % 2 ? LEAF_B : LEAF_C}
                      o={{ roughness: 0.9 }}
                    />
                  ))}
                </group>
              );
            })}
          </group>
        </group>
      );
    }
    if (kind === "tree") {
      return (
        <group>
          <FinialPot kind={t.pot} finish={finish} potH={potH} potD={potD} />
          <Cyl s={[0.055, H * 0.42, 0.055]} p={[0.015, potH + H * 0.2, 0]} r={[0, 0, 0.06]} c="#7b6651" o={WOOD_OPTS} />
          <Cyl s={[0.035, H * 0.3, 0.035]} p={[-0.04, potH + H * 0.44, 0.02]} r={[0.14, 0, -0.28]} c="#77614c" o={WOOD_OPTS} />
          <Cyl s={[0.032, H * 0.3, 0.032]} p={[0.07, potH + H * 0.48, -0.02]} r={[-0.16, 0, 0.32]} c="#77614c" o={WOOD_OPTS} />
          <LeafSpray count={leaves} spread={W * 0.45} yStart={potH + H * 0.32} yEnd={H - 0.08} leafSize={0.13} seed={5} colorSet={["#8c9a7e", LEAF_A, "#a5ae94"]} />
          <Sph s={[W * 0.34, H * 0.2, D * 0.34]} p={[-W * 0.12, H * 0.74, 0.03]} c={LEAF_A} o={{ roughness: 0.92, opacity: 0.92 }} />
        </group>
      );
    }
    // Tall fiddle-leaf fig
    return (
      <group>
        <FinialPot kind={t.pot} finish={finish} potH={potH} potD={potD} />
        <Cyl s={[0.045, H * 0.72, 0.045]} p={[0, potH + H * 0.36, 0]} r={[0, 0, 0.025]} c="#75604b" o={WOOD_OPTS} />
        <Cyl s={[0.028, H * 0.26, 0.028]} p={[0.07, potH + H * 0.68, 0.02]} r={[0.1, 0, -0.35]} c="#75604b" o={WOOD_OPTS} />
        <Cyl s={[0.025, H * 0.24, 0.025]} p={[-0.08, potH + H * 0.55, -0.02]} r={[-0.12, 0, 0.4]} c="#75604b" o={WOOD_OPTS} />
        <LeafSpray count={leaves} spread={W * 0.44} yStart={potH + H * 0.28} yEnd={H - 0.06} leafSize={0.22} seed={2} />
      </group>
    );
  }

  // Wall mirrors
  const mountY = Math.max(H / 2 + 0.55, 1.3);
  const frameC = p.primary;
  const frameD = 0.055;
  const round = t.shape === "round";
  if (round) {
    const dia = Math.min(W, H);
    return (
      <group position={[0, mountY, 0]}>
        <Cyl s={[dia + 0.07, frameD, dia + 0.07]} p={[0, 0, 0]} r={[Math.PI / 2, 0, 0]} c={frameC} o={WOOD_OPTS} />
        <Cyl s={[dia, 0.02, dia]} p={[0, 0, 0.032]} r={[Math.PI / 2, 0, 0]} c="#cdd6d6" o={MIRROR_OPTS} />
        <Cyl s={[dia * 0.86, 0.012, dia * 0.86]} p={[0, 0, 0.043]} r={[Math.PI / 2, 0, 0]} c={HARDWARE} o={BRASS_OPTS} />
        <Box s={[dia * 0.3, 0.018, 0.012]} p={[-dia * 0.14, dia * 0.2, 0.052]} r={[0, 0, 0.6]} c="#ffffff" o={{ roughness: 0.2, opacity: 0.36, transparent: true, depthWrite: false }} cast={false} />
        <Cyl s={[0.035, 0.1, 0.035]} p={[0, dia / 2 + 0.08, -0.02]} c={BLACK} o={DARK_METAL_OPTS} />
      </group>
    );
  }
  // Arched mirror: rounded head + rectangular body
  const archW = W;
  const archTop = H / 2;
  const bodyH = H - archW / 2;
  const bodyCenter = -archW / 4;
  return (
    <group position={[0, mountY, 0]}>
      <group>
        <Box s={[archW + 0.07, bodyH + 0.03, frameD]} p={[0, bodyCenter - 0.02, 0]} c={frameC} o={WOOD_OPTS} />
        <Cyl s={[archW + 0.07, frameD, archW + 0.07]} p={[0, archTop - archW / 2, 0]} r={[Math.PI / 2, 0, 0]} c={frameC} o={WOOD_OPTS} />
        <Box s={[archW, bodyH, 0.022]} p={[0, bodyCenter, 0.035]} c="#cdd6d6" o={MIRROR_OPTS} />
        <Cyl s={[archW, 0.03, archW]} p={[0, archTop - archW / 2, 0.036]} r={[Math.PI / 2, 0, 0]} c="#cdd6d6" o={MIRROR_OPTS} />
        <Box s={[archW * 0.018, bodyH * 0.9, 0.012]} p={[0, bodyCenter - 0.02, 0.052]} c={frameC} o={WOOD_OPTS} />
        <Box s={[archW * 0.16, 0.025, 0.012]} p={[-archW * 0.18, archTop * 0.42, 0.052]} r={[0, 0, 0.5]} c="#ffffff" o={{ roughness: 0.2, opacity: 0.35, transparent: true, depthWrite: false }} cast={false} />
        <Box s={[archW * 0.018, bodyH * 0.86, 0.014]} p={[-archW / 2 + 0.02, bodyCenter, 0.05]} c={HARDWARE} o={BRASS_OPTS} />
        <Box s={[archW * 0.018, bodyH * 0.86, 0.014]} p={[archW / 2 - 0.02, bodyCenter, 0.05]} c={HARDWARE} o={BRASS_OPTS} />
      </group>
    </group>
  );
}
