import { Box, Cone, Cyl, Frustum, Sph } from "../primitives";
import {
  BLACK,
  BOOK_COLORS,
  BULB,
  DARK_METAL_OPTS,
  EMISSIVE_BULB,
  FABRIC_OPTS,
  GLASS,
  GLASS_OPTS,
  HARDWARE,
  LINEN,
  MATTRESS,
  METAL_OPTS,
  MIRROR_OPTS,
  STEEL,
  STONE,
  WOOD_DARK,
  WOOD_LIGHT,
  WOOD_MID,
  paletteFor,
} from "./palette";
import {
  APPLIANCE_OPTS,
  BRASS_OPTS,
  COUNTER_OPTS,
  MATTE_OPTS,
  PostLegs,
  PullHandle,
  STEEL_OPTS,
  SurfaceStack,
  Vessel,
  WOOD_OPTS,
} from "./expandedCommon";

// ===========================================================================
// Kitchen runs
// ===========================================================================
function KitchenFront({ x, y, w, h, z, door, p }) {
  if (door === "shaker") {
    const frame = Math.min(0.065, w * 0.16, h * 0.16);
    return (
      <group>
        <Box s={[w - 0.014, h - 0.014, 0.02]} p={[x, y, z + 0.01]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[w - frame * 2, h - frame * 2, 0.012]} p={[x, y, z + 0.022]} c={p.secondary} o={WOOD_OPTS} />
        <Box s={[w - 0.014, frame, 0.026]} p={[x, y + h / 2 - frame / 2 - 0.007, z + 0.013]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[w - 0.014, frame, 0.026]} p={[x, y - h / 2 + frame / 2 + 0.007, z + 0.013]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[frame, h - 0.014, 0.026]} p={[x - w / 2 + frame / 2 + 0.007, y, z + 0.013]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[frame, h - 0.014, 0.026]} p={[x + w / 2 - frame / 2 - 0.007, y, z + 0.013]} c={p.primary} o={WOOD_OPTS} />
        <PullHandle p={[x + w * 0.32, y + h * 0.28, z + 0.045]} axis="y" len={Math.min(0.14, h * 0.22)} c={HARDWARE} o={BRASS_OPTS} />
      </group>
    );
  }
  if (door === "handleless") {
    return (
      <group>
        <Box s={[w - 0.006, h - 0.006, 0.022]} p={[x, y, z + 0.011]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[w - 0.006, 0.016, 0.026]} p={[x, y - h / 2 + 0.012, z + 0.013]} c={p.dark} o={MATTE_OPTS} />
        <Box s={[w - 0.006, 0.02, 0.026]} p={[x, y + h / 2 - 0.012, z + 0.013]} c={p.secondary} o={{ ...WOOD_OPTS, opacity: 0.65 }} />
      </group>
    );
  }
  if (door === "slat") {
    const slats = Math.max(4, Math.round(w / 0.05));
    return (
      <group>
        <Box s={[w - 0.012, h - 0.012, 0.018]} p={[x, y, z + 0.009]} c={p.dark} o={WOOD_OPTS} />
        {Array.from({ length: slats }, (_, i) => (
          <Box
            key={i}
            s={[w / slats - 0.014, h - 0.02, 0.028]}
            p={[x - w / 2 + (w / slats) * (i + 0.5), y, z + 0.02]}
            c={i % 2 ? p.primary : p.secondary}
            o={WOOD_OPTS}
          />
        ))}
        <PullHandle p={[x + w * 0.32, y + h * 0.28, z + 0.055]} axis="y" len={Math.min(0.14, h * 0.22)} c={BLACK} o={DARK_METAL_OPTS} />
      </group>
    );
  }
  if (door === "glass") {
    return (
      <group>
        <Box s={[w - 0.014, h - 0.014, 0.02]} p={[x, y, z + 0.01]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[w - 0.1, h - 0.1, 0.012]} p={[x, y, z + 0.022]} c={GLASS} o={GLASS_OPTS} />
        <Box s={[0.03, h - 0.06, 0.03]} p={[x - w / 2 + 0.04, y, z + 0.026]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[0.03, h - 0.06, 0.03]} p={[x + w / 2 - 0.04, y, z + 0.026]} c={p.primary} o={WOOD_OPTS} />
        <PullHandle p={[x + w * 0.32, y + h * 0.24, z + 0.05]} axis="y" len={Math.min(0.16, h * 0.2)} c={HARDWARE} o={BRASS_OPTS} />
      </group>
    );
  }
  // Flat slab door
  return (
    <group>
      <Box s={[w - 0.01, h - 0.01, 0.022]} p={[x, y, z + 0.011]} c={p.primary} o={WOOD_OPTS} />
      <Box s={[w - 0.05, h - 0.05, 0.008]} p={[x, y, z + 0.026]} c={p.secondary} o={{ ...WOOD_OPTS, opacity: 0.4 }} />
      <PullHandle p={[x + w * 0.33, y + h * 0.26, z + 0.042]} axis="y" len={Math.min(0.12, h * 0.2)} c={HARDWARE} o={METAL_OPTS} />
    </group>
  );
}

function KitchenDoorBank({ W, y, h, z, door, p, count = 2, startX = -Infinity }) {
  const n = Math.max(1, count);
  const total = W - 0.06;
  const x0 = Number.isFinite(startX) ? startX : -total / 2;
  const dw = total / n;
  if (door === "open") return null;
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <KitchenFront key={i} x={x0 + dw * (i + 0.5)} y={y} w={dw} h={h} z={z} door={door} p={p} />
      ))}
    </>
  );
}

export function ExpandedKitchenRun3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const layout = t.layout ?? "base";
  const door = t.open ? "open" : t.door ?? "flat";
  const plinth = 0.1;
  const topT = 0.04;

  if (layout === "corner") {
    const bodyH = H - topT;
    const runA = W * 0.58;
    return (
      <group>
        <Box s={[runA, bodyH, D - 0.02]} p={[-W / 2 + runA / 2, plinth + (bodyH - plinth) / 2, -0.01]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[W - runA + 0.02, bodyH, D * 0.56]} p={[W / 2 - (W - runA) / 2, plinth + (bodyH - plinth) / 2, -D / 2 + D * 0.28]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[runA, plinth, D - 0.06]} p={[-W / 2 + runA / 2, plinth / 2, -0.02]} c={p.dark} o={MATTE_OPTS} />
        <Box s={[W - runA + 0.02, plinth, D * 0.52]} p={[W / 2 - (W - runA) / 2, plinth / 2, -D / 2 + D * 0.26]} c={p.dark} o={MATTE_OPTS} />
        {/* L-shaped worktop */}
        <Box s={[runA + 0.02, topT, D]} p={[-W / 2 + runA / 2 + 0.01, bodyH + topT / 2, 0]} c={STONE} o={COUNTER_OPTS} />
        <Box s={[W - runA + 0.02, topT, D * 0.56]} p={[W / 2 - (W - runA) / 2 + 0.01, bodyH + topT / 2, -D / 2 + D * 0.28]} c={STONE} o={COUNTER_OPTS} />
        {/* Door fronts on both runs */}
        <KitchenDoorBank W={runA - 0.04} y={plinth + (bodyH - plinth) / 2} h={bodyH - plinth - 0.04} z={D / 2 - 0.02} door={door} p={p} count={2} startX={-W / 2 + 0.03} />
        {Array.from({ length: Math.max(1, Math.round((W - runA) / 0.5)) }, (_, i) => {
          const span = (W - runA) / Math.max(1, Math.round((W - runA) / 0.5));
          return (
            <Box
              key={i}
              s={[span - 0.02, bodyH - plinth - 0.04, 0.022]}
              p={[-W / 2 + runA + span * (i + 0.5), plinth + (bodyH - plinth) / 2, -D / 2 + D * 0.56 + 0.01]}
              c={p.primary}
              o={WOOD_OPTS}
            />
          );
        })}
        <Box s={[0.26, 0.032, 0.13]} p={[-W / 2 + runA - 0.24, bodyH + topT, 0.24]} c={p.secondary} o={COUNTER_OPTS} />
      </group>
    );
  }

  const wall = layout === "wall";
  const tall = layout === "tall";
  const mountY = wall ? 1.48 : 0;
  const bodyH = wall ? H : H - topT;
  const bodyY = wall ? mountY + H / 2 : plinth + (bodyH - plinth) / 2;
  const frontZ = D / 2;

  if (layout === "tall" && door === "open") {
    return (
      <group>
        <Box s={[W, 0.04, D]} p={[0, 0.02, 0]} c={p.dark} o={WOOD_OPTS} />
        <Box s={[W, 0.04, D]} p={[0, H - 0.02, 0]} c={p.primary} o={WOOD_OPTS} />
        {[-1, 1].map((side) => (
          <Box key={side} s={[0.05, H, D]} p={[side * (W / 2 - 0.025), H / 2, 0]} c={p.primary} o={WOOD_OPTS} />
        ))}
        <Box s={[W - 0.08, H - 0.08, 0.02]} p={[0, H / 2, -D / 2 + 0.02]} c={p.dark} o={{ ...WOOD_OPTS, opacity: 0.5 }} />
        {Array.from({ length: 5 }, (_, i) => {
          const y = 0.3 + ((H - 0.5) * i) / 4;
          return (
            <group key={i}>
              <Box s={[W - 0.08, 0.032, D - 0.06]} p={[0, y, 0]} c={p.secondary} o={WOOD_OPTS} />
              {i % 2 === 0 && (
                <>
                  <Vessel x={-W * 0.24} y={y + 0.018} z={0} r={0.075} h={0.22} c={p.primary} />
                  <Vessel x={-W * 0.06} y={y + 0.018} z={0.02} r={0.065} h={0.16} c={BOOK_COLORS[3]} />
                  <SurfaceStack x={W * 0.24} y={y + 0.018} z={0} w={0.26} d={0.2} rot={0.08} />
                </>
              )}
              {i % 2 === 1 && (
                <>
                  <Cyl s={[0.2, 0.16, 0.2]} p={[-W * 0.22, y + 0.115, 0]} c="#c7b291" o={MATTE_OPTS} />
                  <Cyl s={[0.21, 0.03, 0.21]} p={[-W * 0.22, y + 0.2, 0]} c={WOOD_MID} o={WOOD_OPTS} />
                  <BooksRow x={W * 0.12} y={y + 0.018} z={0} span={W * 0.42} height={0.24} depth={D * 0.6} seed={i} />
                </>
              )}
            </group>
          );
        })}
      </group>
    );
  }

  return (
    <group>
      {!wall && (
        <>
          {/* Toe kick and plinth */}
          <Box s={[W - 0.04, plinth, D - 0.12]} p={[0, plinth / 2, -0.05]} c={p.dark} o={MATTE_OPTS} />
          <Box s={[W - 0.04, 0.035, 0.03]} p={[0, plinth + 0.02, D / 2 - 0.075]} c={p.secondary} o={MATTE_OPTS} />
        </>
      )}
      {wall && (
        <>
          <Box s={[W * 0.94, 0.03, 0.02]} p={[0, 0.12, -D / 2 + 0.01]} c={p.dark} o={MATTE_OPTS} />
          <Box s={[W * 0.1, 0.05, D * 0.7]} p={[-W * 0.32, 0.06, 0]} c={BLACK} o={DARK_METAL_OPTS} />
          <Box s={[W * 0.1, 0.05, D * 0.7]} p={[W * 0.32, 0.06, 0]} c={BLACK} o={DARK_METAL_OPTS} />
        </>
      )}

      {/* Carcass */}
      <Box s={[W, bodyH, D]} p={[0, bodyY, 0]} c={p.primary} o={WOOD_OPTS} />
      <Box s={[W + 0.03, 0.03, D + 0.02]} p={[0, bodyY + bodyH / 2 + 0.005, 0]} c={p.secondary} o={WOOD_OPTS} />

      {/* Worktop */}
      {!wall && (
        <>
          <Box s={[W + 0.02, topT, D + 0.03]} p={[0, H - topT / 2, 0.015]} c={STONE} o={COUNTER_OPTS} />
          <Box s={[W + 0.02, 0.012, D + 0.03]} p={[0, H - topT - 0.006, 0.015]} c={p.dark} o={MATTE_OPTS} />
          <Box s={[W - 0.04, 0.12, 0.02]} p={[0, H - topT - 0.06, D / 2 + 0.002]} c={p.secondary} o={COUNTER_OPTS} />
        </>
      )}

      {/* Door fronts */}
      {tall ? (
        <group>
          {t.hob ? (
            <>
              {/* Tall oven housing */}
              <Box s={[W - 0.04, 0.06, 0.02]} p={[0, 0.16, frontZ + 0.01]} c={p.secondary} o={MATTE_OPTS} />
              <Box s={[W - 0.05, 0.5, 0.03]} p={[0, 0.43, frontZ + 0.02]} c={p.primary} o={WOOD_OPTS} />
              <KitchenFront x={0} y={0.43} w={W - 0.05} h={0.46} z={frontZ + 0.03} door={door} p={p} />
              <Box s={[W - 0.06, 0.52, 0.035]} p={[0, 0.98, frontZ + 0.025]} c={BLACK} o={MATTE_OPTS} />
              <Box s={[W - 0.14, 0.36, 0.012]} p={[0, 0.95, frontZ + 0.048]} c="#191817" o={{ roughness: 0.12, metalness: 0.25 }} />
              <Box s={[W - 0.16, 0.025, 0.02]} p={[0, 0.98, frontZ + 0.06]} c={HARDWARE} o={BRASS_OPTS} />
              <Box s={[W - 0.18, 0.045, 0.014]} p={[0, 1.2, frontZ + 0.05]} c={BLACK} o={APPLIANCE_OPTS} />
              {[0, 1, 2].map((i) => (
                <Sph key={i} s={[0.025, 0.025, 0.015]} p={[-W * 0.26 + i * 0.06, 1.2, frontZ + 0.062]} c={STEEL} o={BRASS_OPTS} />
              ))}
              <Box s={[W - 0.16, 0.06, 0.012]} p={[0, 1.2, frontZ + 0.058]} c="#262422" o={MATTE_OPTS} />
              <Box s={[W - 0.05, 0.82, 0.03]} p={[0, 1.68, frontZ + 0.02]} c={p.primary} o={WOOD_OPTS} />
              <KitchenFront x={0} y={1.68} w={W - 0.05} h={0.8} z={frontZ + 0.03} door={door} p={p} />
            </>
          ) : (
            <>
              <KitchenFront x={0} y={0.52} w={W - 0.04} h={0.78} z={frontZ} door={door} p={p} />
              <KitchenFront x={0} y={1.5} w={W - 0.04} h={1.12} z={frontZ} door={door} p={p} />
            </>
          )}
        </group>
      ) : (
        <KitchenDoorBank
          W={W}
          y={bodyY}
          h={bodyH - (wall ? 0.06 : plinth + 0.06)}
          z={frontZ}
          door={door}
          p={p}
          count={Math.max(2, Math.round(W / 0.6))}
        />
      )}

      {/* Sink */}
      {t.sink && (
        <group>
          <Box s={[W * 0.46, 0.035, D * 0.56]} p={[-W * 0.14, H - topT - 0.01, 0.02]} c="#b9bcbb" o={STEEL_OPTS} />
          <Box s={[W * 0.4, 0.05, D * 0.46]} p={[-W * 0.14, H - topT + 0.012, 0.02]} c="#8b9292" o={STEEL_OPTS} />
          <Box s={[W * 0.36, 0.014, D * 0.4]} p={[-W * 0.14, H - topT - 0.025, 0.02]} c="#6f7676" o={STEEL_OPTS} />
          <Cyl s={[0.05, 0.006, 0.05]} p={[-W * 0.14, H - topT + 0.042, 0.02]} c={BLACK} o={DARK_METAL_OPTS} />
          <group position={[-W * 0.14, H, -D * 0.18]}>
            <Cyl s={[0.045, 0.03, 0.045]} p={[0, 0.015, 0]} c={STEEL} o={STEEL_OPTS} />
            <Cyl s={[0.028, 0.26, 0.028]} p={[0, 0.14, 0]} c={STEEL} o={STEEL_OPTS} />
            <Cyl s={[0.026, 0.2, 0.026]} p={[0, 0.26, 0.09]} r={[Math.PI / 2, 0, 0]} c={STEEL} o={STEEL_OPTS} />
            <Cyl s={[0.03, 0.05, 0.03]} p={[0, 0.23, 0.18]} c={STEEL} o={STEEL_OPTS} />
          </group>
        </group>
      )}

      {/* Hob / cooktop */}
      {t.hob && !tall && (
        <group>
          <Box s={[W * 0.52, 0.012, D * 0.6]} p={[W * 0.16, H + 0.004, 0]} c="#1c1b1a" o={{ roughness: 0.18, metalness: 0.2 }} />
          {[-1, 1].map((sx) =>
            [-1, 1].map((sz) => (
              <Cyl
                key={`${sx}:${sz}`}
                s={[Math.min(W * 0.2, D * 0.24), 0.004, Math.min(W * 0.2, D * 0.24)]}
                p={[W * 0.16 + sx * W * 0.115, H + 0.012, sz * D * 0.13]}
                c="#3a3836"
                o={MATTE_OPTS}
              />
            )),
          )}
        </group>
      )}
    </group>
  );
}

function BooksRow({ x = 0, y, z = 0, span = 0.4, height = 0.22, depth = 0.16, seed = 0 }) {
  const count = Math.max(3, Math.round(span / 0.05));
  const bw = span / count;
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const bh = height * (0.74 + ((i * 7 + seed) % 4) * 0.08);
        return (
          <Box
            key={i}
            s={[bw * 0.84, bh, depth * (0.82 + ((i + seed) % 3) * 0.05)]}
            p={[x - span / 2 + bw * (i + 0.5), y + bh / 2, z]}
            c={BOOK_COLORS[(i + seed) % BOOK_COLORS.length]}
            o={MATTE_OPTS}
          />
        );
      })}
    </>
  );
}

// ===========================================================================
// Kitchen islands
// ===========================================================================
export function ExpandedKitchenIsland3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const style = t.style ?? "prep";
  const topT = style === "cart" ? 0.04 : 0.045;
  const bodyY = topT;
  const cart = style === "cart";
  const waterfall = style === "waterfall";
  const topColor = waterfall || t.top === "stone" ? STONE : t.top === "metal" ? STEEL : t.top === "butcher" ? WOOD_LIGHT : p.primary;
  const topOpts = waterfall || t.top === "stone" ? COUNTER_OPTS : t.top === "metal" ? STEEL_OPTS : WOOD_OPTS;
  const legH = cart ? 0.12 : 0;

  if (cart) {
    return (
      <group>
        <Box s={[W, topT, D]} p={[0, H - topT / 2, 0]} c={STEEL} o={STEEL_OPTS} />
        <Box s={[W - 0.03, 0.025, D - 0.03]} p={[0, H - topT - 0.012, 0]} c="#8b8d8c" o={STEEL_OPTS} />
        {[-1, 1].map((sx) =>
          [-1, 1].map((sz) => (
            <group key={`${sx}:${sz}`} position={[sx * (W / 2 - 0.05), 0, sz * (D / 2 - 0.05)]}>
              <Cyl s={[0.035, H - topT - 0.1, 0.035]} p={[0, 0.08 + (H - topT - 0.1) / 2, 0]} c={STEEL} o={STEEL_OPTS} />
              <Cyl s={[0.07, 0.04, 0.07]} p={[0, 0.05, 0]} c={BLACK} o={DARK_METAL_OPTS} />
              <Cyl s={[0.024, 0.11, 0.024]} p={[0, 0.012, 0]} r={[Math.PI / 2, 0, 0]} c={BLACK} o={DARK_METAL_OPTS} />
            </group>
          )),
        )}
        {[0.2, 0.52].map((ratio) => (
          <Box key={ratio} s={[W - 0.1, 0.028, D - 0.1]} p={[0, ratio, 0]} c={WOOD_MID} o={WOOD_OPTS} />
        ))}
        <Box s={[W - 0.1, 0.02, 0.025]} p={[0, H - 0.22, -D / 2 + 0.03]} c={STEEL} o={STEEL_OPTS} />
        <Box s={[W - 0.1, 0.02, 0.025]} p={[0, H - 0.22, D / 2 - 0.03]} c={STEEL} o={STEEL_OPTS} />
        {[-1, 1].map((sx) => (
          <Cyl key={sx} s={[0.025, 0.2, 0.025]} p={[sx * (W / 2 - 0.05), H - 0.14, -D / 2 - 0.02]} c={STEEL} o={STEEL_OPTS} />
        ))}
        <Cyl s={[0.03, D - 0.04, 0.03]} p={[-W / 2 - 0.02, H - 0.04, 0]} r={[Math.PI / 2, 0, 0]} c={STEEL} o={STEEL_OPTS} />
        <BooksRow x={-W * 0.18} y={0.535} z={0} span={W * 0.34} height={0.22} depth={D * 0.5} />
        <Vessel x={W * 0.24} y={0.56} z={0} r={0.07} h={0.2} c={p.secondary} />
      </group>
    );
  }

  const bodyW = waterfall ? W : style === "breakfast" ? W * 0.82 : W;
  const bodyD = waterfall ? D : D * 0.86;
  const bodyOffset = style === "breakfast" ? -W * 0.09 : 0;
  const baseY = 0.05;
  const bodyH = H - topT - baseY;
  const doors = Math.max(2, Math.round(bodyW / 0.5));

  return (
    <group>
      {/* Carcass and recessed plinth */}
      <Box s={[bodyW - 0.04, baseY, bodyD - 0.1]} p={[bodyOffset, baseY / 2, 0]} c={p.dark} o={MATTE_OPTS} />
      <Box s={[bodyW, bodyH, bodyD]} p={[bodyOffset, baseY + bodyH / 2, 0]} c={p.primary} o={WOOD_OPTS} />

      {/* Worktop */}
      <Box s={[W, topT, style === "breakfast" ? D : waterfall ? D : D * 1.02]} p={[0, H - topT / 2, 0]} c={topColor} o={topOpts} />
      {waterfall && (
        <>
          {[-1, 1].map((side) => (
            <Box key={side} s={[topT, H, D * 0.94]} p={[side * (W / 2 - topT / 2), H / 2, 0]} c={topColor} o={COUNTER_OPTS} />
          ))}
          <Box s={[W * 0.3, 0.004, 0.02]} p={[-W * 0.2, H + 0.003, -D * 0.18]} r={[0, 0.4, 0]} c="#b2aa9d" o={MATTE_OPTS} />
          <Box s={[W * 0.24, 0.004, 0.014]} p={[W * 0.1, H + 0.003, D * 0.22]} r={[0, -0.3, 0]} c="#a39b8f" o={MATTE_OPTS} />
        </>
      )}
      {t.top === "butcher" && (
        <>
          {Array.from({ length: 5 }, (_, i) => (
            <Box
              key={i}
              s={[W - 0.02, 0.006, D / 5 - 0.012]}
              p={[0, H - topT / 2 + topT / 2 - 0.003, -D / 2 + (D / 5) * (i + 0.5)]}
              c={i % 2 ? WOOD_MID : WOOD_LIGHT}
              o={WOOD_OPTS}
            />
          ))}
        </>
      )}

      {/* Fronts */}
      {Array.from({ length: doors }, (_, i) => {
        const dw = (bodyW - 0.06) / doors;
        const x = bodyOffset - bodyW / 2 + 0.03 + dw * (i + 0.5);
        const y = baseY + bodyH / 2;
        return (
          <group key={i}>
            <KitchenFront x={x} y={y} w={dw} h={bodyH - 0.04} z={bodyD / 2} door={style === "breakfast" ? "shaker" : "handleless"} p={p} />
          </group>
        );
      })}
      {/* End panel */}
      <Box s={[0.03, bodyH, bodyD - 0.02]} p={[bodyOffset + bodyW / 2 + 0.015, baseY + bodyH / 2, 0]} c={p.primary} o={WOOD_OPTS} />
      <Box s={[0.03, bodyH, bodyD - 0.02]} p={[bodyOffset - bodyW / 2 - 0.015, baseY + bodyH / 2, 0]} c={p.primary} o={WOOD_OPTS} />

      {/* End open shelving */}
      {(t.shelves ?? 0) > 0 && (
        <group position={[bodyOffset + bodyW / 2 + 0.15, 0, 0]}>
          {[0.18, 0.56].slice(0, t.shelves).map((y) => (
            <group key={y}>
              <Box s={[0.28, 0.03, bodyD * 0.86]} p={[0, y, 0]} c={p.secondary} o={WOOD_OPTS} />
              <Vessel x={0} y={y + 0.015} z={-bodyD * 0.16} r={0.055} h={0.17} c={p.primary} />
              <SurfaceStack x={0} y={y + 0.03} z={bodyD * 0.18} w={0.2} d={0.16} />
            </group>
          ))}
          <Box s={[0.025, H - baseY, 0.025]} p={[0.13, baseY + (H - baseY) / 2, -bodyD * 0.42]} c={p.primary} o={WOOD_OPTS} />
          <Box s={[0.025, H - baseY, 0.025]} p={[0.13, baseY + (H - baseY) / 2, bodyD * 0.42]} c={p.primary} o={WOOD_OPTS} />
        </group>
      )}

      {/* Sink */}
      {t.sink && (
        <group>
          <Box s={[bodyW * 0.44, 0.04, bodyD * 0.5]} p={[-bodyW * 0.18, H - topT - 0.01, 0.02]} c="#b9bcbb" o={STEEL_OPTS} />
          <Box s={[bodyW * 0.38, 0.055, bodyD * 0.42]} p={[-bodyW * 0.18, H - topT + 0.012, 0.02]} c="#8b9292" o={STEEL_OPTS} />
          <Cyl s={[0.04, 0.028, 0.04]} p={[-bodyW * 0.18, H, -bodyD * 0.3]} c={STEEL} o={STEEL_OPTS} />
          <Cyl s={[0.026, 0.26, 0.026]} p={[-bodyW * 0.18, H + 0.13, -bodyD * 0.3]} c={STEEL} o={STEEL_OPTS} />
          <Cyl s={[0.024, 0.2, 0.024]} p={[-bodyW * 0.18, H + 0.25, -bodyD * 0.3 + 0.09]} r={[Math.PI / 2, 0, 0]} c={STEEL} o={STEEL_OPTS} />
        </group>
      )}

      {/* Breakfast-bar seating: overhang, two stools and styling */}
      {t.seating && (
        <group>
          <Box s={[W * 0.16, 0.045, D * 0.3]} p={[W * 0.44, baseY + bodyH * 0.55, 0]} c={p.dark} o={WOOD_OPTS} />
          {[-0.3, 0.3].map((ratio) => (
            <group key={ratio} position={[W * 0.26, 0, D * ratio]}>
              <Cyl s={[0.3, 0.055, 0.3]} p={[0, 0.68, 0]} c={p.secondary} o={FABRIC_OPTS} />
              <Cyl s={[0.04, 0.64, 0.04]} p={[0, 0.34, 0]} c={BLACK} o={DARK_METAL_OPTS} />
              <Cyl s={[0.26, 0.03, 0.26]} p={[0, 0.015, 0]} c={BLACK} o={DARK_METAL_OPTS} />
              <Cyl s={[0.2, 0.025, 0.2]} p={[0, 0.3, 0]} c={STEEL} o={STEEL_OPTS} />
            </group>
          ))}
          <Vessel x={-W * 0.16} y={H} z={0.02} r={0.065} h={0.19} c={p.secondary} />
          <SurfaceStack x={-W * 0.28} y={H} z={-0.04} w={0.28} d={0.2} rot={0.12} />
        </group>
      )}
      {!t.seating && !t.sink && (
        <>
          <Vessel x={-W * 0.28} y={H} z={0} r={0.06} h={0.18} c={p.secondary} />
          <SurfaceStack x={W * 0.24} y={H} z={0.02} w={0.28} d={0.2} rot={-0.1} />
        </>
      )}
    </group>
  );
}

// ===========================================================================
// Appliances
// ===========================================================================
export function ExpandedAppliance3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const style = t.style ?? "french";

  if (style === "french" || style === "retro") {
    const retro = style === "retro";
    const bodyD = D - 0.04;
    return (
      <group>
        <Box s={[W, H, bodyD]} p={[0, H / 2 + 0.02, 0]} c={retro ? p.primary : STEEL} o={retro ? APPLIANCE_OPTS : STEEL_OPTS} />
        {retro ? (
          <>
            <Cyl s={[W, bodyD * 0.9, 0.14]} p={[0, H + 0.01, 0]} r={[0, 0, Math.PI / 2]} c={p.primary} o={APPLIANCE_OPTS} />
            <Cyl s={[W * 0.94, 0.04, 0.16]} p={[0, 0.02, 0]} c={BLACK} o={DARK_METAL_OPTS} />
          </>
        ) : (
          <Box s={[W * 0.96, 0.02, bodyD * 0.9]} p={[0, H - 0.01, -0.01]} c="#9fa3a4" o={STEEL_OPTS} />
        )}
        {retro ? (
          <>
            <Box s={[W - 0.04, H * 0.52, 0.025]} p={[0, H * 0.63, D / 2 - 0.015]} c={p.secondary} o={APPLIANCE_OPTS} />
            <Box s={[W - 0.04, H * 0.28, 0.025]} p={[0, H * 0.22, D / 2 - 0.015]} c={p.secondary} o={APPLIANCE_OPTS} />
            <Cyl s={[0.035, H * 0.2, 0.035]} p={[W / 2 - 0.09, H * 0.68, D / 2 + 0.04]} c={STEEL} o={STEEL_OPTS} />
            <Cyl s={[0.035, H * 0.14, 0.035]} p={[W / 2 - 0.09, H * 0.26, D / 2 + 0.04]} c={STEEL} o={STEEL_OPTS} />
            <Box s={[0.14, 0.06, 0.02]} p={[0, H * 0.86, D / 2 + 0.005]} c={HARDWARE} o={BRASS_OPTS} />
            <Cyl s={[0.035, 0.03, 0.035]} p={[0, H * 0.86, D / 2 + 0.02]} r={[Math.PI / 2, 0, 0]} c={HARDWARE} o={BRASS_OPTS} />
          </>
        ) : (
          <>
            {/* Twin doors and freeze drawer */}
            {[-1, 1].map((side) => (
              <group key={side}>
                <Box s={[W / 2 - 0.015, H * 0.56, 0.03]} p={[side * W * 0.25, 0.02 + H * 0.68, D / 2 - 0.01]} c="#a9adae" o={STEEL_OPTS} />
                <Cyl s={[0.032, H * 0.38, 0.032]} p={[side * 0.045, 0.02 + H * 0.6, D / 2 + 0.045]} c={STEEL} o={STEEL_OPTS} />
                <Box s={[0.02, 0.05, 0.045]} p={[side * 0.045, 0.02 + H * 0.8, D / 2 + 0.02]} c={STEEL} o={STEEL_OPTS} />
                <Box s={[0.02, 0.05, 0.045]} p={[side * 0.045, 0.02 + H * 0.4, D / 2 + 0.02]} c={STEEL} o={STEEL_OPTS} />
              </group>
            ))}
            <Box s={[W - 0.03, H * 0.26, 0.03]} p={[0, 0.02 + H * 0.17, D / 2 - 0.01]} c="#a9adae" o={STEEL_OPTS} />
            <Cyl s={[0.035, W * 0.5, 0.035]} p={[0, 0.02 + H * 0.25, D / 2 + 0.045]} r={[0, 0, Math.PI / 2]} c={STEEL} o={STEEL_OPTS} />
            <Box s={[W * 0.2, 0.24, 0.018]} p={[-W * 0.2, 0.02 + H * 0.68, D / 2 + 0.008]} c="#2a2f31" o={{ roughness: 0.2, metalness: 0.3 }} />
            <Box s={[W * 0.14, 0.03, 0.014]} p={[-W * 0.2, 0.02 + H * 0.68 + 0.12, D / 2 + 0.02]} c={STEEL} o={STEEL_OPTS} />
            <Box s={[W * 0.11, 0.06, 0.014]} p={[-W * 0.2, 0.02 + H * 0.68 - 0.1, D / 2 + 0.02]} c="#1e2223" o={MATTE_OPTS} />
          </>
        )}
        <Box s={[W * 0.96, 0.06, bodyD - 0.04]} p={[0, 0.01, -0.03]} c={BLACK} o={MATTE_OPTS} />
      </group>
    );
  }

  if (style === "chest") {
    return (
      <group>
        <Box s={[W, H - 0.05, D]} p={[0, 0.05 + (H - 0.05) / 2, 0]} c="#e9e7e2" o={APPLIANCE_OPTS} />
        <Box s={[W + 0.02, 0.06, D + 0.02]} p={[0, H - 0.03, 0]} c="#d4d2cc" o={APPLIANCE_OPTS} />
        <Box s={[W - 0.02, 0.012, D - 0.02]} p={[0, H - 0.064, 0]} c="#8f8f8c" o={MATTE_OPTS} />
        <Box s={[W + 0.015, 0.03, 0.06]} p={[0, 0.11, D / 2 + 0.01]} c={STEEL} o={STEEL_OPTS} />
        <Box s={[W * 0.42, 0.07, 0.02]} p={[0, H - 0.09, D / 2 + 0.01]} c="#c0c2c1" o={STEEL_OPTS} />
        <Box s={[W * 0.3, 0.045, 0.02]} p={[W * 0.28, H - 0.2, D / 2 + 0.008]} c="#22252a" o={MATTE_OPTS} />
        <Cyl s={[0.035, 0.025, 0.035]} p={[W * 0.28, H - 0.2, D / 2 + 0.025]} c={STEEL} o={STEEL_OPTS} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Cyl s={[0.04, 0.02, 0.04]} p={[side * (W / 2 - 0.08), H - 0.24, D / 2 - 0.01]} c={BLACK} o={DARK_METAL_OPTS} />
            <Box s={[0.03, 0.1, 0.03]} p={[side * (W / 2 - 0.08), H - 0.19, D / 2 - 0.01]} c={BLACK} o={DARK_METAL_OPTS} />
            <Box s={[0.05, 0.05, 0.04]} p={[side * (W / 2 + 0.008), 0.55, 0]} c={BLACK} o={DARK_METAL_OPTS} />
          </group>
        ))}
        {[-1, 1].map((side) => (
          <Box key={side} s={[0.06, 0.05, D - 0.06]} p={[side * (W / 2 - 0.05), 0.025, 0]} c={BLACK} o={DARK_METAL_OPTS} />
        ))}
        <Vessel x={-W * 0.3} y={H + 0.002} z={0} r={0.06} h={0.15} c={p.secondary} />
      </group>
    );
  }

  if (style === "wall-oven") {
    return (
      <group>
        <Box s={[W, H, D]} p={[0, H / 2, 0]} c="#26282a" o={APPLIANCE_OPTS} />
        <Box s={[W - 0.03, H * 0.66, 0.025]} p={[0, H * 0.42, D / 2 + 0.006]} c="#151617" o={{ roughness: 0.14, metalness: 0.3 }} />
        <Box s={[W - 0.13, H * 0.38, 0.012]} p={[0, H * 0.4, D / 2 + 0.024]} c="#0e0f10" o={{ roughness: 0.1, metalness: 0.2 }} />
        <Box s={[W - 0.15, 0.012, 0.018]} p={[0, H * 0.4 + 0.06, D / 2 + 0.03]} c="#3c3f41" o={STEEL_OPTS} />
        <Cyl s={[0.036, W * 0.86, 0.036]} p={[0, H * 0.82, D / 2 + 0.065]} r={[0, 0, Math.PI / 2]} c={STEEL} o={STEEL_OPTS} />
        {[-1, 1].map((side) => (
          <Box key={side} s={[0.035, 0.06, 0.04]} p={[side * W * 0.42, H * 0.82, D / 2 + 0.04]} c={STEEL} o={STEEL_OPTS} />
        ))}
        <Box s={[W - 0.08, H * 0.1, 0.02]} p={[0, H * 0.93, D / 2 + 0.008]} c="#1c1d1f" o={MATTE_OPTS} />
        {[-0.3, -0.15, 0, 0.15, 0.3].map((ratio) => (
          <Cyl key={ratio} s={[0.022, 0.014, 0.022]} p={[W * ratio, H * 0.93, D / 2 + 0.024]} r={[Math.PI / 2, 0, 0]} c={STEEL} o={STEEL_OPTS} />
        ))}
        <Box s={[W * 0.36, 0.028, 0.012]} p={[0, H * 0.93 - 0.01, D / 2 + 0.024]} c="#67d1c2" o={EMISSIVE_BULB} />
        <Box s={[W - 0.02, 0.02, 0.1]} p={[0, 0.01, D / 2 - 0.08]} c={BLACK} o={MATTE_OPTS} />
      </group>
    );
  }

  if (style === "microwave") {
    return (
      <group>
        <Box s={[W, H, D]} p={[0, H / 2 + 0.01, 0]} c="#2c2d2f" o={APPLIANCE_OPTS} />
        <Box s={[W * 0.66, H * 0.78, 0.02]} p={[-W * 0.13, H / 2 + 0.01, D / 2 + 0.008]} c="#111213" o={{ roughness: 0.14, metalness: 0.25 }} />
        <Box s={[W * 0.56, H * 0.62, 0.01]} p={[-W * 0.13, H / 2 + 0.01, D / 2 + 0.02]} c="#1b1d1f" o={{ roughness: 0.1, metalness: 0.1 }} />
        {Array.from({ length: 4 }, (_, i) => (
          <Box key={i} s={[W * 0.56, 0.006, 0.004]} p={[-W * 0.13, H * 0.32 + i * H * 0.1, D / 2 + 0.027]} c="#34383a" o={MATTE_OPTS} />
        ))}
        <Box s={[0.03, H * 0.8, 0.03]} p={[W * 0.25, H / 2 + 0.01, D / 2 + 0.03]} c={STEEL} o={STEEL_OPTS} />
        <Box s={[W * 0.2, H * 0.14, 0.012]} p={[W * 0.39, H * 0.68, D / 2 + 0.014]} c="#111" o={MATTE_OPTS} />
        <Box s={[W * 0.16, 0.014, 0.01]} p={[W * 0.39, H * 0.68, D / 2 + 0.024]} c="#79d6c8" o={EMISSIVE_BULB} />
        {[0.4, 0.28].map((ratio) => (
          <Cyl key={ratio} s={[0.028, 0.014, 0.028]} p={[W * 0.38, H * ratio, D / 2 + 0.022]} r={[Math.PI / 2, 0, 0]} c={STEEL} o={STEEL_OPTS} />
        ))}
        {[-1, 1].map((side) => (
          <Cyl key={side} s={[0.03, 0.02, 0.03]} p={[side * (W / 2 - 0.05), 0.012, D / 2 - 0.06]} c={BLACK} o={DARK_METAL_OPTS} />
        ))}
      </group>
    );
  }

  if (style === "hood") {
    const canopyW = W;
    const chimneyW = W * 0.34;
    const canopyH = H * 0.26;
    return (
      <group>
        <Box s={[chimneyW, H - canopyH - 0.02, D * 0.42]} p={[0, H - (H - canopyH) / 2, -D * 0.16]} c={STEEL} o={STEEL_OPTS} />
        <Frustum s={[canopyW, canopyH, D]} p={[0, canopyH / 2 + 0.02, 0]} c={STEEL} o={STEEL_OPTS} />
        <Box s={[canopyW - 0.02, 0.035, D]} p={[0, 0.035, 0]} c="#9a9d9e" o={STEEL_OPTS} />
        <Box s={[canopyW * 0.72, 0.02, D * 0.66]} p={[0, 0.012, 0]} c="#3a3c3e" o={MATTE_OPTS} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Cyl s={[0.075, 0.02, 0.075]} p={[side * canopyW * 0.25, 0.025, 0]} c={BULB} o={EMISSIVE_BULB} />
            <Box s={[0.06, 0.03, 0.02]} p={[side * canopyW * 0.25, 0.05, D * 0.44]} c={STEEL} o={STEEL_OPTS} />
          </group>
        ))}
        <Box s={[canopyW * 0.5, 0.03, 0.03]} p={[0, 0.06, D * 0.46]} c="#7d8182" o={STEEL_OPTS} />
        {[-0.2, 0, 0.2].map((ratio) => (
          <Box key={ratio} s={[0.1, 0.012, 0.012]} p={[canopyW * ratio, 0.09, D * 0.47]} c={HARDWARE} o={BRASS_OPTS} />
        ))}
        <Box s={[chimneyW * 0.2, 0.02, 0.012]} p={[0, H * 0.72, -D * 0.16 + D * 0.21 + 0.008]} c="#232527" o={MATTE_OPTS} />
      </group>
    );
  }

  // Wine fridge
  return (
    <group>
      <Box s={[W, H, D]} p={[0, H / 2 + 0.02, 0]} c="#222426" o={APPLIANCE_OPTS} />
      <Box s={[W - 0.05, H - 0.13, 0.02]} p={[0, H / 2 + 0.01, D / 2 + 0.01]} c="#14201f" o={GLASS_OPTS} />
      <Box s={[W - 0.05, 0.035, 0.03]} p={[0, H - 0.07, D / 2 + 0.018]} c={STEEL} o={STEEL_OPTS} />
      <Cyl s={[0.024, H * 0.5, 0.024]} p={[W / 2 - 0.06, H * 0.55, D / 2 + 0.055]} c={STEEL} o={STEEL_OPTS} />
      {[-1, 1].map((side) => (
        <Box key={side} s={[0.03, 0.05, 0.05]} p={[side * (W / 2 - 0.05), H * 0.78, D / 2 + 0.035]} c={STEEL} o={STEEL_OPTS} />
      ))}
      {Array.from({ length: 4 }, (_, row) => (
        <group key={row}>
          <Box s={[W - 0.1, 0.025, D - 0.12]} p={[0, 0.22 + row * 0.14, -0.02]} c={WOOD_MID} o={WOOD_OPTS} />
          {[-0.3, -0.1, 0.1, 0.3].map((ratio) => (
            <Cyl
              key={ratio}
              s={[0.075, 0.28, 0.075]}
              p={[W * ratio, 0.33 + row * 0.14, -0.02]}
              r={[0, 0, Math.PI / 2]}
              c="#233829"
              o={{ roughness: 0.25, metalness: 0.05 }}
            />
          ))}
        </group>
      ))}
      <Box s={[W * 0.46, 0.07, 0.016]} p={[0, H - 0.16, D / 2 + 0.024]} c="#101214" o={MATTE_OPTS} />
      <Box s={[W * 0.3, 0.03, 0.01]} p={[0, H - 0.16, D / 2 + 0.035]} c="#7cd6c8" o={EMISSIVE_BULB} />
      <Box s={[W * 0.94, 0.04, 0.06]} p={[0, 0.02, 0]} c={BLACK} o={MATTE_OPTS} />
    </group>
  );
}

// ===========================================================================
// Bathroom fixtures
// ===========================================================================
function BathtubBody({ W, D, H, finish, corner = false }) {
  const p = paletteFor(finish);
  const rimT = 0.075;
  if (corner) {
    return (
      <group>
        <Box s={[W, H, D]} p={[0, H / 2, 0]} c="#e8e4dc" o={COUNTER_OPTS} />
        <Box s={[W - 0.14, 0.03, D - 0.14]} p={[0, H + 0.005, 0]} c="#dfe9e8" o={COUNTER_OPTS} />
        <Box s={[W - 0.24, 0.16, D - 0.24]} p={[0, H - 0.075, 0]} c="#b7c7c6" o={COUNTER_OPTS} />
        {[-1, 1].map((sx) => (
          <Box key={sx} s={[W * 0.42, H * 0.62, 0.022]} p={[sx * W * 0.25, H * 0.46, D / 2 + 0.012]} c={p.primary} o={WOOD_OPTS} />
        ))}
        <Box s={[0.02, H * 0.7, D * 0.5]} p={[W / 2 + 0.011, H * 0.44, 0]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[0.32, H * 0.66, 0.03]} p={[W / 2 + 0.03, H * 0.46, 0]} c={HARDWARE} o={METAL_OPTS} />
        <Cyl s={[0.05, 0.008, 0.05]} p={[W * 0.28, H - 0.06, D * 0.28]} c={STEEL} o={STEEL_OPTS} />
      </group>
    );
  }
  const short = Math.min(W, D);
  return (
    <group>
      <Cyl s={[short * 0.96, H, D * 0.94]} p={[0, H / 2, 0]} c="#efeae1" o={COUNTER_OPTS} />
      <Cyl s={[W, 0.075, D]} p={[0, H - 0.0375, 0]} c="#f4f0e8" o={COUNTER_OPTS} />
      <Cyl s={[W - 0.12, 0.05, D - 0.12]} p={[0, H - 0.045, 0]} c="#cddbda" o={{ ...COUNTER_OPTS, roughness: 0.2 }} />
      <Cyl s={[W - 0.22, H * 0.72, D - 0.22]} p={[0, H * 0.42, 0]} c="#dfe9e8" o={{ ...COUNTER_OPTS, roughness: 0.18 }} />
      {!corner && (
        <group position={[0, 0, 0]}>
          <Cyl s={[0.08, 0.012, 0.08]} p={[W * 0.24, H - 0.075, 0]} c={STEEL} o={STEEL_OPTS} />
          <Cyl s={[0.03, 0.03, 0.03]} p={[W * 0.24, H - 0.06, 0]} c={BLACK} o={DARK_METAL_OPTS} />
        </group>
      )}
    </group>
  );
}

function BathtubFiller({ x, z, H, tall = false }) {
  return (
    <group position={[x, 0, z]}>
      <Cyl s={[0.16, 0.025, 0.16]} p={[0, 0.0125, 0]} c={HARDWARE} o={BRASS_OPTS} />
      <Cyl s={[0.05, tall ? 0.95 : 0.8, 0.05]} p={[0, tall ? 0.48 : 0.4, 0]} c={HARDWARE} o={BRASS_OPTS} />
      <Cyl s={[0.042, 0.2, 0.042]} p={[0, tall ? 0.95 : 0.8, 0.09]} r={[Math.PI / 2, 0, 0]} c={HARDWARE} o={BRASS_OPTS} />
      <Cyl s={[0.048, 0.12, 0.048]} p={[0, tall ? 0.9 : 0.76, 0.18]} c={HARDWARE} o={BRASS_OPTS} />
      {[-1, 1].map((side) => (
        <Cyl key={side} s={[0.05, 0.05, 0.05]} p={[side * 0.075, tall ? 0.62 : 0.56, 0]} r={[0, 0, Math.PI / 2]} c={HARDWARE} o={BRASS_OPTS} />
      ))}
    </group>
  );
}

function BasinAccessory({ x, z, y, r = 0.14 }) {
  return (
    <group position={[x, y, z]}>
      <Cyl s={[0.035, 0.025, 0.035]} p={[0, 0.0125, 0]} c={STEEL} o={STEEL_OPTS} />
      <Cyl s={[0.022, 0.17, 0.022]} p={[0, 0.085, 0]} c={STEEL} o={STEEL_OPTS} />
      <Cyl s={[0.021, 0.14, 0.021]} p={[0, 0.17, 0.07]} r={[Math.PI / 2, 0, 0]} c={STEEL} o={STEEL_OPTS} />
      <Cyl s={[0.024, 0.03, 0.024]} p={[0, 0.155, 0.135]} c={STEEL} o={STEEL_OPTS} />
      <Box s={[0.012, 0.012, 0.07]} p={[0, 0.07, 0.045]} r={[0.4, 0, 0]} c={STEEL} o={STEEL_OPTS} />
    </group>
  );
}

export function ExpandedBathFixture3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const fixture = t.fixture ?? "basin";
  const r = Math.min(W, D) / 2;

  if (fixture === "tub") {
    if (t.style === "clawfoot") {
      return (
        <group>
          <BathtubBody W={W} D={D} H={H - 0.1} finish={finish} />
          <group position={[0, 0.1, 0]}>
            <BathtubBody W={W} D={D} H={0.01} finish={finish} />
          </group>
          {[-1, 1].map((sx) =>
            [-1, 1].map((sz) => (
              <group key={`${sx}:${sz}`} position={[sx * W * 0.33, 0, sz * D * 0.3]}>
                <Sph s={[0.15, 0.14, 0.15]} p={[0, 0.1, 0]} c={HARDWARE} o={BRASS_OPTS} />
                <Cyl s={[0.055, 0.13, 0.055]} p={[0, 0.07, 0.02]} r={[0.3, 0, 0]} c={HARDWARE} o={BRASS_OPTS} />
                <Cyl s={[0.085, 0.04, 0.085]} p={[0, 0.02, 0.05]} c={HARDWARE} o={BRASS_OPTS} />
              </group>
            )),
          )}
          <Cyl s={[0.07, 0.07, 0.07]} p={[-W * 0.47, H - 0.06, 0]} r={[0, 0, Math.PI / 2]} c={HARDWARE} o={BRASS_OPTS} />
          <BathtubFiller x={-W * 0.56} z={0} H={H} tall />
          <Cyl s={[0.02, 0.5, 0.02]} p={[W * 0.44, H - 0.08, 0.1]} r={[0, 0, 0.06]} c={STEEL} o={STEEL_OPTS} />
        </group>
      );
    }
    if (t.style === "corner") {
      return (
        <group>
          <BathtubBody W={W} D={D} H={H} finish={finish} corner />
          <Cyl s={[0.04, 0.28, 0.04]} p={[W * 0.32, H + 0.12, -D * 0.34]} c={STEEL} o={STEEL_OPTS} />
          <Cyl s={[0.034, 0.16, 0.034]} p={[W * 0.32, H + 0.25, -D * 0.34 + 0.06]} r={[Math.PI / 2, 0, 0]} c={STEEL} o={STEEL_OPTS} />
        </group>
      );
    }
    return (
      <group>
        <BathtubBody W={W} D={D} H={H - 0.04} finish={finish} />
        <Box s={[W * 0.52, 0.04, D * 0.44]} p={[0, 0.02, 0]} c={BLACK} o={MATTE_OPTS} />
        <BathtubFiller x={-W * 0.56} z={0} H={H} tall />
      </group>
    );
  }

  if (fixture === "shower") {
    if (t.style === "screen") {
      return (
        <group>
          <BathtubBody W={W} D={D} H={0.56} finish={finish} />
          <Box s={[W * 0.5, 0.04, D * 0.44]} p={[0, 0.02, 0]} c={BLACK} o={MATTE_OPTS} />
          <Box s={[0.03, 1.85, D * 0.92]} p={[0, 0.58 + 0.925, -D * 0.02]} c={GLASS} o={GLASS_OPTS} />
          <Box s={[0.045, 1.85, 0.045]} p={[0, 0.58 + 0.925, -D * 0.46]} c={STEEL} o={STEEL_OPTS} />
          <Box s={[0.045, 0.045, D * 0.92]} p={[0, 0.6, -D * 0.02]} c={STEEL} o={STEEL_OPTS} />
          <Box s={[0.045, 0.045, D * 0.92]} p={[0, H - 0.02, -D * 0.02]} c={STEEL} o={STEEL_OPTS} />
          <Cyl s={[0.035, 0.26, 0.035]} p={[0.01, 1.5, -D * 0.38]} r={[0, 0, Math.PI / 2]} c={STEEL} o={STEEL_OPTS} />
          <Cyl s={[0.026, 1.1, 0.026]} p={[-W * 0.3, 1.1, -D * 0.44]} c={STEEL} o={STEEL_OPTS} />
          <Cyl s={[0.024, 0.3, 0.024]} p={[-W * 0.3, 1.62, -D * 0.38]} r={[0.9, 0, 0]} c={STEEL} o={STEEL_OPTS} />
          <Cyl s={[0.12, 0.035, 0.12]} p={[-W * 0.3, 1.78, -D * 0.28]} r={[0.3, 0, 0]} c={STEEL} o={STEEL_OPTS} />
          <Box s={[0.05, 0.16, 0.06]} p={[-W * 0.3, 1.05, -D * 0.44]} c={STEEL} o={STEEL_OPTS} />
        </group>
      );
    }
    const corner = t.style === "corner";
    return (
      <group>
        <Box s={[W, 0.06, D]} p={[0, 0.03, 0]} c="#e7e3db" o={COUNTER_OPTS} />
        <Box s={[W - 0.06, 0.03, D - 0.06]} p={[0, 0.075, 0]} c="#d5e0df" o={COUNTER_OPTS} />
        <Cyl s={[0.09, 0.008, 0.09]} p={[0, 0.094, 0]} c={STEEL} o={STEEL_OPTS} />
        {/* Tiled corner walls */}
        <Box s={[W, H, 0.05]} p={[0, H / 2, -D / 2 + 0.025]} c="#e8e5de" o={COUNTER_OPTS} />
        {[-1, 1].map((side) => (
          <Box key={side} s={[0.05, H, D]} p={[side * (W / 2 - 0.025), H / 2, 0]} c="#e8e5de" o={COUNTER_OPTS} />
        ))}
        {/* Wall tile grid hints */}
        {Array.from({ length: 5 }, (_, i) => (
          <Box key={i} s={[W - 0.06, 0.012, 0.012]} p={[0, 0.4 + i * 0.38, -D / 2 + 0.055]} c="#cdc8be" o={MATTE_OPTS} />
        ))}
        {/* Glass screens */}
        {corner ? (
          <>
            <Box s={[0.03, H - 0.07, D * 0.5]} p={[W / 2 - 0.02, 0.06 + (H - 0.07) / 2, D * 0.25]} c={GLASS} o={GLASS_OPTS} />
            <Box s={[W * 0.5, H - 0.07, 0.03]} p={[W * 0.25, 0.06 + (H - 0.07) / 2, D / 2 - 0.02]} c={GLASS} o={GLASS_OPTS} />
            <Cyl s={[0.03, 0.5, 0.03]} p={[W / 2 - 0.01, 1.15, D * 0.42]} c={STEEL} o={STEEL_OPTS} />
            <Cyl s={[0.03, 0.5, 0.03]} p={[W * 0.42, 1.15, D / 2 - 0.01]} c={STEEL} o={STEEL_OPTS} />
          </>
        ) : (
          <>
            <Box s={[0.03, H - 0.07, D * 0.62]} p={[-W * 0.28, 0.06 + (H - 0.07) / 2, D / 2 - 0.015]} c={GLASS} o={GLASS_OPTS} />
            <Box s={[0.03, H - 0.07, D * 0.62]} p={[W * 0.3, 0.06 + (H - 0.07) / 2, D / 2 - 0.015]} c={GLASS} o={GLASS_OPTS} />
            <Box s={[0.035, H - 0.04, 0.035]} p={[-W * 0.28, 0.06 + (H - 0.04) / 2, D / 2 - 0.015]} c={STEEL} o={STEEL_OPTS} />
            <Box s={[0.035, H - 0.04, 0.035]} p={[W * 0.3, 0.06 + (H - 0.04) / 2, D / 2 - 0.015]} c={STEEL} o={STEEL_OPTS} />
            <Box s={[W * 0.58, 0.035, 0.035]} p={[W * 0.01, H - 0.03, D / 2 - 0.015]} c={STEEL} o={STEEL_OPTS} />
            <Box s={[W * 0.58, 0.035, 0.035]} p={[W * 0.01, 0.08, D / 2 - 0.015]} c={STEEL} o={STEEL_OPTS} />
            <Cyl s={[0.035, 0.4, 0.035]} p={[-W * 0.22, 1.25, D / 2 - 0.03]} c={STEEL} o={STEEL_OPTS} />
            <Cyl s={[0.03, 0.28, 0.03]} p={[-W * 0.22, 1.2, D / 2 - 0.07]} r={[Math.PI / 2, 0, 0]} c={STEEL} o={STEEL_OPTS} />
          </>
        )}
        {/* Rain shower head and mixer */}
        <Cyl s={[0.03, 0.45, 0.03]} p={[0, H - 0.24, -D / 2 + 0.12]} r={[Math.PI / 2, 0, 0]} c={STEEL} o={STEEL_OPTS} />
        <Cyl s={[0.28, 0.025, 0.28]} p={[0, H - 0.26, -D / 2 + 0.34]} c={STEEL} o={STEEL_OPTS} />
        <Cyl s={[0.25, 0.01, 0.25]} p={[0, H - 0.28, -D / 2 + 0.34]} c="#aeb4b4" o={STEEL_OPTS} />
        <Box s={[0.16, 0.1, 0.045]} p={[0, 1.08, -D / 2 + 0.07]} c={STEEL} o={STEEL_OPTS} />
        {[-1, 1].map((side) => (
          <Cyl key={side} s={[0.045, 0.035, 0.045]} p={[side * 0.09, 1.08, -D / 2 + 0.1]} r={[Math.PI / 2, 0, 0]} c={STEEL} o={STEEL_OPTS} />
        ))}
        <Cyl s={[0.055, 0.12, 0.055]} p={[W * 0.32, 1.15, -D / 2 + 0.15]} c={STEEL} o={STEEL_OPTS} />
        <Box s={[0.035, 0.5, 0.03]} p={[W * 0.32, 1.18, -D / 2 + 0.04]} c={STEEL} o={STEEL_OPTS} />
        <Box s={[W * 0.42, 0.035, 0.035]} p={[W * 0.24, 0.95, -D / 2 + 0.06]} c={STEEL} o={STEEL_OPTS} />
        {/* Corner shelf and bottles */}
        <Box s={[W * 0.34, 0.025, D * 0.2]} p={[W * 0.28, 0.92, -D * 0.28]} c="#e7e2d8" o={COUNTER_OPTS} />
        {[0.1, 0.2].map((ratio, i) => (
          <Cyl key={ratio} s={[0.05, 0.17 - i * 0.03, 0.05]} p={[W * (0.2 + i * 0.12), 0.95, -D * 0.28]} c={i ? p.primary : "#d8d1c4"} o={MATTE_OPTS} />
        ))}
      </group>
    );
  }

  if (fixture === "vanity") {
    const floating = t.style === "floating";
    const basins = Math.max(1, Number(t.basins) || 1);
    const legH = floating ? 0 : 0.16;
    let bodyH = H - legH;
    let mirrorH = 0;
    if (t.mirror) {
      mirrorH = t.style === "double" ? 0.98 : 0.82;
      bodyH = H - legH - 0.12;
    }
    const bodyY = legH + bodyH / 2;
    const topY = legH + bodyH + 0.02;
    const cw = W / basins;
    const drawers = Math.max(1, Number(t.drawers) || 2);
    return (
      <group>
        {t.style === "legs" && <PostLegs W={W} D={D} h={legH} inset={0.06} t={0.05} c={p.dark} splay={0.04} round />}
        {floating && (
          <>
            <Box s={[W * 0.28, 0.08, D * 0.7]} p={[-W * 0.25, H - 0.04, -D * 0.1]} c={p.dark} o={DARK_METAL_OPTS} />
            <Box s={[W * 0.28, 0.08, D * 0.7]} p={[W * 0.25, H - 0.04, -D * 0.1]} c={p.dark} o={DARK_METAL_OPTS} />
          </>
        )}
        {!floating && t.style !== "legs" && <Box s={[W * 0.9, legH, D - 0.1]} p={[0, legH / 2, 0]} c={p.dark} o={WOOD_OPTS} />}
        <Box s={[W, bodyH, D]} p={[0, bodyY, 0]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[W + 0.02, 0.045, D + 0.02]} p={[0, topY, 0]} c={STONE} o={COUNTER_OPTS} />
        <Box s={[W, 0.16, 0.03]} p={[0, topY - 0.02 - 0.08, -D / 2 + 0.015]} c={STONE} o={COUNTER_OPTS} />
        {/* Panelled sides */}
        {[false, true].map((back) => (
          <Box key={String(back)} s={[W - 0.02, 0.022, 0.02]} p={[0, topY - 0.06, back ? D / 2 + 0.011 : -D / 2 - 0.011]} c={p.secondary} o={WOOD_OPTS} />
        ))}
        {/* Basin(s) and faucet(s) */}
        {Array.from({ length: basins }, (_, i) => {
          const cx = -W / 2 + cw * (i + 0.5);
          return (
            <group key={i}>
              <Box s={[cw * 0.72, 0.03, D * 0.56]} p={[cx, topY + 0.025, 0.01]} c="#f1ede5" o={COUNTER_OPTS} />
              <Cyl s={[cw * 0.66, 0.055, D * 0.5]} p={[cx, topY + 0.02, 0.01]} c="#e3ddd3" o={COUNTER_OPTS} />
              <Cyl s={[cw * 0.56, 0.02, D * 0.4]} p={[cx, topY + 0.036, 0.01]} c="#c9d4d3" o={{ ...COUNTER_OPTS, roughness: 0.2 }} />
              <Cyl s={[0.04, 0.006, 0.04]} p={[cx, topY + 0.043, 0.015]} c={STEEL} o={STEEL_OPTS} />
              <BasinAccessory x={cx} z={-D * 0.2} y={topY + 0.045} />
            </group>
          );
        })}
        {/* Drawers / doors */}
        {Array.from({ length: drawers }, (_, i) => {
          const col = i % Math.max(1, Math.round(drawers / 2));
          const cols = Math.max(1, Math.round(drawers / 2));
          const rows = Math.ceil(drawers / cols);
          const dw = (W - 0.06) / cols;
          const dh = (bodyH - 0.06) / rows;
          const row = Math.floor(i / cols);
          const x = -W / 2 + 0.03 + dw * (col + 0.5);
          const y = legH + 0.03 + dh * (rows - 1 - row) + dh / 2;
          return (
            <group key={i}>
              <Box s={[dw - 0.02, dh - 0.02, 0.024]} p={[x, y, D / 2 + 0.012]} c={p.secondary} o={WOOD_OPTS} />
              <Box s={[dw - 0.1, dh - 0.09, 0.008]} p={[x, y, D / 2 + 0.028]} c={p.primary} o={{ ...WOOD_OPTS, opacity: 0.55 }} />
              <PullHandle p={[x, y + dh * 0.28, D / 2 + 0.038]} axis="x" len={Math.min(0.16, dw * 0.45)} c={HARDWARE} o={BRASS_OPTS} />
            </group>
          );
        })}
        {/* Mirror */}
        {t.mirror && (
          <group position={[0, H - mirrorH / 2, -D / 2 + 0.03]}>
            <Box s={[W * 0.86, mirrorH, 0.06]} p={[0, 0, 0]} c={p.primary} o={WOOD_OPTS} />
            <Box s={[W * 0.8, mirrorH - 0.1, 0.02]} p={[0, 0, 0.04]} c={GLASS} o={MIRROR_OPTS} />
            <Box s={[W * 0.78, 0.022, 0.03]} p={[0, mirrorH / 2 - 0.07, 0.055]} c={BULB} o={EMISSIVE_BULB} />
            {[-1, 1].map((side) => (
              <Box key={side} s={[0.04, mirrorH, 0.04]} p={[side * W * 0.43, 0, 0.02]} c={p.dark} o={WOOD_OPTS} />
            ))}
          </group>
        )}
        {!t.mirror && (
          <>
            <Vessel x={W * 0.34} y={topY + 0.025} z={-D * 0.18} r={0.05} h={0.16} c={p.secondary} />
            <SurfaceStack x={-W * 0.32} y={topY + 0.025} z={-D * 0.16} w={0.22} d={0.16} />
          </>
        )}
      </group>
    );
  }

  if (fixture === "toilet" || fixture === "bidet") {
    const bidet = fixture === "bidet";
    const bowlH = H * 0.52;
    return (
      <group>
        {/* Wall-hung / back-to-wall pan */}
        {!bidet && (
          <>
            {t.style === "wall" ? (
              <></>
            ) : (
              <Box s={[W * 0.7, bowlH * 0.6, D * 0.34]} p={[0, bowlH * 0.3, -D / 2 + D * 0.18]} c="#f0ece4" o={COUNTER_OPTS} />
            )}
            <Box s={[W * 0.94, H * 0.42, D * 0.24]} p={[0, (bowlH + H * 0.42) / 2 - 0.06, -D / 2 + D * 0.1]} c="#f3efe7" o={COUNTER_OPTS} />
            <Cyl s={[W * 0.16, 0.05, 0.05]} p={[0, H * 0.86, -D / 2 + 0.07]} c={STEEL} o={STEEL_OPTS} />
          </>
        )}
        {bidet && (
          <Box s={[W * 0.86, bowlH * 0.7, D * 0.24]} p={[0, bowlH * 0.36, -D / 2 + D * 0.12]} c="#f1ede5" o={COUNTER_OPTS} />
        )}
        <Cyl s={[W * 0.92, bowlH, D * 0.66]} p={[0, bowlH * 0.55, D * 0.1]} c="#f2eee6" o={COUNTER_OPTS} />
        <Cyl s={[W * 0.84, bowlH * 0.9, D * 0.56]} p={[0, bowlH * 0.6, D * 0.12]} c="#faf7f1" o={COUNTER_OPTS} />
        <Cyl s={[W * 0.74, 0.06, D * 0.46]} p={[0, bowlH * 0.86, D * 0.12]} c={bidet ? "#e4eef0" : "#e9eef0"} o={{ ...COUNTER_OPTS, roughness: 0.18 }} />
        <Cyl s={[W * 0.6, 0.05, D * 0.34]} p={[0, bowlH * 0.72, D * 0.12]} c="#c7d5d5" o={{ ...COUNTER_OPTS, roughness: 0.2 }} />
        {!bidet && (
          <>
            <Cyl s={[W * 0.9, 0.075, D * 0.62]} p={[0, bowlH * 0.95 + 0.05, D * 0.1]} c="#f7f4ee" o={COUNTER_OPTS} />
            <Cyl s={[W * 0.86, 0.02, D * 0.56]} p={[0, bowlH * 0.95 + 0.04, D * 0.1]} c="#d9d5cd" o={MATTE_OPTS} />
            <Box s={[W * 0.3, 0.03, 0.14]} p={[0, bowlH * 0.95 + 0.085, -D * 0.1]} c="#ece8e0" o={COUNTER_OPTS} />
          </>
        )}
        {bidet && (
          <>
            <Cyl s={[0.036, 0.025, 0.036]} p={[0, bowlH * 1.1, D * 0.2]} c={STEEL} o={STEEL_OPTS} />
            <Cyl s={[0.022, 0.12, 0.022]} p={[0, bowlH * 1.1 + 0.06, D * 0.2]} c={STEEL} o={STEEL_OPTS} />
            <Cyl s={[0.02, 0.11, 0.02]} p={[0, bowlH * 1.1 + 0.12, D * 0.2 - 0.05]} r={[Math.PI / 2, 0, 0]} c={STEEL} o={STEEL_OPTS} />
            <Box s={[0.05, 0.02, 0.03]} p={[0.055, bowlH * 1.1 + 0.04, D * 0.2]} c={STEEL} o={STEEL_OPTS} />
            <Cyl s={[0.03, 0.02, 0.03]} p={[0, bowlH * 0.98, D * 0.18]} c={STEEL} o={STEEL_OPTS} />
          </>
        )}
      </group>
    );
  }

  if (fixture === "basin") {
    // Pedestal basin
    const basinY = H - 0.13;
    return (
      <group>
        <Cyl s={[0.11, H - 0.22, 0.11]} p={[0, (H - 0.22) / 2, -D * 0.12]} c="#f3efe7" o={COUNTER_OPTS} />
        <Box s={[W * 0.8, 0.1, D * 0.6]} p={[0, 0.05, -D * 0.1]} c="#f3efe7" o={COUNTER_OPTS} />
        <Box s={[W, 0.11, D]} p={[0, basinY, 0]} c="#f4f0e8" o={COUNTER_OPTS} />
        <Cyl s={[W * 0.84, 0.13, D * 0.84]} p={[0, basinY + 0.015, 0]} c="#f8f5ef" o={COUNTER_OPTS} />
        <Cyl s={[W * 0.68, 0.07, D * 0.68]} p={[0, basinY + 0.045, 0]} c="#e4ecec" o={{ ...COUNTER_OPTS, roughness: 0.18 }} />
        <Cyl s={[W * 0.58, 0.04, D * 0.58]} p={[0, basinY + 0.03, 0]} c="#c9d6d5" o={{ ...COUNTER_OPTS, roughness: 0.2 }} />
        <Cyl s={[0.035, 0.005, 0.035]} p={[0, basinY + 0.055, 0]} c={STEEL} o={STEEL_OPTS} />
        <BasinAccessory x={0} z={-D * 0.32} y={basinY + 0.05} />
        <Box s={[0.06, 0.03, 0.03]} p={[W * 0.3, basinY + 0.08, 0]} c={STEEL} o={STEEL_OPTS} />
        {/* Bottle and soap tray */}
        <Cyl s={[0.06, 0.16, 0.06]} p={[W * 0.24, basinY + 0.19, D * 0.12]} c={p.primary} o={MATTE_OPTS} />
        <Cyl s={[0.03, 0.05, 0.03]} p={[W * 0.24, basinY + 0.29, D * 0.12]} c={STEEL} o={STEEL_OPTS} />
        <Box s={[W * 0.26, 0.015, D * 0.16]} p={[-W * 0.28, basinY + 0.13, 0.02]} c={p.secondary} o={COUNTER_OPTS} />
      </group>
    );
  }

  if (fixture === "mirror") {
    // Illuminated mirrored cabinet with shelving
    const mountY = 1.34;
    return (
      <group position={[0, mountY, 0]}>
        <Box s={[W, H, D]} p={[0, 0, -D * 0.08]} c={p.primary} o={WOOD_OPTS} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Box s={[W / 2 - 0.015, H - 0.02, 0.026]} p={[side * W * 0.25, 0, D * 0.42]} c={GLASS} o={MIRROR_OPTS} />
            <Box s={[0.03, H - 0.12, 0.02]} p={[side * 0.04, 0, D * 0.47]} c={p.dark} o={WOOD_OPTS} />
          </group>
        ))}
        <Box s={[W - 0.04, 0.035, 0.03]} p={[0, H / 2 - 0.02, D * 0.45]} c={BULB} o={EMISSIVE_BULB} />
        <Box s={[W - 0.04, 0.035, 0.03]} p={[0, -H / 2 + 0.02, D * 0.45]} c={BULB} o={EMISSIVE_BULB} />
        {/* Open shelf ends with towels */}
        {[-1, 1].map((side) => (
          <group key={side}>
            <Box s={[0.14, H - 0.1, D * 0.7]} p={[side * (W / 2 - 0.09), 0, D * 0.12]} c={p.dark} o={WOOD_OPTS} />
            {[-0.16, 0.16].map((y) => (
              <group key={y}>
                <Box s={[0.13, 0.03, D * 0.66]} p={[side * (W / 2 - 0.09), y, D * 0.12]} c={p.secondary} o={WOOD_OPTS} />
                <Box s={[0.11, 0.12, 0.16]} p={[side * (W / 2 - 0.09), y + 0.075, D * 0.16]} c={LINEN} o={FABRIC_OPTS} />
              </group>
            ))}
          </group>
        ))}
      </group>
    );
  }

  // Heated towel ladder
  const rungs = Math.max(3, Number(t.rungs) || 6);
  const mountY = 1.15;
  return (
    <group position={[0, mountY, 0]}>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Cyl s={[0.03, H, 0.03]} p={[side * (W / 2 - 0.04), 0, 0]} c={HARDWARE} o={BRASS_OPTS} />
          {[-0.8, 0.8].map((ratio) => (
            <Box key={ratio} s={[0.05, 0.04, 0.1]} p={[side * (W / 2 - 0.04), H * ratio * 0.5, -D * 0.35]} c={HARDWARE} o={BRASS_OPTS} />
          ))}
        </group>
      ))}
      {Array.from({ length: rungs }, (_, i) => {
        const y = -H / 2 + 0.09 + ((H - 0.18) * i) / Math.max(1, rungs - 1);
        return (
          <Cyl key={i} s={[0.024, W - 0.08, 0.024]} p={[0, y, 0]} r={[0, 0, Math.PI / 2]} c={HARDWARE} o={BRASS_OPTS} />
        );
      })}
      {/* Draped towel */}
      <group position={[0.02, -H * 0.12, 0.02]}>
        <Box s={[W * 0.44, 0.34, 0.035]} p={[0, 0.18, 0.03]} c={p.secondary} o={FABRIC_OPTS} />
        <Box s={[W * 0.44, 0.3, 0.035]} p={[-0.02, -0.08, 0.035]} c={p.secondary} o={FABRIC_OPTS} />
        <Box s={[W * 0.44, 0.016, 0.04]} p={[0, 0.34, 0.02]} c={p.primary} o={FABRIC_OPTS} />
      </group>
      <Box s={[0.04, 0.06, 0.06]} p={[W / 2 - 0.04, H / 2 - 0.04, -D * 0.2]} c={HARDWARE} o={BRASS_OPTS} />
      <Cyl s={[0.05, 0.035, 0.05]} p={[W / 2 - 0.04, H / 2 + 0.03, -D * 0.15]} c={STEEL} o={STEEL_OPTS} />
    </group>
  );
}

// ===========================================================================
// Hall storage
// ===========================================================================
export function ExpandedHallStorage3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const style = t.style ?? "console";
  const hooks = Math.max(0, Number(t.hooks) || 0);

  const Hook = ({ x, y, z, side = 1 }) => (
    <group position={[x, y, z]}>
      <Cyl s={[0.022, 0.1, 0.022]} p={[0, 0, 0.045]} r={[Math.PI / 2, 0, 0]} c={HARDWARE} o={BRASS_OPTS} />
      <Sph s={[0.05, 0.05, 0.05]} p={[0, 0.03, 0.095]} c={HARDWARE} o={BRASS_OPTS} />
      <Cyl s={[0.018, 0.055, 0.018]} p={[0, -0.035, 0.075]} r={[0.5, 0, 0]} c={HARDWARE} o={BRASS_OPTS} />
      {side < 0 && <Box s={[0.008, 0.008, 0.008]} p={[0, 0, 0]} />}
    </group>
  );

  if (style === "coat-rack") {
    return (
      <group>
        <Cyl s={[0.07, H - 0.04, 0.07]} p={[0, (H - 0.04) / 2 + 0.02, 0]} c={p.dark} o={WOOD_OPTS} />
        <Cyl s={[W, 0.05, D]} p={[0, 0.025, 0]} c={p.dark} o={WOOD_OPTS} />
        <Cyl s={[W * 0.72, 0.04, D * 0.72]} p={[0, 0.06, 0]} c={BLACK} o={DARK_METAL_OPTS} />
        <Sph s={[0.08, 0.09, 0.08]} p={[0, H - 0.01, 0]} c={p.primary} o={WOOD_OPTS} />
        {Array.from({ length: hooks }, (_, i) => {
          const rad = (i / hooks) * Math.PI * 2;
          const y = H * 0.82 + (i % 2) * 0.1;
          return (
            <group key={i} rotation={[0, rad, 0]}>
              <Cyl s={[0.028, 0.2, 0.028]} p={[0, y, 0.09]} r={[1.02, 0, 0]} c={p.dark} o={WOOD_OPTS} />
              <Sph s={[0.06, 0.06, 0.06]} p={[0, y + 0.04, 0.18]} c={p.dark} o={WOOD_OPTS} />
            </group>
          );
        })}
        <Cyl s={[W * 0.62, 0.03, D * 0.62]} p={[0, 0.36, 0]} c={p.dark} o={WOOD_OPTS} />
        {/* Draped coat / scarf */}
        <Box s={[0.34, 0.62, 0.14]} p={[0.1, H * 0.65, 0.16]} r={[0.04, 0.2, 0.03]} c={p.secondary} o={FABRIC_OPTS} />
        <Box s={[0.26, 0.3, 0.12]} p={[-0.14, H * 0.62, 0.1]} r={[0.03, -0.25, -0.04]} c={p.primary} o={FABRIC_OPTS} />
      </group>
    );
  }

  if (style === "hall-tree") {
    const seatY = 0.46;
    const panelY = 1.25;
    return (
      <group>
        <Box s={[W, 0.05, D]} p={[0, 0.025, 0]} c={p.dark} o={WOOD_OPTS} />
        <Box s={[W, 0.06, D]} p={[0, seatY, 0.02]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[W - 0.04, 0.06, D - 0.04]} p={[0, seatY + 0.06, 0.02]} c={p.secondary} o={FABRIC_OPTS} />
        {[-1, 1].map((side) => (
          <Box key={side} s={[0.06, seatY, D - 0.06]} p={[side * (W / 2 - 0.035), seatY / 2, 0]} c={p.primary} o={WOOD_OPTS} />
        ))}
        <Box s={[W, 0.09, 0.035]} p={[0, 0.12, -D / 2 + 0.06]} c={p.primary} o={WOOD_OPTS} />
        {[-1, 1].map((side) => (
          <Box key={side} s={[0.06, H - seatY - 0.04, D * 0.72]} p={[side * (W / 2 - 0.035), seatY + (H - seatY) / 2, -D * 0.14]} c={p.primary} o={WOOD_OPTS} />
        ))}
        {/* Back panel */}
        <Box s={[W - 0.1, panelY - seatY - 0.1, 0.05]} p={[0, seatY + (panelY - seatY) / 2 + 0.05, -D * 0.32]} c={p.dark} o={WOOD_OPTS} />
        {Array.from({ length: Math.max(1, hooks) }, (_, i) => {
          const x = -W * 0.3 + (W * 0.6 * i) / Math.max(1, hooks - 1);
          return <Hook key={i} x={x} y={panelY - 0.14} z={-D * 0.32 + 0.025} />;
        })}
        {/* Top shelf and crown */}
        <Box s={[W, 0.05, D]} p={[0, H - 0.025, 0]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[W + 0.04, 0.05, D + 0.04]} p={[0, H - 0.075, 0]} c={p.dark} o={WOOD_OPTS} />
        <Box s={[W * 0.14, 0.16, D * 0.5]} p={[-W * 0.26, H + 0.045, 0]} c={p.secondary} o={FABRIC_OPTS} />
        <Vessel x={W * 0.26} y={H} z={0} r={0.07} h={0.22} c={p.primary} />
        {/* Storage basket below bench */}
        <Box s={[W * 0.5, 0.2, D * 0.5]} p={[-W * 0.16, 0.18, 0.02]} c="#b99b72" o={MATTE_OPTS} />
        <Box s={[W * 0.5, 0.025, D * 0.5]} p={[-W * 0.16, 0.29, 0.02]} c="#8a6f4c" o={MATTE_OPTS} />
        <Box s={[W * 0.3, 0.19, D * 0.5]} p={[W * 0.24, 0.175, 0.02]} c={p.dark} o={WOOD_OPTS} />
        <Sph s={[0.04, 0.04, 0.03]} p={[W * 0.24, 0.2, D * 0.28]} c={HARDWARE} o={BRASS_OPTS} />
      </group>
    );
  }

  if (style === "shoe-bench") {
    const seatY = 0.38;
    const shelves = [0.1, 0.24];
    return (
      <group>
        {[-1, 1].map((side) => (
          <Box key={side} s={[0.05, seatY, D]} p={[side * (W / 2 - 0.025), seatY / 2, 0]} c={p.primary} o={WOOD_OPTS} />
        ))}
        <Box s={[W, 0.05, D]} p={[0, seatY, 0]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[W - 0.04, 0.07, D - 0.04]} p={[0, seatY + 0.06, 0]} c={p.secondary} o={FABRIC_OPTS} />
        {[0.03, 0.16, 0.28].map((y) => (
          <Box key={y} s={[W - 0.1, 0.025, D - 0.04]} p={[0, y, 0]} c={p.dark} o={WOOD_OPTS} />
        ))}
        <Box s={[0.03, seatY - 0.06, D - 0.04]} p={[0, seatY / 2, 0]} c={p.dark} o={WOOD_OPTS} />
        {/* Shoes */}
        {shelves.map((y, row) => (
          <group key={y}>
            {[-1, 1].map((side) => (
              <group key={side} position={[side * W * 0.24, y + 0.012, 0]}>
                <Box s={[0.24, 0.07, 0.1]} p={[0, 0.035, 0]} c={row ? p.primary : BLACK} o={FABRIC_OPTS} />
                <Box s={[0.14, 0.1, 0.1]} p={[-0.04, 0.09, 0]} c={row ? p.primary : BLACK} o={FABRIC_OPTS} />
                <Box s={[0.24, 0.02, 0.105]} p={[0, 0.01, 0]} c="#d8cbb8" o={MATTE_OPTS} />
              </group>
            ))}
          </group>
        ))}
        {/* Upholstered back panel with hooks */}
        <Box s={[W, 0.48, 0.05]} p={[0, seatY + 0.3, -D / 2 + 0.03]} c={p.primary} o={FABRIC_OPTS} />
        {Array.from({ length: Math.max(3, hooks) }).map((_, i, arr) => (
          <Hook key={i} x={-W * 0.36 + (W * 0.72 * i) / Math.max(1, arr.length - 1)} y={seatY + 0.34} z={-D / 2 + 0.055} />
        ))}
        <Box s={[W, 0.04, 0.1]} p={[0, seatY + 0.55, -D / 2 + 0.08]} c={p.dark} o={WOOD_OPTS} />
        <Vessel x={W * 0.34} y={seatY + 0.57} z={-D / 2 + 0.08} r={0.05} h={0.15} c={p.secondary} />
      </group>
    );
  }

  if (style === "console") {
    const topY = H;
    return (
      <group>
        <Box s={[W, 0.045, D]} p={[0, topY - 0.0225, 0]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[W - 0.06, 0.09, D - 0.06]} p={[0, topY - 0.09, 0]} c={p.secondary} o={WOOD_OPTS} />
        <Box s={[W - 0.16, 0.07, D - 0.1]} p={[-W * 0.18, topY - 0.17, 0]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[W - 0.16, 0.07, D - 0.1]} p={[W * 0.18, topY - 0.17, 0]} c={p.primary} o={WOOD_OPTS} />
        <PullHandle p={[-W * 0.18, topY - 0.17, D / 2 - 0.04]} axis="x" len={0.16} c={HARDWARE} o={BRASS_OPTS} />
        <PullHandle p={[W * 0.18, topY - 0.17, D / 2 - 0.04]} axis="x" len={0.16} c={HARDWARE} o={BRASS_OPTS} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Cyl s={[0.03, topY - 0.1, 0.03]} p={[side * (W / 2 - 0.06), (topY - 0.1) / 2, D / 2 - 0.04]} c={p.dark} o={WOOD_OPTS} />
            <Cyl s={[0.03, topY - 0.1, 0.03]} p={[side * (W / 2 - 0.06), (topY - 0.1) / 2, -D / 2 + 0.04]} c={p.dark} o={WOOD_OPTS} />
            <Cyl s={[0.036, 0.03, 0.036]} p={[side * (W / 2 - 0.06), 0.015, D / 2 - 0.04]} c={HARDWARE} o={BRASS_OPTS} />
          </group>
        ))}
        <Box s={[W - 0.14, 0.025, D - 0.06]} p={[0, 0.26, 0]} c={p.dark} o={WOOD_OPTS} />
        <Box s={[W - 0.08, 0.03, 0.03]} p={[0, 0.2, D / 2 - 0.04]} c={HARDWARE} o={BRASS_OPTS} />
        {/* Styling */}
        <Vessel x={-W * 0.3} y={topY} z={0} r={0.07} h={0.24} c={p.secondary} />
        <SurfaceStack x={W * 0.28} y={topY} z={0.01} w={0.28} d={0.2} rot={0.1} />
        <Box s={[0.24, 0.18, 0.03]} p={[W * 0.06, topY + 0.12, -D / 2 + 0.05]} r={[-0.1, 0, 0]} c={p.dark} o={WOOD_OPTS} />
      </group>
    );
  }

  if (style === "ottoman") {
    return (
      <group>
        {[-1, 1].map((sx) =>
          [-1, 1].map((sz) => (
            <Cyl key={`${sx}:${sz}`} s={[0.05, 0.07, 0.05]} p={[sx * (W / 2 - 0.1), 0.035, sz * (D / 2 - 0.09)]} c={p.dark} o={WOOD_OPTS} />
          )),
        )}
        <Box s={[W, H - 0.1, D]} p={[0, 0.07 + (H - 0.1) / 2, 0]} c={p.primary} o={FABRIC_OPTS} />
        <Box s={[W - 0.02, 0.06, D - 0.02]} p={[0, H - 0.05, 0]} c={p.secondary} o={FABRIC_OPTS} />
        <Box s={[W - 0.012, 0.016, D - 0.012]} p={[0, H - 0.085, 0]} c={p.dark} o={{ ...FABRIC_OPTS, opacity: 0.5 }} />
        {Array.from({ length: 4 }, (_, i) =>
          Array.from({ length: 2 }, (_, j) => (
            <Sph key={`${i}:${j}`} s={[0.03, 0.02, 0.03]} p={[-W * 0.32 + (W * 0.64 * i) / 3, H - 0.02, -D * 0.2 + j * D * 0.4]} c={p.dark} o={FABRIC_OPTS} />
          )),
        )}
        <Box s={[W * 0.72, 0.08, D * 0.8]} p={[0, 0.07 + 0.04, 0]} c={p.dark} o={FABRIC_OPTS} />
        <Box s={[W - 0.04, 0.045, D - 0.04]} p={[0, 0.1, 0]} c={p.primary} o={FABRIC_OPTS} />
        {/* Folded throw and tray */}
        <Box s={[0.42, 0.05, 0.3]} p={[-W * 0.24, H + 0.025, 0.02]} c={p.dark} o={FABRIC_OPTS} />
        <Box s={[0.42, 0.012, 0.3]} p={[-W * 0.24, H + 0.06, 0.02]} c={p.secondary} o={FABRIC_OPTS} />
        <Box s={[0.34, 0.025, 0.22]} p={[W * 0.22, H + 0.012, 0]} c={WOOD_DARK} o={WOOD_OPTS} />
        <SurfaceStack x={W * 0.22} y={H + 0.025} z={0} w={0.22} d={0.14} />
      </group>
    );
  }

  // Trunk coffee table
  const lidY = H - 0.03;
  return (
    <group>
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <Box key={`${sx}:${sz}`} s={[0.08, 0.05, 0.08]} p={[sx * (W / 2 - 0.07), 0.025, sz * (D / 2 - 0.06)]} c={BLACK} o={DARK_METAL_OPTS} />
        )),
      )}
      <Box s={[W, H - 0.07, D]} p={[0, 0.05 + (H - 0.07) / 2, 0]} c={WOOD_MID} o={WOOD_OPTS} />
      {/* Planks on the front */}
      {Array.from({ length: 3 }, (_, i) => (
        <Box key={i} s={[W - 0.03, 0.01, 0.02]} p={[0, 0.13 + i * 0.1, D / 2 + 0.006]} c={WOOD_DARK} o={WOOD_OPTS} />
      ))}
      {/* Domed lid represented by stepped slabs */}
      <Box s={[W + 0.02, 0.07, D + 0.02]} p={[0, lidY, 0]} c={p.primary} o={WOOD_OPTS} />
      <Box s={[W - 0.04, 0.03, D - 0.04]} p={[0, H - 0.005, 0]} c={WOOD_MID} o={WOOD_OPTS} />
      {/* Metal straps, corner caps and latches */}
      {[-0.32, 0, 0.32].map((ratio) => (
        <group key={ratio}>
          <Box s={[0.06, H - 0.08, 0.014]} p={[W * ratio, 0.05 + (H - 0.08) / 2, D / 2 + 0.008]} c={BLACK} o={DARK_METAL_OPTS} />
          <Box s={[0.06, 0.07, 0.014]} p={[W * ratio, lidY, D / 2 + 0.018]} c={BLACK} o={DARK_METAL_OPTS} />
        </group>
      ))}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box s={[0.05, H - 0.07, D + 0.012]} p={[side * (W / 2 - 0.01), 0.05 + (H - 0.07) / 2, 0]} c={BLACK} o={DARK_METAL_OPTS} />
          <Box s={[0.02, 0.03, 0.09]} p={[side * (W / 2 + 0.035), 0.34, 0]} c={BLACK} o={DARK_METAL_OPTS} />
        </group>
      ))}
      {[-0.24, 0.24].map((ratio) => (
        <group key={ratio}>
          <Box s={[0.06, 0.11, 0.014]} p={[W * ratio, H - 0.1, D / 2 + 0.018]} c={HARDWARE} o={BRASS_OPTS} />
          <Sph s={[0.03, 0.03, 0.02]} p={[W * ratio, H - 0.11, D / 2 + 0.032]} c={HARDWARE} o={BRASS_OPTS} />
        </group>
      ))}
      {/* Top styling: books and tray */}
      <SurfaceStack x={-W * 0.24} y={H} z={0.02} w={0.32} d={0.24} rot={0.08} />
      <Box s={[0.4, 0.028, 0.26]} p={[W * 0.22, H + 0.014, 0]} c={BLACK} o={MATTE_OPTS} />
      <Vessel x={W * 0.16} y={H + 0.028} z={0} r={0.05} h={0.14} c={p.secondary} />
      <Vessel x={W * 0.28} y={H + 0.028} z={0.02} r={0.04} h={0.11} c={p.primary} />
      <Sph s={[0.055, 0.055, 0.055]} p={[W * 0.04, H + 0.055, -0.02]} c={STEEL} o={STEEL_OPTS} />
    </group>
  );
}
