import { Box, Cyl, Sph } from "../primitives";
import {
  BOOK_COLORS,
  CERAMIC,
  CERAMIC_OPTS,
  CHROME,
  FABRIC_OPTS,
  GLASS,
  GLASS_OPTS,
  HARDWARE,
  LINEN,
  METAL_OPTS,
  STEEL,
  STONE,
  WOOD_DARK,
  WOOD_MID,
  paletteFor,
} from "./palette";
import { Legs } from "./livingBedroom";

const COUNTER_OPTS = { roughness: 0.5, metalness: 0.05 };
const APPLIANCE_OPTS = { roughness: 0.42, metalness: 0.32 };
const STEEL_OPTS = { roughness: 0.32, metalness: 0.7 };

function Desk({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const topT = 0.05;
  const pedW = Math.min(0.44, W * 0.32);
  const pedD = D * 0.82;
  const pedX = W / 2 - pedW / 2 - 0.06;
  const pedH = H - topT - 0.03;
  const drawerH = (pedH - 0.08) / 3;
  return (
    <group>
      <Box s={[W, topT, D]} p={[0, H - topT / 2, 0]} c={p.primary} o={{ roughness: 0.56 }} />
      {[-1, 1].map((side) => (
        <Box
          key={side}
          s={[0.055, H - topT, 0.055]}
          p={[-W / 2 + 0.08, (H - topT) / 2, side * (D / 2 - 0.08)]}
          c={WOOD_DARK}
          o={{ roughness: 0.6 }}
        />
      ))}
      <Box
        s={[pedW, pedH, pedD]}
        p={[pedX, (H - topT) / 2, 0]}
        c={p.primary}
        o={{ roughness: 0.64 }}
      />
      {Array.from({ length: 3 }, (_, row) => {
        const y = 0.04 + drawerH / 2 + row * (drawerH + 0.015);
        return (
          <group key={row}>
            <Box
              s={[pedW - 0.06, drawerH - 0.01, 0.02]}
              p={[pedX, y, pedD / 2 + 0.01]}
              c={p.secondary}
              o={{ roughness: 0.7 }}
            />
            <Box
              s={[pedW * 0.32, 0.022, 0.03]}
              p={[pedX, y, pedD / 2 + 0.028]}
              c={HARDWARE}
              o={METAL_OPTS}
            />
          </group>
        );
      })}
      <Box
        s={[Math.max(0.1, W * 0.48), 0.32, 0.028]}
        p={[(pedX - pedW / 2 - W / 2 + 0.08) / 2, H - topT - 0.18, -D / 2 + 0.1]}
        c={p.dark}
        o={{ roughness: 0.66 }}
      />
      <Box
        s={[W * 0.24, 0.022, D * 0.28]}
        p={[-W * 0.12, H + 0.011, 0.03]}
        r={[0, 0.16, 0]}
        c={LINEN}
        o={{ roughness: 0.9 }}
      />
      <Cyl s={[0.075, 0.095, 0.075]} p={[W * 0.14, H + 0.0475, -D * 0.14]} c={p.secondary} o={{ roughness: 0.4 }} />
    </group>
  );
}

function LShapedDesk({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const topT = 0.05;
  const mainD = D * 0.42;
  const returnW = W * 0.42;
  const pedW = Math.min(0.42, W * 0.28);
  const pedD = mainD * 0.8;
  const pedX = W / 2 - pedW / 2 - 0.07;
  const pedZ = -D / 2 + mainD * 0.48;
  const pedH = H - topT - 0.03;
  const drawerH = (pedH - 0.08) / 3;
  return (
    <group>
      <Box
        s={[W, topT, mainD]}
        p={[0, H - topT / 2, -D / 2 + mainD / 2]}
        c={p.primary}
        o={{ roughness: 0.56 }}
      />
      <Box
        s={[returnW, topT, D - mainD]}
        p={[-W / 2 + returnW / 2, H - topT / 2, mainD / 2]}
        c={p.primary}
        o={{ roughness: 0.56 }}
      />
      {[
        [-W / 2 + 0.075, D / 2 - 0.075],
        [-W / 2 + 0.075, -D / 2 + 0.075],
        [W / 2 - 0.075, -D / 2 + 0.075],
      ].map(([x, z], i) => (
        <Box
          key={i}
          s={[0.055, H - topT, 0.055]}
          p={[x, (H - topT) / 2, z]}
          c={WOOD_DARK}
          o={{ roughness: 0.6 }}
        />
      ))}
      <Box
        s={[pedW, pedH, pedD]}
        p={[pedX, (H - topT) / 2, pedZ]}
        c={p.primary}
        o={{ roughness: 0.64 }}
      />
      {Array.from({ length: 3 }, (_, row) => {
        const y = 0.04 + drawerH / 2 + row * (drawerH + 0.015);
        return (
          <group key={row}>
            <Box
              s={[pedW - 0.06, drawerH - 0.01, 0.02]}
              p={[pedX, y, pedZ + pedD / 2 + 0.01]}
              c={p.secondary}
              o={{ roughness: 0.7 }}
            />
            <Box
              s={[pedW * 0.3, 0.022, 0.03]}
              p={[pedX, y, pedZ + pedD / 2 + 0.028]}
              c={HARDWARE}
              o={METAL_OPTS}
            />
          </group>
        );
      })}
      <Box
        s={[W * 0.42, 0.3, 0.028]}
        p={[W * 0.2, H - topT - 0.17, -D / 2 + mainD * 0.35]}
        c={p.dark}
        o={{ roughness: 0.66 }}
      />
      <Box
        s={[W * 0.24, 0.022, D * 0.16]}
        p={[-W / 2 + returnW * 0.5, H + 0.011, D * 0.22]}
        r={[0, -0.1, 0]}
        c={LINEN}
        o={{ roughness: 0.9 }}
      />
      <Box
        s={[W * 0.2, 0.022, D * 0.1]}
        p={[-W / 2 + returnW * 0.54, H + 0.036, D * 0.22]}
        r={[0, 0.08, 0]}
        c={p.secondary}
        o={{ roughness: 0.85 }}
      />
    </group>
  );
}

function OfficeChair({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const R = Math.min(W, D) * 0.42;
  const backH = Math.max(0.3, H - 0.54);
  return (
    <group>
      <Cyl s={[0.12, 0.08, 0.12]} p={[0, 0.09, 0]} c="#2a2827" o={METAL_OPTS} />
      {[0, 1, 2, 3, 4].map((i) => (
        <group key={i} rotation={[0, (i * Math.PI * 2) / 5, 0]}>
          <Box
            s={[R, 0.035, 0.055]}
            p={[R / 2, 0.075, 0]}
            c="#2a2827"
            o={METAL_OPTS}
          />
          <Cyl
            s={[0.06, 0.05, 0.06]}
            p={[R, 0.032, 0]}
            r={[Math.PI / 2, 0, 0]}
            c="#1f1d1b"
            o={{ roughness: 0.7 }}
          />
        </group>
      ))}
      <Cyl s={[0.065, 0.34, 0.065]} p={[0, 0.3, 0]} c="#3a3734" o={METAL_OPTS} />
      <Box
        s={[W * 0.86, 0.1, D * 0.86]}
        p={[0, 0.5, 0.02]}
        c={p.primary}
        o={FABRIC_OPTS}
      />
      <group position={[0, 0.53, -D / 2 + 0.13]} rotation={[-0.1, 0, 0]}>
        <Box
          s={[W * 0.82, backH, 0.085]}
          p={[0, backH / 2, 0]}
          c={p.primary}
          o={FABRIC_OPTS}
        />
        <Box
          s={[W * 0.56, backH * 0.5, 0.05]}
          p={[0, backH * 0.56, 0.06]}
          c={p.secondary}
          o={FABRIC_OPTS}
        />
      </group>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box
            s={[0.045, 0.2, 0.045]}
            p={[side * (W / 2 - 0.05), 0.58, 0.04]}
            c="#2a2827"
            o={METAL_OPTS}
          />
          <Box
            s={[0.07, 0.045, 0.3]}
            p={[side * (W / 2 - 0.05), 0.69, 0.06]}
            c="#2a2827"
            o={{ roughness: 0.7 }}
          />
        </group>
      ))}
    </group>
  );
}

function FilingCabinet({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const bodyH = H - 0.04;
  const drawerH = (bodyH - 0.1) / 2;
  return (
    <group>
      <Box s={[W - 0.05, 0.06, D - 0.06]} p={[0, 0.03, 0]} c="#1b1a18" />
      <Box
        s={[W, bodyH, D]}
        p={[0, 0.04 + bodyH / 2, 0]}
        c={p.primary}
        o={APPLIANCE_OPTS}
      />
      {[0, 1].map((row) => {
        const y = 0.09 + drawerH / 2 + row * (drawerH + 0.02);
        return (
          <group key={row}>
            <Box
              s={[W - 0.06, drawerH, 0.024]}
              p={[0, y, D / 2 + 0.012]}
              c={p.secondary}
              o={APPLIANCE_OPTS}
            />
            <Box
              s={[W * 0.64, 0.024, 0.035]}
              p={[0, y + drawerH * 0.18, D / 2 + 0.04]}
              c={STEEL}
              o={STEEL_OPTS}
            />
            <Box
              s={[W * 0.3, 0.06, 0.012]}
              p={[0, y - drawerH * 0.2, D / 2 + 0.028]}
              c={p.dark}
              o={{ roughness: 0.6 }}
            />
          </group>
        );
      })}
    </group>
  );
}

function Bathtub({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const bodyH = H - 0.12;
  const rimT = 0.1;
  return (
    <group>
      <Box s={[W, bodyH, D]} p={[0, bodyH / 2, 0]} c={p.primary} o={{ roughness: 0.45 }} />
      <Box
        s={[W - 0.19, 0.015, D - 0.19]}
        p={[0, H - 0.112, 0]}
        c={CERAMIC}
        o={CERAMIC_OPTS}
      />
      {[-1, 1].map((side) => (
        <Box
          key={`z:${side}`}
          s={[W, 0.12, rimT]}
          p={[0, H - 0.06, side * (D / 2 - rimT / 2)]}
          c={p.primary}
          o={{ roughness: 0.45 }}
        />
      ))}
      {[-1, 1].map((side) => (
        <Box
          key={`x:${side}`}
          s={[rimT, 0.12, D - rimT * 2]}
          p={[side * (W / 2 - rimT / 2), H - 0.06, 0]}
          c={p.primary}
          o={{ roughness: 0.45 }}
        />
      ))}
      <Cyl s={[0.06, 0.012, 0.06]} p={[W * 0.26, H - 0.104, 0]} c="#8b8e8d" o={METAL_OPTS} />
      <Cyl s={[0.04, 0.2, 0.04]} p={[-W / 2 + 0.16, H + 0.08, -D * 0.26]} c={CHROME} o={STEEL_OPTS} />
      <Box
        s={[0.16, 0.035, 0.035]}
        p={[-W / 2 + 0.23, H + 0.17, -D * 0.26]}
        c={CHROME}
        o={STEEL_OPTS}
      />
      <Cyl
        s={[0.035, 0.06, 0.035]}
        p={[-W / 2 + 0.3, H + 0.15, -D * 0.26]}
        c={CHROME}
        o={STEEL_OPTS}
      />
      {[-1, 1].map((side) => (
        <Cyl
          key={side}
          s={[0.05, 0.035, 0.05]}
          p={[-W / 2 + 0.16, H + 0.035, side * 0.13]}
          c={CHROME}
          o={STEEL_OPTS}
        />
      ))}
    </group>
  );
}

function Shower({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const trayH = 0.09;
  const glassH = Math.min(1.95, H - trayH - 0.06);
  const glassY = trayH + glassH / 2;
  const topRailY = trayH + glassH + 0.015;
  return (
    <group>
      <Box s={[W, trayH, D]} p={[0, trayH / 2, 0]} c={p.primary} o={{ roughness: 0.45 }} />
      <Box
        s={[W - 0.14, 0.018, D - 0.14]}
        p={[0, trayH + 0.004, 0]}
        c={CERAMIC}
        o={CERAMIC_OPTS}
      />
      <Cyl s={[0.06, 0.012, 0.06]} p={[0, trayH + 0.016, 0]} c="#8b8e8d" o={METAL_OPTS} />
      <Box
        s={[W - 0.05, glassH, 0.018]}
        p={[0, glassY, -D / 2 + 0.035]}
        c={GLASS}
        o={GLASS_OPTS}
      />
      <Box
        s={[0.018, glassH, D - 0.08]}
        p={[W / 2 - 0.035, glassY, 0.01]}
        c={GLASS}
        o={GLASS_OPTS}
      />
      {[
        [-W / 2 + 0.035, -D / 2 + 0.035],
        [W / 2 - 0.035, -D / 2 + 0.035],
        [W / 2 - 0.035, D / 2 - 0.035],
      ].map(([x, z], i) => (
        <Box
          key={i}
          s={[0.04, glassH + 0.03, 0.04]}
          p={[x, trayH + (glassH + 0.03) / 2, z]}
          c={CHROME}
          o={STEEL_OPTS}
        />
      ))}
      <Box
        s={[W, 0.04, 0.04]}
        p={[0, topRailY, -D / 2 + 0.035]}
        c={CHROME}
        o={STEEL_OPTS}
      />
      <Box
        s={[0.04, 0.04, D]}
        p={[W / 2 - 0.035, topRailY, 0]}
        c={CHROME}
        o={STEEL_OPTS}
      />
      <Cyl s={[0.03, 0.75, 0.03]} p={[-W * 0.24, 1.68, -D / 2 + 0.1]} c={CHROME} o={STEEL_OPTS} />
      <Box
        s={[0.03, 0.03, 0.22]}
        p={[-W * 0.24, 2.04, -D / 2 + 0.2]}
        c={CHROME}
        o={STEEL_OPTS}
      />
      <Cyl s={[0.2, 0.03, 0.2]} p={[-W * 0.24, 2.03, -D / 2 + 0.3]} c={CHROME} o={STEEL_OPTS} />
      <Cyl
        s={[0.06, 0.04, 0.06]}
        p={[-W * 0.24, 1.05, -D / 2 + 0.06]}
        r={[Math.PI / 2, 0, 0]}
        c={CHROME}
        o={STEEL_OPTS}
      />
      {[-1, 1].map((side) => (
        <Cyl
          key={side}
          s={[0.045, 0.035, 0.045]}
          p={[-W * 0.24 + side * 0.15, 1.05, -D / 2 + 0.06]}
          r={[Math.PI / 2, 0, 0]}
          c={CHROME}
          o={STEEL_OPTS}
        />
      ))}
    </group>
  );
}

function BathroomVanity({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const bodyH = H - 0.14;
  const bodyY = 0.08 + bodyH / 2;
  const doorW = (W - 0.07) / 2;
  const doorH = bodyH - 0.08;
  return (
    <group>
      <Box s={[W - 0.07, 0.08, D - 0.07]} p={[0, 0.04, -0.01]} c={p.dark} />
      <Box s={[W, bodyH, D]} p={[0, bodyY, 0]} c={p.primary} o={{ roughness: 0.64 }} />
      <Box
        s={[W + 0.03, 0.045, D + 0.02]}
        p={[0, H - 0.0225, 0.01]}
        c={STONE}
        o={COUNTER_OPTS}
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box
            s={[doorW, doorH, 0.022]}
            p={[side * (doorW / 2 + 0.01), 0.08 + 0.04 + doorH / 2, D / 2 + 0.011]}
            c={p.secondary}
            o={{ roughness: 0.7 }}
          />
          <Box
            s={[0.022, 0.12, 0.03]}
            p={[side * 0.055, 0.08 + 0.04 + doorH * 0.66, D / 2 + 0.032]}
            c={HARDWARE}
            o={METAL_OPTS}
          />
        </group>
      ))}
      <Cyl
        s={[W * 0.46, 0.075, D * 0.58]}
        p={[0, H + 0.036, 0.03]}
        c={CERAMIC}
        o={CERAMIC_OPTS}
      />
      <Cyl
        s={[W * 0.34, 0.01, D * 0.44]}
        p={[0, H + 0.075, 0.03]}
        c="#dfd8cb"
        o={CERAMIC_OPTS}
      />
      <Cyl s={[0.03, 0.2, 0.03]} p={[0, H + 0.1, -D * 0.32]} c={CHROME} o={STEEL_OPTS} />
      <Box s={[0.03, 0.03, 0.14]} p={[0, H + 0.19, -D * 0.32 + 0.07]} c={CHROME} o={STEEL_OPTS} />
    </group>
  );
}

function Toilet({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const tankH = 0.48;
  const tankD = D * 0.34;
  const tankZ = -D / 2 + tankD / 2;
  return (
    <group>
      <Box
        s={[W * 0.88, tankH, tankD]}
        p={[0, 0.2 + tankH / 2 - 0.04, tankZ]}
        c={p.primary}
        o={CERAMIC_OPTS}
      />
      <Box
        s={[W * 0.93, 0.045, tankD + 0.025]}
        p={[0, 0.2 + tankH - 0.02 + 0.02, tankZ]}
        c={p.secondary}
        o={CERAMIC_OPTS}
      />
      <Cyl
        s={[0.07, 0.02, 0.07]}
        p={[0, 0.2 + tankH + 0.035, tankZ]}
        c={CHROME}
        o={STEEL_OPTS}
      />
      <Box
        s={[W * 0.5, 0.24, D * 0.42]}
        p={[0, 0.12, D * 0.04]}
        c={CERAMIC}
        o={CERAMIC_OPTS}
      />
      <Sph
        s={[W * 0.84, 0.34, D * 0.62]}
        p={[0, 0.31, D * 0.11]}
        c={CERAMIC}
        o={CERAMIC_OPTS}
      />
      <Cyl
        s={[W * 0.9, 0.045, D * 0.62]}
        p={[0, 0.5, D * 0.11]}
        c={p.secondary}
        o={CERAMIC_OPTS}
      />
      <Cyl
        s={[W * 0.72, 0.012, D * 0.5]}
        p={[0, 0.525, D * 0.11]}
        c={p.dark}
        o={CERAMIC_OPTS}
      />
    </group>
  );
}

function PedestalSink({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const pedestalH = H - 0.16;
  return (
    <group>
      <Cyl
        s={[W * 0.36, pedestalH, D * 0.36]}
        p={[0, pedestalH / 2, -D * 0.06]}
        c={p.primary}
        o={CERAMIC_OPTS}
      />
      <Cyl
        s={[W * 0.42, 0.06, D * 0.42]}
        p={[0, 0.03, -D * 0.06]}
        c={p.secondary}
        o={CERAMIC_OPTS}
      />
      <Cyl
        s={[W * 0.98, 0.14, D]}
        p={[0, H - 0.07, 0]}
        c={CERAMIC}
        o={CERAMIC_OPTS}
      />
      <Cyl
        s={[W * 0.68, 0.014, D * 0.66]}
        p={[0, H + 0.002, 0.01]}
        c="#dfd8cc"
        o={CERAMIC_OPTS}
      />
      <Cyl s={[0.028, 0.18, 0.028]} p={[0, H + 0.09, -D * 0.36]} c={CHROME} o={STEEL_OPTS} />
      <Box
        s={[0.028, 0.028, 0.13]}
        p={[0, H + 0.17, -D * 0.36 + 0.065]}
        c={CHROME}
        o={STEEL_OPTS}
      />
    </group>
  );
}

function TowelRadiator({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const railH = Math.min(1.0, H - 0.05);
  const bars = 7;
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Cyl
            s={[0.036, railH, 0.036]}
            p={[side * W * 0.4, 0.04 + railH / 2, 0]}
            c={p.primary}
            o={METAL_OPTS}
          />
          <Box
            s={[0.07, 0.035, Math.max(0.14, D)]}
            p={[side * W * 0.4, 0.018, 0]}
            c={p.primary}
            o={METAL_OPTS}
          />
        </group>
      ))}
      {Array.from({ length: bars }, (_, i) => {
        const y = 0.18 + (i * (railH - 0.22)) / (bars - 1);
        return (
          <Cyl
            key={i}
            s={[0.03, W * 0.8, 0.03]}
            p={[0, y, 0]}
            r={[0, 0, Math.PI / 2]}
            c={p.primary}
            o={METAL_OPTS}
          />
        );
      })}
      <Box
        s={[W * 0.56, 0.36, 0.035]}
        p={[-W * 0.06, 0.74, 0.045]}
        c={LINEN}
        o={{ roughness: 0.95 }}
      />
      <Box
        s={[W * 0.56, 0.045, 0.055]}
        p={[-W * 0.06, 0.91, 0.035]}
        c="#efe6d7"
        o={{ roughness: 0.95 }}
      />
      <Box
        s={[W * 0.56, 0.04, 0.04]}
        p={[-W * 0.06, 0.62, 0.049]}
        c={p.dark}
        o={{ roughness: 0.9 }}
      />
    </group>
  );
}

function WashingMachine({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const bodyH = H - 0.04;
  const dia = Math.min(W, D) * 0.66;
  return (
    <group>
      <Box s={[W - 0.04, 0.06, D - 0.06]} p={[0, 0.03, -0.01]} c="#1b1a18" />
      <Box s={[W, bodyH, D]} p={[0, 0.04 + bodyH / 2, 0]} c={p.primary} o={APPLIANCE_OPTS} />
      <Cyl
        s={[dia, 0.03, dia]}
        p={[0, H * 0.45, D / 2 + 0.014]}
        r={[Math.PI / 2, 0, 0]}
        c={STEEL}
        o={STEEL_OPTS}
      />
      <Cyl
        s={[dia * 0.7, 0.02, dia * 0.7]}
        p={[0, H * 0.45, D / 2 + 0.032]}
        r={[Math.PI / 2, 0, 0]}
        c="#20262b"
        o={{ roughness: 0.12, metalness: 0.45 }}
      />
      <Box
        s={[W - 0.03, 0.09, 0.022]}
        p={[0, H - 0.095, D / 2 + 0.012]}
        c={p.secondary}
        o={APPLIANCE_OPTS}
      />
      {[-1, 1].map((side) => (
        <Cyl
          key={side}
          s={[0.06, 0.025, 0.06]}
          p={[side * W * 0.22, H - 0.095, D / 2 + 0.032]}
          r={[Math.PI / 2, 0, 0]}
          c={STEEL}
          o={STEEL_OPTS}
        />
      ))}
      <Box
        s={[W * 0.48, 0.028, 0.04]}
        p={[0, H - 0.2, D / 2 + 0.045]}
        c={STEEL}
        o={STEEL_OPTS}
      />
    </group>
  );
}

function Bookshelf({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const sideT = 0.045;
  const compartments = 5;
  const innerH = H - 0.09;
  const floorThickness = 0.04;
  const compartmentH = innerH / compartments;
  const shelfYs = Array.from({ length: compartments - 1 }, (_, i) => 0.045 + (i + 1) * compartmentH);
  const rows = [
    { shelf: 0, count: 6, hBase: 0.27 },
    { shelf: 1, count: 4, hBase: 0.31 },
    { shelf: 3, count: 5, hBase: 0.24 },
    { shelf: 4, count: 3, hBase: 0.2 },
  ];
  const bookWidths = [0.045, 0.036, 0.052, 0.032, 0.042, 0.056];
  return (
    <group>
      {[-1, 1].map((side) => (
        <Box
          key={side}
          s={[sideT, H, D]}
          p={[side * (W / 2 - sideT / 2), H / 2, 0]}
          c={p.primary}
          o={{ roughness: 0.62 }}
        />
      ))}
      <Box s={[W - sideT * 2, 0.045, D]} p={[0, 0.0225, 0]} c={p.primary} o={{ roughness: 0.62 }} />
      <Box s={[W, 0.045, D]} p={[0, H - 0.0225, 0]} c={p.primary} o={{ roughness: 0.62 }} />
      <Box
        s={[W - sideT * 2, H - 0.06, 0.018]}
        p={[0, H / 2, -D / 2 + 0.012]}
        c={p.secondary}
        o={{ roughness: 0.8 }}
      />
      {shelfYs.map((y) => (
        <Box
          key={y}
          s={[W - sideT * 2, floorThickness, D - 0.035]}
          p={[0, y, 0]}
          c={p.primary}
          o={{ roughness: 0.62 }}
        />
      ))}
      {rows.map((row) => {
        const bottom = row.shelf === 0 ? 0.045 : shelfYs[row.shelf - 1] + floorThickness / 2;
        let x = -W / 2 + sideT + 0.04;
        return Array.from({ length: row.count }, (_, i) => {
          const w = bookWidths[(i + row.shelf * 2) % bookWidths.length];
          const h = row.hBase * (0.82 + (((i * 7 + row.shelf * 5) % 5) * 0.055));
          const c = BOOK_COLORS[(i + row.shelf * 3) % BOOK_COLORS.length];
          const bx = x + w / 2;
          x += w + 0.008;
          return (
            <Box
              key={`${row.shelf}:${i}`}
              s={[w, h, D * 0.62]}
              p={[bx, bottom + h / 2, D / 2 - D * 0.33]}
              c={c}
              o={{ roughness: 0.85 }}
              cast={false}
            />
          );
        });
      })}
      <group>
        <Cyl s={[0.11, 0.16, 0.11]} p={[W * 0.24, 0.045 + 0.08, 0.01]} c={p.dark} o={CERAMIC_OPTS} />
        <Sph
          s={[0.16, 0.22, 0.16]}
          p={[W * 0.24, 0.045 + 0.22, 0.01]}
          c="#7c8c60"
          o={{ roughness: 0.9 }}
        />
      </group>
    </group>
  );
}

function TwoDoorCabinet({ W, D, H, finish, legs = true }) {
  const p = paletteFor(finish);
  const legH = legs ? Math.min(0.14, H * 0.16) : 0.06;
  const bodyH = H - legH - 0.035;
  const doorW = (W - 0.08) / 2;
  const doorH = bodyH - 0.08;
  return (
    <group>
      {legs ? (
        <Legs W={W} D={D} h={legH} t={0.05} inset={0.075} />
      ) : (
        <Box s={[W * 0.94, legH, D * 0.86]} p={[0, legH / 2, 0]} c={p.dark} />
      )}
      <Box s={[W, bodyH, D]} p={[0, legH + bodyH / 2, 0]} c={p.primary} o={{ roughness: 0.64 }} />
      <Box
        s={[W + 0.03, 0.035, D + 0.02]}
        p={[0, H - 0.0175, 0]}
        c={p.primary}
        o={{ roughness: 0.56 }}
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box
            s={[doorW, doorH, 0.024]}
            p={[side * (doorW / 2 + 0.01), legH + 0.04 + doorH / 2, D / 2 + 0.012]}
            c={p.primary}
            o={{ roughness: 0.62 }}
          />
          <Box
            s={[doorW - 0.1, doorH * 0.6, 0.014]}
            p={[side * (doorW / 2 + 0.01), legH + 0.04 + doorH * 0.53, D / 2 + 0.03]}
            c={p.secondary}
            o={{ roughness: 0.7 }}
          />
          <Sph
            s={[0.05, 0.05, 0.05]}
            p={[side * 0.055, legH + 0.04 + doorH * 0.56, D / 2 + 0.048]}
            c={HARDWARE}
            o={METAL_OPTS}
          />
        </group>
      ))}
    </group>
  );
}

function StorageCabinet(props) {
  return <TwoDoorCabinet {...props} />;
}

function ShoeCabinet({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const legH = 0.1;
  const bodyH = H - legH - 0.03;
  const doorW = (W - 0.07) / 2;
  const doorH = bodyH - 0.07;
  return (
    <group>
      <Legs W={W} D={D} h={legH} t={0.045} inset={0.07} />
      <Box s={[W, bodyH, D]} p={[0, legH + bodyH / 2, 0]} c={p.primary} o={{ roughness: 0.64 }} />
      <Box
        s={[W + 0.025, 0.032, D + 0.02]}
        p={[0, H - 0.016, 0]}
        c={p.primary}
        o={{ roughness: 0.56 }}
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box
            s={[doorW, doorH, 0.022]}
            p={[side * (doorW / 2 + 0.01), legH + 0.035 + doorH / 2, D / 2 + 0.011]}
            c={p.secondary}
            o={{ roughness: 0.7 }}
          />
          <Box
            s={[doorW - 0.08, 0.025, 0.03]}
            p={[side * (doorW / 2 + 0.01), legH + 0.035 + doorH * 0.72, D / 2 + 0.03]}
            c={HARDWARE}
            o={METAL_OPTS}
          />
        </group>
      ))}
    </group>
  );
}

function HallBench({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const frameH = 0.12;
  const cushionH = 0.07;
  const legH = Math.max(0.16, H - frameH - cushionH);
  const shelfY = 0.16;
  return (
    <group>
      <Legs W={W} D={D} h={legH} t={0.06} inset={0.08} />
      <Box
        s={[W, frameH, D]}
        p={[0, legH + frameH / 2, 0]}
        c={WOOD_DARK}
        o={{ roughness: 0.62 }}
      />
      <Box
        s={[W * 0.86, 0.035, D * 0.82]}
        p={[0, shelfY, 0]}
        c={WOOD_MID}
        o={{ roughness: 0.66 }}
      />
      <Box
        s={[W - 0.04, cushionH, D - 0.04]}
        p={[0, legH + frameH + cushionH / 2, 0]}
        c={p.primary}
        o={FABRIC_OPTS}
      />
      <Box
        s={[W - 0.04, 0.015, D - 0.04]}
        p={[0, legH + frameH + cushionH + 0.004, 0]}
        c={p.secondary}
        o={FABRIC_OPTS}
      />
    </group>
  );
}

function ChestOfDrawers({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const legH = 0.1;
  const bodyH = H - legH - 0.035;
  const rows = 4;
  const drawerH = (bodyH - 0.08 - (rows - 1) * 0.015) / rows;
  const bodyBottom = legH;
  const startY = bodyBottom + 0.04;
  return (
    <group>
      <Legs W={W} D={D} h={legH} t={0.05} inset={0.075} />
      <Box s={[W, bodyH, D]} p={[0, legH + bodyH / 2, 0]} c={p.primary} o={{ roughness: 0.64 }} />
      <Box
        s={[W + 0.03, 0.035, D + 0.02]}
        p={[0, H - 0.0175, 0]}
        c={p.primary}
        o={{ roughness: 0.56 }}
      />
      {Array.from({ length: rows }, (_, row) => {
        const y = startY + drawerH / 2 + row * (drawerH + 0.015);
        return (
          <group key={row}>
            <Box
              s={[W - 0.08, drawerH, 0.022]}
              p={[0, y, D / 2 + 0.011]}
              c={p.secondary}
              o={{ roughness: 0.7 }}
            />
            {[-1, 1].map((side) => (
              <Box
                key={side}
                s={[0.12, 0.024, 0.03]}
                p={[side * W * 0.24, y, D / 2 + 0.03]}
                c={HARDWARE}
                o={METAL_OPTS}
              />
            ))}
          </group>
        );
      })}
    </group>
  );
}

export const OFFICE_BATH_STORAGE_MODELS = {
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
};
