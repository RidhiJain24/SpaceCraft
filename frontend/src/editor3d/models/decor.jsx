import { Box, Cyl, Frustum, Sph } from "../primitives";
import { ROOM_HEIGHT } from "../constants";
import {
  BULB,
  DARK_METAL_OPTS,
  EMISSIVE_BULB,
  FABRIC_OPTS,
  HARDWARE,
  LEAF_A,
  LEAF_B,
  LEAF_C,
  LINEN,
  MIRROR_OPTS,
  SOIL,
  WOOD_DARK,
  paletteFor,
} from "./palette";

const LAMP_TRIM_OPTS = { roughness: 0.85 };

function FloorLamp({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const dia = Math.min(W, D);
  const shadeH = 0.3;
  const shadeBottom = H - shadeH - 0.01;
  const poleH = Math.max(0.2, shadeBottom - 0.03);
  return (
    <group>
      <Cyl s={[dia * 0.72, 0.035, dia * 0.72]} p={[0, 0.0175, 0]} c="#2f2c29" o={DARK_METAL_OPTS} />
      <Cyl s={[0.028, poleH, 0.028]} p={[0, 0.03 + poleH / 2, 0]} c={HARDWARE} o={{ roughness: 0.4, metalness: 0.5 }} />
      <Sph s={[0.13, 0.15, 0.13]} p={[0, shadeBottom + 0.02, 0]} c={BULB} o={EMISSIVE_BULB} cast={false} />
      <Frustum s={[dia * 0.98, shadeH, dia * 0.98]} p={[0, H - shadeH / 2, 0]} c={p.primary} o={LAMP_TRIM_OPTS} />
      <Cyl s={[dia * 0.97, 0.018, dia * 0.97]} p={[0, H - shadeH + 0.008, 0]} c={p.dark} o={LAMP_TRIM_OPTS} cast={false} />
      <Cyl s={[dia * 0.68, 0.018, dia * 0.68]} p={[0, H - 0.008, 0]} c={p.dark} o={LAMP_TRIM_OPTS} cast={false} />
    </group>
  );
}

function TableLamp({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const dia = Math.min(W, D);
  const shadeH = 0.21;
  const shadeBottom = H - shadeH;
  return (
    <group>
      <Cyl s={[dia * 0.62, 0.035, dia * 0.62]} p={[0, 0.0175, 0]} c={p.dark} o={{ roughness: 0.55 }} />
      <Sph s={[dia * 0.46, 0.2, dia * 0.46]} p={[0, 0.15, 0]} c={HARDWARE} o={{ roughness: 0.36, metalness: 0.55 }} />
      <Cyl s={[0.028, 0.12, 0.028]} p={[0, 0.29, 0]} c={HARDWARE} o={{ roughness: 0.4, metalness: 0.55 }} />
      <Sph s={[0.085, 0.1, 0.085]} p={[0, shadeBottom + 0.025, 0]} c={BULB} o={EMISSIVE_BULB} cast={false} />
      <Frustum s={[dia * 0.98, shadeH, dia * 0.98]} p={[0, H - shadeH / 2, 0]} c={p.primary} o={LAMP_TRIM_OPTS} />
      <Cyl s={[dia * 0.97, 0.016, dia * 0.97]} p={[0, shadeBottom + 0.008, 0]} c={p.dark} o={LAMP_TRIM_OPTS} cast={false} />
      <Cyl s={[dia * 0.66, 0.016, dia * 0.66]} p={[0, H - 0.008, 0]} c={p.dark} o={LAMP_TRIM_OPTS} cast={false} />
    </group>
  );
}

function PendantLight({ W, D, finish, roomHeight = ROOM_HEIGHT }) {
  const p = paletteFor(finish);
  const dia = Math.min(W, D);
  const shadeH = 0.19;
  const shadeY = Math.max(1.6, roomHeight - 0.86);
  const cordTop = roomHeight - 0.02;
  const cordBottom = shadeY + shadeH * 0.3;
  const cordH = Math.max(0.05, cordTop - cordBottom);
  return (
    <group>
      <Cyl s={[0.13, 0.035, 0.13]} p={[0, roomHeight - 0.0175, 0]} c={p.dark} o={{ roughness: 0.5, metalness: 0.3 }} />
      <Cyl s={[0.02, cordH, 0.02]} p={[0, cordBottom + cordH / 2, 0]} c="#2f2c29" o={DARK_METAL_OPTS} cast={false} />
      <Cyl s={[0.055, 0.07, 0.055]} p={[0, shadeY + shadeH * 0.45, 0]} c={p.dark} o={{ roughness: 0.45, metalness: 0.4 }} />
      <Sph s={[0.13, 0.15, 0.13]} p={[0, shadeY - 0.03, 0]} c={BULB} o={EMISSIVE_BULB} cast={false} />
      <Frustum s={[dia * 0.98, shadeH, dia * 0.98]} p={[0, shadeY, 0]} c={p.primary} o={LAMP_TRIM_OPTS} />
      <Cyl s={[dia * 0.97, 0.016, dia * 0.97]} p={[0, shadeY - shadeH / 2 + 0.008, 0]} c={p.dark} o={LAMP_TRIM_OPTS} cast={false} />
    </group>
  );
}

function AreaRug({ W, D, finish }) {
  const p = paletteFor(finish);
  return (
    <group>
      <Box s={[W, 0.014, D]} p={[0, 0.008, 0]} c={p.primary} o={{ roughness: 1 }} cast={false} />
      <Box s={[W * 0.86, 0.004, D * 0.8]} p={[0, 0.017, 0]} c={p.secondary} o={{ roughness: 1 }} cast={false} />
      <Box s={[W * 0.7, 0.003, D * 0.64]} p={[0, 0.0205, 0]} c={p.primary} o={{ roughness: 1 }} cast={false} />
      {[-1, 1].map((side) => (
        <Box
          key={side}
          s={[W * 0.045, 0.003, D * 0.5]}
          p={[side * W * 0.25, 0.023, 0]}
          c={p.dark}
          o={{ roughness: 1 }}
          cast={false}
        />
      ))}
    </group>
  );
}

function RoundRug({ W, D, finish }) {
  const p = paletteFor(finish);
  const dia = Math.min(W, D);
  return (
    <group>
      <Cyl s={[dia, 0.014, dia]} p={[0, 0.008, 0]} c={p.primary} o={{ roughness: 1 }} cast={false} />
      <Cyl s={[dia * 0.8, 0.004, dia * 0.8]} p={[0, 0.017, 0]} c={p.secondary} o={{ roughness: 1 }} cast={false} />
      <Cyl s={[dia * 0.62, 0.004, dia * 0.62]} p={[0, 0.019, 0]} c={p.dark} o={{ roughness: 1 }} cast={false} />
      <Cyl s={[dia * 0.48, 0.003, dia * 0.48]} p={[0, 0.022, 0]} c={p.primary} o={{ roughness: 1 }} cast={false} />
    </group>
  );
}

function IndoorPlant({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const dia = Math.min(W, D);
  const potD = dia * 0.56;
  const potH = Math.min(0.34, H * 0.32);
  const spread = dia;
  const foliageY = H - 0.3;
  const puffs = [
    [0, 0.03, 0, 0.62, LEAF_A],
    [-0.2, -0.06, 0.14, 0.5, LEAF_B],
    [0.22, -0.1, -0.1, 0.46, LEAF_C],
    [0.05, -0.16, 0.2, 0.44, LEAF_A],
    [-0.12, -0.14, -0.18, 0.48, LEAF_B],
  ];
  return (
    <group>
      <Frustum
        s={[potD, potH, potD]}
        p={[0, potH / 2, 0]}
        r={[Math.PI, 0, 0]}
        c={p.primary}
        o={{ roughness: 0.72 }}
      />
      <Cyl
        s={[potD * 1.06, 0.045, potD * 1.06]}
        p={[0, potH - 0.022, 0]}
        c={p.secondary}
        o={{ roughness: 0.7 }}
      />
      <Cyl s={[potD * 0.86, 0.02, potD * 0.86]} p={[0, potH + 0.005, 0]} c={SOIL} o={{ roughness: 1 }} />
      <Cyl
        s={[0.035, Math.max(0.15, H * 0.36), 0.035]}
        p={[0, potH + Math.max(0.15, H * 0.36) / 2, 0]}
        c="#6d5741"
        o={{ roughness: 0.85 }}
      />
      {puffs.map(([ox, oy, oz, size, color], i) => (
        <Sph
          key={i}
          s={[size * spread, size * spread * 0.86, size * spread]}
          p={[ox * spread, foliageY + oy, oz * spread]}
          c={color}
          o={{ roughness: 0.94 }}
        />
      ))}
    </group>
  );
}

function FloorMirror({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const frameH = H - 0.08;
  const frameY = 0.06 + frameH / 2;
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box
            s={[0.075, 0.05, Math.max(0.18, D)]}
            p={[side * W * 0.32, 0.025, 0]}
            c={p.primary}
            o={{ roughness: 0.6 }}
          />
          <Box
            s={[0.05, H * 0.98, 0.05]}
            p={[side * (W / 2 - 0.01), H * 0.49, 0]}
            c={p.primary}
            o={{ roughness: 0.6 }}
          />
          <Sph
            s={[0.07, 0.07, 0.07]}
            p={[side * (W / 2 - 0.01), H - 0.015, 0]}
            c={p.primary}
            o={{ roughness: 0.55 }}
          />
        </group>
      ))}
      <group rotation={[-0.055, 0, 0]}>
        <Box s={[W - 0.04, frameH, 0.055]} p={[0, frameY, 0]} c={p.primary} o={{ roughness: 0.58 }} />
        <Box
          s={[W - 0.13, frameH - 0.13, 0.014]}
          p={[0, frameY, 0.036]}
          c="#cfd6d6"
          o={MIRROR_OPTS}
        />
        <Box
          s={[W - 0.2, 0.035, 0.012]}
          p={[0, frameY + frameH * 0.32, 0.042]}
          c="#ffffff"
          o={{ roughness: 0.2, opacity: 0.35, transparent: true, depthWrite: false }}
          cast={false}
        />
      </group>
    </group>
  );
}

function FallbackModel({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const bodyH = Math.min(Math.max(0.3, H - 0.08), 0.9);
  const legH = 0.08;
  return (
    <group>
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <Box
            key={`${sx}:${sz}`}
            s={[0.055, legH, 0.055]}
            p={[sx * (W / 2 - 0.1), legH / 2, sz * (D / 2 - 0.1)]}
            c={WOOD_DARK}
            o={{ roughness: 0.6 }}
          />
        )),
      )}
      <Box
        s={[W * 0.94, bodyH, D * 0.94]}
        p={[0, legH + bodyH / 2, 0]}
        c={p.primary}
        o={FABRIC_OPTS}
      />
      <Box
        s={[W * 0.82, 0.055, D * 0.82]}
        p={[0, legH + bodyH + 0.0275, 0]}
        c={p.secondary}
        o={FABRIC_OPTS}
      />
      <Box
        s={[0.12, 0.05, 0.03]}
        p={[0, legH + bodyH * 0.55, D * 0.47 + 0.014]}
        c={HARDWARE}
        o={{ roughness: 0.4, metalness: 0.5 }}
      />
    </group>
  );
}

export const DECOR_MODELS = {
  "floor-lamp": FloorLamp,
  "table-lamp": TableLamp,
  "pendant-light": PendantLight,
  "area-rug": AreaRug,
  "round-rug": RoundRug,
  "indoor-plant": IndoorPlant,
  "floor-mirror": FloorMirror,
};

export { FallbackModel, LINEN };
