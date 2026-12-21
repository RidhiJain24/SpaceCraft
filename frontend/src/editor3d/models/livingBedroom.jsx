import { Box, Cyl, Sph } from "../primitives";
import {
  FABRIC_OPTS,
  HARDWARE,
  LINEN,
  MATTRESS,
  METAL_OPTS,
  WOOD_DARK,
  paletteFor,
} from "./palette";

export function Legs({ W, D, h = 0.12, t = 0.055, inset = 0.09, c = WOOD_DARK }) {
  const x = Math.max(0.01, W / 2 - inset - t / 2);
  const z = Math.max(0.01, D / 2 - inset - t / 2);
  return (
    <>
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <Box
            key={`${sx}:${sz}`}
            s={[t, h, t]}
            p={[sx * x, h / 2, sz * z]}
            c={c}
            o={{ roughness: 0.6 }}
          />
        )),
      )}
    </>
  );
}

export function SofaModel({ W, D, H, finish, seats = 3 }) {
  const p = paletteFor(finish);
  const legH = 0.1;
  const armW = W < 1.15 ? 0.13 : 0.16;
  const baseH = 0.24;
  const baseTop = legH + baseH;
  const seatH = 0.15;
  const innerW = Math.max(0.2, W - armW * 2);
  const gap = 0.025;
  const seatW = (innerW - gap * (seats + 1)) / seats;
  const seatD = Math.max(0.2, D - 0.24);
  const seatZ = D / 2 - 0.03 - seatD / 2;
  const backH = Math.max(0.32, H - baseTop);
  const cushionBackH = Math.max(0.2, backH - 0.12);
  const armTop = Math.min(H - 0.14, baseTop + 0.32);

  return (
    <group>
      <Legs W={W} D={D} h={legH} t={0.05} inset={0.08} />
      <Box s={[W, baseH, D]} p={[0, legH + baseH / 2, 0]} c={p.primary} o={FABRIC_OPTS} />
      <Box
        s={[W, backH, 0.18]}
        p={[0, baseTop + backH / 2, -D / 2 + 0.09]}
        c={p.primary}
        o={FABRIC_OPTS}
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box
            s={[armW, armTop - legH, D]}
            p={[side * (W / 2 - armW / 2), (armTop + legH) / 2, 0]}
            c={p.primary}
            o={FABRIC_OPTS}
          />
          <Box
            s={[armW + 0.02, 0.04, D + 0.02]}
            p={[side * (W / 2 - armW / 2), armTop + 0.02, 0]}
            c={p.dark}
            o={FABRIC_OPTS}
          />
        </group>
      ))}
      {Array.from({ length: seats }, (_, i) => {
        const x = -innerW / 2 + gap + seatW / 2 + i * (seatW + gap);
        return (
          <group key={i}>
            <Box
              s={[seatW, seatH, seatD]}
              p={[x, baseTop + seatH / 2, seatZ]}
              c={p.secondary}
              o={FABRIC_OPTS}
            />
            <Box
              s={[seatW - 0.02, cushionBackH, 0.14]}
              p={[x, baseTop + seatH + cushionBackH / 2 - 0.02, -D / 2 + 0.36]}
              r={[-0.12, 0, 0]}
              c={p.secondary}
              o={FABRIC_OPTS}
            />
          </group>
        );
      })}
      {seats >= 2 && (
        <>
          <Box
            s={[0.32, 0.3, 0.12]}
            p={[-innerW / 2 + 0.26, baseTop + seatH + 0.16, -D / 2 + 0.55]}
            r={[-0.3, 0.25, 0.16]}
            c={p.dark}
            o={FABRIC_OPTS}
          />
          <Box
            s={[0.32, 0.3, 0.12]}
            p={[innerW / 2 - 0.26, baseTop + seatH + 0.16, -D / 2 + 0.55]}
            r={[-0.3, -0.25, -0.16]}
            c={p.primary}
            o={FABRIC_OPTS}
          />
        </>
      )}
    </group>
  );
}

function SectionalSofa({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const legH = 0.1;
  const chaiseW = W * 0.36;
  const mainD = D * 0.46;
  const mainZ = -D / 2 + mainD / 2;
  const baseH = 0.24;
  const seatTop = legH + baseH + 0.15;
  const armW = 0.16;
  const backH = Math.max(0.32, H - legH - baseH);

  return (
    <group>
      <Legs W={W} D={D} h={legH} t={0.05} inset={0.08} />
      <Box s={[W, baseH, mainD]} p={[0, legH + baseH / 2, mainZ]} c={p.primary} o={FABRIC_OPTS} />
      <Box
        s={[W, backH, 0.18]}
        p={[0, legH + baseH + backH / 2, -D / 2 + 0.09]}
        c={p.primary}
        o={FABRIC_OPTS}
      />
      <Box
        s={[armW, 0.34, mainD]}
        p={[-W / 2 + armW / 2, legH + baseH + 0.1, mainZ]}
        c={p.primary}
        o={FABRIC_OPTS}
      />
      <Box
        s={[armW, 0.34, D]}
        p={[W / 2 - armW / 2, legH + baseH + 0.1, 0]}
        c={p.primary}
        o={FABRIC_OPTS}
      />
      {Array.from({ length: 3 }, (_, i) => {
        const cw = (W - armW * 2 - 0.1) / 3;
        const cx = -W / 2 + armW + 0.05 + cw / 2 + i * (cw + 0.02);
        if (cx > W / 2 - chaiseW) return null;
        return (
          <group key={i}>
            <Box
              s={[cw, 0.15, mainD - 0.2]}
              p={[cx, legH + baseH + 0.075, mainZ + 0.06]}
              c={p.secondary}
              o={FABRIC_OPTS}
            />
            <Box
              s={[cw - 0.02, Math.max(0.2, backH - 0.1), 0.14]}
              p={[cx, seatTop + backH / 2 - 0.06, -D / 2 + 0.36]}
              r={[-0.12, 0, 0]}
              c={p.secondary}
              o={FABRIC_OPTS}
            />
          </group>
        );
      })}
      <group position={[W / 2 - chaiseW, 0, 0]}>
        <Box
          s={[chaiseW - 0.02, baseH, D - mainD]}
          p={[0, legH + baseH / 2, mainD / 2]}
          c={p.primary}
          o={FABRIC_OPTS}
        />
        <Box
          s={[chaiseW - 0.18, 0.15, D - mainD - 0.08]}
          p={[0.04, legH + baseH + 0.075, mainD / 2]}
          c={p.secondary}
          o={FABRIC_OPTS}
        />
        <Box
          s={[chaiseW - 0.18, 0.16, 0.5]}
          p={[0.04, legH + baseH + 0.2, -D / 2 + 0.36]}
          r={[-0.12, 0, 0]}
          c={p.secondary}
          o={FABRIC_OPTS}
        />
      </group>
      <Box
        s={[0.32, 0.3, 0.12]}
        p={[-W / 2 + armW + 0.25, seatTop + 0.16, -D / 2 + 0.55]}
        r={[-0.3, 0.25, 0.16]}
        c={p.dark}
        o={FABRIC_OPTS}
      />
    </group>
  );
}

function Recliner({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const legH = 0.09;
  return (
    <group>
      <Legs W={W * 0.92} D={D * 0.86} h={legH} t={0.055} inset={0.08} />
      <Box
        s={[W - 0.14, 0.28, D * 0.78]}
        p={[0, legH + 0.14, -D * 0.04]}
        c={p.primary}
        o={FABRIC_OPTS}
      />
      <Box
        s={[W - 0.32, 0.16, D * 0.52]}
        p={[0, legH + 0.36, -D * 0.06]}
        c={p.secondary}
        o={FABRIC_OPTS}
      />
      <group position={[0, legH + 0.34, -D / 2 + 0.14]} rotation={[-0.18, 0, 0]}>
        <Box
          s={[W - 0.26, 0.6, 0.16]}
          p={[0, 0.3, 0]}
          c={p.primary}
          o={FABRIC_OPTS}
        />
        <Box
          s={[W - 0.4, 0.44, 0.08]}
          p={[0, 0.3, 0.11]}
          c={p.secondary}
          o={FABRIC_OPTS}
        />
      </group>
      <Box
        s={[W - 0.22, 0.15, D * 0.34]}
        p={[0, legH + 0.22, D / 2 - D * 0.14]}
        r={[-0.22, 0, 0]}
        c={p.primary}
        o={FABRIC_OPTS}
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box
            s={[0.14, 0.34, D * 0.7]}
            p={[side * (W / 2 - 0.07), legH + 0.3, -D * 0.06]}
            c={p.primary}
            o={FABRIC_OPTS}
          />
          <Box
            s={[0.16, 0.035, D * 0.72]}
            p={[side * (W / 2 - 0.07), Math.min(H - 0.18, legH + 0.49), -D * 0.06]}
            c={WOOD_DARK}
            o={{ roughness: 0.6 }}
          />
        </group>
      ))}
    </group>
  );
}

function CoffeeTable({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const topT = 0.05;
  return (
    <group>
      <Legs W={W} D={D} h={H - topT} t={0.06} inset={0.07} c={p.primary} />
      <Box s={[W, topT, D]} p={[0, H - topT / 2, 0]} c={p.primary} o={{ roughness: 0.58 }} />
      <Box
        s={[W * 0.8, 0.035, D * 0.72]}
        p={[0, 0.16, 0]}
        c={p.dark}
        o={{ roughness: 0.62 }}
      />
      <Box
        s={[W * 0.32, 0.035, D * 0.42]}
        p={[-W * 0.18, H + 0.018, 0.02]}
        r={[0, 0.22, 0]}
        c={p.secondary}
        o={{ roughness: 0.75 }}
      />
      <Box
        s={[W * 0.28, 0.03, D * 0.38]}
        p={[-W * 0.18, H + 0.048, 0.02]}
        r={[0, 0.08, 0]}
        c="#f1eade"
        o={{ roughness: 0.85 }}
      />
    </group>
  );
}

function MediaConsole({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const legH = 0.1;
  const bodyH = H - legH - 0.03;
  const doors = 3;
  const dw = (W - 0.08 - 0.02 * (doors - 1)) / doors;
  return (
    <group>
      <Legs W={W * 0.94} D={D * 0.86} h={legH} t={0.05} inset={0.07} c={WOOD_DARK} />
      <Box
        s={[W, bodyH, D]}
        p={[0, legH + bodyH / 2, 0]}
        c={p.primary}
        o={{ roughness: 0.66 }}
      />
      <Box
        s={[W + 0.03, 0.03, D + 0.02]}
        p={[0, H - 0.015, 0]}
        c={p.primary}
        o={{ roughness: 0.58 }}
      />
      {Array.from({ length: doors }, (_, i) => {
        const x = -W / 2 + 0.04 + dw / 2 + i * (dw + 0.02);
        return (
          <group key={i}>
            <Box
              s={[dw, bodyH - 0.08, 0.018]}
              p={[x, legH + bodyH / 2, D / 2 + 0.009]}
              c={p.secondary}
              o={{ roughness: 0.72 }}
            />
            <Box
              s={[0.022, 0.09, 0.03]}
              p={[x + (i % 2 === 0 ? dw * 0.3 : -dw * 0.3), legH + bodyH * 0.62, D / 2 + 0.028]}
              c={HARDWARE}
              o={METAL_OPTS}
            />
          </group>
        );
      })}
    </group>
  );
}

function Ottoman({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const legH = 0.08;
  return (
    <group>
      <Legs W={W} D={D} h={legH} t={0.055} inset={0.08} />
      <Box
        s={[W, H - legH - 0.07, D]}
        p={[0, legH + (H - legH - 0.07) / 2, 0]}
        c={p.primary}
        o={FABRIC_OPTS}
      />
      <Box
        s={[W + 0.015, 0.085, D + 0.015]}
        p={[0, H - 0.0425, 0]}
        c={p.secondary}
        o={FABRIC_OPTS}
      />
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <Sph
            key={`${sx}:${sz}`}
            s={[0.045, 0.02, 0.045]}
            p={[sx * W * 0.22, H + 0.008, sz * D * 0.2]}
            c={p.dark}
            o={FABRIC_OPTS}
          />
        )),
      )}
    </group>
  );
}

function BedModel({ W, D, H, finish, pillows = 2 }) {
  const p = paletteFor(finish);
  const headT = 0.1;
  const pillowW = pillows > 1 ? W * 0.38 : Math.min(0.62, W * 0.6);
  const pillowOffset = pillows > 1 ? W * 0.22 : 0;
  const duvetD = D * 0.62;
  const duvetZ = D / 2 - 0.04 - duvetD / 2;
  return (
    <group>
      <Legs W={W} D={D} h={0.07} t={0.07} inset={0.05} />
      <Box
        s={[W, 0.2, D]}
        p={[0, 0.17, 0]}
        c={WOOD_DARK}
        o={{ roughness: 0.65 }}
      />
      <Box
        s={[W - 0.08, 0.22, D - 0.16]}
        p={[0, 0.38, 0.03]}
        c={MATTRESS}
        o={{ roughness: 0.95 }}
      />
      <Box
        s={[W, Math.max(0.6, H + 0.46), headT]}
        p={[0, 0.1 + Math.max(0.6, H + 0.46) / 2, -D / 2 + headT / 2]}
        c={p.primary}
        o={FABRIC_OPTS}
      />
      <Box
        s={[W - 0.18, Math.max(0.3, H + 0.12), 0.03]}
        p={[0, 0.58, -D / 2 + headT + 0.015]}
        c={p.secondary}
        o={FABRIC_OPTS}
      />
      <Box
        s={[W - 0.04, 0.08, duvetD]}
        p={[0, 0.5, duvetZ]}
        c={p.primary}
        o={FABRIC_OPTS}
      />
      <Box
        s={[W - 0.02, 0.035, duvetD * 0.14]}
        p={[0, 0.548, duvetZ - duvetD / 2 + duvetD * 0.11]}
        c={p.secondary}
        o={FABRIC_OPTS}
      />
      <Box
        s={[W - 0.03, 0.05, D * 0.14]}
        p={[0, 0.552, duvetZ + duvetD / 2 - 0.04]}
        c={p.dark}
        o={FABRIC_OPTS}
      />
      {Array.from({ length: pillows }, (_, i) => {
        const x = pillows > 1 ? (i === 0 ? -pillowOffset : pillowOffset) : 0;
        return (
          <Box
            key={i}
            s={[pillowW, 0.13, 0.4]}
            p={[x, 0.55, -D / 2 + 0.38]}
            r={[-0.26, 0, 0]}
            c={LINEN}
            o={FABRIC_OPTS}
          />
        );
      })}
      {pillows > 1 && (
        <Box
          s={[0.34, 0.1, 0.26]}
          p={[0, 0.58, -D / 2 + 0.56]}
          r={[-0.2, 0, 0]}
          c={p.secondary}
          o={FABRIC_OPTS}
        />
      )}
    </group>
  );
}

function WardrobeModel({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const bodyH = H - 0.05;
  const doorW = (W - 0.1) / 2;
  const doorH = bodyH - 0.14;
  return (
    <group>
      <Box s={[W * 0.94, 0.07, D * 0.86]} p={[0, 0.035, 0]} c={p.dark} o={{ roughness: 0.7 }} />
      <Box
        s={[W, bodyH, D]}
        p={[0, 0.05 + bodyH / 2, 0]}
        c={p.primary}
        o={{ roughness: 0.66 }}
      />
      <Box
        s={[W + 0.04, 0.06, D + 0.03]}
        p={[0, H - 0.03, 0]}
        c={p.primary}
        o={{ roughness: 0.58 }}
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box
            s={[doorW, doorH, 0.03]}
            p={[side * (doorW / 2 + 0.012), 0.09 + doorH / 2, D / 2 + 0.015]}
            c={p.primary}
            o={{ roughness: 0.62 }}
          />
          <Box
            s={[doorW - 0.13, doorH * 0.56, 0.016]}
            p={[side * (doorW / 2 + 0.012), 0.09 + doorH * 0.53, D / 2 + 0.034]}
            c={p.secondary}
            o={{ roughness: 0.7 }}
          />
          <Box
            s={[0.024, Math.min(0.34, doorH * 0.22), 0.035]}
            p={[side * 0.055, 0.09 + doorH * 0.52, D / 2 + 0.05]}
            c={HARDWARE}
            o={METAL_OPTS}
          />
        </group>
      ))}
    </group>
  );
}

function Nightstand({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const legH = 0.09;
  const bodyH = H - legH - 0.035;
  const drawerH = (bodyH - 0.09) / 2;
  return (
    <group>
      <Legs W={W} D={D} h={legH} t={0.045} inset={0.055} />
      <Box
        s={[W, bodyH, D]}
        p={[0, legH + bodyH / 2, 0]}
        c={p.primary}
        o={{ roughness: 0.64 }}
      />
      <Box
        s={[W + 0.025, 0.035, D + 0.02]}
        p={[0, H - 0.0175, 0]}
        c={p.primary}
        o={{ roughness: 0.56 }}
      />
      {[0, 1].map((row) => (
        <group key={row}>
          <Box
            s={[W - 0.07, drawerH, 0.022]}
            p={[0, legH + 0.045 + drawerH / 2 + row * (drawerH + 0.025), D / 2 + 0.011]}
            c={p.secondary}
            o={{ roughness: 0.7 }}
          />
          <Sph
            s={[0.045, 0.045, 0.045]}
            p={[0, legH + 0.045 + drawerH / 2 + row * (drawerH + 0.025), D / 2 + 0.045]}
            c={HARDWARE}
            o={METAL_OPTS}
          />
        </group>
      ))}
    </group>
  );
}

function Dresser({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const legH = 0.1;
  const bodyH = H - legH - 0.035;
  const rows = 3;
  const cols = 2;
  const dw = (W - 0.1 - (cols - 1) * 0.02) / cols;
  const dh = (bodyH - 0.08 - (rows - 1) * 0.018) / rows;
  return (
    <group>
      <Legs W={W} D={D} h={legH} t={0.05} inset={0.07} />
      <Box
        s={[W, bodyH, D]}
        p={[0, legH + bodyH / 2, 0]}
        c={p.primary}
        o={{ roughness: 0.64 }}
      />
      <Box
        s={[W + 0.03, 0.035, D + 0.02]}
        p={[0, H - 0.0175, 0]}
        c={p.primary}
        o={{ roughness: 0.56 }}
      />
      {Array.from({ length: rows }, (_, row) =>
        Array.from({ length: cols }, (_, col) => {
          const x = -W / 2 + 0.05 + dw / 2 + col * (dw + 0.02);
          const y = legH + 0.04 + dh / 2 + row * (dh + 0.018);
          return (
            <group key={`${row}:${col}`}>
              <Box
                s={[dw, dh, 0.022]}
                p={[x, y, D / 2 + 0.011]}
                c={p.secondary}
                o={{ roughness: 0.7 }}
              />
              <Sph
                s={[0.04, 0.04, 0.04]}
                p={[x, y, D / 2 + 0.042]}
                c={HARDWARE}
                o={METAL_OPTS}
              />
            </group>
          );
        }),
      )}
    </group>
  );
}

function LampshadeHint() {
  return null;
}

export const LIVING_BEDROOM_MODELS = {
  sofa: (props) => <SofaModel {...props} seats={3} />,
  loveseat: (props) => <SofaModel {...props} seats={2} />,
  "sectional-sofa": SectionalSofa,
  armchair: (props) => <SofaModel {...props} seats={1} />,
  recliner: Recliner,
  "coffee-table": CoffeeTable,
  "media-console": MediaConsole,
  ottoman: Ottoman,
  bed: (props) => <BedModel {...props} pillows={2} />,
  "king-bed": (props) => <BedModel {...props} pillows={2} />,
  "single-bed": (props) => <BedModel {...props} pillows={1} />,
  wardrobe: WardrobeModel,
  "tall-wardrobe": WardrobeModel,
  nightstand: Nightstand,
  dresser: Dresser,
};

export { LampshadeHint };
