import { Box, Cyl, Frustum, Sph } from "../primitives";
import {
  BLACK,
  DARK_METAL_OPTS,
  FABRIC_OPTS,
  GLASS,
  GLASS_OPTS,
  HARDWARE,
  METAL_OPTS,
  STEEL,
  STONE,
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
  SledFrame,
  STEEL_OPTS,
  WOOD_OPTS,
} from "./expandedCommon";

// ===========================================================================
// Dining tables
// ===========================================================================
function TableTop({ W, D, H, finish, t }) {
  const p = paletteFor(finish);
  const topT = t.top === "marble" ? 0.035 : t.top === "glass" ? 0.016 : 0.042;
  const topY = H - topT / 2;
  const rounded = t.shape === "round" || t.shape === "oval";
  const glass = t.top === "glass";
  const marble = t.top === "marble";
  const metal = t.top === "metal";
  const baseColor = metal ? STEEL : marble ? STONE : p.primary;
  const baseOpts = glass ? GLASS_OPTS : marble || metal ? COUNTER_OPTS : WOOD_OPTS;

  return (
    <group>
      {rounded ? (
        <Cyl s={[W, topT, D]} p={[0, topY, 0]} c={baseColor} o={baseOpts} />
      ) : (
        <Box s={[W, topT, D]} p={[0, topY, 0]} c={baseColor} o={baseOpts} />
      )}
      {/* Chamfered underside apron / sub-top */}
      {rounded ? (
        <Cyl
          s={[W - (glass ? 0.06 : 0.1), 0.032, D - (glass ? 0.06 : 0.1)]}
          p={[0, topY - topT / 2 - 0.014, 0]}
          c={glass ? BLACK : p.dark}
          o={glass ? DARK_METAL_OPTS : WOOD_OPTS}
        />
      ) : (
        <Box
          s={[W - (glass ? 0.08 : 0.12), 0.034, D - (glass ? 0.08 : 0.12)]}
          p={[0, topY - topT / 2 - 0.015, 0]}
          c={glass ? BLACK : p.dark}
          o={glass ? DARK_METAL_OPTS : WOOD_OPTS}
        />
      )}
      {t.top === "wood" && (
        <>
          <Box s={[rounded ? W * 0.5 : W * 0.94, 0.004, 0.012]} p={[0, topY + topT / 2 + 0.002, 0]} c={p.dark} o={{ ...WOOD_OPTS, opacity: 0.45 }} />
          {Array.from({ length: 4 }, (_, i) => (
            <Box
              key={i}
              s={[W * 0.7, 0.003, 0.006]}
              p={[0, topY + topT / 2 + 0.002, -D * 0.3 + (D * 0.6 * (i + 0.5)) / 4]}
              c={p.dark}
              o={{ ...WOOD_OPTS, opacity: 0.22 }}
            />
          ))}
        </>
      )}
      {t.top === "reclaimed" && (
        <>
          {Array.from({ length: 5 }, (_, i) => (
            <Box
              key={i}
              s={[W, 0.012, D / 5 - 0.008]}
              p={[0, topY + topT / 2 - 0.004, -D / 2 + (D / 5) * (i + 0.5)]}
              c={i % 2 ? WOOD_MID : WOOD_LIGHT}
              o={WOOD_OPTS}
            />
          ))}
        </>
      )}
      {marble && (
        <>
          <Box s={[W * 0.34, 0.003, 0.018]} p={[-W * 0.18, topY + topT / 2 + 0.002, -D * 0.16]} r={[0, 0.35, 0]} c="#a9a092" o={MATTE_OPTS} />
          <Box s={[W * 0.26, 0.003, 0.012]} p={[W * 0.16, topY + topT / 2 + 0.002, D * 0.2]} r={[0, -0.5, 0]} c="#b8b0a3" o={MATTE_OPTS} />
          <Box s={[W * 0.12, 0.003, 0.01]} p={[0, topY + topT / 2 + 0.002, -D * 0.02]} r={[0, 0.1, 0]} c="#9c9488" o={MATTE_OPTS} />
        </>
      )}
      {metal && (
        <>
          <Box s={[W * 0.96, 0.004, D * 0.94]} p={[0, topY + topT / 2 + 0.001, 0]} c="#c5c7c6" o={STEEL_OPTS} />
          <Box s={[W * 0.9, 0.008, 0.02]} p={[0, topY - topT / 2 - 0.004, 0]} c={HARDWARE} o={BRASS_OPTS} />
        </>
      )}
      {t.extend && (
        <>
          {[-0.27, 0.27].map((ratio) => (
            <Box key={ratio} s={[0.006, 0.003, D * 0.9]} p={[W * ratio, topY + topT / 2 + 0.002, 0]} c={p.dark} o={{ ...WOOD_OPTS, opacity: 0.6 }} />
          ))}
          {[-1, 1].map((side) => (
            <Box key={side} s={[0.03, topT * 0.7, D * 0.86]} p={[side * (W / 2 + 0.015), topY, 0]} c={p.dark} o={WOOD_OPTS} />
          ))}
        </>
      )}
    </group>
  );
}

export function ExpandedDiningTable3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const base = t.base ?? "legs";
  const topT = t.top === "marble" ? 0.035 : t.top === "glass" ? 0.016 : 0.042;
  const under = H - topT - 0.03;
  const rounded = t.shape === "round" || t.shape === "oval";
  const inset = Math.min(0.12, W * 0.08);
  const legMetal = base === "frame" || base === "tulip" || base === "cast-iron";
  const legColor = base === "cast-iron" ? BLACK : legMetal ? (t.top === "glass" ? BLACK : STEEL) : p.dark;

  return (
    <group>
      <TableTop W={W} D={D} H={H} finish={finish} t={t} />

      {base === "pedestal" && (
        <group>
          {rounded && W < 1.3 ? (
            <>
              <Cyl s={[0.16, under - 0.06, 0.16]} p={[0, 0.08 + (under - 0.06) / 2, 0]} c={p.dark} o={WOOD_OPTS} />
              <Cyl s={[Math.min(W * 0.5, 0.62), 0.07, Math.min(D * 0.5, 0.62)]} p={[0, 0.035, 0]} c={p.dark} o={WOOD_OPTS} />
            </>
          ) : (
            <>
              {[-1, 1].map((side) => (
                <group key={side}>
                  <Box s={[0.11, under - 0.08, 0.12]} p={[side * Math.min(W * 0.26, 0.46), 0.08 + (under - 0.08) / 2, 0]} c={p.dark} o={WOOD_OPTS} />
                  <Box s={[0.1, 0.1, D * 0.56]} p={[side * Math.min(W * 0.26, 0.46), 0.05, 0]} c={p.dark} o={WOOD_OPTS} />
                  <Box s={[0.07, 0.03, D * 0.56]} p={[side * Math.min(W * 0.26, 0.46), 0.015, 0]} c={BLACK} o={DARK_METAL_OPTS} />
                </group>
              ))}
              <Box s={[Math.min(W * 0.5, 0.9), 0.09, 0.1]} p={[0, under - 0.1, 0]} c={p.dark} o={WOOD_OPTS} />
            </>
          )}
        </group>
      )}

      {base === "trestle" && (
        <group>
          {[-1, 1].map((side) => {
            const x = side * W * 0.3;
            return (
              <group key={side}>
                <Box s={[0.11, 0.07, D * 0.68]} p={[x, 0.035, 0]} c={WOOD_DARK} o={WOOD_OPTS} />
                <Box s={[0.1, under - 0.06, 0.1]} p={[x, 0.06 + (under - 0.06) / 2, 0]} c={p.dark} o={WOOD_OPTS} />
                <Box s={[0.07, 0.07, D * 0.74]} p={[x, under - 0.06, 0]} c={WOOD_DARK} o={WOOD_OPTS} />
                {[-1, 1].map((z) => (
                  <Box key={z} s={[0.07, under * 0.42, 0.07]} p={[x, under * 0.34, z * D * 0.28]} r={[z * 0.42, 0, 0]} c={p.dark} o={WOOD_OPTS} />
                ))}
                <Box s={[0.2, 0.05, 0.05]} p={[x, 0.12, 0]} c={BLACK} o={DARK_METAL_OPTS} />
              </group>
            );
          })}
          <Box s={[W * 0.6, 0.09, 0.07]} p={[0, under * 0.68, 0]} c={WOOD_DARK} o={WOOD_OPTS} />
          <Box s={[0.06, 0.06, 0.06]} p={[0, under * 0.68 - 0.05, 0]} c={BLACK} o={DARK_METAL_OPTS} />
        </group>
      )}

      {base === "legs" && (
        <group>
          <PostLegs W={W} D={D} h={under} inset={inset} t={0.075} c={p.dark} round taper />
          {/* Aprons joining the legs */}
          {[-1, 1].map((side) => (
            <group key={side}>
              <Box s={[W - inset * 2 - 0.06, 0.085, 0.035]} p={[0, under - 0.05, side * (D / 2 - inset - 0.03)]} c={p.dark} o={WOOD_OPTS} />
              <Box s={[0.035, 0.085, D - inset * 2 - 0.06]} p={[side * (W / 2 - inset - 0.03), under - 0.05, 0]} c={p.dark} o={WOOD_OPTS} />
            </group>
          ))}
          <Box s={[W - inset * 2 - 0.1, 0.09, 0.04]} p={[0, under - 0.07, 0]} c={p.primary} o={WOOD_OPTS} />
          <Cyl s={[0.03, 0.03, 0.03]} p={[W * 0.3, under - 0.07, -D / 2 + inset + 0.055]} r={[Math.PI / 2, 0, 0]} c={HARDWARE} o={BRASS_OPTS} />
        </group>
      )}

      {base === "tulip" && (
        <group>
          <Cyl s={[0.36, 0.035, 0.36]} p={[0, 0.018, 0]} c={BLACK} o={DARK_METAL_OPTS} />
          <Frustum s={[0.34, 0.2, 0.34]} p={[0, 0.13, 0]} c={p.dark} o={COUNTER_OPTS} />
          <Cyl s={[0.11, under - 0.24, 0.11]} p={[0, 0.24 + (under - 0.24) / 2, 0]} c={p.dark} o={COUNTER_OPTS} />
          <Frustum s={[0.92, 0.34, 0.92]} p={[0, under - 0.16, 0]} c={p.dark} o={COUNTER_OPTS} />
          <Cyl s={[0.9, 0.035, 0.9]} p={[0, under - 0.005, 0]} c={p.dark} o={COUNTER_OPTS} />
        </group>
      )}

      {base === "frame" && (
        <group>
          {[-1, 1].map((sx) =>
            [-1, 1].map((sz) => (
              <group key={`${sx}:${sz}`}>
                <Box s={[0.045, under, 0.045]} p={[sx * (W / 2 - inset), under / 2, sz * (D / 2 - inset)]} c={legColor} o={DARK_METAL_OPTS} />
                <Box s={[0.09, 0.02, 0.09]} p={[sx * (W / 2 - inset), 0.01, sz * (D / 2 - inset)]} c={legColor} o={DARK_METAL_OPTS} />
              </group>
            )),
          )}
          <Box s={[W - inset * 2, 0.045, 0.045]} p={[0, under - 0.04, -D / 2 + inset]} c={legColor} o={DARK_METAL_OPTS} />
          <Box s={[W - inset * 2, 0.045, 0.045]} p={[0, under - 0.04, D / 2 - inset]} c={legColor} o={DARK_METAL_OPTS} />
          <Box s={[0.045, 0.045, D - inset * 2]} p={[-W / 2 + inset, under - 0.04, 0]} c={legColor} o={DARK_METAL_OPTS} />
          <Box s={[0.045, 0.045, D - inset * 2]} p={[W / 2 - inset, under - 0.04, 0]} c={legColor} o={DARK_METAL_OPTS} />
          <Box s={[W - inset * 2, 0.04, 0.04]} p={[0, 0.08, D / 2 - inset]} c={legColor} o={DARK_METAL_OPTS} />
          <Box s={[W - inset * 2, 0.04, 0.04]} p={[0, 0.08, -D / 2 + inset]} c={legColor} o={DARK_METAL_OPTS} />
        </group>
      )}

      {base === "cast-iron" && (
        <group>
          <Cyl s={[0.42, 0.05, 0.42]} p={[0, 0.025, 0]} c={BLACK} o={DARK_METAL_OPTS} />
          <Cyl s={[0.1, under - 0.06, 0.1]} p={[0, 0.05 + (under - 0.06) / 2, 0]} c={BLACK} o={DARK_METAL_OPTS} />
          {[0, 90, 180, 270].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <group key={deg} rotation={[0, rad, 0]}>
                <Cyl s={[0.045, 0.3, 0.045]} p={[0, 0.09, 0.15]} r={[1.1, 0, 0]} c={BLACK} o={DARK_METAL_OPTS} />
                <Sph s={[0.07, 0.06, 0.07]} p={[0, 0.12, 0.15]} c={BLACK} o={DARK_METAL_OPTS} />
              </group>
            );
          })}
          <Cyl s={[0.14, 0.06, 0.14]} p={[0, under - 0.04, 0]} c={BLACK} o={DARK_METAL_OPTS} />
          <Cyl s={[0.1, 0.1, 0.1]} p={[0, under * 0.5, 0]} c={BLACK} o={DARK_METAL_OPTS} />
        </group>
      )}
    </group>
  );
}

// ===========================================================================
// Dining chairs
// ===========================================================================
export function ExpandedDiningChair3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const back = t.back ?? "slat";
  const legs = t.legs ?? "straight";
  const seatY = t.cushion ? 0.46 : 0.44;
  const seatT = t.cushion ? 0.075 : 0.045;
  const legTop = seatY - seatT / 2;
  const seatMat = t.seat === "metal" ? STEEL : t.seat === "wood" ? p.primary : t.seat === "cane" ? "#c9a677" : p.secondary;
  const seatOpts = t.seat === "metal" ? STEEL_OPTS : t.seat === "fabric" ? FABRIC_OPTS : WOOD_OPTS;
  const frameC = legs === "metal" || legs === "cantilever" ? BLACK : p.dark;
  const backH = Math.max(0.3, H - seatY);
  const inset = 0.045;
  const seatW = t.arm ? W - 0.13 : W - 0.04;
  const backZ = -D / 2 + 0.07;

  const legSet =
    legs === "cantilever" ? (
      <SledFrame W={W - 0.04} D={D - 0.03} h={legTop} c={STEEL} t={0.022} />
    ) : legs === "metal" ? (
      <group>
        {[-1, 1].map((sx) =>
          [-1, 1].map((sz) => (
            <Cyl
              key={`${sx}:${sz}`}
              s={[0.026, legTop, 0.026]}
              p={[sx * (W / 2 - inset), legTop / 2, sz * (D / 2 - inset)]}
              r={[sz * 0.06, 0, sx * -0.06]}
              c={BLACK}
              o={DARK_METAL_OPTS}
            />
          )),
        )}
        <Cyl s={[0.02, D - inset * 2, 0.02]} p={[-W / 2 + inset, legTop * 0.35, 0]} r={[Math.PI / 2, 0, 0]} c={BLACK} o={DARK_METAL_OPTS} />
        <Cyl s={[0.02, D - inset * 2, 0.02]} p={[W / 2 - inset, legTop * 0.35, 0]} r={[Math.PI / 2, 0, 0]} c={BLACK} o={DARK_METAL_OPTS} />
        <Cyl s={[0.02, W - inset * 2, 0.02]} p={[0, legTop * 0.35, -D / 2 + inset]} r={[0, 0, Math.PI / 2]} c={BLACK} o={DARK_METAL_OPTS} />
      </group>
    ) : legs === "turned" ? (
      <group>
        {[-1, 1].map((sx) =>
          [-1, 1].map((sz) => (
            <group key={`${sx}:${sz}`} position={[sx * (W / 2 - inset), 0, sz * (D / 2 - inset)]}>
              <Cyl s={[0.04, legTop * 0.34, 0.04]} p={[0, legTop * 0.17, 0]} c={p.dark} o={WOOD_OPTS} />
              <Sph s={[0.062, 0.08, 0.062]} p={[0, legTop * 0.42, 0]} c={p.dark} o={WOOD_OPTS} />
              <Cyl s={[0.05, legTop * 0.5, 0.05]} p={[0, legTop * 0.72, 0]} c={p.dark} o={WOOD_OPTS} />
              <Cyl s={[0.03, legTop * 0.28, 0.03]} p={[0, legTop * 0.86, 0]} c={p.dark} o={WOOD_OPTS} />
            </group>
          )),
        )}
      </group>
    ) : legs === "splayed" ? (
      <group>
        {[-1, 1].map((sx) =>
          [-1, 1].map((sz) => (
            <group
              key={`${sx}:${sz}`}
              position={[sx * (W / 2 - inset - 0.03), legTop / 2, sz * (D / 2 - inset - 0.025)]}
              rotation={[sz * -0.13, 0, sx * 0.13]}
            >
              <Cyl s={[t.back === "wishbone" ? 0.036 : 0.042, legTop * 1.06, t.back === "wishbone" ? 0.036 : 0.042]} p={[0, 0, 0]} c={p.dark} o={WOOD_OPTS} />
              <Cyl s={[0.028, 0.025, 0.028]} p={[sx * 0.02, -legTop / 2 + 0.012, sz * 0.02]} c={HARDWARE} o={BRASS_OPTS} />
            </group>
          )),
        )}
        {legs === "splayed" && (
          <>
            <Box s={[W - 0.15, 0.022, 0.022]} p={[0, 0.17, -D / 2 + inset + 0.03]} c={p.dark} o={WOOD_OPTS} />
            <Box s={[W - 0.15, 0.022, 0.022]} p={[0, 0.17, D / 2 - inset - 0.03]} c={p.dark} o={WOOD_OPTS} />
          </>
        )}
      </group>
    ) : (
      <group>
        <PostLegs W={W} D={D} h={legTop} inset={inset} t={0.042} c={p.dark} />
        {legs === "straight" && (
          <>
            <Box s={[W - inset * 2, 0.028, 0.024]} p={[0, legTop * 0.38, -D / 2 + inset]} c={p.dark} o={WOOD_OPTS} />
            <Box s={[W - inset * 2, 0.028, 0.024]} p={[0, legTop * 0.38, D / 2 - inset]} c={p.dark} o={WOOD_OPTS} />
            <Box s={[0.024, 0.028, D - inset * 2]} p={[-W / 2 + inset, legTop * 0.38, 0]} c={p.dark} o={WOOD_OPTS} />
            <Box s={[0.024, 0.028, D - inset * 2]} p={[W / 2 - inset, legTop * 0.38, 0]} c={p.dark} o={WOOD_OPTS} />
          </>
        )}
      </group>
    );

  return (
    <group>
      {legSet}

      {/* Seat frame and pad */}
      <Box s={[seatW, seatT, D - 0.02]} p={[0, seatY, 0.01]} c={t.cushion ? p.primary : seatMat} o={t.cushion ? WOOD_OPTS : seatOpts} />
      {t.cushion && (
        <Box s={[seatW - 0.035, 0.05, D - 0.07]} p={[0, seatY + seatT / 2 + 0.02, 0.012]} c={p.secondary} o={FABRIC_OPTS} />
      )}
      {t.seat === "woven" && (
        <>
          {[-0.26, -0.13, 0, 0.13, 0.26].map((ratio) => (
            <Box key={ratio} s={[0.022, 0.01, D - 0.08]} p={[seatW * ratio, seatY - seatT / 2 - 0.004, 0]} c="#d9c3a2" o={MATTE_OPTS} />
          ))}
          {[-0.26, -0.08, 0.1, 0.28].map((ratio) => (
            <Box key={ratio} s={[seatW - 0.05, 0.01, 0.022]} p={[0, seatY - seatT / 2 - 0.006, (D - 0.14) * ratio]} c="#c5ad8b" o={MATTE_OPTS} />
          ))}
        </>
      )}
      {t.seat === "cane" && (
        <>
          {[-0.25, -0.1, 0.05, 0.2].map((ratio) => (
            <Box key={ratio} s={[seatW * 0.86, 0.006, 0.012]} p={[0, seatY + seatT / 2 + 0.004, (D - 0.14) * ratio]} c="#a17c50" o={MATTE_OPTS} />
          ))}
          {[-0.25, -0.08, 0.09, 0.26].map((ratio) => (
            <Box key={ratio} s={[0.012, 0.006, D - 0.12]} p={[seatW * ratio, seatY + seatT / 2 + 0.004, 0]} c="#a17c50" o={MATTE_OPTS} />
          ))}
        </>
      )}
      {t.seat === "metal" && (
        <Box s={[seatW - 0.06, 0.008, D - 0.12]} p={[0, seatY + seatT / 2 + 0.004, 0.01]} c="#8b8d8c" o={STEEL_OPTS} />
      )}
      {t.cushion && (
        <Box s={[0.012, 0.004, D - 0.14]} p={[0, seatY + seatT / 2 + 0.046, 0.012]} c={p.dark} o={{ ...FABRIC_OPTS, opacity: 0.35 }} />
      )}

      {/* Backrest variants */}
      {back === "wishbone" && (
        <group position={[0, seatY, backZ]}>
          {[-1, 1].map((side) => (
            <group key={side}>
              <Cyl s={[0.042, backH * 0.68, 0.042]} p={[side * (W * 0.33), backH * 0.32, 0]} r={[0, 0, side * -0.24]} c={p.dark} o={WOOD_OPTS} />
              <Cyl s={[0.036, backH * 0.36, 0.036]} p={[side * (W * 0.17), backH * 0.78, 0]} r={[0, 0, side * -0.62]} c={p.dark} o={WOOD_OPTS} />
              <Cyl s={[0.032, 0.23, 0.032]} p={[side * (W * 0.15), backH * 0.52, 0]} r={[0, 0, side * 0.5]} c={p.dark} o={WOOD_OPTS} />
            </group>
          ))}
          <Cyl s={[0.036, W * 0.8, 0.036]} p={[0, backH * 0.92, 0]} r={[0, 0, Math.PI / 2]} c={p.dark} o={WOOD_OPTS} />
          <Cyl s={[0.028, W * 0.82, 0.028]} p={[0, backH * 0.98, 0]} r={[0, 0, Math.PI / 2]} c={p.dark} o={WOOD_OPTS} />
          {/* Woven seat cord wrap detail */}
          <Cyl s={[0.032, W * 0.76, 0.032]} p={[0, backH * 0.4, 0.012]} r={[0, 0, Math.PI / 2]} c="#c8b08f" o={MATTE_OPTS} />
        </group>
      )}
      {back === "shield" && (
        <group position={[0, seatY, backZ]}>
          {[-1, 1].map((side) => (
            <Box key={side} s={[0.042, backH * 0.72, 0.042]} p={[side * (W * 0.3), backH * 0.34, -0.012]} r={[0.05, 0, side * 0.1]} c={p.dark} o={WOOD_OPTS} />
          ))}
          <Box s={[W * 0.72, backH * 0.82, 0.11]} p={[0, backH * 0.58, 0.02]} r={[-0.08, 0, 0]} c={p.primary} o={FABRIC_OPTS} />
          {[-0.18, 0, 0.18].map((ratio) => (
            <Sph key={ratio} s={[0.032, 0.032, 0.022]} p={[W * ratio, backH * 0.6, -0.042]} c={p.dark} o={FABRIC_OPTS} />
          ))}
          <Cyl s={[0.045, W * 0.72, 0.045]} p={[0, backH * 0.98, 0.025]} r={[0, 0, Math.PI / 2]} c={p.dark} o={WOOD_OPTS} />
        </group>
      )}
      {back === "slat" && (
        <group position={[0, seatY, backZ]}>
          {[-1, 1].map((side) => (
            <group key={side}>
              <Cyl s={[0.04, backH * 1.02, 0.04]} p={[side * (W * 0.32), backH * 0.5, 0]} r={[-0.1, 0, side * -0.02]} c={p.dark} o={WOOD_OPTS} />
            </group>
          ))}
          {[0.46, 0.72, 0.94].map((ratio, i) => (
            <Cyl
              key={ratio}
              s={[0.034, W * (i === 2 ? 0.74 : 0.64 + i * 0.03), 0.034]}
              p={[0, backH * ratio, 0.01 + backH * ratio * 0.1]}
              r={[0, 0, Math.PI / 2]}
              c={p.dark}
              o={WOOD_OPTS}
            />
          ))}
        </group>
      )}
      {back === "shell" && (
        <group position={[0, seatY, backZ + 0.01]}>
          <Cyl s={[W * 0.74, backH * 0.94, 0.07]} p={[0, backH * 0.48, 0]} r={[-0.14, 0, 0]} c={p.primary} o={WOOD_OPTS} />
          <Cyl s={[W * 0.7, 0.035, 0.085]} p={[0, backH * 0.95, 0.02]} r={[0.35, 0, 0]} c={p.dark} o={WOOD_OPTS} />
          {[-1, 1].map((side) => (
            <Cyl key={side} s={[0.03, backH * 0.9, 0.03]} p={[side * (W * 0.33), backH * 0.46, 0.035]} r={[-0.14, 0, 0]} c={p.dark} o={WOOD_OPTS} />
          ))}
        </group>
      )}
      {back === "ladder" && (
        <group position={[0, seatY, backZ]}>
          {[-1, 1].map((side) => (
            <Box key={side} s={[0.04, backH * 1.04, 0.04]} p={[side * (W * 0.32), backH * 0.52, 0]} r={[-0.1, 0, 0]} c={p.dark} o={WOOD_OPTS} />
          ))}
          {[0.32, 0.54, 0.76, 0.97].map((ratio) => (
            <Box key={ratio} s={[W * 0.64, 0.065, 0.028]} p={[0, backH * ratio, 0.01 + backH * ratio * 0.1]} r={[-0.1, 0, 0]} c={p.dark} o={WOOD_OPTS} />
          ))}
        </group>
      )}
      {back === "channel" && (
        <group position={[0, seatY, backZ]}>
          <Box s={[W * 0.68, backH * 0.96, 0.1]} p={[0, backH * 0.5, 0]} r={[-0.08, 0, 0]} c={p.primary} o={FABRIC_OPTS} />
          {[-0.22, 0, 0.22].map((ratio) => (
            <Box key={ratio} s={[W * 0.17, backH * 0.88, 0.055]} p={[W * ratio, backH * 0.5, 0.06]} r={[-0.08, 0, 0]} c={p.secondary} o={FABRIC_OPTS} />
          ))}
          {[-1, 1].map((side) => (
            <Box key={side} s={[0.036, backH * 0.86, 0.036]} p={[side * (W * 0.35), backH * 0.44, -0.03]} c={p.dark} o={WOOD_OPTS} />
          ))}
        </group>
      )}
      {back === "cane" && (
        <group position={[0, seatY, backZ]}>
          {[-1, 1].map((side) => (
            <Box key={side} s={[0.04, backH * 0.98, 0.04]} p={[side * (W * 0.3), backH * 0.5, 0]} r={[-0.08, 0, 0]} c={p.dark} o={WOOD_OPTS} />
          ))}
          <Box s={[W * 0.62, 0.05, 0.04]} p={[0, backH * 0.96, 0.025]} r={[-0.08, 0, 0]} c={p.dark} o={WOOD_OPTS} />
          <Box s={[W * 0.62, 0.04, 0.04]} p={[0, backH * 0.5, 0.015]} r={[-0.08, 0, 0]} c={p.dark} o={WOOD_OPTS} />
          {Array.from({ length: 6 }, (_, i) => (
            <Box
              key={`v${i}`}
              s={[0.012, backH * 0.42, 0.012]}
              p={[-W * 0.26 + (W * 0.52 * i) / 5, backH * 0.73, 0.02]}
              r={[-0.08, 0, 0]}
              c="#9e7c52"
              o={MATTE_OPTS}
            />
          ))}
          {Array.from({ length: 4 }, (_, i) => (
            <Box
              key={`h${i}`}
              s={[W * 0.56, 0.012, 0.012]}
              p={[0, backH * 0.56 + i * 0.045, 0.016]}
              r={[-0.08, 0, 0]}
              c="#9e7c52"
              o={MATTE_OPTS}
            />
          ))}
        </group>
      )}

      {/* Arms */}
      {t.arm && (
        <group>
          {[-1, 1].map((side) => (
            <group key={side}>
              <Cyl s={[0.042, 0.28, 0.042]} p={[side * (W / 2 - 0.035), seatY + 0.19, -D / 2 + 0.13]} r={[0.06, 0, side * -0.06]} c={p.dark} o={WOOD_OPTS} />
              <Box s={[0.07, 0.045, D * 0.56]} p={[side * (W / 2 - 0.03), seatY + 0.32, 0.01]} r={[0.04, 0, 0]} c={p.dark} o={WOOD_OPTS} />
              <Box s={[0.055, 0.04, 0.055]} p={[side * (W / 2 - 0.035), seatY + 0.06, D / 2 - 0.07]} c={p.dark} o={WOOD_OPTS} />
              <Box s={[0.045, 0.2, 0.045]} p={[side * (W / 2 - 0.035), seatY + 0.16, D / 2 - 0.08]} c={p.dark} o={WOOD_OPTS} />
            </group>
          ))}
        </group>
      )}
    </group>
  );
}

// ===========================================================================
// Benches
// ===========================================================================
export function ExpandedBench3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const style = t.style ?? "upholstered";
  const seatY = style === "curved" ? 0.46 : 0.44;

  if (style === "trestle") {
    return (
      <group>
        {[-1, 1].map((side) => {
          const x = side * W * 0.32;
          return (
            <group key={side}>
              <Box s={[0.07, 0.06, D * 0.82]} p={[x, 0.03, 0]} c={p.dark} o={WOOD_OPTS} />
              <Box s={[0.07, seatY - 0.1, 0.07]} p={[x, seatY / 2, D * 0.25]} r={[-0.2, 0, 0]} c={p.dark} o={WOOD_OPTS} />
              <Box s={[0.07, seatY - 0.1, 0.07]} p={[x, seatY / 2, -D * 0.25]} r={[0.2, 0, 0]} c={p.dark} o={WOOD_OPTS} />
              <Box s={[0.11, 0.055, 0.11]} p={[x, seatY - 0.03, 0]} c={p.dark} o={WOOD_OPTS} />
            </group>
          );
        })}
        <Box s={[W * 0.55, 0.07, 0.06]} p={[0, 0.2, 0]} c={p.dark} o={WOOD_OPTS} />
        <Box s={[W, 0.05, D]} p={[0, seatY, 0]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[W * 0.22, 0.02, D * 0.5]} p={[-W * 0.2, seatY + 0.034, 0.01]} c={p.secondary} o={FABRIC_OPTS} />
      </group>
    );
  }

  if (style === "storage") {
    return (
      <group>
        <PostLegs W={W} D={D} h={0.14} inset={0.06} t={0.045} c={WOOD_MID} splay={0.025} />
        <Box s={[W, 0.32, D]} p={[0, 0.3, 0]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[W - 0.03, 0.055, D - 0.025]} p={[0, seatY, 0]} c={p.secondary} o={FABRIC_OPTS} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Box s={[W * 0.44, 0.23, 0.022]} p={[side * W * 0.235, 0.3, D / 2 + 0.012]} c={p.dark} o={WOOD_OPTS} />
            <Box s={[0.14, 0.022, 0.025]} p={[side * W * 0.235, 0.34, D / 2 + 0.03]} c={HARDWARE} o={METAL_OPTS} />
          </group>
        ))}
        <Box s={[0.012, 0.32, D + 0.01]} p={[0, 0.3, 0]} c={p.dark} o={{ ...WOOD_OPTS, opacity: 0.5 }} />
        <Box s={[W, 0.014, 0.024]} p={[0, 0.3, D / 2 + 0.012]} c={p.dark} o={{ ...WOOD_OPTS, opacity: 0.6 }} />
      </group>
    );
  }

  if (style === "curved") {
    return (
      <group>
        <PostLegs W={W} D={D} h={seatY - 0.05} inset={0.08} t={0.055} c={p.dark} round taper />
        <Box s={[W, 0.11, D]} p={[0, seatY, 0]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[W - 0.04, 0.08, D - 0.04]} p={[0, seatY + 0.085, 0.01]} c={p.secondary} o={FABRIC_OPTS} />
        {Array.from({ length: 3 }, (_, i) => (
          <Box key={i} s={[W * 0.28, 0.03, 0.03]} p={[-W * 0.3 + i * W * 0.3, seatY + 0.105, -D * 0.16]} c={p.dark} o={FABRIC_OPTS} />
        ))}
        {t.back && (
          <group>
            <Cyl
              s={[0.12, W * 0.96, 0.13]}
              p={[0, seatY + (H - seatY) / 2 + 0.06, -D / 2 + 0.09]}
              r={[0, 0, Math.PI / 2]}
              c={p.primary}
              o={FABRIC_OPTS}
            />
            <Cyl
              s={[0.1, W * 0.82, 0.09]}
              p={[0, seatY + (H - seatY) / 2 + 0.06, -D / 2 + 0.17]}
              r={[0, 0, Math.PI / 2]}
              c={p.secondary}
              o={FABRIC_OPTS}
            />
            {[-0.3, 0, 0.3].map((ratio) => (
              <Sph key={ratio} s={[0.03, 0.03, 0.02]} p={[W * ratio, seatY + (H - seatY) * 0.55, -D / 2 + 0.225]} c={p.dark} o={FABRIC_OPTS} />
            ))}
            <Box s={[W * 0.92, 0.022, 0.02]} p={[0, seatY + (H - seatY) / 2, -D / 2 + 0.26]} c={p.dark} o={FABRIC_OPTS} />
          </group>
        )}
      </group>
    );
  }

  // Upholstered bench
  return (
    <group>
      <PostLegs W={W} D={D} h={0.36} inset={0.07} t={0.06} c={p.dark} round taper />
      <Box s={[W, 0.12, D]} p={[0, 0.4, 0]} c={p.primary} o={WOOD_OPTS} />
      <Box s={[W - 0.03, 0.085, D - 0.03]} p={[0, 0.49, 0]} c={p.secondary} o={FABRIC_OPTS} />
      {Array.from({ length: 5 }, (_, i) => (
        <Sph key={i} s={[0.03, 0.02, 0.03]} p={[-W * 0.36 + (W * 0.72 * i) / 4, 0.535, 0]} c={p.dark} o={FABRIC_OPTS} />
      ))}
      <Box s={[W - 0.04, 0.018, D - 0.04]} p={[0, 0.452, D / 2 - 0.02]} c={p.dark} o={{ ...FABRIC_OPTS, opacity: 0.4 }} />
      {t.back && (
        <group>
          <Box s={[W * 0.86, 0.34, 0.1]} p={[0, 0.72, -D / 2 + 0.08]} r={[-0.12, 0, 0]} c={p.primary} o={FABRIC_OPTS} />
        </group>
      )}
    </group>
  );
}

// ===========================================================================
// Stools
// ===========================================================================
export function ExpandedStool3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const round = t.seat !== "square";
  const base = t.base ?? "pedestal";
  const seatT = 0.075;
  const seatY = H - seatT / 2;
  const rr = Math.min(W, D) / 2;
  const back = t.back ?? "none";

  return (
    <group>
      {/* Seat */}
      {round ? (
        <>
          <Cyl s={[W, seatT, D]} p={[0, seatY, 0]} c={p.primary} o={FABRIC_OPTS} />
          <Cyl s={[Math.min(W, D) * 0.86, 0.02, Math.min(W, D) * 0.86]} p={[0, H - 0.008, 0]} c={p.secondary} o={FABRIC_OPTS} />
          <Cyl s={[Math.min(W, D) * 0.99, 0.02, Math.min(W, D) * 0.99]} p={[0, seatY - seatT / 2 + 0.012, 0]} c={p.dark} o={WOOD_OPTS} />
        </>
      ) : (
        <>
          <Box s={[W, seatT, D]} p={[0, seatY, 0]} c={p.primary} o={FABRIC_OPTS} />
          <Box s={[W - 0.045, 0.02, D - 0.045]} p={[0, H - 0.008, 0]} c={p.secondary} o={FABRIC_OPTS} />
          <Box s={[W - 0.01, 0.02, D - 0.01]} p={[0, seatY - seatT / 2 + 0.012, 0]} c={p.dark} o={WOOD_OPTS} />
        </>
      )}

      {/* Backrest */}
      {back === "low" && (
        <group>
          <Cyl
            s={[0.06, W * 0.62, 0.34]}
            p={[0, H + 0.12, -D / 2 + 0.06]}
            r={[0, 0, Math.PI / 2]}
            c={p.secondary}
            o={FABRIC_OPTS}
          />
          <Box s={[0.035, 0.18, 0.035]} p={[0, H + 0.04, -D / 2 + 0.1]} c={BLACK} o={DARK_METAL_OPTS} />
        </group>
      )}
      {back === "wrap" && (
        <group>
          <Cyl
            s={[Math.min(W, D) * 0.96, 0.32, Math.min(W, D) * 0.5]}
            p={[0, H + 0.11, -D * 0.22]}
            c={p.primary}
            o={FABRIC_OPTS}
          />
          <Cyl
            s={[Math.min(W, D) * 0.84, 0.26, Math.min(W, D) * 0.38]}
            p={[0, H + 0.12, -D * 0.2]}
            c={p.secondary}
            o={FABRIC_OPTS}
          />
          {[-1, 1].map((side) => (
            <Box key={side} s={[0.045, 0.3, 0.045]} p={[side * W * 0.31, H + 0.06, -D * 0.12]} r={[-0.12, 0, 0]} c={p.primary} o={FABRIC_OPTS} />
          ))}
        </group>
      )}

      {/* Base and footrest */}
      {base === "pedestal" ? (
        <group>
          <Cyl s={[Math.min(W, D) * 0.76, 0.035, Math.min(W, D) * 0.76]} p={[0, 0.018, 0]} c={BLACK} o={DARK_METAL_OPTS} />
          <Cyl s={[0.06, seatY - 0.1, 0.06]} p={[0, 0.035 + (seatY - 0.1) / 2, 0]} c={STEEL} o={STEEL_OPTS} />
          <Cyl s={[0.1, 0.09, 0.1]} p={[0, 0.065, 0]} c={BLACK} o={DARK_METAL_OPTS} />
          <Cyl s={[0.075, 0.06, 0.075]} p={[0, seatY - 0.06, 0]} c={BLACK} o={DARK_METAL_OPTS} />
          {t.footrest && (
            <group position={[0, seatY * 0.36, 0]}>
              <Cyl s={[Math.min(W, D) * 0.78, 0.026, Math.min(W, D) * 0.78]} p={[0, 0, 0]} c={STEEL} o={STEEL_OPTS} />
              {[0, 90, 180, 270].map((deg) => {
                const rad = (deg * Math.PI) / 180;
                return (
                  <Box
                    key={deg}
                    s={[Math.min(W, D) * 0.38, 0.02, 0.02]}
                    p={[Math.cos(rad) * Math.min(W, D) * 0.19, 0, Math.sin(rad) * Math.min(W, D) * 0.19]}
                    r={[0, -rad, 0]}
                    c={BLACK}
                    o={DARK_METAL_OPTS}
                  />
                );
              })}
            </group>
          )}
          <Cyl s={[0.012, 0.2, 0.012]} p={[Math.min(W, D) * 0.34, 0.1, 0]} r={[0, 0, Math.PI / 2]} c={BLACK} o={DARK_METAL_OPTS} />
        </group>
      ) : base === "frame" ? (
        <group>
          {[-1, 1].map((sx) =>
            [-1, 1].map((sz) => (
              <Cyl
                key={`${sx}:${sz}`}
                s={[0.032, seatY, 0.032]}
                p={[sx * (W / 2 - 0.05), seatY / 2, sz * (D / 2 - 0.05)]}
                r={[sz * 0.1, 0, sx * -0.1]}
                c={BLACK}
                o={DARK_METAL_OPTS}
              />
            )),
          )}
          {[0.28, 0.62].map((ratio) => (
            <group key={ratio}>
              <Box s={[W - 0.12 - ratio * 0.04, 0.024, 0.024]} p={[0, seatY * ratio, -D / 2 + 0.07 + ratio * 0.02]} c={BLACK} o={DARK_METAL_OPTS} />
              <Box s={[W - 0.12 - ratio * 0.04, 0.024, 0.024]} p={[0, seatY * ratio, D / 2 - 0.07 - ratio * 0.02]} c={BLACK} o={DARK_METAL_OPTS} />
              <Box s={[0.024, 0.024, D - 0.14 - ratio * 0.02]} p={[-W / 2 + 0.065 + ratio * 0.02, seatY * ratio, 0]} c={BLACK} o={DARK_METAL_OPTS} />
              <Box s={[0.024, 0.024, D - 0.14 - ratio * 0.02]} p={[W / 2 - 0.065 - ratio * 0.02, seatY * ratio, 0]} c={BLACK} o={DARK_METAL_OPTS} />
            </group>
          ))}
        </group>
      ) : (
        <group>
          {[-1, 1].map((sx) =>
            [-1, 1].map((sz) => (
              <group
                key={`${sx}:${sz}`}
                position={[sx * (W / 2 - 0.045), seatY / 2 - 0.01, sz * (D / 2 - 0.045)]}
                rotation={[sz * -0.14, 0, sx * 0.14]}
              >
                <Cyl s={[0.048, seatY + 0.02, 0.048]} p={[0, 0, 0]} c={p.dark} o={WOOD_OPTS} />
                <Cyl s={[0.036, 0.02, 0.036]} p={[0, -seatY / 2 + 0.012, -sz / 16]} c={BLACK} o={DARK_METAL_OPTS} />
              </group>
            )),
          )}
          {t.footrest && (
            <Cyl s={[W * 0.68, 0.024, D * 0.68]} p={[0, seatY * 0.34, 0]} c={p.dark} o={WOOD_OPTS} />
          )}
          <Box s={[W * 0.56, 0.055, 0.055]} p={[0, seatY - 0.075, 0]} c={p.dark} o={WOOD_OPTS} />
        </group>
      )}
    </group>
  );
}
