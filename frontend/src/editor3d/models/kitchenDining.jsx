import { Box, Cyl, Sph } from "../primitives";
import {
  BLACK,
  CHROME,
  FABRIC_OPTS,
  HARDWARE,
  METAL_OPTS,
  STEEL,
  STONE,
  WOOD_DARK,
  paletteFor,
} from "./palette";
import { Legs } from "./livingBedroom";

const COUNTER_OPTS = { roughness: 0.5, metalness: 0.05 };
const APPLIANCE_OPTS = { roughness: 0.42, metalness: 0.32 };
const STEEL_OPTS = { roughness: 0.32, metalness: 0.7 };

function KitchenCabinet({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const toeH = 0.08;
  const counterT = 0.05;
  const bodyH = H - toeH - counterT;
  const doorW = (W - 0.07) / 2;
  const doorH = bodyH - 0.08;
  return (
    <group>
      <Box s={[W - 0.08, toeH, D - 0.1]} p={[0, toeH / 2, -0.01]} c={p.dark} />
      <Box s={[W, bodyH, D]} p={[0, toeH + bodyH / 2, 0]} c={p.primary} o={{ roughness: 0.64 }} />
      <Box
        s={[W + 0.03, counterT, D + 0.03]}
        p={[0, H - counterT / 2, 0.01]}
        c={STONE}
        o={COUNTER_OPTS}
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box
            s={[doorW, doorH, 0.024]}
            p={[side * (doorW / 2 + 0.012), toeH + 0.04 + doorH / 2, D / 2 + 0.012]}
            c={p.secondary}
            o={{ roughness: 0.7 }}
          />
          <Box
            s={[0.024, 0.025, 0.03]}
            p={[side * 0.07, toeH + 0.04 + doorH - 0.07, D / 2 + 0.036]}
            c={HARDWARE}
            o={METAL_OPTS}
          />
        </group>
      ))}
    </group>
  );
}

function KitchenIsland({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const toeH = 0.08;
  const counterT = 0.06;
  const bodyH = H - toeH - counterT;
  const panelW = (W - 0.1) / 3;
  return (
    <group>
      <Box s={[W - 0.12, toeH, D - 0.12]} p={[0, toeH / 2, 0]} c={p.dark} />
      <Box s={[W, bodyH, D]} p={[0, toeH + bodyH / 2, 0]} c={p.primary} o={{ roughness: 0.64 }} />
      <Box
        s={[W + 0.08, counterT, D + 0.08]}
        p={[0, H - counterT / 2, 0]}
        c={STONE}
        o={COUNTER_OPTS}
      />
      {Array.from({ length: 3 }, (_, i) => {
        const x = -W / 2 + 0.05 + panelW / 2 + i * panelW;
        return (
          <group key={i}>
            <Box
              s={[panelW - 0.04, bodyH - 0.1, 0.024]}
              p={[x, toeH + bodyH / 2, D / 2 + 0.012]}
              c={p.secondary}
              o={{ roughness: 0.7 }}
            />
            <Box
              s={[0.12, 0.026, 0.03]}
              p={[x, toeH + bodyH - 0.09, D / 2 + 0.036]}
              c={HARDWARE}
              o={METAL_OPTS}
            />
          </group>
        );
      })}
      <Box
        s={[W * 0.44, 0.02, D * 0.3]}
        p={[-W * 0.16, H + 0.01, -D * 0.1]}
        c={p.secondary}
        o={{ roughness: 0.7 }}
      />
      <Cyl
        s={[0.24, 0.05, 0.24]}
        p={[-W * 0.16, H + 0.045, -D * 0.1]}
        c="#e9e2d6"
        o={COUNTER_OPTS}
      />
    </group>
  );
}

function PantryCabinet({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const bodyH = H - 0.06;
  const doorW = (W - 0.09) / 2;
  const doorH = bodyH - 0.14;
  return (
    <group>
      <Box s={[W * 0.94, 0.07, D * 0.88]} p={[0, 0.035, 0]} c={p.dark} />
      <Box s={[W, bodyH, D]} p={[0, 0.06 + bodyH / 2, 0]} c={p.primary} o={{ roughness: 0.64 }} />
      <Box
        s={[W + 0.04, 0.055, D + 0.03]}
        p={[0, H - 0.0275, 0]}
        c={p.primary}
        o={{ roughness: 0.56 }}
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box
            s={[doorW, doorH, 0.03]}
            p={[side * (doorW / 2 + 0.012), 0.1 + doorH / 2, D / 2 + 0.015]}
            c={p.primary}
            o={{ roughness: 0.62 }}
          />
          <Box
            s={[doorW - 0.12, doorH * 0.52, 0.016]}
            p={[side * (doorW / 2 + 0.012), 0.1 + doorH * 0.66, D / 2 + 0.034]}
            c={p.secondary}
            o={{ roughness: 0.7 }}
          />
          <Box
            s={[doorW - 0.12, doorH * 0.28, 0.016]}
            p={[side * (doorW / 2 + 0.012), 0.1 + doorH * 0.2, D / 2 + 0.034]}
            c={p.secondary}
            o={{ roughness: 0.7 }}
          />
          <Box
            s={[0.024, Math.min(0.3, doorH * 0.2), 0.035]}
            p={[side * 0.06, 0.1 + doorH * 0.5, D / 2 + 0.05]}
            c={HARDWARE}
            o={METAL_OPTS}
          />
        </group>
      ))}
    </group>
  );
}

function Refrigerator({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const bodyH = H - 0.04;
  const splitY = 0.1 + (H - 0.2) * 0.62;
  return (
    <group>
      <Box s={[W - 0.06, 0.06, D - 0.07]} p={[0, 0.03, -0.01]} c="#1b1a18" />
      <Box
        s={[W, bodyH, D]}
        p={[0, 0.04 + bodyH / 2, 0]}
        c={p.primary}
        o={APPLIANCE_OPTS}
      />
      <Box
        s={[W - 0.04, splitY - 0.1, 0.028]}
        p={[0, 0.1 + (splitY - 0.1) / 2, D / 2 + 0.014]}
        c={p.primary}
        o={APPLIANCE_OPTS}
      />
      <Box
        s={[W - 0.04, H - 0.09 - splitY - 0.015, 0.028]}
        p={[0, splitY + 0.015 + (H - 0.09 - splitY - 0.015) / 2, D / 2 + 0.014]}
        c={p.primary}
        o={APPLIANCE_OPTS}
      />
      <Box
        s={[0.028, Math.min(0.4, splitY * 0.55), 0.035]}
        p={[-W / 2 + 0.1, splitY - 0.18, D / 2 + 0.045]}
        c={STEEL}
        o={STEEL_OPTS}
      />
      <Box
        s={[0.028, Math.min(0.28, (H - splitY) * 0.46), 0.035]}
        p={[-W / 2 + 0.1, splitY + 0.21, D / 2 + 0.045]}
        c={STEEL}
        o={STEEL_OPTS}
      />
    </group>
  );
}

function KitchenSink({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const toeH = 0.08;
  const counterT = 0.05;
  const bodyH = H - toeH - counterT;
  const doorW = (W - 0.07) / 2;
  const doorH = bodyH - 0.08;
  const cw = W + 0.03;
  const cz = D + 0.03;
  const bw = W * 0.52;
  const bd = D * 0.42;
  const bz = 0.02;
  const sideW = (cw - bw) / 2;
  const backD = bz - bd / 2 + cz / 2;
  const frontD = cz / 2 - (bz + bd / 2);
  const topY = H - counterT / 2;
  const backZ = (-cz / 2 + (bz - bd / 2)) / 2;
  const frontZ = (cz / 2 + (bz + bd / 2)) / 2;
  const faucetZ = bz - bd / 2 - 0.05;
  return (
    <group>
      <Box s={[W - 0.08, toeH, D - 0.1]} p={[0, toeH / 2, -0.01]} c={p.dark} />
      <Box s={[W, bodyH, D]} p={[0, toeH + bodyH / 2, 0]} c={p.primary} o={{ roughness: 0.64 }} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box
            s={[doorW, doorH, 0.024]}
            p={[side * (doorW / 2 + 0.012), toeH + 0.04 + doorH / 2, D / 2 + 0.012]}
            c={p.secondary}
            o={{ roughness: 0.7 }}
          />
          <Box
            s={[0.024, 0.025, 0.03]}
            p={[side * 0.07, toeH + 0.04 + doorH - 0.07, D / 2 + 0.036]}
            c={HARDWARE}
            o={METAL_OPTS}
          />
        </group>
      ))}
      <Box s={[sideW, counterT, cz]} p={[-bw / 2 - sideW / 2, topY, 0]} c={STONE} o={COUNTER_OPTS} />
      <Box s={[sideW, counterT, cz]} p={[bw / 2 + sideW / 2, topY, 0]} c={STONE} o={COUNTER_OPTS} />
      <Box s={[bw, counterT, backD]} p={[0, topY, backZ]} c={STONE} o={COUNTER_OPTS} />
      <Box s={[bw, counterT, frontD]} p={[0, topY, frontZ]} c={STONE} o={COUNTER_OPTS} />
      <Box s={[bw, 0.035, bd]} p={[0, H - 0.085, bz]} c={STEEL} o={STEEL_OPTS} />
      <Cyl
        s={[0.06, 0.012, 0.06]}
        p={[0, H - 0.062, bz]}
        c="#5b5d5c"
        o={METAL_OPTS}
      />
      <Cyl s={[0.03, 0.26, 0.03]} p={[0, H + 0.1, faucetZ]} c={CHROME} o={STEEL_OPTS} />
      <Box s={[0.03, 0.03, 0.2]} p={[0, H + 0.22, faucetZ + 0.09]} c={CHROME} o={STEEL_OPTS} />
      <Cyl s={[0.026, 0.07, 0.026]} p={[0, H + 0.185, faucetZ + 0.18]} c={CHROME} o={STEEL_OPTS} />
      {[-1, 1].map((side) => (
        <Cyl
          key={side}
          s={[0.045, 0.035, 0.045]}
          p={[side * 0.14, H + 0.035, faucetZ]}
          r={[0, 0, side * 0.5]}
          c={CHROME}
          o={STEEL_OPTS}
        />
      ))}
    </group>
  );
}

function Dishwasher({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const bodyH = H - 0.04;
  const doorH = H - 0.15;
  return (
    <group>
      <Box s={[W - 0.05, 0.07, D - 0.08]} p={[0, 0.035, -0.01]} c="#1b1a18" />
      <Box s={[W, bodyH, D]} p={[0, 0.04 + bodyH / 2, 0]} c={p.primary} o={APPLIANCE_OPTS} />
      <Box
        s={[W - 0.03, doorH, 0.028]}
        p={[0, 0.07 + doorH / 2, D / 2 + 0.014]}
        c={p.primary}
        o={APPLIANCE_OPTS}
      />
      <Box
        s={[W - 0.03, 0.09, 0.024]}
        p={[0, H - 0.085, D / 2 + 0.014]}
        c={p.dark}
        o={APPLIANCE_OPTS}
      />
      <Box
        s={[W * 0.58, 0.03, 0.045]}
        p={[0, H - 0.16, D / 2 + 0.05]}
        c={STEEL}
        o={STEEL_OPTS}
      />
      {[-0.2, 0, 0.2].map((ratio) => (
        <Sph
          key={ratio}
          s={[0.035, 0.035, 0.02]}
          p={[W * ratio, H - 0.085, D / 2 + 0.032]}
          c={HARDWARE}
          o={METAL_OPTS}
        />
      ))}
    </group>
  );
}

function RangeCooker({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const bodyH = H - 0.04;
  const ovenH = H * 0.6;
  return (
    <group>
      <Box s={[W - 0.05, 0.07, D - 0.08]} p={[0, 0.035, -0.01]} c="#1b1a18" />
      <Box s={[W, bodyH, D]} p={[0, 0.04 + bodyH / 2, 0]} c={p.primary} o={APPLIANCE_OPTS} />
      <Box
        s={[W - 0.04, ovenH, 0.03]}
        p={[0, 0.1 + ovenH / 2, D / 2 + 0.015]}
        c={p.primary}
        o={APPLIANCE_OPTS}
      />
      <Box
        s={[W * 0.68, ovenH * 0.52, 0.014]}
        p={[0, 0.1 + ovenH * 0.47, D / 2 + 0.034]}
        c="#191817"
        o={{ roughness: 0.12, metalness: 0.4 }}
      />
      <Box
        s={[W * 0.82, 0.035, 0.05]}
        p={[0, 0.1 + ovenH - 0.055, D / 2 + 0.058]}
        c={STEEL}
        o={STEEL_OPTS}
      />
      <Box
        s={[W + 0.02, 0.03, D + 0.02]}
        p={[0, H - 0.015, 0.01]}
        c={BLACK}
        o={{ roughness: 0.22, metalness: 0.3 }}
      />
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <Cyl
            key={`${sx}:${sz}`}
            s={[0.17, 0.014, 0.17]}
            p={[sx * W * 0.24, H + 0.006, sz * D * 0.2 + 0.02]}
            c="#2a2826"
            o={METAL_OPTS}
          />
        )),
      )}
      <Box
        s={[W, 0.1, 0.07]}
        p={[0, H + 0.05, -D / 2 + 0.035]}
        c={p.primary}
        o={APPLIANCE_OPTS}
      />
      {[-0.3, -0.1, 0.1, 0.3].map((ratio) => (
        <Cyl
          key={ratio}
          s={[0.05, 0.03, 0.05]}
          p={[W * ratio, H + 0.05, -D / 2 + 0.08]}
          r={[Math.PI / 2, 0, 0]}
          c={HARDWARE}
          o={METAL_OPTS}
        />
      ))}
    </group>
  );
}

function DiningTable({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const topT = 0.055;
  return (
    <group>
      <Legs W={W} D={D} h={H - topT} t={0.08} inset={0.09} c={p.primary} />
      <Box s={[W, topT, D]} p={[0, H - topT / 2, 0]} c={p.primary} o={{ roughness: 0.55 }} />
      <Box
        s={[W * 0.86, 0.085, D * 0.84]}
        p={[0, H - topT - 0.042, 0]}
        c={p.dark}
        o={{ roughness: 0.62 }}
      />
      <Cyl s={[0.34, 0.055, 0.34]} p={[0, H + 0.028, 0]} c={p.secondary} o={{ roughness: 0.7 }} />
      <Sph s={[0.11, 0.1, 0.11]} p={[-0.07, H + 0.105, 0.02]} c="#b05f3c" o={{ roughness: 0.6 }} />
      <Sph s={[0.1, 0.095, 0.1]} p={[0.06, H + 0.1, -0.03]} c="#83846a" o={{ roughness: 0.6 }} />
      <Sph s={[0.095, 0.09, 0.095]} p={[0.01, H + 0.1, 0.07]} c="#c8a77e" o={{ roughness: 0.6 }} />
    </group>
  );
}

function RoundDiningTable({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const dia = Math.min(W, D);
  return (
    <group>
      <Cyl s={[dia, 0.055, dia]} p={[0, H - 0.0275, 0]} c={p.primary} o={{ roughness: 0.55 }} />
      <Cyl s={[dia * 0.82, 0.07, dia * 0.82]} p={[0, H - 0.09, 0]} c={p.dark} o={{ roughness: 0.62 }} />
      <Cyl s={[dia * 0.16, H - 0.1, dia * 0.16]} p={[0, (H - 0.05) / 2, 0]} c={p.primary} o={{ roughness: 0.6 }} />
      <Cyl s={[dia * 0.52, 0.05, dia * 0.52]} p={[0, 0.035, 0]} c={WOOD_DARK} o={{ roughness: 0.65 }} />
      <Cyl s={[dia * 0.3, 0.05, dia * 0.3]} p={[0, H + 0.025, 0]} c={p.secondary} o={{ roughness: 0.7 }} />
      <Sph s={[0.12, 0.1, 0.12]} p={[0.09, H + 0.1, -0.05]} c="#b05f3c" o={{ roughness: 0.6 }} />
      <Sph s={[0.1, 0.09, 0.1]} p={[-0.09, H + 0.095, 0.04]} c="#72735e" o={{ roughness: 0.6 }} />
    </group>
  );
}

function DiningChair({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const seatY = 0.45;
  const seatT = 0.085;
  const backZ = -D / 2 + 0.055;
  return (
    <group>
      {[-1, 1].map((sx) => (
        <Box
          key={`f:${sx}`}
          s={[0.045, seatY, 0.045]}
          p={[sx * (W / 2 - 0.06), seatY / 2, D / 2 - 0.07]}
          c={WOOD_DARK}
          o={{ roughness: 0.6 }}
        />
      ))}
      {[-1, 1].map((sx) => (
        <Box
          key={`b:${sx}`}
          s={[0.045, H, 0.045]}
          p={[sx * (W / 2 - 0.07), H / 2, backZ]}
          c={WOOD_DARK}
          o={{ roughness: 0.6 }}
        />
      ))}
      <Box
        s={[W, seatT, D * 0.94]}
        p={[0, seatY + seatT / 2, 0.03]}
        c={p.primary}
        o={FABRIC_OPTS}
      />
      <Box
        s={[W * 0.9, 0.045, 0.04]}
        p={[0, H - 0.025, backZ]}
        c={WOOD_DARK}
        o={{ roughness: 0.6 }}
      />
      <Box
        s={[W * 0.82, 0.22, 0.075]}
        p={[0, seatY + 0.24, backZ + 0.025]}
        r={[-0.08, 0, 0]}
        c={p.primary}
        o={FABRIC_OPTS}
      />
      <Box
        s={[W * 0.84, 0.03, 0.04]}
        p={[0, 0.2, D / 2 - 0.07]}
        c={WOOD_DARK}
        o={{ roughness: 0.6 }}
      />
    </group>
  );
}

function DiningBench({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const seatT = 0.075;
  return (
    <group>
      {[-1, 1].map((side) => (
        <Box
          key={side}
          s={[0.085, H - seatT, D * 0.82]}
          p={[side * (W / 2 - 0.16), (H - seatT) / 2, 0]}
          c={WOOD_DARK}
          o={{ roughness: 0.64 }}
        />
      ))}
      <Box
        s={[W, seatT, D]}
        p={[0, H - seatT / 2, 0]}
        c={p.primary}
        o={{ roughness: 0.58 }}
      />
      <Box
        s={[W * 0.72, 0.06, 0.08]}
        p={[0, H - seatT - 0.03, 0]}
        c={p.dark}
        o={{ roughness: 0.65 }}
      />
      <Box
        s={[W * 0.62, 0.05, 0.06]}
        p={[0, 0.16, 0]}
        c={WOOD_DARK}
        o={{ roughness: 0.64 }}
      />
      <Box
        s={[W * 0.72, 0.075, D * 0.82]}
        p={[0, H + 0.028, 0]}
        c={p.secondary}
        o={FABRIC_OPTS}
      />
    </group>
  );
}

function BarStool({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const dia = Math.min(W, D) * 0.94;
  const legSpread = Math.min(W, D) * 0.58;
  return (
    <group>
      <Cyl s={[dia, 0.075, dia]} p={[0, H - 0.0375, 0]} c={p.primary} o={{ roughness: 0.58 }} />
      <Cyl s={[0.07, H - 0.08, 0.07]} p={[0, (H - 0.075) / 2, 0]} c={WOOD_DARK} o={{ roughness: 0.6 }} />
      <Cyl s={[legSpread * 1.35, 0.04, legSpread * 1.35]} p={[0, 0.035, 0]} c="#2f2c29" o={METAL_OPTS} />
      {[-1, 1].map((side) => (
        <Box
          key={side}
          s={[0.035, 0.03, legSpread]}
          p={[side * legSpread * 0.5, 0.26, 0]}
          c="#2f2c29"
          o={METAL_OPTS}
        />
      ))}
      {[-1, 1].map((side) => (
        <Box
          key={side}
          s={[legSpread, 0.03, 0.035]}
          p={[0, 0.26, side * legSpread * 0.5]}
          c="#2f2c29"
          o={METAL_OPTS}
        />
      ))}
    </group>
  );
}

function Sideboard({ W, D, H, finish }) {
  const p = paletteFor(finish);
  const legH = 0.17;
  const bodyH = H - legH - 0.035;
  const doorW = (W - 0.1) / 3;
  return (
    <group>
      <Legs W={W} D={D} h={legH} t={0.055} inset={0.08} />
      <Box s={[W, bodyH, D]} p={[0, legH + bodyH / 2, 0]} c={p.primary} o={{ roughness: 0.62 }} />
      <Box
        s={[W + 0.03, 0.035, D + 0.02]}
        p={[0, H - 0.0175, 0]}
        c={p.primary}
        o={{ roughness: 0.55 }}
      />
      {Array.from({ length: 3 }, (_, i) => {
        const x = -W / 2 + 0.05 + doorW / 2 + i * doorW;
        return (
          <group key={i}>
            <Box
              s={[doorW - 0.025, bodyH - 0.1, 0.022]}
              p={[x, legH + bodyH / 2, D / 2 + 0.011]}
              c={p.secondary}
              o={{ roughness: 0.68 }}
            />
            <Box
              s={[0.028, 0.11, 0.03]}
              p={[x + (i === 1 ? doorW * 0.3 : -doorW * 0.3), legH + bodyH * 0.52, D / 2 + 0.03]}
              c={HARDWARE}
              o={METAL_OPTS}
            />
          </group>
        );
      })}
    </group>
  );
}

export const KITCHEN_DINING_MODELS = {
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
};
