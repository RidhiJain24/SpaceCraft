import { Box, Cyl, Sph } from "../primitives";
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
  METAL_OPTS,
  MIRROR_OPTS,
  STEEL,
  STONE,
  WOOD_DARK,
  WOOD_LIGHT,
  WOOD_MID,
} from "./palette";

export const COUNTER_OPTS = { roughness: 0.5, metalness: 0.05 };
export const APPLIANCE_OPTS = { roughness: 0.42, metalness: 0.32 };
export const STEEL_OPTS = { roughness: 0.32, metalness: 0.7 };
export const WOOD_OPTS = { roughness: 0.64, metalness: 0 };
export const MATTE_OPTS = { roughness: 0.86, metalness: 0 };
export const BRASS_OPTS = { roughness: 0.38, metalness: 0.6 };

// Four straight or tapered legs at the corners of a W x D footprint.
export function PostLegs({
  W,
  D,
  h,
  inset = 0.08,
  t = 0.05,
  c = WOOD_DARK,
  splay = 0,
  round = false,
  taper = false,
}) {
  const x = Math.max(0.02, W / 2 - inset - t / 2);
  const z = Math.max(0.02, D / 2 - inset - t / 2);
  return (
    <>
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <group
            key={`${sx}:${sz}`}
            position={[sx * (x + splay), h / 2, sz * (z + splay)]}
            rotation={[sz * (splay > 0 ? -0.14 : 0), 0, sx * (splay > 0 ? 0.14 : 0)]}
          >
            {round ? (
              taper ? (
                <Cyl s={[t * 1.25, h, t * 1.25]} p={[0, 0, 0]} c={c} o={WOOD_OPTS} />
              ) : (
                <Cyl s={[t, h, t]} p={[0, 0, 0]} c={c} o={WOOD_OPTS} />
              )
            ) : (
              <Box s={[t, h, t]} p={[0, 0, 0]} c={c} o={WOOD_OPTS} />
            )}
            {taper && round && (
              <Cyl s={[t * 0.8, 0.03, t * 0.8]} p={[0, -h / 2 + 0.02, 0]} c={c} o={WOOD_OPTS} />
            )}
          </group>
        )),
      )}
    </>
  );
}

// Metal or timber sled / frame base expressed under a body.
export function SledFrame({ W, D, h, c = BLACK, t = 0.03 }) {
  const x = W / 2 - t / 2;
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box s={[t, h, t]} p={[side * (x - 0.02), h / 2, -D / 2 + 0.04]} c={c} o={DARK_METAL_OPTS} />
          <Box s={[t, h, t]} p={[side * (x - 0.02), h / 2, D / 2 - 0.04]} c={c} o={DARK_METAL_OPTS} />
          <Box s={[t, t, D - 0.08]} p={[side * (x - 0.02), 0.015, 0]} c={c} o={DARK_METAL_OPTS} />
        </group>
      ))}
      <Box s={[W - 0.06, t, t]} p={[0, 0.015, D / 2 - 0.04]} c={c} o={DARK_METAL_OPTS} />
      <Box s={[W - 0.06, t, t]} p={[0, 0.015, -D / 2 + 0.04]} c={c} o={DARK_METAL_OPTS} />
    </>
  );
}

// Small pull handle mounted on a door/drawer front. axis: "x" horizontal or "y" vertical.
export function PullHandle({ p, axis = "y", len = 0.12, c = HARDWARE, o = METAL_OPTS }) {
  return axis === "y" ? (
    <Box s={[0.018, len, 0.026]} p={p} c={c} o={o} />
  ) : (
    <Box s={[len, 0.018, 0.026]} p={p} c={c} o={o} />
  );
}

// Row of upright books standing on a shelf. Occupies x from -span/2..span/2.
export function Books({ x = 0, y, z = 0, span = 0.5, height = 0.24, depth = 0.16, seed = 0 }) {
  const count = Math.max(3, Math.round(span / 0.055));
  const bw = span / count;
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const bh = height * (0.72 + ((i * 5 + seed) % 4) * 0.08);
        return (
          <Box
            key={i}
            s={[bw * 0.82, bh, depth * (0.82 + ((i + seed) % 3) * 0.05)]}
            p={[x - span / 2 + bw * (i + 0.5), y + bh / 2, z]}
            c={BOOK_COLORS[(i + seed) % BOOK_COLORS.length]}
            o={{ roughness: 0.82 }}
          />
        );
      })}
    </>
  );
}

// Pair of folded linens or a small stack of books for styling surfaces.
export function SurfaceStack({ x, y, z, w = 0.3, d = 0.2, rot = 0, c = "#f1eade" }) {
  return (
    <group position={[x, y, z]} rotation={[0, rot, 0]}>
      <Box s={[w, 0.026, d]} p={[0, 0.013, 0]} c={c} o={MATTE_OPTS} />
      <Box s={[w * 0.92, 0.024, d * 0.92]} p={[0.01, 0.038, 0.005]} c="#8a7560" o={{ roughness: 0.8 }} />
      <Box s={[w * 0.84, 0.02, d * 0.86]} p={[-0.008, 0.06, 0]} c={c} o={MATTE_OPTS} />
    </group>
  );
}

// Small ceramic vessel (vase, bowl, mug) used on tables and shelves.
export function Vessel({ x = 0, y = 0, z = 0, r = 0.07, h = 0.18, c = "#e9e2d6", neck = 0.55 }) {
  return (
    <group position={[x, y, z]}>
      <Cyl s={[r, 0.012, r]} p={[0, 0.006, 0]} c={c} o={COUNTER_OPTS} />
      <Sph s={[r * 2, h, r * 2]} p={[0, h / 2, 0]} c={c} o={COUNTER_OPTS} />
      <Cyl s={[r * neck, h * 0.28, r * neck]} p={[0, h * 1.02, 0]} c={c} o={COUNTER_OPTS} />
    </group>
  );
}

// Loose scatter cushion leaning against a backrest.
export function ScatterCushion({ x, y, z, w = 0.36, h = 0.34, t = 0.12, ry = 0, rz = 0.18, c }) {
  return (
    <Box
      s={[w, h, t]}
      p={[x, y, z]}
      r={[-0.28, ry, rz]}
      c={c}
      o={FABRIC_OPTS}
    />
  );
}

export { BLACK, BULB, EMISSIVE_BULB, FABRIC_OPTS, GLASS, GLASS_OPTS, HARDWARE, METAL_OPTS, MIRROR_OPTS, STEEL, STONE, WOOD_DARK, WOOD_LIGHT, WOOD_MID };
