import { Box, Cyl, Frustum, Sph } from "../primitives";
import {
  BLACK,
  BOOK_COLORS,
  DARK_METAL_OPTS,
  EMISSIVE_BULB,
  FABRIC_OPTS,
  GLASS_OPTS,
  HARDWARE,
  MATTRESS,
  METAL_OPTS,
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
  PostLegs,
  PullHandle,
  STEEL_OPTS,
  SurfaceStack,
  Vessel,
  WOOD_OPTS,
} from "./expandedCommon";

// ===========================================================================
// Desks
// ===========================================================================
function DrawerFront({ x, y, w, h, z, c, p, pullC = HARDWARE }) {
  return (
    <group>
      <Box s={[w - 0.016, h - 0.016, 0.024]} p={[x, y, z + 0.012]} c={c} o={WOOD_OPTS} />
      <Box s={[w - 0.07, h - 0.07, 0.006]} p={[x, y, z + 0.028]} c={p.secondary} o={{ ...WOOD_OPTS, opacity: 0.38 }} />
      <PullHandle p={[x, y + h * 0.2, z + 0.04]} axis="x" len={Math.min(0.18, w * 0.48)} c={pullC} o={BRASS_OPTS} />
    </group>
  );
}

export function ExpandedDesk3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const style = t.style ?? "writing";
  const drawers = Math.max(0, Number(t.drawers) || 0);
  const legs = t.legs ?? "splayed";
  const secretary = style === "secretary";
  const standing = style === "standing";
  const floating = style === "floating" || legs === "wall";
  const corner = style === "corner";
  const topT = 0.042;
  const topY = secretary ? 0.76 : H;
  const under = topY - topT;
  const frameC = legs === "t-frame" || legs === "pipe" ? BLACK : p.dark;
  const pedestalCentres = [];
  if (drawers > 0 && legs === "pedestal") {
    pedestalCentres.push({ x: W / 2 - Math.min(0.28, W * 0.2) - 0.04, n: Math.ceil(drawers / 2) });
    if (drawers > 2) {
      pedestalCentres.unshift({ x: -W / 2 + Math.min(0.28, W * 0.2) + 0.04, n: Math.floor(drawers / 2) });
    }
  } else if (drawers > 0) {
    pedestalCentres.push({ x: W / 2 - Math.min(0.26, W * 0.19) - 0.035, n: drawers });
  }

  return (
    <group>
      {/* Desktop slab with eased edge */}
      {corner ? (
        <group>
          <Box s={[W, topT, D * 0.56]} p={[0, topY - topT / 2, -D * 0.22]} c={p.primary} o={WOOD_OPTS} />
          <Box s={[W * 0.56, topT, D * 0.44]} p={[-W * 0.22, topY - topT / 2, D * 0.28]} c={p.primary} o={WOOD_OPTS} />
          <Box s={[W * 0.5, 0.03, D * 0.38]} p={[-W * 0.24, topY - topT - 0.015, D * 0.27]} c={p.dark} o={WOOD_OPTS} />
          <Box s={[W * 0.55, 0.03, D * 0.5]} p={[0, topY - topT - 0.015, -D * 0.2]} c={p.dark} o={WOOD_OPTS} />
        </group>
      ) : (
        <>
          <Box s={[W, topT, D]} p={[0, topY - topT / 2, 0]} c={p.primary} o={WOOD_OPTS} />
          <Box s={[W - 0.02, 0.014, D - 0.02]} p={[0, topY - topT - 0.007, 0]} c={p.dark} o={WOOD_OPTS} />
        </>
      )}
      {standing && (
        <Box s={[W * 0.72, 0.012, D * 0.56]} p={[0, topY + 0.006, 0.02]} c="#2a2b2d" o={MATTE_OPTS} />
      )}

      {/* Modesty panel */}
      {(style === "executive" || style === "writing" || style === "pipe") && !floating && (
        <Box s={[W * 0.72, 0.32, 0.025]} p={[0, under - 0.21, -D * 0.34]} c={style === "pipe" ? p.dark : p.dark} o={WOOD_OPTS} />
      )}

      {/* Supports */}
      {legs === "splayed" && (
        <>
          <PostLegs W={W} D={D} h={under} inset={0.075} t={0.055} c={p.dark} splay={0.03} round taper />
          <Box s={[W - 0.2, 0.03, 0.03]} p={[0, under - 0.04, -D / 2 + 0.08]} c={p.dark} o={WOOD_OPTS} />
        </>
      )}
      {legs === "turned" && (
        <group>
          {[-1, 1].map((sx) =>
            [-1, 1].map((sz) => (
              <group key={`${sx}:${sz}`} position={[sx * (W / 2 - 0.07), 0, sz * (D / 2 - 0.07)]}>
                <Cyl s={[0.06, under * 0.36, 0.06]} p={[0, under * 0.18, 0]} c={p.dark} o={WOOD_OPTS} />
                <Sph s={[0.085, 0.11, 0.085]} p={[0, under * 0.45, 0]} c={p.dark} o={WOOD_OPTS} />
                <Cyl s={[0.05, under * 0.52, 0.05]} p={[0, under * 0.74, 0]} c={p.dark} o={WOOD_OPTS} />
              </group>
            )),
          )}
        </group>
      )}
      {legs === "t-frame" && (
        <group>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * (W / 2 - 0.1), 0, 0]}>
              <Box s={[0.075, under - 0.04, 0.075]} p={[0, 0.04 + (under - 0.04) / 2, 0]} c={frameC} o={DARK_METAL_OPTS} />
              <Box s={[0.11, under - 0.08, 0.14]} p={[0, under / 2, 0]} c={steadyTone(p)} o={DARK_METAL_OPTS} />
              <Box s={[0.085, 0.04, D * 0.94]} p={[0, 0.02, 0]} c={frameC} o={DARK_METAL_OPTS} />
              <Box s={[0.13, 0.02, D * 0.98]} p={[0, 0.01, 0]} c={BLACK} o={MATTE_OPTS} />
            </group>
          ))}
        </group>
      )}
      {legs === "pedestal" && (
        <group>
          {[-1, 1].map((side) => (
            <Box key={side} s={[Math.min(0.34, W * 0.24), 0.05, D * 0.7]} p={[side * (W / 2 - Math.min(0.28, W * 0.2)), 0.025, 0]} c={p.dark} o={WOOD_OPTS} />
          ))}
          {drawers === 0 && (
            <Box s={[W * 0.6, under - 0.03, 0.04]} p={[0, under / 2 + 0.015, -D * 0.28]} c={p.dark} o={WOOD_OPTS} />
          )}
        </group>
      )}
      {legs === "cabriole" && (
        <group>
          {[-1, 1].map((sx) =>
            [-1, 1].map((sz) => (
              <group key={`${sx}:${sz}`} position={[sx * (W / 2 - 0.085), 0, sz * (D * 0.4)]}>
                <Cyl s={[0.055, under * 0.5, 0.055]} p={[0, under * 0.25, 0]} r={[0, 0, sx * 0.06]} c={p.dark} o={WOOD_OPTS} />
                <Cyl s={[0.07, under * 0.5, 0.07]} p={[sx * 0.005, under * 0.75, 0]} r={[0, 0, sx * -0.04]} c={p.dark} o={WOOD_OPTS} />
                <Sph s={[0.09, 0.07, 0.09]} p={[sx * 0.03, under * 0.5, 0]} c={p.dark} o={WOOD_OPTS} />
                <Cyl s={[0.065, 0.04, 0.065]} p={[sx * 0.03, 0.02, 0]} c={p.dark} o={WOOD_OPTS} />
              </group>
            )),
          )}
        </group>
      )}
      {legs === "panel" && (
        <group>
          {[-1, 1].map((side) => (
            <Box key={side} s={[0.045, under, D * 0.86]} p={[side * (W / 2 - 0.055), under / 2, 0]} c={p.dark} o={WOOD_OPTS} />
          ))}
          <Box s={[W - 0.11, 0.04, D * 0.86]} p={[0, 0.04, 0]} c={p.dark} o={WOOD_OPTS} />
          <Box s={[W - 0.13, under - 0.08, 0.03]} p={[0, 0.05 + (under - 0.08) / 2, -D * 0.3]} c={p.secondary} o={WOOD_OPTS} />
        </group>
      )}
      {legs === "pipe" && (
        <group>
          {[-1, 1].map((sx) =>
            [-1, 1].map((sz) => (
              <group key={`${sx}:${sz}`} position={[sx * (W / 2 - 0.09), 0, sz * (D / 2 - 0.085)]}>
                <Cyl s={[0.045, under - 0.03, 0.045]} p={[0, 0.03 + (under - 0.03) / 2, 0]} c={BLACK} o={DARK_METAL_OPTS} />
                <Cyl s={[0.095, 0.018, 0.095]} p={[0, 0.009, 0]} c={STEEL} o={STEEL_OPTS} />
                <Cyl s={[0.06, 0.025, 0.06]} p={[0, under - 0.012, 0]} c={STEEL} o={STEEL_OPTS} />
                <Sph s={[0.06, 0.06, 0.06]} p={[0, under * 0.42, 0]} c={BLACK} o={DARK_METAL_OPTS} />
              </group>
            )),
          )}
          <Cyl s={[0.035, W - 0.2, 0.035]} p={[0, under * 0.22, -D / 2 + 0.085]} r={[0, 0, Math.PI / 2]} c={BLACK} o={DARK_METAL_OPTS} />
          <Cyl s={[0.035, W - 0.2, 0.035]} p={[0, under * 0.22, D / 2 - 0.085]} r={[0, 0, Math.PI / 2]} c={BLACK} o={DARK_METAL_OPTS} />
          <Cyl s={[0.035, D - 0.17, 0.035]} p={[-W / 2 + 0.09, under * 0.22, 0]} r={[Math.PI / 2, 0, 0]} c={BLACK} o={DARK_METAL_OPTS} />
        </group>
      )}
      {floating && (
        <group>
          {[-1, 1].map((side) => (
            <group key={side}>
              <Box s={[0.05, 0.3, 0.045]} p={[side * (W / 2 - 0.14), under - 0.15, -D / 2 + 0.05]} c={BLACK} o={DARK_METAL_OPTS} />
              <Box s={[W * 0.3, 0.035, 0.05]} p={[side * W * 0.26, under, -D / 2 + 0.045]} c={BLACK} o={DARK_METAL_OPTS} />
            </group>
          ))}
          <Box s={[W * 0.58, 0.04, 0.04]} p={[0, under - 0.02, -D * 0.18]} c={BLACK} o={DARK_METAL_OPTS} />
        </group>
      )}

      {/* Pedestal drawer banks */}
      {pedestalCentres.map((bank, bi) => {
        const bankW = Math.min(0.48, W * 0.3);
        const bankD = D * 0.78;
        const bankH = under - 0.05;
        const dh = (bankH - 0.05) / bank.n;
        const x0 = Math.max(-W / 2 + bankW / 2 + 0.02, Math.min(W / 2 - bankW / 2 - 0.02, bank.x));
        return (
          <group key={bi}>
            <Box s={[bankW, bankH, bankD]} p={[x0, 0.05 + bankH / 2, -D * 0.03]} c={p.primary} o={WOOD_OPTS} />
            {Array.from({ length: bank.n }, (_, i) => (
              <DrawerFront
                key={i}
                x={x0}
                y={0.05 + dh * (i + 0.5)}
                w={bankW - 0.03}
                h={dh - 0.018}
                z={-D * 0.03 + bankD / 2}
                c={p.secondary}
                p={p}
                pullC={legs === "pedestal" ? HARDWARE : BLACK}
              />
            ))}
            <Box s={[bankW - 0.02, 0.028, bankD - 0.02]} p={[x0, 0.064, -D * 0.03]} c={p.dark} o={WOOD_OPTS} />
          </group>
        );
      })}
      {drawers > 0 && legs !== "pedestal" && !floating && (
        <Box s={[W * 0.84, 0.05, 0.025]} p={[0, under - 0.055, D * 0.32]} c={p.dark} o={WOOD_OPTS} />
      )}

      {/* Drawer under floating / standing desks */}
      {floating && drawers > 0 && (
        <group>
          <Box s={[W * 0.46, 0.11, D * 0.74]} p={[W * 0.2, under - 0.085, 0]} c={p.primary} o={WOOD_OPTS} />
          <DrawerFront x={W * 0.2} y={under - 0.085} w={W * 0.44} h={0.1} z={D * 0.37 - 0.02} c={p.secondary} p={p} pullC={BLACK} />
        </group>
      )}

      {/* Secretary hutch */}
      {t.hutch && secretary && (
        <group>
          <Box s={[W * 0.94, H - topY - 0.02, D * 0.36]} p={[0, topY + (H - topY) / 2, -D * 0.26]} c={p.primary} o={WOOD_OPTS} />
          <Box s={[W * 0.9, 0.05, D * 0.46]} p={[0, H - 0.025, -D * 0.22]} c={p.secondary} o={WOOD_OPTS} />
          {Array.from({ length: 3 }, (_, i) => (
            <group key={i} position={[-W * 0.3 + i * W * 0.3, topY + 0.14, -D * 0.065]}>
              <Box s={[W * 0.26, 0.22, 0.02]} p={[0, 0.1, 0]} c={p.dark} o={WOOD_OPTS} />
              <Box s={[W * 0.22, 0.18, 0.025]} p={[0, 0.1, 0.01]} c={p.secondary} o={WOOD_OPTS} />
              <Box s={[W * 0.18, 0.025, 0.03]} p={[0, 0.14, 0.025]} c={HARDWARE} o={BRASS_OPTS} />
            </group>
          ))}
          {[-1, 1].map((side) => (
            <Box key={side} s={[0.04, H - topY - 0.06, D * 0.36]} p={[side * (W * 0.47), topY + (H - topY) / 2, -D * 0.26]} c={p.dark} o={WOOD_OPTS} />
          ))}
          {[-0.2, 0, 0.2].map((ratio) => (
            <group key={ratio}>
              <Box s={[W * 0.12, 0.16, 0.012]} p={[W * ratio, topY + 0.44, -D * 0.075]} c={p.dark} o={WOOD_OPTS} />
              <Sph s={[0.03, 0.03, 0.025]} p={[W * ratio, topY + 0.44, -D * 0.06]} c={HARDWARE} o={BRASS_OPTS} />
            </group>
          ))}
          <Vessel x={W * 0.36} y={topY + 0.02} z={-D * 0.12} r={0.04} h={0.13} c={p.secondary} />
        </group>
      )}

      {/* Cable management */}
      {t.cable && (
        <group>
          <Cyl s={[0.055, 0.012, 0.055]} p={[W * 0.3, topY + 0.004, -D * 0.16]} c={BLACK} o={MATTE_OPTS} />
          <Cyl s={[0.034, 0.014, 0.034]} p={[W * 0.3, topY + 0.01, -D * 0.16]} c="#66625c" o={MATTE_OPTS} />
          <Box s={[W * 0.5, 0.075, 0.18]} p={[0, under - 0.11, D * 0.14]} c={BLACK} o={DARK_METAL_OPTS} />
          <Cyl s={[0.014, 0.52, 0.014]} p={[W * 0.42, 0.28, -D * 0.2]} r={[0.18, 0, 0.12]} c={BLACK} o={MATTE_OPTS} />
          <Box s={[0.05, 0.05, 0.025]} p={[W * 0.42, 0.32, -D * 0.31]} c="#d9d6cf" o={MATTE_OPTS} />
        </group>
      )}

      {/* Desk styling */}
      {!floating && (
        <>
          <SurfaceStack x={-W * 0.28} y={topY} z={-D * 0.05} w={0.3} d={0.22} rot={0.08} c="#e9e2d6" />
          <Cyl s={[0.13, 0.004, 0.13]} p={[W * 0.28, topY + 0.003, D * 0.1]} c="#3c3935" o={MATTE_OPTS} />
          <Cyl s={[0.075, 0.08, 0.075]} p={[W * 0.28, topY + 0.045, D * 0.1]} c={p.secondary} o={COUNTER_OPTS} />
        </>
      )}
    </group>
  );
}

function steadyTone(p) {
  return p.primary;
}

// ===========================================================================
// Office chairs
// ===========================================================================
export function ExpandedOfficeChair3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const style = t.style ?? "swivel";
  const base = t.base ?? "star";
  const back = t.back ?? "high";
  const drafting = style === "drafting";
  const guest = style === "guest" || base === "cantilever";
  const seatY = drafting ? 0.62 : guest ? 0.45 : 0.48;
  const seatT = 0.085;
  const seatW = W * 0.88;
  const seatD = D * 0.84;
  const backH = Math.max(0.26, H - seatY - 0.02);
  const backBottom = seatY + seatT / 2;
  const frameC = style === "scandi" || style === "swivel" ? p.dark : BLACK;
  const seatC = style === "scandi" || style === "swivel" ? p.primary : p.primary;
  const mesh = back === "mesh" || style === "mesh";

  const starBase = (
    <group>
      <Cyl s={[0.07, 0.075, 0.07]} p={[0, 0.42, 0]} c={STEEL} o={STEEL_OPTS} />
      <Cyl s={[0.05, seatY - 0.44, 0.05]} p={[0, 0.44 + (seatY - 0.44) / 2, 0]} c={STEEL} o={STEEL_OPTS} />
      <Cyl s={[0.11, 0.07, 0.11]} p={[0, 0.36, 0]} c={frameC} o={DARK_METAL_OPTS} />
      {Array.from({ length: 5 }, (_, i) => {
        const rad = (i / 5) * Math.PI * 2;
        const r = Math.min(W, D) * 0.38;
        return (
          <group key={i} rotation={[0, rad, 0]}>
            <Box s={[0.055, 0.04, r]} p={[0, 0.1, r / 2]} r={[0.08, 0, 0]} c={frameC} o={DARK_METAL_OPTS} />
            <Cyl s={[0.06, 0.045, 0.06]} p={[0, 0.045, r]} r={[Math.PI / 2, 0, 0]} c={BLACK} o={MATTE_OPTS} />
            <Cyl s={[0.025, 0.035, 0.025]} p={[0, 0.024, r]} c={BLACK} o={MATTE_OPTS} />
          </group>
        );
      })}
    </group>
  );

  const cantilever = (
    <group>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (seatW / 2 - 0.03), 0, 0]}>
          <Box s={[0.032, 0.62, 0.032]} p={[0, 0.31, -seatD * 0.12]} c={frameC} o={DARK_METAL_OPTS} />
          <Box s={[0.032, 0.032, seatD * 0.88]} p={[0, 0.015, 0.12]} c={frameC} o={DARK_METAL_OPTS} />
          <Box s={[0.032, 0.032, seatD * 0.74]} p={[0, seatY - seatT / 2 - 0.01, 0.1]} c={frameC} o={DARK_METAL_OPTS} />
          <Box s={[0.032, 0.44, 0.032]} p={[0, seatY + 0.28, -seatD * 0.36]} c={frameC} o={DARK_METAL_OPTS} />
        </group>
      ))}
      <Box s={[seatW - 0.04, 0.028, 0.028]} p={[0, 0.016, seatD * 0.5]} c={frameC} o={DARK_METAL_OPTS} />
    </group>
  );

  return (
    <group>
      {base === "star" ? starBase : cantilever}

      {/* Seat mechanism and seat */}
      {base === "star" && (
        <group>
          <Box s={[0.26, 0.06, 0.26]} p={[0, seatY - seatT / 2 - 0.035, 0]} c={BLACK} o={DARK_METAL_OPTS} />
          <Cyl s={[0.022, 0.22, 0.022]} p={[0.22, seatY - 0.07, 0.12]} c={BLACK} o={MATTE_OPTS} />
          <Sph s={[0.055, 0.05, 0.055]} p={[0.22, seatY - 0.07, 0.23]} c={BLACK} o={MATTE_OPTS} />
        </group>
      )}
      <Box s={[seatW, seatT, seatD]} p={[0, seatY, 0]} c={seatC} o={FABRIC_OPTS} />
      <Box s={[seatW - 0.05, 0.045, seatD - 0.07]} p={[0, seatY + seatT / 2 + 0.005, 0]} c={p.secondary} o={FABRIC_OPTS} />
      {style === "executive" && (
        <>
          {[-0.2, 0, 0.2].map((ratio) => (
            <Box key={ratio} s={[0.012, 0.01, seatD - 0.1]} p={[seatW * ratio, seatY + seatT / 2 + 0.032, 0.01]} c={p.dark} o={{ ...FABRIC_OPTS, opacity: 0.35 }} />
          ))}
        </>
      )}

      {/* Backrest */}
      {mesh ? (
        <group position={[0, seatY + seatT / 2, -seatD * 0.44]}>
          {[-1, 1].map((side) => (
            <Box key={side} s={[0.045, backH, 0.045]} p={[side * (W * 0.36), backH / 2 + 0.02, 0]} r={[0.1, 0, 0]} c={frameC} o={DARK_METAL_OPTS} />
          ))}
          <Box s={[W * 0.72, 0.05, 0.05]} p={[0, backH + 0.02, 0.08]} r={[0.1, 0, 0]} c={frameC} o={DARK_METAL_OPTS} />
          <Box s={[W * 0.7, 0.05, 0.045]} p={[0, 0.06, -0.02]} r={[0.1, 0, 0]} c={frameC} o={DARK_METAL_OPTS} />
          <Box s={[W * 0.66, backH * 0.86, 0.016]} p={[0, backH * 0.5 + 0.03, 0.04]} r={[0.1, 0, 0]} c="#3c3e3e" o={{ roughness: 0.8, opacity: 0.58, transparent: true, depthWrite: false }} />
          {Array.from({ length: 6 }, (_, i) => (
            <Box key={i} s={[W * 0.66, 0.012, 0.022]} p={[0, 0.16 + (backH * 0.68 * i) / 5, 0.05]} r={[0.1, 0, 0]} c={frameC} o={DARK_METAL_OPTS} />
          ))}
        </group>
      ) : (
        <group position={[0, seatY + seatT / 2, -seatD * 0.42]}>
          {back === "low" ? (
            <>
              <Sph s={[W * 0.7, 0.2, 0.13]} p={[0, 0.16, 0.05]} c={p.primary} o={FABRIC_OPTS} />
              <Box s={[0.05, 0.2, 0.05]} p={[0, 0.08, 0]} c={frameC} o={DARK_METAL_OPTS} />
            </>
          ) : (
            <>
              <Box s={[W * 0.74, backH, 0.12]} p={[0, backH / 2 + 0.03, 0.07]} r={[0.1, 0, 0]} c={p.primary} o={FABRIC_OPTS} />
              {back === "ribbed" && (
                <>
                  {[-0.24, -0.08, 0.08, 0.24].map((ratio) => (
                    <Box key={ratio} s={[W * 0.13, backH * 0.9, 0.065]} p={[W * ratio, backH / 2 + 0.03, 0.125]} r={[0.1, 0, 0]} c={p.secondary} o={FABRIC_OPTS} />
                  ))}
                </>
              )}
              {back === "high" && (
                <>
                  {[-0.22, 0, 0.22].map((ratio) => (
                    <Box key={ratio} s={[0.014, backH * 0.88, 0.02]} p={[W * ratio, backH / 2 + 0.03, 0.135]} r={[0.1, 0, 0]} c={p.dark} o={{ ...FABRIC_OPTS, opacity: 0.35 }} />
                  ))}
                  {[-1, 1].map((side) => (
                    <Box key={side} s={[0.08, backH * 0.96, 0.16]} p={[side * W * 0.43, backH / 2 + 0.03, 0.05]} r={[0.1, 0, 0]} c={p.primary} o={FABRIC_OPTS} />
                  ))}
                </>
              )}
              {back === "shell" && (
                <group>
                  <Cyl s={[W * 0.84, 0.09, 0.14]} p={[0, backH * 0.98, 0.11]} r={[0.2, 0, 0]} c={p.dark} o={WOOD_OPTS} />
                  {[-1, 1].map((side) => (
                    <Box key={side} s={[0.045, backH * 0.96, 0.05]} p={[side * W * 0.4, backH / 2, 0.1]} r={[0.1, 0, 0]} c={p.dark} o={WOOD_OPTS} />
                  ))}
                </group>
              )}
              <Box s={[0.065, 0.24, 0.05]} p={[0, 0.06, -0.02]} c={frameC} o={DARK_METAL_OPTS} />
            </>
          )}
          {t.headrest && (
            <group position={[0, backH + 0.15, 0.09]}>
              <Box s={[W * 0.46, 0.17, 0.1]} p={[0, 0, 0]} r={[0.12, 0, 0]} c={p.primary} o={FABRIC_OPTS} />
              <Box s={[0.04, 0.13, 0.04]} p={[0, -0.12, -0.02]} c={BLACK} o={DARK_METAL_OPTS} />
              <Box s={[W * 0.34, 0.03, 0.09]} p={[0, 0.022, 0.01]} r={[0.12, 0, 0]} c={p.secondary} o={FABRIC_OPTS} />
            </group>
          )}
        </group>
      )}

      {/* Arms */}
      {t.arms && (
        <group>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * (seatW / 2 + 0.005), 0, 0]}>
              <Box s={[0.055, 0.035, seatD * 0.52]} p={[0, seatY + 0.25, 0.02]} c={style === "scandi" ? p.dark : BLACK} o={style === "scandi" ? WOOD_OPTS : MATTE_OPTS} />
              <Box s={[0.045, 0.22, 0.05]} p={[0, seatY + 0.14, -seatD * 0.14]} c={frameC} o={DARK_METAL_OPTS} />
              <Box s={[0.045, 0.15, 0.05]} p={[0, seatY + 0.1, seatD * 0.18]} c={frameC} o={DARK_METAL_OPTS} />
              {style === "executive" && (
                <Box s={[0.075, 0.045, seatD * 0.54]} p={[0, seatY + 0.275, 0.02]} c={p.secondary} o={FABRIC_OPTS} />
              )}
            </group>
          ))}
        </group>
      )}

      {/* Drafting foot ring */}
      {drafting && (
        <group position={[0, 0.27, 0]}>
          <Cyl s={[Math.min(W, D) * 0.8, 0.028, Math.min(W, D) * 0.8]} p={[0, 0, 0]} r={[Math.PI / 2, 0, 0]} c={STEEL} o={STEEL_OPTS} />
        </group>
      )}
    </group>
  );
}

// ===========================================================================
// Filing / office storage
// ===========================================================================
export function ExpandedFilingStorage3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const type = t.type ?? "pedestal";
  const drawers = Math.max(0, Number(t.drawers) || 0);
  const wheels = Boolean(t.wheels);
  const lock = Boolean(t.lock);

  if (type === "bookcase") {
    const shelves = 5;
    return (
      <group>
        {[-1, 1].map((side) => (
          <Box key={side} s={[0.045, H, D]} p={[side * (W / 2 - 0.0225), H / 2, 0]} c={p.primary} o={WOOD_OPTS} />
        ))}
        <Box s={[W, 0.045, D]} p={[0, H - 0.0225, 0]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[W - 0.07, H - 0.06, 0.02]} p={[0, H / 2, -D / 2 + 0.015]} c={p.dark} o={WOOD_OPTS} />
        <Box s={[W, 0.08, D]} p={[0, 0.04, 0]} c={p.dark} o={WOOD_OPTS} />
        {Array.from({ length: shelves }, (_, i) => {
          const y = 0.11 + ((H - 0.2) / (shelves - 1)) * i;
          return (
            <group key={i}>
              <Box s={[W - 0.085, 0.035, D - 0.025]} p={[0, y, 0.005]} c={p.secondary} o={WOOD_OPTS} />
              <Box s={[W - 0.11, 0.03, D - 0.05]} p={[0, y - 0.032, 0.005]} c={p.dark} o={WOOD_OPTS} />
              {i < shelves - 1 && (
                <>
                  {i % 2 === 0 ? (
                    Array.from({ length: 9 }, (_, b) => {
                      const bw = (W - 0.16) / 9;
                      const bh = 0.18 + ((b * 7 + i) % 4) * 0.035;
                      return (
                        <Box
                          key={b}
                          s={[bw * 0.78, bh, D * 0.72]}
                          p={[-W / 2 + 0.085 + bw * (b + 0.5), y + 0.02 + bh / 2, 0.01]}
                          c={BOOK_COLORS[(b + i * 2) % BOOK_COLORS.length]}
                          o={MATTE_OPTS}
                        />
                      );
                    })
                  ) : (
                    <>
                      <Box s={[W * 0.36, 0.24, D * 0.7]} p={[-W * 0.2, y + 0.14, 0.01]} c="#b39672" o={MATTE_OPTS} />
                      <Box s={[W * 0.3, 0.22, D * 0.68]} p={[-W * 0.2, y + 0.14, 0.015]} c="#9a7d5b" o={MATTE_OPTS} />
                      <Box s={[W * 0.2, 0.025, D * 0.7]} p={[-W * 0.2, y + 0.27, 0.01]} c={p.primary} o={MATTE_OPTS} />
                    </>
                  )}
                </>
              )}
            </group>
          );
        })}
      </group>
    );
  }

  const legH = wheels ? 0.075 : type === "credenza" ? 0.15 : 0;
  const bodyH = H - legH;
  const bodyY = legH + bodyH / 2;
  const frontZ = D / 2;

  return (
    <group>
      {wheels && (
        <group>
          <Box s={[W - 0.04, 0.04, D - 0.06]} p={[0, legH - 0.02, 0]} c={p.dark} o={WOOD_OPTS} />
          {[-1, 1].map((sx) =>
            [-1, 1].map((sz) => (
              <group key={`${sx}:${sz}`} position={[sx * (W / 2 - 0.075), 0, sz * (D / 2 - 0.075)]}>
                <Cyl s={[0.06, 0.04, 0.06]} p={[0, 0.035, 0]} r={[Math.PI / 2, 0, 0]} c={BLACK} o={MATTE_OPTS} />
                <Box s={[0.045, 0.045, 0.05]} p={[0, 0.06, 0]} c={STEEL} o={STEEL_OPTS} />
              </group>
            )),
          )}
        </group>
      )}
      {type === "credenza" && (
        <group>
          {[-1, 1].map((sx) =>
            [-1, 1].map((sz) => (
              <Cyl key={`${sx}:${sz}`} s={[0.045, legH, 0.045]} p={[sx * (W / 2 - 0.075), legH / 2, sz * (D / 2 - 0.07)]} c={p.dark} o={WOOD_OPTS} />
            )),
          )}
          <Box s={[W - 0.12, 0.03, D - 0.1]} p={[0, legH - 0.02, 0]} c={p.dark} o={WOOD_OPTS} />
        </group>
      )}

      {/* Carcass */}
      <Box s={[W, bodyH, D]} p={[0, bodyY, 0]} c={p.primary} o={WOOD_OPTS} />
      <Box s={[W - 0.045, bodyH - 0.045, 0.02]} p={[0, bodyY, frontZ - 0.01]} c={p.dark} o={WOOD_OPTS} />
      <Box s={[W - 0.02, 0.04, D - 0.02]} p={[0, H - 0.02, 0]} c={p.secondary} o={WOOD_OPTS} />

      {/* Fronts */}
      {type === "lateral" || type === "credenza" || type === "drawers" ? (
        <group>
          {Array.from({ length: Math.max(1, drawers) }, (_, i) => {
            const n = Math.max(1, drawers);
            const dh = (bodyH - 0.07) / n;
            const y = legH + 0.035 + dh * (i + 0.5);
            return (
              <DrawerFront
                key={i}
                x={0}
                y={y}
                w={W - 0.05}
                h={dh - 0.012}
                z={frontZ + 0.006}
                c={p.secondary}
                p={p}
                pullC={HARDWARE}
              />
            );
          })}
        </group>
      ) : type === "locker" ? (
        <group>
          <Box s={[W - 0.045, bodyH - 0.075, 0.026]} p={[0, bodyY, frontZ + 0.012]} c={p.secondary} o={WOOD_OPTS} />
          <Box s={[W - 0.08, bodyH - 0.11, 0.008]} p={[0, bodyY, frontZ + 0.028]} c={p.primary} o={{ ...WOOD_OPTS, opacity: 0.55 }} />
          {Array.from({ length: 6 }, (_, i) => (
            <group key={i}>
              <Box s={[W * 0.42, 0.016, 0.018]} p={[0, bodyY + bodyH * 0.3 - i * 0.045, frontZ + 0.032]} c={BLACK} o={MATTE_OPTS} />
              <Box s={[W * 0.016, 0.014, 0.016]} p={[-W * 0.1, bodyY + bodyH * 0.3 - i * 0.045, frontZ + 0.043]} c={BLACK} o={MATTE_OPTS} />
            </group>
          ))}
          {lock && (
            <group position={[W / 2 - 0.12, bodyY + 0.08, frontZ + 0.05]}>
              <Cyl s={[0.035, 0.024, 0.035]} p={[0, 0, 0]} r={[Math.PI / 2, 0, 0]} c={HARDWARE} o={BRASS_OPTS} />
              <Box s={[0.015, 0.055, 0.02]} p={[0, -0.04, 0]} c={HARDWARE} o={BRASS_OPTS} />
            </group>
          )}
          <PullHandle p={[W * 0.25, bodyY, frontZ + 0.04]} axis="y" len={0.18} c={HARDWARE} o={BRASS_OPTS} />
        </group>
      ) : type === "printer" ? (
        <group>
          <Box s={[W - 0.05, bodyH * 0.45, 0.024]} p={[0, legH + bodyH * 0.28, frontZ + 0.012]} c={p.secondary} o={WOOD_OPTS} />
          <PullHandle p={[0, legH + bodyH * 0.38, frontZ + 0.04]} axis="x" len={W * 0.32} c={HARDWARE} o={BRASS_OPTS} />
          <Box s={[W - 0.05, bodyH * 0.42, 0.03]} p={[0, legH + bodyH * 0.73, frontZ + 0.014]} c={p.dark} o={WOOD_OPTS} />
          <Box s={[W * 0.78, 0.2, D * 0.72]} p={[0, H + 0.1, -D * 0.02]} c="#d7d5d0" o={MATTE_OPTS} />
          <Box s={[W * 0.74, 0.07, D * 0.68]} p={[0, H + 0.235, -D * 0.02]} c="#c2c0bb" o={MATTE_OPTS} />
          <Box s={[W * 0.7, 0.02, D * 0.58]} p={[0, H + 0.282, -D * 0.02]} c="#33322f" o={MATTE_OPTS} />
          <Box s={[W * 0.44, 0.015, D * 0.36]} p={[0, H + 0.294, -D * 0.06]} c="#f4f1ea" o={MATTE_OPTS} />
          <Box s={[W * 0.34, 0.05, D * 0.06]} p={[0, H + 0.07, D * 0.34]} c="#9f9d98" o={MATTE_OPTS} />
          <Box s={[W * 0.26, 0.02, 0.012]} p={[0, H + 0.2, D * 0.365]} c="#6ca99d" o={EMISSIVE_BULB} />
        </group>
      ) : (
        // Mobile pedestal with drawers stacked, key lock and recessed pulls
        <group>
          {Array.from({ length: Math.max(1, drawers) }, (_, i) => {
            const n = Math.max(1, drawers);
            const dh = (bodyH - 0.075) / n;
            const y = legH + 0.04 + dh * (i + 0.5);
            return (
              <group key={i}>
                <Box s={[W - 0.04, dh - 0.012, 0.022]} p={[0, y, frontZ + 0.011]} c={p.secondary} o={WOOD_OPTS} />
                <Box s={[W * 0.32, 0.028, 0.022]} p={[0, y + dh * 0.28, frontZ + 0.03]} c={BLACK} o={MATTE_OPTS} />
                <Box s={[W * 0.3, 0.018, 0.01]} p={[0, y + dh * 0.28, frontZ + 0.036]} c={STEEL} o={STEEL_OPTS} />
              </group>
            );
          })}
          {lock && (
            <group position={[W * 0.3, legH + bodyH - 0.095, frontZ + 0.034]}>
              <Cyl s={[0.03, 0.018, 0.03]} p={[0, 0, 0]} r={[Math.PI / 2, 0, 0]} c={HARDWARE} o={BRASS_OPTS} />
              <Box s={[0.012, 0.04, 0.018]} p={[0, 0, 0.012]} c={BLACK} o={MATTE_OPTS} />
            </group>
          )}
        </group>
      )}

      {/* Lock on lateral/credenza */}
      {lock && type !== "locker" && type !== "printer" && (
        <group position={[0, legH + bodyH - 0.085, frontZ + 0.045]}>
          <Cyl s={[0.032, 0.018, 0.032]} p={[0, 0, 0]} r={[Math.PI / 2, 0, 0]} c={HARDWARE} o={BRASS_OPTS} />
          <Box s={[0.014, 0.045, 0.018]} p={[0, 0, 0.01]} c={BLACK} o={MATTE_OPTS} />
        </group>
      )}

      {/* Styling */}
      {type !== "printer" && (
        <>
          <SurfaceStack x={-W * 0.26} y={H} z={0} w={Math.min(0.32, W * 0.36)} d={D * 0.5} rot={0.05} />
          <Vessel x={W * 0.24} y={H} z={-D * 0.05} r={0.055} h={0.18} c={p.secondary} />
        </>
      )}
    </group>
  );
}
