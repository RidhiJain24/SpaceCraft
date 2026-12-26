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
  Books,
  BRASS_OPTS,
  COUNTER_OPTS,
  MATTE_OPTS,
  PostLegs,
  PullHandle,
  SledFrame,
  STEEL_OPTS,
  SurfaceStack,
  Vessel,
  WOOD_OPTS,
} from "./expandedCommon";

// ===========================================================================
// Sofa
// ===========================================================================
export function ExpandedSofa3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const seats = Math.max(1, Number(t.seats) || 3);
  const plinth = t.legs === "plinth" || t.base === "plinth";
  const skirt = t.base === "skirt";
  const hidden = t.legs === "hidden";
  const legH = plinth ? 0.05 : hidden ? 0.02 : 0.11;
  const baseH = 0.22;
  const baseY = legH + baseH / 2;
  const armW = t.arms === "pipe" ? 0.035 : t.arms === "slip" ? 0.17 : t.arms === "tapered" ? 0.13 : 0.16;
  const innerW = Math.max(0.2, W - armW * 2 - 0.06);
  const backH = t.back === "low" ? 0.26 : 0.44;
  const seatH = 0.15;
  const seatTop = legH + baseH + seatH;
  const seatD = Math.max(0.22, D - 0.36);
  const seatZ = D / 2 - 0.06 - seatD / 2;
  const frameColor = t.legs === "metal" ? BLACK : p.dark;

  return (
    <group>
      {skirt ? (
        <Box s={[W + 0.02, baseY + 0.06, D + 0.02]} p={[0, (baseY + 0.06) / 2, 0]} c={p.primary} o={FABRIC_OPTS} />
      ) : plinth ? (
        <Box s={[W * 0.94, 0.06, D * 0.9]} p={[0, 0.03, 0]} c={p.dark} o={WOOD_OPTS} />
      ) : t.legs === "turned" ? (
        <PostLegs W={W} D={D} h={legH} inset={0.07} t={0.09} c={WOOD_DARK} round taper />
      ) : t.legs === "splayed" ? (
        <PostLegs W={W} D={D} h={legH} inset={0.1} t={0.05} c={WOOD_MID} splay={0.03} />
      ) : t.legs === "metal" ? (
        <PostLegs W={W} D={D} h={legH} inset={0.12} t={0.03} c={BLACK} splay={0.02} />
      ) : (
        <PostLegs W={W} D={D} h={legH} inset={0.11} t={0.045} c={frameColor} />
      )}

      {/* Base deck and lower front rail */}
      <Box s={[W, baseH, D]} p={[0, baseY, 0]} c={p.primary} o={FABRIC_OPTS} />
      {t.base === "exposed" && (
        <>
          <Box s={[W - 0.08, 0.06, 0.05]} p={[0, legH + 0.03, D / 2 - 0.02]} c={WOOD_DARK} o={WOOD_OPTS} />
          <Box s={[0.05, 0.06, D - 0.1]} p={[-W / 2 + 0.035, legH + 0.03, 0]} c={WOOD_DARK} o={WOOD_OPTS} />
          <Box s={[0.05, 0.06, D - 0.1]} p={[W / 2 - 0.035, legH + 0.03, 0]} c={WOOD_DARK} o={WOOD_OPTS} />
        </>
      )}

      {/* Backrest shell */}
      {t.back === "curved" ? (
        <>
          <Cyl
            s={[0.22, W * 0.92, 0.22]}
            p={[0, legH + baseH + backH / 2, -D / 2 + 0.14]}
            r={[0, 0, Math.PI / 2]}
            c={p.primary}
            o={FABRIC_OPTS}
          />
          <Box s={[W * 0.86, backH, 0.16]} p={[0, legH + baseH + backH / 2, -D / 2 + 0.2]} c={p.primary} o={FABRIC_OPTS} />
        </>
      ) : (
        <Box
          s={[W - 0.02, backH + 0.06, 0.2]}
          p={[0, legH + baseH + backH / 2, -D / 2 + 0.1]}
          c={p.primary}
          o={FABRIC_OPTS}
        />
      )}
      {t.back === "curved" && (
        <Cyl
          s={[0.19, W * 0.86, 0.19]}
          p={[0, legH + baseH + backH + 0.02, -D / 2 + 0.22]}
          r={[0, 0, Math.PI / 2]}
          c={p.secondary}
          o={FABRIC_OPTS}
        />
      )}

      {/* Arms */}
      {t.arms === "pipe" ? (
        [-1, 1].map((side) => (
          <group key={side}>
            <Box s={[0.035, 0.62, D * 0.86]} p={[side * (W / 2 - 0.03), legH + 0.31, 0]} c={BLACK} o={DARK_METAL_OPTS} />
            <Box s={[0.05, 0.026, D * 0.9]} p={[side * (W / 2 - 0.03), legH + 0.64, 0]} c={BLACK} o={DARK_METAL_OPTS} />
            <Box s={[0.035, 0.035, D * 0.86]} p={[side * (W / 2 - 0.03), legH + 0.32, D * 0.4]} c={BLACK} o={DARK_METAL_OPTS} />
          </group>
        ))
      ) : t.arms === "rolled" ? (
        [-1, 1].map((side) => (
          <group key={side}>
            <Box
              s={[armW, 0.42, D * 0.96]}
              p={[side * (W / 2 - armW / 2), legH + baseH + 0.12, 0]}
              c={p.primary}
              o={FABRIC_OPTS}
            />
            <Cyl
              s={[armW * 1.1, D * 0.98, armW * 1.1]}
              p={[side * (W / 2 - armW / 2), legH + baseH + 0.36, 0]}
              r={[Math.PI / 2, 0, 0]}
              c={p.secondary}
              o={FABRIC_OPTS}
            />
          </group>
        ))
      ) : t.arms === "curved" ? (
        [-1, 1].map((side) => (
          <group key={side}>
            <Cyl
              s={[armW * 1.25, D * 0.82, armW * 1.25]}
              p={[side * (W / 2 - armW / 2 - 0.02), legH + baseH + 0.18, 0]}
              r={[Math.PI / 2, 0, 0]}
              c={p.primary}
              o={FABRIC_OPTS}
            />
            <Box
              s={[armW, 0.3, D * 0.78]}
              p={[side * (W / 2 - armW / 2), legH + baseH + 0.06, 0]}
              c={p.primary}
              o={FABRIC_OPTS}
            />
            <Cyl
              s={[armW * 0.85, D * 0.8, armW * 0.85]}
              p={[side * (W / 2 - armW / 2), legH + baseH + 0.42, 0]}
              r={[Math.PI / 2, 0, 0]}
              c={p.secondary}
              o={FABRIC_OPTS}
            />
          </group>
        ))
      ) : t.arms === "slip" ? (
        [-1, 1].map((side) => (
          <group key={side}>
            <Box
              s={[armW, 0.56, D * 0.98]}
              p={[side * (W / 2 - armW / 2), legH + 0.3, 0]}
              c={p.primary}
              o={FABRIC_OPTS}
            />
            <Box
              s={[armW + 0.03, 0.05, D]}
              p={[side * (W / 2 - armW / 2), legH + 0.6, 0]}
              c={p.secondary}
              o={FABRIC_OPTS}
            />
          </group>
        ))
      ) : (
        [-1, 1].map((side) => (
          <group key={side}>
            <Box
              s={[armW, 0.5, D * 0.96]}
              p={[side * (W / 2 - armW / 2), legH + baseH + 0.14, 0]}
              c={p.primary}
              o={FABRIC_OPTS}
            />
            <Box
              s={[armW + 0.025, 0.07, D * 0.98]}
              p={[side * (W / 2 - armW / 2), legH + baseH + 0.42, 0]}
              c={p.secondary}
              o={FABRIC_OPTS}
            />
          </group>
        ))
      )}

      {/* Seat cushions */}
      {Array.from({ length: seats }, (_, i) => {
        const gap = 0.03;
        const cw = (innerW - gap * (seats - 1)) / seats;
        const cx = -innerW / 2 + cw / 2 + i * (cw + gap);
        return (
          <group key={i}>
            <Box s={[cw, seatH, seatD]} p={[cx, legH + baseH + seatH / 2, seatZ]} c={p.secondary} o={FABRIC_OPTS} />
            <Box s={[cw * 0.96, 0.025, seatD * 0.94]} p={[cx, seatTop + 0.008, seatZ]} c={p.secondary} o={FABRIC_OPTS} />
            <Box s={[cw, 0.02, 0.03]} p={[cx, legH + baseH + 0.02, D / 2 + 0.004]} c={p.dark} o={FABRIC_OPTS} />
          </group>
        );
      })}

      {/* Back cushions by style */}
      {t.back === "channel" ? (
        Array.from({ length: seats * 2 }, (_, i) => {
          const cw = (W - armW * 2 - 0.1) / (seats * 2);
          return (
            <Box
              key={i}
              s={[cw - 0.015, backH + 0.04, 0.14]}
              p={[-W / 2 + armW + 0.05 + cw * (i + 0.5), legH + baseH + seatH + backH / 2 + 0.01, -D / 2 + 0.25]}
              c={p.secondary}
              o={FABRIC_OPTS}
            />
          );
        })
      ) : t.back === "tufted" ? (
        <>
          <Box
            s={[W - armW * 2 - 0.1, backH + 0.06, 0.16]}
            p={[0, legH + baseH + seatH + backH / 2, -D / 2 + 0.26]}
            c={p.secondary}
            o={FABRIC_OPTS}
          />
          {[-0.32, -0.16, 0, 0.16, 0.32].map((ratio, xi) =>
            [0.2, 0.55, 0.85].map((vy, yi) => (
              <Sph
                key={`${xi}:${yi}`}
                s={[0.035, 0.035, 0.02]}
                p={[
                  ratio * (W - armW * 2 - 0.2),
                  legH + baseH + seatH + backH * vy,
                  -D / 2 + 0.345,
                ]}
                c={p.dark}
                o={FABRIC_OPTS}
              />
            )),
          )}
        </>
      ) : t.back === "loose" || t.back === "slip" ? (
        Array.from({ length: seats }, (_, i) => {
          const cw = (innerW - 0.06 * (seats - 1)) / seats;
          return (
            <Box
              key={i}
              s={[cw, backH * 0.86, 0.17]}
              p={[
                -innerW / 2 + cw / 2 + i * (cw + 0.06),
                legH + baseH + seatH + backH * 0.42,
                -D / 2 + 0.27 + (t.back === "slip" ? 0.02 : 0),
              ]}
              r={[-0.12, 0, 0]}
              c={t.back === "slip" ? p.primary : p.secondary}
              o={FABRIC_OPTS}
            />
          );
        })
      ) : (
        <Box
          s={[W - armW * 2 - 0.12, backH * 0.72, 0.15]}
          p={[0, legH + baseH + seatH + backH * 0.36, -D / 2 + 0.27]}
          r={[-0.1, 0, 0]}
          c={p.secondary}
          o={FABRIC_OPTS}
        />
      )}

      {/* Scatter cushions */}
      {(t.cushions ?? 0) > 0 &&
        Array.from({ length: Math.min(3, t.cushions) }, (_, i) => {
          const arr = Array.from({ length: Math.min(3, t.cushions) }, (_, k) => k);
          const cx = (i - (arr.length - 1) / 2) * Math.min(0.44, innerW / (arr.length + 0.4));
          return (
            <Box
              key={i}
              s={[0.36, 0.34, 0.12]}
              p={[cx, seatTop + 0.17, -D / 2 + 0.42]}
              r={[-0.32, i % 2 ? -0.25 : 0.25, i === 1 ? 0.1 : -0.12]}
              c={i === 1 && arr.length === 3 ? p.primary : p.dark}
              o={FABRIC_OPTS}
            />
          );
        })}
    </group>
  );
}

// ===========================================================================
// Armchair
// ===========================================================================
export function ExpandedArmchair3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const round = t.shape === "round";
  const legH = t.legs === "plinth" ? 0.05 : 0.12;
  const seatY = legH + 0.28;
  const r = Math.min(W, D) / 2;

  return (
    <group>
      {t.legs === "pedestal" ? (
        <>
          <Cyl s={[Math.min(W, D) * 0.72, 0.035, Math.min(W, D) * 0.72]} p={[0, 0.018, 0]} c={BLACK} o={DARK_METAL_OPTS} />
          <Cyl s={[0.075, 0.17, 0.075]} p={[0, 0.11, 0]} c={BLACK} o={DARK_METAL_OPTS} />
        </>
      ) : t.legs === "frame" ? (
        <>
          <PostLegs W={W} D={D} h={legH} inset={0.05} t={0.028} c={BLACK} splay={0.01} />
          <Box s={[W - 0.08, 0.028, 0.028]} p={[0, legH - 0.02, -D / 2 + 0.05]} c={BLACK} o={DARK_METAL_OPTS} />
          <Box s={[W - 0.08, 0.028, 0.028]} p={[0, legH - 0.02, D / 2 - 0.05]} c={BLACK} o={DARK_METAL_OPTS} />
        </>
      ) : t.legs === "sled" ? (
        <SledFrame W={W} D={D} h={legH} c={BLACK} />
      ) : t.legs === "plinth" ? (
        <Box s={[W * 0.84, 0.06, D * 0.84]} p={[0, 0.03, 0]} c={p.dark} o={WOOD_OPTS} />
      ) : t.legs === "turned" ? (
        <PostLegs W={W} D={D} h={legH} inset={0.07} t={0.085} c={WOOD_DARK} round taper />
      ) : (
        <PostLegs W={W} D={D} h={legH} inset={0.08} t={0.045} c={WOOD_MID} splay={0.03} />
      )}

      {/* Seat and base */}
      {round ? (
        <>
          <Cyl s={[r * 1.85, 0.24, r * 1.85]} p={[0, legH + 0.12, 0]} c={p.primary} o={FABRIC_OPTS} />
          <Cyl s={[r * 1.55, 0.16, r * 1.55]} p={[0, legH + 0.31, 0.02]} c={p.secondary} o={FABRIC_OPTS} />
        </>
      ) : (
        <>
          <Box s={[W, 0.24, D]} p={[0, legH + 0.12, 0]} c={p.primary} o={FABRIC_OPTS} />
          <Box s={[W - 0.22, 0.16, D - 0.24]} p={[0, legH + 0.31, 0.05]} c={p.secondary} o={FABRIC_OPTS} />
        </>
      )}

      {/* Arms */}
      {t.arms !== "none" &&
        (round ? (
          t.arms === "wrap" ? (
            <Cyl
              s={[r * 1.98, 0.5, r * 1.72]}
              p={[0, legH + 0.4, -0.02]}
              c={p.primary}
              o={FABRIC_OPTS}
            />
          ) : (
            [-1, 1].map((side) => (
              <Box
                key={side}
                s={[0.11, 0.42, D * 0.72]}
                p={[side * (W / 2 - 0.055), legH + 0.29, 0]}
                c={p.primary}
                o={FABRIC_OPTS}
              />
            ))
          )
        ) : t.arms === "metal" ? (
          [-1, 1].map((side) => (
            <group key={side}>
              <Box s={[0.026, 0.3, 0.04]} p={[side * (W / 2 - 0.03), legH + 0.27, -D * 0.22]} c={BLACK} o={DARK_METAL_OPTS} />
              <Box s={[0.026, 0.3, 0.04]} p={[side * (W / 2 - 0.03), legH + 0.27, D * 0.22]} c={BLACK} o={DARK_METAL_OPTS} />
              <Box s={[0.07, 0.03, D * 0.5]} p={[side * (W / 2 - 0.03), legH + 0.43, 0]} c={WOOD_DARK} o={WOOD_OPTS} />
            </group>
          ))
        ) : (
          [-1, 1].map((side) => (
            <group key={side}>
              <Box
                s={[0.15, 0.46, D * 0.86]}
                p={[side * (W / 2 - 0.075), legH + 0.32, 0]}
                c={p.primary}
                o={FABRIC_OPTS}
              />
              <Box
                s={[0.17, 0.07, D * 0.88]}
                p={[side * (W / 2 - 0.075), legH + 0.58, 0]}
                c={p.secondary}
                o={FABRIC_OPTS}
              />
            </group>
          ))
        ))}

      {/* Backrest by style */}
      {t.back === "wing" ? (
        <>
          <Box s={[W * 0.76, H - seatY - 0.12, 0.17]} p={[0, seatY + (H - seatY) / 2 - 0.02, -D / 2 + 0.12]} c={p.primary} o={FABRIC_OPTS} />
          {[-1, 1].map((side) => (
            <Box
              key={side}
              s={[0.12, 0.62, D * 0.42]}
              p={[side * (W / 2 - 0.08), H - 0.44, -D / 2 + 0.22]}
              r={[0, side * 0.38, 0]}
              c={p.primary}
              o={FABRIC_OPTS}
            />
          ))}
          <Box s={[0.44, 0.34, 0.12]} p={[0, seatY + 0.12, -D / 2 + 0.3]} r={[-0.2, 0, 0]} c={p.secondary} o={FABRIC_OPTS} />
        </>
      ) : t.back === "shell" ? (
        <>
          <Box s={[W * 0.82, 0.52, 0.16]} p={[0, seatY + 0.24, -D / 2 + 0.26]} r={[-0.16, 0, 0]} c={p.primary} o={FABRIC_OPTS} />
          <Cyl
            s={[0.16, W * 0.82, 0.16]}
            p={[0, seatY + 0.51, -D / 2 + 0.33]}
            r={[0, 0, Math.PI / 2]}
            c={p.dark}
            o={WOOD_OPTS}
          />
          {!round && (
            <Box s={[W * 0.66, 0.34, 0.11]} p={[0, seatY + 0.16, -D / 2 + 0.38]} r={[-0.16, 0, 0]} c={p.secondary} o={FABRIC_OPTS} />
          )}
        </>
      ) : t.back === "barrel" ? (
        <>
          <Cyl s={[W * 0.92, 0.5, D * 0.4]} p={[0, seatY + 0.24, -D / 2 + 0.25]} c={p.primary} o={FABRIC_OPTS} />
          <Cyl s={[W * 0.72, 0.16, D * 0.3]} p={[0, seatY + 0.29, -D / 2 + 0.32]} c={p.secondary} o={FABRIC_OPTS} />
        </>
      ) : t.back === "slat" ? (
        <>
          <Box s={[W * 0.82, 0.08, 0.08]} p={[0, H - 0.06, -D / 2 + 0.12]} c={p.primary} o={WOOD_OPTS} />
          <Box s={[W * 0.82, 0.08, 0.08]} p={[0, seatY + 0.02, -D / 2 + 0.12]} c={p.primary} o={WOOD_OPTS} />
          {[-0.3, -0.15, 0, 0.15, 0.3].map((ratio) => (
            <Box key={ratio} s={[0.065, H - seatY - 0.18, 0.05]} p={[ratio * W, seatY + (H - seatY) / 2, -D / 2 + 0.12]} c={p.primary} o={WOOD_OPTS} />
          ))}
          <Box s={[W * 0.74, 0.34, 0.09]} p={[0, seatY + 0.2, -D / 2 + 0.24]} r={[-0.14, 0, 0]} c={p.secondary} o={FABRIC_OPTS} />
        </>
      ) : t.back === "sling" ? (
        <>
          {[-1, 1].map((side) => (
            <Box key={side} s={[0.03, 0.56, 0.03]} p={[side * (W / 2 - 0.13), legH + 0.38, -D / 2 + 0.15]} c={BLACK} o={DARK_METAL_OPTS} />
          ))}
          <Box s={[W * 0.68, 0.5, 0.03]} p={[0, seatY + 0.12, -D / 2 + 0.25]} r={[-0.5, 0, 0]} c={p.primary} o={FABRIC_OPTS} />
        </>
      ) : t.back === "channel" ? (
        <>
          <Box s={[W * 0.76, H - seatY - 0.06, 0.16]} p={[0, seatY + (H - seatY) / 2, -D / 2 + 0.16]} c={p.primary} o={FABRIC_OPTS} />
          {[-0.25, 0, 0.25].map((ratio) => (
            <Box key={ratio} s={[0.11, H - seatY - 0.14, 0.13]} p={[ratio * W, seatY + (H - seatY) / 2, -D / 2 + 0.27]} c={p.secondary} o={FABRIC_OPTS} />
          ))}
        </>
      ) : (
        <Box s={[W * 0.78, 0.5, 0.15]} p={[0, seatY + 0.22, -D / 2 + 0.2]} r={[-0.12, 0, 0]} c={p.primary} o={FABRIC_OPTS} />
      )}

      {t.cushion && (
        <Box
          s={[0.3, 0.28, 0.11]}
          p={[round ? 0 : -W * 0.12, seatY + 0.14, -D / 2 + 0.37]}
          r={[-0.25, 0.12, 0.08]}
          c={p.dark}
          o={FABRIC_OPTS}
        />
      )}
    </group>
  );
}

// ===========================================================================
// Coffee tables
// ===========================================================================
function CoffeeTop({ W, D, H, finish, t, cx = 0, cz = 0, scale = 1 }) {
  const p = paletteFor(finish);
  const w = W * scale;
  const d = D * scale;
  const round = t.shape === "round";
  const topT = 0.045;
  const topY = H * scale - topT / 2;
  const glass = t.top === "glass";
  const marble = t.top === "marble";
  const topColor = glass ? GLASS : marble ? STONE : t.top === "reclaimed" ? WOOD_MID : p.primary;
  const topOpts = glass ? GLASS_OPTS : marble ? COUNTER_OPTS : WOOD_OPTS;

  return (
    <group position={[cx, 0, cz]}>
      {t.base === "trestle" && (
        <>
          <Box s={[0.07, topY - 0.02, d * 0.78]} p={[-w * 0.34, (topY - 0.02) / 2 + 0.02, 0]} c={p.dark} o={WOOD_OPTS} />
          <Box s={[0.07, topY - 0.02, d * 0.78]} p={[w * 0.34, (topY - 0.02) / 2 + 0.02, 0]} c={p.dark} o={WOOD_OPTS} />
          <Box s={[w * 0.7, 0.055, 0.07]} p={[0, topY * 0.55, 0]} c={p.dark} o={WOOD_OPTS} />
        </>
      )}
      {t.base === "plinth" && (
        <Box s={[w * 0.8, topY - 0.02, d * 0.66]} p={[0, (topY - 0.02) / 2, 0]} c={p.dark} o={COUNTER_OPTS} />
      )}
      {t.base === "hairpin" &&
        [-1, 1].map((sx) =>
          [-1, 1].map((sz) => (
            <group key={`${sx}:${sz}`}>
              <Cyl
                s={[0.022, topY - 0.02, 0.022]}
                p={[sx * w * 0.35, (topY - 0.02) / 2, sz * d * 0.3]}
                r={[sz * 0.05, 0, sx * -0.05]}
                c={BLACK}
                o={STEEL_OPTS}
              />
              <Cyl
                s={[0.022, topY - 0.02, 0.022]}
                p={[sx * w * 0.35, (topY - 0.02) / 2, sz * d * 0.2]}
                r={[sz * -0.05, 0, sx * 0.05]}
                c={BLACK}
                o={STEEL_OPTS}
              />
            </group>
          )),
        )}
      {t.base === "casters" && (
        <>
          <PostLegs W={w} D={d} h={topY - 0.09} inset={0.07} t={0.035} c={BLACK} />
          {[-1, 1].map((sx) =>
            [-1, 1].map((sz) => (
              <group key={`${sx}:${sz}`} position={[sx * (w / 2 - 0.07), 0.05, sz * (d / 2 - 0.07)]}>
                <Cyl s={[0.06, 0.035, 0.06]} p={[0, 0, 0]} r={[0, 0, Math.PI / 2]} c={BLACK} o={DARK_METAL_OPTS} />
                <Box s={[0.03, 0.05, 0.03]} p={[0, 0.045, 0]} c={STEEL} o={STEEL_OPTS} />
              </group>
            )),
          )}
        </>
      )}
      {t.shelf && (
        <Box
          s={[w * 0.78, 0.028, d * 0.66]}
          p={[0, Math.min(0.14, topY * 0.38), 0]}
          c={t.top === "glass" ? GLASS : p.primary}
          o={t.top === "glass" ? GLASS_OPTS : WOOD_OPTS}
        />
      )}
      {t.top === "reclaimed" ? (
        <>
          {[0, 1, 2, 3].map((i) => (
            <Box
              key={i}
              s={[w, topT, d / 4 - 0.006]}
              p={[0, topY, -d / 2 + (d / 4) * (i + 0.5)]}
              c={i % 2 ? WOOD_MID : WOOD_LIGHT}
              o={WOOD_OPTS}
            />
          ))}
        </>
      ) : round ? (
        <Cyl s={[w, topT, d]} p={[0, topY, 0]} c={topColor} o={topOpts} />
      ) : (
        <Box s={[w, topT, d]} p={[0, topY, 0]} c={topColor} o={topOpts} />
      )}
      {t.top === "plank" && (
        <Box s={[w * 0.94, 0.012, d * 0.86]} p={[0, topY + topT / 2 + 0.006, 0]} c={p.secondary} o={WOOD_OPTS} />
      )}
      {glass && <Box s={[w * 0.92, 0.012, d * 0.9]} p={[0, topY - topT / 2 - 0.006, 0]} c={p.dark} o={DARK_METAL_OPTS} />}
      {marble && (
        <>
          <Box s={[w * 0.28, 0.004, d * 0.04]} p={[-w * 0.2, topY + topT / 2 + 0.003, -d * 0.12]} r={[0, 0.4, 0]} c="#b8b0a3" o={MATTE_OPTS} />
          <Box s={[w * 0.2, 0.004, d * 0.025]} p={[w * 0.18, topY + topT / 2 + 0.003, d * 0.18]} r={[0, -0.3, 0]} c="#b8b0a3" o={MATTE_OPTS} />
        </>
      )}
      {!glass && scale === 1 && (
        <>
          <SurfaceStack x={w * 0.14} y={topY + topT / 2} z={-d * 0.08} w={w * 0.24} d={d * 0.3} rot={-0.12} />
          <Vessel x={-w * 0.24} y={topY + topT / 2} z={d * 0.1} r={Math.min(0.06, d * 0.09)} h={Math.min(0.16, H * 0.4)} c={p.secondary} />
        </>
      )}
    </group>
  );
}

export function ExpandedCoffeeTable3D({ W, D, H, finish, t = {} }) {
  if (t.shape === "nest") {
    return (
      <group>
        <CoffeeTop W={W} D={D} H={H} finish={finish} t={{ ...t, shape: "rect", shelf: false }} cx={-W * 0.12} cz={-D * 0.08} scale={0.68} />
        <CoffeeTop W={W} D={D} H={H * 0.9} finish={finish} t={{ ...t, shape: "round", base: "hairpin", shelf: false }} cx={W * 0.2} cz={D * 0.16} scale={0.54} />
      </group>
    );
  }
  return <CoffeeTop W={W} D={D} H={H} finish={finish} t={t} />;
}

// ===========================================================================
// Media units
// ===========================================================================
export function ExpandedMediaUnit3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const wall = t.legs === "wall";
  const frame = t.legs === "frame";
  const plinth = t.legs === "plinth";
  const doors = Math.max(0, Number(t.doors) || 2);
  const legH = wall ? 0 : plinth ? 0.05 : 0.12;
  const bodyH = wall ? 0.36 : H - legH - 0.02;
  const bodyY = wall ? 0.38 : legH + bodyH / 2;
  const slatCount = Math.max(8, Math.round(W / 0.07));
  const frontZ = D / 2;

  const doorBank = (count, startX, width, height, yBase) => {
    if (count <= 0) return null;
    const dw = width / count;
    return Array.from({ length: count }, (_, i) => {
      const x = startX + dw * (i + 0.5);
      return (
        <group key={`${startX}:${i}`}>
          <Box s={[dw - 0.016, height - 0.03, 0.02]} p={[x, yBase, frontZ + 0.012]} c={p.secondary} o={WOOD_OPTS} />
          <Box
            s={[0.018, 0.11, 0.024]}
            p={[x + (i % 2 === 0 ? dw * 0.34 : -dw * 0.34), yBase + height * 0.18, frontZ + 0.03]}
            c={frame ? STEEL : HARDWARE}
            o={METAL_OPTS}
          />
        </group>
      );
    });
  };

  return (
    <group>
      {!wall &&
        (plinth ? (
          <Box s={[W * 0.96, 0.06, D * 0.86]} p={[0, 0.03, 0]} c={p.dark} o={WOOD_OPTS} />
        ) : frame ? (
          <>
            <PostLegs W={W} D={D} h={legH} inset={0.04} t={0.025} c={BLACK} />
            <Box s={[W - 0.06, 0.025, 0.025]} p={[0, legH - 0.01, -D / 2 + 0.05]} c={BLACK} o={DARK_METAL_OPTS} />
            <Box s={[W - 0.06, 0.025, 0.025]} p={[0, legH - 0.01, D / 2 - 0.05]} c={BLACK} o={DARK_METAL_OPTS} />
            <Box s={[0.025, 0.025, D - 0.06]} p={[-W / 2 + 0.05, legH - 0.01, 0]} c={BLACK} o={DARK_METAL_OPTS} />
            <Box s={[0.025, 0.025, D - 0.06]} p={[W / 2 - 0.05, legH - 0.01, 0]} c={BLACK} o={DARK_METAL_OPTS} />
          </>
        ) : (
          <PostLegs W={W} D={D} h={legH} inset={0.1} t={0.045} c={WOOD_MID} splay={0.03} />
        ))}

      {/* Main carcass */}
      <Box s={[W, bodyH, D]} p={[0, bodyY, 0]} c={p.primary} o={WOOD_OPTS} />
      <Box s={[W + 0.015, 0.03, D + 0.015]} p={[0, bodyY + bodyH / 2 + 0.01, 0]} c={p.primary} o={WOOD_OPTS} />

      {t.slats &&
        Array.from({ length: slatCount }, (_, i) => (
          <Box
            key={i}
            s={[0.032, bodyH - 0.06, 0.03]}
            p={[-W / 2 + 0.05 + ((W - 0.1) * i) / (slatCount - 1), bodyY, frontZ + 0.015]}
            c={p.secondary}
            o={WOOD_OPTS}
          />
        ))}

      {/* Open AV niche or media device */}
      {t.openShelf ? (
        <group>
          <Box
            s={[doors > 0 ? W * 0.26 : W * 0.4, bodyH * 0.42, 0.04]}
            p={[0, bodyY + 0.01, frontZ + 0.012]}
            c={BLACK}
            o={MATTE_OPTS}
          />
          <Box s={[W * 0.16, 0.035, 0.03]} p={[0, bodyY + 0.04, frontZ + 0.04]} c={STEEL} o={STEEL_OPTS} />
          <Sph s={[0.035, 0.035, 0.035]} p={[W * 0.09, bodyY + 0.015, frontZ + 0.038]} c={HARDWARE} o={BRASS_OPTS} />
          {doors > 0 && (
            <>
              {doorBank(Math.ceil(doors / 2), -W / 2 + 0.035, W * 0.32, bodyH * 0.8, bodyY)}
              {doorBank(Math.floor(doors / 2) || 1, W * 0.18, W * 0.3, bodyH * 0.8, bodyY)}
            </>
          )}
        </group>
      ) : (
        doorBank(doors || Math.max(2, Math.round(W / 0.55)), -W / 2 + 0.03, W - 0.06, bodyH * 0.82, bodyY)
      )}

      {/* Styling on top */}
      {!wall && (
        <>
          <Vessel x={-W * 0.32} y={bodyY + bodyH / 2 + 0.025} z={0} r={0.05} h={0.16} c={p.secondary} />
          <SurfaceStack x={W * 0.3} y={bodyY + bodyH / 2 + 0.025} z={0} w={0.28} d={0.18} rot={0.1} />
        </>
      )}

      {/* Wall TV unit: tall slatted towers, screen and floating console */}
      {wall && (
        <group>
          {[-1, 1].map((side) => (
            <group key={side}>
              <Box
                s={[0.42, H - 0.05, D * 0.92]}
                p={[side * (W / 2 - 0.23), (H - 0.05) / 2, -0.02]}
                c={p.primary}
                o={WOOD_OPTS}
              />
              {Array.from({ length: 5 }, (_, i) => (
                <Box
                  key={i}
                  s={[0.36, (H - 0.25) / 5 - 0.02, 0.02]}
                  p={[side * (W / 2 - 0.23), 0.14 + ((H - 0.25) / 5) * (i + 0.5), D * 0.46]}
                  c={p.secondary}
                  o={WOOD_OPTS}
                />
              ))}
              <Box
                s={[0.012, 0.14, 0.03]}
                p={[side * (W / 2 - 0.06), 1.25, D * 0.46 + 0.025]}
                c={HARDWARE}
                o={METAL_OPTS}
              />
            </group>
          ))}
          <Box s={[W * 0.58, H * 0.36, 0.05]} p={[0, 1.35, -D * 0.16]} c={BLACK} o={MATTE_OPTS} />
          <Box s={[W * 0.56, H * 0.34, 0.015]} p={[0, 1.35, -D * 0.16 + 0.035]} c="#171614" o={{ roughness: 0.18, metalness: 0.1 }} />
          <Box s={[W * 0.5, 0.05, D * 0.9]} p={[0, bodyY, 0]} c={p.primary} o={WOOD_OPTS} />
          {Array.from({ length: slatCount }, (_, i) => (
            <Box
              key={i}
              s={[0.025, 0.05, 0.03]}
              p={[-W * 0.25 + (W * 0.5 * i) / (slatCount - 1), bodyY, frontZ * 0.86]}
              c={p.secondary}
              o={WOOD_OPTS}
            />
          ))}
          <Box s={[W * 0.16, 0.03, 0.03]} p={[0, bodyY + 0.05, 0]} c={STEEL} o={STEEL_OPTS} />
        </group>
      )}
    </group>
  );
}

// ===========================================================================
// Shelving
// ===========================================================================
export function ExpandedShelving3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const style = t.style ?? "scandi";
  const shelves = Math.max(1, Number(t.shelves) || 3);
  const doors = Number(t.doors) || 0;
  const glass = style === "glass";
  const metal = style === "locker" || style === "ladder";
  const frameC = metal ? BLACK : p.primary;
  const boardC = metal ? p.dark : p.secondary;
  const sideT = metal ? 0.03 : 0.045;
  const boardT = 0.035;
  const shelfSpan = Math.max(0.12, H - 0.06);
  const shelfGap = shelves > 1 ? shelfSpan / shelves : 0;

  const shelfBoards = Array.from({ length: shelves + 1 }, (_, i) => {
    const y = 0.03 + (shelfSpan * i) / shelves;
    if (i === shelves) return null;
    return <Box key={`board-${i}`} s={[W - 0.02, boardT, D - 0.03]} p={[0, y, 0]} c={boardC} o={WOOD_OPTS} />;
  });

  if (style === "ladder") {
    return (
      <group>
        <Box s={[W, boardT, D]} p={[0, 0.03, 0]} c={p.primary} o={WOOD_OPTS} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Box
              s={[0.045, H * 1.03, 0.045]}
              p={[side * (W / 2 - 0.03), H / 2, -D * 0.16]}
              r={[-0.13, 0, 0]}
              c={frameC}
              o={WOOD_OPTS}
            />
            <Box
              s={[0.045, H * 1.03, 0.045]}
              p={[side * (W / 2 - 0.03), H / 2, D * 0.16]}
              r={[0.06, 0, 0]}
              c={frameC}
              o={WOOD_OPTS}
            />
          </group>
        ))}
        {Array.from({ length: shelves }, (_, i) => {
          const y = 0.14 + (shelfGap - 0.06) * (i + 0.7);
          return (
            <group key={i}>
              <Box s={[W - 0.08, boardT, D - 0.05]} p={[0, y, 0]} c={boardC} o={WOOD_OPTS} />
              {i % 2 === 0 && <Books x={-W * 0.16} y={y + boardT / 2} z={-D * 0.08} span={W * 0.46} height={0.2} depth={D * 0.45} seed={i} />}
              {i % 2 === 1 && <Vessel x={W * 0.2} y={y + boardT / 2} z={0} r={0.06} h={0.16} c={p.secondary} />}
            </group>
          );
        })}
      </group>
    );
  }

  if (style === "floating") {
    // Wall shelf: H is the overall shelf/bracket depth of the wall unit; mount at 1.35 m.
    const mountY = 1.35;
    return (
      <group position={[0, mountY, 0]}>
        <Box s={[W, 0.045, D]} p={[0, 0, 0]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[W - 0.03, 0.07, 0.02]} p={[0, 0.04, -D / 2 + 0.012]} c={p.dark} o={WOOD_OPTS} />
        {[-1, 1].map((side) => (
          <Box
            key={side}
            s={[0.028, 0.18, 0.028]}
            p={[side * W * 0.32, -0.09, -D / 2 + 0.06]}
            r={[0.55, 0, side * 0.0]}
            c={p.dark}
            o={DARK_METAL_OPTS}
          />
        ))}
        <Books x={-W * 0.26} y={0.022} z={0} span={W * 0.3} height={0.22} depth={D * 0.7} />
        <Vessel x={W * 0.26} y={0.022} z={0} r={0.06} h={0.17} c={p.secondary} />
      </group>
    );
  }

  if (style === "corner" && Math.abs(W - D) < 0.2) {
    return (
      <group>
        <Box s={[W, 0.035, D]} p={[0, 0.03, 0]} c={p.primary} o={WOOD_OPTS} />
        {Array.from({ length: shelves }, (_, i) => {
          const y = 0.14 + (shelfGap * i * 0.82);
          return (
            <group key={i}>
              <Box s={[W * (1 - i * 0.07), 0.03, D * (1 - i * 0.07)]} p={[0, y, 0]} c={boardC} o={WOOD_OPTS} />
              {i < 2 && <Vessel x={-W * 0.18} y={y + 0.015} z={-D * 0.16} r={0.07} h={0.16} c={p.primary} />}
            </group>
          );
        })}
        <Box s={[0.035, H, 0.035]} p={[-W / 2 + 0.03, H / 2, -D / 2 + 0.03]} c={frameC} o={WOOD_OPTS} />
        {[0.25, 0.5, 0.75].map((ratio) => (
          <Box key={ratio} s={[0.03, 0.03, D * 0.4]} p={[-W / 2 + 0.03, H * ratio, -D / 2 + D * 0.2]} c={frameC} o={WOOD_OPTS} />
        ))}
        {[0.25, 0.5, 0.75].map((ratio) => (
          <Box key={`x${ratio}`} s={[W * 0.4, 0.03, 0.03]} p={[-W / 2 + W * 0.2, H * ratio, -D / 2 + 0.03]} c={frameC} o={WOOD_OPTS} />
        ))}
      </group>
    );
  }

  if (style === "cube") {
    const cols = Math.max(2, Math.round(W / 0.42));
    const rows = Math.max(2, Math.round(H / 0.4));
    const cw = (W - 0.03) / cols;
    const rh = (H - 0.03) / rows;
    return (
      <group>
        <Box s={[W, 0.04, D]} p={[0, 0.02, 0]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[W, 0.04, D]} p={[0, H - 0.02, 0]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[W, H, 0.025]} p={[0, H / 2, -D / 2 + 0.015]} c={p.secondary} o={WOOD_OPTS} />
        {[-1, 1].map((side) => (
          <Box key={side} s={[0.035, H, D]} p={[side * (W / 2 - 0.0175), H / 2, 0]} c={p.primary} o={WOOD_OPTS} />
        ))}
        {Array.from({ length: cols - 1 }, (_, i) => (
          <Box key={`v${i}`} s={[0.03, H - 0.04, D - 0.02]} p={[-W / 2 + cw * (i + 1), H / 2, 0.01]} c={p.primary} o={WOOD_OPTS} />
        ))}
        {Array.from({ length: rows - 1 }, (_, i) => (
          <Box key={`h${i}`} s={[W - 0.04, 0.03, D - 0.02]} p={[0, 0.04 + rh * (i + 1), 0.01]} c={p.primary} o={WOOD_OPTS} />
        ))}
        {Array.from({ length: cols }, (_, c) =>
          Array.from({ length: rows }, (_, r) => {
            const cx = -W / 2 + cw * (c + 0.5);
            const cy = 0.04 + rh * (r + 0.5);
            return (
              <group key={`${c}:${r}`}>
                <Box s={[cw * 0.66, rh * 0.44, D * 0.68]} p={[cx, cy, 0.01]} c={boardC} o={FABRIC_OPTS} />
                {(c + r) % 3 === 0 && (
                  <Box s={[cw * 0.5, rh * 0.2, D * 0.6]} p={[cx, cy + rh * 0.18, 0.012]} c={BOOK_COLORS[(c + r) % BOOK_COLORS.length]} o={MATTE_OPTS} />
                )}
                {(c + r) % 3 === 1 && (
                  <Vessel x={cx} y={cy - rh * 0.18} z={0.02} r={0.06} h={rh * 0.32} c={BOOK_COLORS[(c + r + 2) % BOOK_COLORS.length]} />
                )}
              </group>
            );
          }),
        )}
      </group>
    );
  }

  if (style === "divider") {
    return (
      <group>
        {[-1, 1].map((side) => (
          <Box key={side} s={[0.045, H, D]} p={[side * (W / 2 - 0.025), H / 2, 0]} c={frameC} o={WOOD_OPTS} />
        ))}
        {Array.from({ length: shelves + 1 }, (_, i) => {
          const y = 0.05 + ((H - 0.1) * i) / shelves;
          return (
            <group key={i}>
              <Box s={[W - 0.1, boardT, D]} p={[0, y, 0]} c={boardC} o={WOOD_OPTS} />
              {i < shelves && (
                <>
                  {i % 2 === 0 && <Books x={-W * 0.24} y={y + boardT / 2} z={0.01} span={W * 0.32} height={0.22} depth={D * 0.5} seed={i * 3} />}
                  {i % 2 === 1 && (
                    <>
                      <Vessel x={W * 0.28} y={y + boardT / 2} z={0} r={0.06} h={0.17} c={p.primary} />
                      <SurfaceStack x={-W * 0.24} y={y + boardT / 2} z={0.03} w={0.26} d={0.18} />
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

  // Cabinet / bookcase frame (scandi, arch, wall, glass, locker, sliding, cupboard)
  const arch = style === "arch";
  return (
    <group>
      {style === "cupboard" || style === "sliding" || style === "scandi" || glass || style === "locker" ? (
        <>
          <Box s={[W, 0.08, D]} p={[0, 0.04, 0]} c={p.dark} o={WOOD_OPTS} />
          {[-1, 1].map((side) => (
            <Box key={side} s={[sideT, H - 0.06, D]} p={[side * (W / 2 - sideT / 2), H / 2, 0]} c={frameC} o={WOOD_OPTS} />
          ))}
          <Box s={[W, 0.04, D]} p={[0, H - 0.02, 0]} c={frameC} o={WOOD_OPTS} />
          {t.back !== false && <Box s={[W - sideT * 2, H - 0.12, 0.02]} p={[0, H / 2, -D / 2 + 0.015]} c={p.dark} o={WOOD_OPTS} />}
        </>
      ) : (
        <>
          {[-1, 1].map((side) => (
            <Box key={side} s={[sideT, H, D]} p={[side * (W / 2 - sideT / 2), H / 2, 0]} c={frameC} o={WOOD_OPTS} />
          ))}
          <Box s={[W, 0.04, D]} p={[0, 0.02, 0]} c={frameC} o={WOOD_OPTS} />
          <Box s={[W, 0.04, D]} p={[0, H - 0.02, 0]} c={frameC} o={WOOD_OPTS} />
          {arch && (
            <>
              <Cyl s={[0.26, W - 0.06, 0.26]} p={[0, H - 0.14, 0]} r={[Math.PI / 2, 0, 0]} c={frameC} o={WOOD_OPTS} />
              <Cyl s={[0.18, W - 0.2, 0.18]} p={[0, H - 0.16, 0]} r={[Math.PI / 2, 0, 0]} c={p.dark} o={MATTE_OPTS} />
            </>
          )}
        </>
      )}

      {/* Shelves */}
      {(style === "cupboard" && doors > 0 && false) || null}
      {!(style === "cupboard" || style === "sliding" || style === "scandi" || glass || style === "locker") ? (
        shelfBoards
      ) : (
        <Box s={[W - 0.09, 0.02, D - 0.06]} p={[0, H * 0.38, 0.02]} c={boardC} o={WOOD_OPTS} />
      )}

      {/* Open shelving contents */}
      {!["cupboard", "sliding", "scandi", "glass", "locker"].includes(style) && (
        <>
          {Array.from({ length: shelves }, (_, i) => {
            const y = 0.03 + shelfGap * i + boardT / 2;
            return (
              <group key={`it-${i}`}>
                {i % 2 === 0 && <Books x={-W * 0.22} y={y} z={-0.02} span={W * 0.34} height={shelfGap * 0.72} depth={D * 0.55} seed={i} />}
                {i % 3 === 0 && <Vessel x={W * 0.26} y={y} z={0.02} r={0.055} h={shelfGap * 0.5} c={p.primary} />}
                {i % 3 === 2 && <SurfaceStack x={W * 0.2} y={y} z={0} w={0.24} d={0.17} />}
              </group>
            );
          })}
        </>
      )}

      {/* Doors / fronts */}
      {doors > 0 &&
        (() => {
          const frontZ = D / 2 + 0.018;
          const doorH = H - 0.14;
          const startY = 0.07 + doorH / 2;
          if (glass) {
            return (
              <>
                {Array.from({ length: doors }, (_, i) => {
                  const dw = (W - 0.08) / doors;
                  const x = -W / 2 + 0.04 + dw * (i + 0.5);
                  return (
                    <group key={i}>
                      <Box s={[dw - 0.025, doorH, 0.016]} p={[x, startY, frontZ]} c={GLASS} o={GLASS_OPTS} />
                      <Box s={[0.026, doorH, 0.026]} p={[x - dw / 2 + 0.02, startY, frontZ + 0.006]} c={frameC} o={WOOD_OPTS} />
                      <Box s={[0.026, doorH, 0.026]} p={[x + dw / 2 - 0.02, startY, frontZ + 0.006]} c={frameC} o={WOOD_OPTS} />
                      <Box s={[0.018, doorH * 0.5, 0.03]} p={[x + (i % 2 ? -0.04 : 0.04), startY, frontZ + 0.03]} c={HARDWARE} o={METAL_OPTS} />
                    </group>
                  );
                })}
                {Array.from({ length: Math.max(1, shelves) - 1 }, (_, i) => (
                  <Box key={i} s={[W - 0.1, 0.022, D - 0.08]} p={[0, 0.2 + ((H - 0.3) * i) / Math.max(1, shelves - 1), 0]} c={boardC} o={WOOD_OPTS} />
                ))}
              </>
            );
          }
          if (style === "sliding") {
            return Array.from({ length: doors }, (_, i) => {
              const dw = (W - 0.06) / doors;
              const x = -W / 2 + 0.03 + dw * (i + 0.5);
              return (
                <group key={i}>
                  <Box s={[dw - 0.015, doorH, 0.028]} p={[x, startY, frontZ + (i % 2 ? 0.012 : 0)]} c={p.secondary} o={WOOD_OPTS} />
                  <Box s={[0.02, doorH * 0.36, 0.03]} p={[x + (i % 2 ? -dw * 0.22 : dw * 0.22), startY + 0.05, frontZ + 0.03]} c={p.dark} o={WOOD_OPTS} />
                </group>
              );
            });
          }
          if (style === "locker") {
            return (
              <>
                {Array.from({ length: doors }, (_, i) => {
                  const dw = (W - 0.08) / doors;
                  const x = -W / 2 + 0.04 + dw * (i + 0.5);
                  return (
                    <group key={i}>
                      <Box s={[dw - 0.03, doorH, 0.026]} p={[x, startY, frontZ]} c={p.secondary} o={STEEL_OPTS} />
                      {[0, 1, 2].map((k) => (
                        <Box key={k} s={[dw * 0.5, 0.018, 0.02]} p={[x, startY + doorH * 0.28 + k * 0.035, frontZ + 0.018]} c={p.dark} o={MATTE_OPTS} />
                      ))}
                      <Box s={[0.055, 0.11, 0.03]} p={[x + dw * 0.16, startY, frontZ + 0.03]} c={BLACK} o={DARK_METAL_OPTS} />
                    </group>
                  );
                })}
              </>
            );
          }
          return Array.from({ length: doors }, (_, i) => {
            const dw = (W - 0.08) / doors;
            const x = -W / 2 + 0.04 + dw * (i + 0.5);
            return (
              <group key={i}>
                <Box s={[dw - 0.02, doorH, 0.026]} p={[x, startY, frontZ]} c={p.secondary} o={WOOD_OPTS} />
                <Box s={[dw * 0.76, doorH * 0.82, 0.016]} p={[x, startY, frontZ + 0.019]} c={p.primary} o={WOOD_OPTS} />
                <Box s={[0.025, 0.12, 0.03]} p={[x + (i % 2 ? -dw * 0.34 : dw * 0.34), startY + 0.04, frontZ + 0.035]} c={HARDWARE} o={METAL_OPTS} />
              </group>
            );
          });
        })()}
    </group>
  );
}

// ===========================================================================
// Side table
// ===========================================================================
export function ExpandedSideTable3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  if (t.base === "drum" || t.shape === "round") {
    const rr = Math.min(W, D) / 2;
    return (
      <group>
        <Cyl s={[rr * 2, 0.045, rr * 2]} p={[0, H - 0.0225, 0]} c={p.primary} o={WOOD_OPTS} />
        <Cyl s={[rr * 1.86, 0.025, rr * 1.86]} p={[0, H - 0.058, 0]} c={p.secondary} o={WOOD_OPTS} />
        <Cyl s={[rr * 1.82, H - 0.075, rr * 1.82]} p={[0, (H - 0.075) / 2, 0]} c={p.dark} o={WOOD_OPTS} />
        {[0.25, 0.55, 0.85].map((ratio) => (
          <Cyl key={ratio} s={[rr * 1.9, 0.02, rr * 1.9]} p={[0, H * ratio * 0.7, 0]} c={p.secondary} o={WOOD_OPTS} />
        ))}
        {t.tier > 1 && <Cyl s={[rr * 1.4, 0.03, rr * 1.4]} p={[0, H * 0.35, 0]} c={p.primary} o={WOOD_OPTS} />}
        <Vessel x={0} y={H} z={0} r={0.05} h={0.13} c={p.secondary} />
      </group>
    );
  }
  // C-shaped cantilever side table
  return (
    <group>
      <Box s={[W, 0.04, D]} p={[0, H - 0.02, 0]} c={p.primary} o={WOOD_OPTS} />
      <Box s={[0.05, H, D * 0.86]} p={[W / 2 - 0.025, H / 2, 0]} c={p.dark} o={WOOD_OPTS} />
      <Box s={[W * 0.86, 0.035, D]} p={[-W * 0.07, 0.0175, 0]} c={p.dark} o={WOOD_OPTS} />
      <Box s={[W * 0.8, 0.02, D * 0.9]} p={[-W * 0.07, 0.045, 0]} c={p.primary} o={WOOD_OPTS} />
      <Vessel x={-W * 0.12} y={H} z={0} r={0.045} h={0.11} c={p.secondary} />
    </group>
  );
}

// ===========================================================================
// Bed
// ===========================================================================
export function ExpandedBed3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const single = t.mattress === "single" || W < 1.1;
  const canopy = Boolean(t.canopy);
  const storage = Boolean(t.storage);
  const frame = t.frame ?? "platform";
  const pillowCount = Math.max(1, Number(t.pillows) || (single ? 1 : 2));
  const bedBaseTop = 0.28;
  const mattressT = t.mattress === "plush" ? 0.26 : 0.22;
  const mattressTop = bedBaseTop + mattressT;
  const headH = Math.min(H, t.headboard === "low" ? 0.8 : canopy ? H : Math.max(0.62, H));

  if (frame === "bunk") {
    return (
      <group>
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => (
          <Box key={`${sx}:${sz}`} s={[0.075, H, 0.075]} p={[sx * (W / 2 - 0.04), H / 2, sz * (D / 2 - 0.04)]} c={WOOD_DARK} o={WOOD_OPTS} />
        ))}
        {[0.35, 1.08].map((level) => (
          <group key={level}>
            <Box s={[W - 0.06, 0.09, D - 0.06]} p={[0, level, 0]} c={p.primary} o={WOOD_OPTS} />
            <Box s={[W - 0.16, mattressT, D - 0.16]} p={[0, level + 0.05 + mattressT / 2, 0]} c={MATTRESS} o={FABRIC_OPTS} />
            <Box s={[W - 0.2, 0.1, D * 0.52]} p={[0, level + 0.06 + mattressT + 0.035, D * 0.18]} c={p.secondary} o={FABRIC_OPTS} />
            <Box s={[W * 0.55, 0.16, 0.34]} p={[0, level + 0.09 + mattressT, -D / 2 + 0.34]} c={LINEN} o={FABRIC_OPTS} />
            {level > 0.5 && (
              <Box s={[W - 0.08, 0.48, 0.04]} p={[0, level + 0.3, -D / 2 + 0.06]} c={p.secondary} o={WOOD_OPTS} />
            )}
          </group>
        ))}
        {/* Ladder and guard rail */}
        <Box s={[0.32, 0.035, 0.04]} p={[W / 2 - 0.23, H - 0.15, D / 2 - 0.2]} c={p.primary} o={WOOD_OPTS} />
        {[0.15, 0.45, 0.75, 1.05].map((y) => (
          <group key={y}>
            <Box s={[0.035, 0.035, 0.36]} p={[W / 2 + 0.02, y, D * 0.1]} c={p.primary} o={WOOD_OPTS} />
            <Box s={[0.03, 0.52, 0.03]} p={[W / 2 - 0.13, y + 0.24, D * 0.1]} c={p.primary} o={WOOD_OPTS} r={[0, 0, 0.16]} />
            <Box s={[0.03, 0.52, 0.03]} p={[W / 2 + 0.17, y + 0.24, D * 0.1]} c={p.primary} o={WOOD_OPTS} r={[0, 0, -0.16]} />
          </group>
        ))}
        {storage && (
          <group>
            <Box s={[W * 0.8, 0.2, 0.04]} p={[0, 0.3, D / 2 - 0.1]} c={p.secondary} o={WOOD_OPTS} />
            <PullHandle p={[0, 0.3, D / 2 - 0.07]} axis="x" len={0.16} c={HARDWARE} />
          </group>
        )}
      </group>
    );
  }

  return (
    <group>
      {/* Frame and legs */}
      {frame === "post" || canopy ? (
        <PostLegs W={W} D={D} h={bedBaseTop} inset={0.04} t={0.075} c={WOOD_DARK} />
      ) : frame === "platform" ? (
        <Box s={[W * 0.96, bedBaseTop, D * 0.94]} p={[0, bedBaseTop / 2, 0]} c={WOOD_MID} o={WOOD_OPTS} />
      ) : frame === "sleigh" ? (
        <>
          <PostLegs W={W} D={D} h={bedBaseTop} inset={0.07} t={0.07} c=  {WOOD_DARK} />
          <Box s={[0.08, 0.46, 0.12]} p={[-W / 2 + 0.05, 0.42, D / 2 - 0.02]} r={[0.16, 0, 0]} c={p.primary} o={WOOD_OPTS} />
          <Box s={[0.08, 0.46, 0.12]} p={[W / 2 - 0.05, 0.42, D / 2 - 0.02]} r={[0.16, 0, 0]} c={p.primary} o={WOOD_OPTS} />
        </>
      ) : (
        <Box s={[W * 0.98, bedBaseTop, D * 0.96]} p={[0, bedBaseTop / 2, 0]} c={p.primary} o={WOOD_OPTS} />
      )}
      <Box s={[W, 0.14, D]} p={[0, bedBaseTop - 0.06, 0]} c={p.primary} o={WOOD_OPTS} />

      {/* Storage drawers */}
      {storage && (
        <>
          {[-1, 1].map((side) => (
            <group key={side}>
              <Box s={[0.04, 0.16, D * 0.36]} p={[side * (W / 2 + 0.02), bedBaseTop - 0.1, D * 0.12]} c={p.secondary} o={WOOD_OPTS} />
              <PullHandle p={[side * (W / 2 + 0.045), bedBaseTop - 0.1, D * 0.12]} axis="y" len={0.09} c={HARDWARE} />
              <Box s={[0.04, 0.16, D * 0.36]} p={[side * (W / 2 + 0.02), bedBaseTop - 0.1, -D * 0.28]} c={p.secondary} o={WOOD_OPTS} />
              <PullHandle p={[side * (W / 2 + 0.045), bedBaseTop - 0.1, -D * 0.28]} axis="y" len={0.09} c={HARDWARE} />
            </group>
          ))}
          <Box s={[W * 0.5, 0.16, 0.04]} p={[0, bedBaseTop - 0.1, D / 2 + 0.02]} c={p.secondary} o={WOOD_OPTS} />
          <PullHandle p={[0, bedBaseTop - 0.1, D / 2 + 0.05]} axis="x" len={0.2} c={HARDWARE} />
        </>
      )}

      {/* Mattress */}
      <Box s={[W - 0.1, mattressT, D - 0.14]} p={[0, bedBaseTop + mattressT / 2, 0.03]} c={MATTRESS} o={FABRIC_OPTS} />
      {/* Duvet and fold */}
      <Box s={[W - 0.04, 0.07, D * 0.58]} p={[0, mattressTop + 0.035, D * 0.19]} c={p.secondary} o={FABRIC_OPTS} />
      <Box s={[W - 0.02, 0.09, 0.3]} p={[0, mattressTop + 0.05, -D * 0.14]} c={p.primary} o={FABRIC_OPTS} />
      <Box s={[W * 0.96, 0.025, 0.03]} p={[0, mattressTop + 0.06, -D * 0.02]} c={p.dark} o={FABRIC_OPTS} />
      {!single && <Box s={[W * 0.28, 0.05, D * 0.28]} p={[W * 0.24, mattressTop + 0.095, D * 0.14]} c={p.primary} o={FABRIC_OPTS} />}

      {/* Pillows */}
      {Array.from({ length: pillowCount }, (_, i) => {
        const pw = single && pillowCount === 1 ? W * 0.62 : (W - 0.34) / Math.max(2, pillowCount) + 0.06;
        const total = pw * pillowCount;
        const start = -Math.min(total, W - 0.18) / 2 + Math.min(pw, (W - 0.18) / pillowCount) / 2;
        const cw = Math.min(pw, (W - 0.18) / pillowCount);
        const x = start + i * cw + (pillowCount > 2 ? 0 : 0);
        return (
          <Box
            key={i}
            s={[cw * 0.9, 0.13, 0.42]}
            p={[x, mattressTop + 0.1, -D / 2 + 0.38]}
            r={[-0.1, 0, 0]}
            c={LINEN}
            o={FABRIC_OPTS}
          />
        );
      })}
      {!single && pillowCount > 2 && (
        <Box s={[W * 0.36, 0.11, 0.28]} p={[0, mattressTop + 0.16, -D / 2 + 0.54]} r={[-0.2, 0, 0]} c={p.primary} o={FABRIC_OPTS} />
      )}

      {/* Headboard */}
      <Box
        s={[W + 0.02, 0.08, 0.14]}
        p={[0, bedBaseTop + 0.1, -D / 2 + 0.04]}
        c={p.dark}
        o={WOOD_OPTS}
      />
      {t.headboard === "slat" ? (
        <>
          {[-1, 1].map((side) => (
            <Box key={side} s={[0.07, headH, 0.07]} p={[side * (W / 2 - 0.035), headH / 2, -D / 2 + 0.05]} c={WOOD_DARK} o={WOOD_OPTS} />
          ))}
          {Array.from({ length: Math.max(5, Math.round(W / 0.11)) }).map((_, i, arr) => (
            <Box
              key={i}
              s={[0.035, headH - 0.16, 0.035]}
              p={[-W / 2 + 0.09 + ((W - 0.18) * i) / (arr.length - 1), headH / 2 + 0.02, -D / 2 + 0.05]}
              c={WOOD_MID}
              o={WOOD_OPTS}
            />
          ))}
          <Box s={[W, 0.06, 0.06]} p={[0, headH, -D / 2 + 0.05]} c= {WOOD_DARK} o={WOOD_OPTS} />
        </>
      ) : t.headboard === "channel" ? (
        <>
          <Box s={[W, headH - 0.08, 0.14]} p={[0, (headH - 0.08) / 2 + 0.08, -D / 2 + 0.07]} c={p.primary} o={FABRIC_OPTS} />
          {Array.from({ length: Math.max(4, Math.round(W / 0.2)) }).map((_, i, arr) => (
            <Box
              key={i}
              s={[(W - 0.08) / arr.length - 0.02, headH - 0.28, 0.08]}
              p={[-W / 2 + 0.04 + ((W - 0.08) / arr.length) * (i + 0.5), (headH - 0.08) / 2 + 0.08, -D / 2 + 0.15]}
              c={p.secondary}
              o={FABRIC_OPTS}
            />
          ))}
        </>
      ) : t.headboard === "sleigh" ? (
        <>
          <Box s={[W, headH * 0.72, 0.13]} p={[0, headH * 0.4, -D / 2 + 0.07]} c={p.primary} o={WOOD_OPTS} />
          <Cyl
            s={[0.13, W, 0.13]}
            p={[0, headH * 0.76, -D / 2 + 0.07]}
            r={[Math.PI / 2, 0, 0]}
            c={WOOD_DARK}
            o={WOOD_OPTS}
          />
        </>
      ) : (
        <Box
          s={[W, t.headboard === "low" ? 0.62 : headH - 0.08, 0.13]}
          p={[0, (t.headboard === "low" ? 0.62 : headH - 0.08) / 2 + 0.08, -D / 2 + 0.065]}
          c={p.primary}
          o={WOOD_OPTS}
        />
      )}

      {/* Canopy posts and rails */}
      {canopy && (
        <>
          {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => (
            <Box key={`${sx}:${sz}`} s={[0.075, H, 0.075]} p={[sx * (W / 2 - 0.038), H / 2, sz * (D / 2 - 0.038)]} c={WOOD_DARK} o={WOOD_OPTS} />
          ))}
          {[-1, 1].map((sz) => (
            <Box key={sz} s={[W, 0.07, 0.07]} p={[0, H - 0.035, sz * (D / 2 - 0.038)]} c={WOOD_DARK} o={WOOD_OPTS} />
          ))}
          {[-1, 1].map((sx) => (
            <Box key={sx} s={[0.07, 0.07, D]} p={[sx * (W / 2 - 0.038), H - 0.035, 0]} c={WOOD_DARK} o={WOOD_OPTS} />
          ))}
          <Box s={[W * 0.98, 0.015, D * 0.98]} p={[0, H - 0.06, 0]} c={LINEN} o={{ ...FABRIC_OPTS, opacity: 0.28, transparent: true }} />
        </>
      )}

      {/* Daybed bolsters and arms */}
      {frame === "daybed" && (
        <>
          {[-1, 1].map((side) => (
            <group key={side}>
              <Box s={[0.06, 0.44, D]} p={[side * (W / 2 + 0.02), 0.34, 0]} c={WOOD_DARK} o={WOOD_OPTS} />
              <Cyl s={[0.1, D * 0.8, 0.1]} p={[side * (W / 2 - 0.02), 0.58, 0]} r={[Math.PI / 2, 0, 0]} c={p.primary} o={FABRIC_OPTS} />
            </group>
          ))}
          <Cyl s={[0.14, 0.44, 0.14]} p={[-W * 0.16, mattressTop + 0.16, -D * 0.22]} r={[0, 0, Math.PI / 2]} c={p.dark} o={FABRIC_OPTS} />
        </>
      )}
      {frame === "sleigh" && <Box s={[W * 0.94, 0.18, 0.09]} p={[0, 0.5, D / 2 - 0.02]} c={p.primary} o={WOOD_OPTS} />}
    </group>
  );
}

// ===========================================================================
// Wardrobe
// ===========================================================================
export function ExpandedWardrobe3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const style = t.style ?? "hinged";
  const doors = Math.max(1, Number(t.doors) || 2);
  const open = t.open || style === "open";
  const mirror = Boolean(t.mirror);
  const bodyH = open ? H - 0.25 : H - 0.06;

  if (style === "open") {
    return (
      <group>
        <Box s={[W, 0.045, D]} p={[0, H - 0.03, 0]} c={p.primary} o={WOOD_OPTS} />
        {[-1, 1].map((side) => (
          <Box key={side} s={[0.06, H, D]} p={[side * (W / 2 - 0.03), H / 2, 0]} c={p.primary} o={WOOD_OPTS} />
        ))}
        <Box s={[W, 0.035, D]} p={[0, 0.02, 0]} c={p.dark} o={WOOD_OPTS} />
        <Cyl s={[0.028, W - 0.09, 0.028]} p={[0, H - 0.18, 0]} r={[0, 0, Math.PI / 2]} c={BLACK} o={DARK_METAL_OPTS} />
        {Array.from({ length: Math.max(2, Math.round(W / 0.58)) }, (_, i) => {
          const span = (W - 0.14) / Math.max(2, Math.round(W / 0.58));
          const x = -W / 2 + 0.11 + span * (i + 0.5);
          const cols = [p.primary, p.secondary, p.dark, WOOD_MID];
          return (
            <group key={i}>
              <Box s={[0.04, 0.035, 0.12]} p={[x, H - 0.18, 0]} c={HARDWARE} o={METAL_OPTS} />
              <Box s={[span * 0.64, 0.9, 0.2]} p={[x, H - 0.7, 0]} c={cols[i % cols.length]} o={FABRIC_OPTS} />
              <Box s={[span * 0.62, 0.05, 0.22]} p={[x, H - 0.24, 0]} c={p.dark} o={FABRIC_OPTS} />
              <Box s={[span * 0.5, 0.045, 0.22]} p={[x, H - 0.4, 0]} c={p.secondary} o={FABRIC_OPTS} />
            </group>
          );
        })}
        <Box s={[W - 0.12, 0.03, D * 0.86]} p={[0, 0.22, 0]} c={p.secondary} o={WOOD_OPTS} />
        <Box s={[0.32, 0.2, D * 0.74]} p={[-W * 0.22, 0.345, 0]} c={p.primary} o={FABRIC_OPTS} />
        <Box s={[0.28, 0.2, D * 0.74]} p={[W * 0.22, 0.345, 0]} c={p.dark} o={FABRIC_OPTS} />
        <Box s={[0.1, 0.45, 0.05]} p={[W * 0.28, H - 0.66, D * 0.4]} c={p.dark} o={FABRIC_OPTS} />
      </group>
    );
  }

  if (style === "corner") {
    // L-shaped corner wardrobe: two runs meeting at the corner
    const plinth = 0.07;
    const runW = W * 0.55;
    const runD = D * 0.55;
    return (
      <group>
        <Box s={[runW, bodyH - plinth, D]} p={[-W / 2 + runW / 2, plinth + (bodyH - plinth) / 2, 0]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[W - runW, bodyH - plinth, runD]} p={[W / 2 - (W - runW) / 2, plinth + (bodyH - plinth) / 2, -D / 2 + runD / 2]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[runW, plinth, D - 0.02]} p={[-W / 2 + runW / 2, plinth / 2, 0]} c={p.dark} o={WOOD_OPTS} />
        <Box s={[W - runW, plinth, runD - 0.02]} p={[W / 2 - (W - runW) / 2, plinth / 2, -D / 2 + runD / 2]} c={p.dark} o={WOOD_OPTS} />
        {Array.from({ length: 2 }, (_, i) => (
          <group key={i}>
            <Box s={[runW / 2 - 0.02, bodyH - plinth - 0.05, 0.028]} p={[-W / 2 + runW / 4 + (runW / 2) * i, plinth + (bodyH - plinth) / 2, D / 2 + 0.014]} c={p.secondary} o={WOOD_OPTS} />
            <PullHandle p={[-W / 2 + runW / 4 + (runW / 2) * i + (i ? -0.05 : 0.05), plinth + (bodyH - plinth) * 0.45, D / 2 + 0.04]} />
          </group>
        ))}
        {Array.from({ length: 2 }, (_, i) => (
          <group key={`b${i}`}>
            <Box s={[0.028, bodyH - plinth - 0.05, runD / 2 - 0.02]} p={[W / 2 + 0.014, plinth + (bodyH - plinth) / 2, -D / 2 + runD / 4 + (runD / 2) * i]} c={p.secondary} o={WOOD_OPTS} />
            <PullHandle p={[W / 2 + 0.04, plinth + (bodyH - plinth) * 0.45, -D / 2 + runD / 4 + (runD / 2) * i + (i ? -0.05 : 0.05)]} />
          </group>
        ))}
        <Box s={[runW, 0.05, D]} p={[-W / 2 + runW / 2, H, 0]} c={p.primary} o={WOOD_OPTS} />
        <Box s={[W - runW, 0.05, runD]} p={[W / 2 - (W - runW) / 2, H, -D / 2 + runD / 2]} c={p.primary} o={WOOD_OPTS} />
      </group>
    );
  }

  const plinth = 0.07;
  const innerY = plinth + (bodyH - plinth) / 2;
  const doorH = bodyH - plinth - 0.05;
  const metal = style === "locker";
  const frontZ = D / 2 + 0.014;
  return (
    <group>
      {/* Carcass */}
      <Box s={[W, bodyH - plinth, D]} p={[0, plinth + (bodyH - plinth) / 2, 0]} c={p.primary} o={WOOD_OPTS} />
      <Box s={[W - 0.04, plinth, D - 0.08]} p={[0, plinth / 2, -0.02]} c={p.dark} o={WOOD_OPTS} />
      {style === "armoire" && (
        <>
          <Box s={[W + 0.08, 0.09, D + 0.06]} p={[0, H - 0.02, 0]} c={p.dark} o={WOOD_OPTS} />
          <Box s={[W + 0.02, 0.06, D + 0.02]} p={[0, H - 0.1, 0]} c={p.primary} o={WOOD_OPTS} />
        </>
      )}
      {metal && <Box s={[W, 0.05, D]} p={[0, H - 0.025, 0]} c={p.dark} o={STEEL_OPTS} />}

      {/* Doors */}
      {Array.from({ length: doors }, (_, i) => {
        const dw = (W - 0.06) / doors;
        const x = -W / 2 + 0.03 + dw * (i + 0.5);
        const isMirror = mirror && i === Math.floor(doors / 2);
        const sliding = style === "sliding";
        return (
          <group key={i}>
            <Box
              s={[dw - 0.018, doorH, sliding ? 0.028 : 0.026]}
              p={[x, innerY, frontZ + (sliding && i % 2 ? 0.014 : 0)]}
              c={isMirror ? GLASS : metal ? p.secondary : p.secondary}
              o={isMirror ? MIRROR_OPTS : metal ? STEEL_OPTS : WOOD_OPTS}
            />
            {!isMirror && (
              <Box
                s={[dw - 0.09, doorH - 0.12, 0.014]}
                p={[x, innerY, frontZ + 0.022 + (sliding && i % 2 ? 0.014 : 0)]}
                c={p.primary}
                o={metal ? STEEL_OPTS : WOOD_OPTS}
              />
            )}
            {sliding && (
              <>
                <Box s={[dw * 0.24, 0.26, 0.03]} p={[x + (i % 2 ? -dw * 0.1 : dw * 0.1), innerY + 0.02, frontZ + 0.036]} c={p.dark} o={MATTE_OPTS} />
                <Box s={[W, 0.03, 0.045]} p={[0, H - 0.05, frontZ + 0.01]} c={p.dark} o={WOOD_OPTS} />
              </>
            )}
            {!sliding && (
              <Box
                s={[metal ? 0.03 : 0.022, metal ? 0.18 : 0.22, 0.03]}
                p={[x + (i % 2 === 0 ? dw * 0.32 : -dw * 0.32), innerY + 0.06, frontZ + 0.032]}
                c={metal ? BLACK : HARDWARE}
                o={METAL_OPTS}
              />
            )}
            {metal && [0, 1, 2].map((k) => (
              <Box key={k} s={[dw * 0.56, 0.018, 0.02]} p={[x, innerY - 0.16 + k * 0.04, frontZ + 0.036]} c={p.dark} o={MATTE_OPTS} />
            ))}
            {style === "armoire" && (
              <Box s={[dw - 0.1, 0.025, 0.03]} p={[x, innerY - doorH * 0.36, frontZ + 0.03]} c={HARDWARE} o={BRASS_OPTS} />
            )}
          </group>
        );
      })}

      {/* Decorative top items */}
      {style === "hinged" && (
        <>
          <SurfaceStack x={-W * 0.28} y={H} z={0} w={0.26} d={0.18} />
          <Vessel x={W * 0.26} y={H} z={0} r={0.06} h={0.17} c={p.secondary} />
        </>
      )}
    </group>
  );
}

// ===========================================================================
// Nightstand
// ===========================================================================
export function ExpandedNightstand3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const round = t.style === "round";
  const floating = t.style === "float";
  const glam = t.style === "glam";
  const mount = floating ? 0.28 : 0;
  const drawers = Math.max(1, Number(t.drawers) || 1);
  const bodyH = floating ? H : H - 0.12;

  return (
    <group position={[0, mount, 0]}>
      {!floating &&
        (round ? (
          <Cyl s={[W * 0.5, 0.12, D * 0.5]} p={[0, 0.06, 0]} c={p.dark} o={WOOD_OPTS} />
        ) : glam ? (
          [-1, 1].map((side) => (
            <Cyl key={side} s={[0.03, 0.14, 0.03]} p={[side * (W / 2 - 0.04), 0.07, 0]} c={HARDWARE} o={BRASS_OPTS} />
          ))
        ) : (
          <PostLegs W={W} D={D} h={0.12} inset={0.04} t={0.04} c={p.dark} splay={0.015} />
        ))}

      {round ? (
        <>
          <Cyl s={[W, bodyH, D]} p={[0, 0.12 + bodyH / 2, 0]} c={p.primary} o={WOOD_OPTS} />
          <Cyl s={[W * 0.88, 0.02, D * 0.88]} p={[0, 0.12 + bodyH - 0.01, 0]} c={p.secondary} o={WOOD_OPTS} />
          <Cyl s={[W * 0.76, 0.05, D * 0.76]} p={[0, 0.12 + bodyH * 0.58, D / 2 - 0.04]} c={p.secondary} o={WOOD_OPTS} />
          <Sph s={[0.045, 0.045, 0.045]} p={[0, 0.12 + bodyH * 0.58, D / 2 + 0.005]} c={HARDWARE} o={BRASS_OPTS} />
          {t.shelf && <Cyl s={[W * 0.8, 0.025, D * 0.8]} p={[0, 0.26, 0]} c={p.secondary} o={WOOD_OPTS} />}
        </>
      ) : (
        <>
          {floating && <Box s={[W * 0.9, 0.05, D * 0.8]} p={[0, H - 0.04, -D * 0.05]} c={p.dark} o={WOOD_OPTS} />}
          <Box s={[W, bodyH, D]} p={[0, 0.12 + bodyH / 2, 0]} c={p.primary} o={WOOD_OPTS} />
          <Box s={[W + 0.015, 0.025, D + 0.015]} p={[0, 0.12 + bodyH + 0.012, 0]} c={p.secondary} o={WOOD_OPTS} />
          {Array.from({ length: drawers }, (_, i) => {
            const dh = (bodyH - 0.1) / drawers;
            const y = 0.12 + bodyH - 0.05 - dh * (i + 0.5);
            return (
              <group key={i}>
                <Box s={[W - 0.07, dh - 0.025, 0.024]} p={[0, y, D / 2 + 0.012]} c={p.secondary} o={WOOD_OPTS} />
                <Sph s={[0.045, 0.045, 0.035]} p={[0, y, D / 2 + 0.03]} c={glam ? HARDWARE : p.dark} o={glam ? BRASS_OPTS : METAL_OPTS} />
              </group>
            );
          })}
          {glam && (
            <>
              <Box s={[W * 0.84, bodyH * 0.42, 0.02]} p={[0, 0.12 + bodyH * 0.78, D / 2 + 0.024]} c={GLASS} o={MIRROR_OPTS} />
              <Box s={[W * 0.9, 0.02, 0.03]} p={[0, 0.12 + bodyH * 0.55, D / 2 + 0.024]} c={HARDWARE} o={BRASS_OPTS} />
            </>
          )}
          {t.shelf && <Box s={[W - 0.12, 0.025, D - 0.1]} p={[0, 0.21, 0]} c={p.secondary} o={WOOD_OPTS} />}
        </>
      )}
      {/* Styling */}
      <Cyl s={[0.12, 0.02, 0.12]} p={[-W * 0.24, 0.12 + bodyH + 0.035, 0.02]} c={p.dark} o={BRASS_OPTS} />
      <Vessel x={W * 0.2} y={0.12 + bodyH + 0.025} z={-0.02} r={0.045} h={0.12} c={p.secondary} />
    </group>
  );
}

// ===========================================================================
// Dresser
// ===========================================================================
export function ExpandedDresser3D({ W, D, H, finish, t = {} }) {
  const p = paletteFor(finish);
  const rows = Math.max(1, Number(t.rows) || 2);
  const cols = Math.max(1, Number(t.cols) || 3);
  const mirror = Boolean(t.mirror);
  const style = t.style ?? "legs";
  const legH = style === "legs" ? 0.14 : style === "locker" ? 0.04 : 0.05;
  const bodyH = mirror ? Math.min(0.82, H * 0.46) : H - legH;
  const bodyY = legH + bodyH / 2;
  const metal = style === "locker";

  return (
    <group>
      {style === "legs" && <PostLegs W={W} D={D} h={legH} inset={0.07} t={0.05} c={WOOD_MID} splay={0.025} />}
      {style === "locker" && (
        <>
          {[-1, 1].map((side) => (
            <Box key={side} s={[0.04, legH, D]} p={[side * (W / 2 - 0.03), legH / 2, 0]} c={p.dark} o={STEEL_OPTS} />
          ))}
        </>
      )}
      {style === "vanity" && (
        <PostLegs W={W} D={D} h={legH} inset={0.08} t={0.06} c={p.dark} round taper />
      )}

      <Box s={[W, bodyH, D]} p={[0, bodyY, 0]} c={p.primary} o={metal ? STEEL_OPTS : WOOD_OPTS} />
      <Box s={[W + 0.02, 0.035, D + 0.02]} p={[0, legH + bodyH + 0.017, 0]} c={p.secondary} o={metal ? STEEL_OPTS : WOOD_OPTS} />

      {/* Drawer grid */}
      {Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => {
          const gap = 0.018;
          const cw = (W - 0.08) / cols;
          const ch = (bodyH - 0.08) / rows;
          const x = -W / 2 + 0.04 + cw * (c + 0.5);
          const y = legH + 0.04 + ch * (r + 0.5);
          const cHandleX = x + ((c % 2 === 0 ? 1 : -1) * cw) / 4;
          return (
            <group key={`${r}:${c}`}>
              <Box s={[cw - gap, ch - gap, 0.024]} p={[x, y, D / 2 + 0.012]} c={p.secondary} o={metal ? STEEL_OPTS : WOOD_OPTS} />
              {cols === 1 ? (
                <PullHandle p={[x, y, D / 2 + 0.032]} axis="x" len={Math.min(0.18, cw * 0.5)} c={metal ? BLACK : HARDWARE} />
              ) : (
                <Cyl s={[0.04, 0.03, 0.04]} p={[cHandleX, y, D / 2 + 0.032]} r={[Math.PI / 2, 0, 0]} c={metal ? BLACK : HARDWARE} o={METAL_OPTS} />
              )}
            </group>
          );
        }),
      )}

      {style === "locker" && (
        <>
          <Box s={[0.05, 0.09, 0.05]} p={[W * 0.28, bodyY + bodyH * 0.3, D / 2 + 0.03]} c={BLACK} o={DARK_METAL_OPTS} />
          {[0.15, 0.3].map((ratio) => (
            <Box key={ratio} s={[W * 0.5, 0.018, 0.02]} p={[0, legH + bodyH * ratio, D / 2 + 0.024]} c={p.dark} o={MATTE_OPTS} />
          ))}
        </>
      )}

      {/* Mirror rising behind the dresser */}
      {mirror && (
        <group>
          <Box s={[W * 0.62, H - bodyH - 0.08, 0.09]} p={[0, bodyH + 0.1 + (H - bodyH - 0.08) / 2, -D / 2 + 0.06]} c={p.primary} o={WOOD_OPTS} />
          <Box
            s={[W * 0.54, H - bodyH - 0.2, 0.02]}
            p={[0, bodyH + 0.1 + (H - bodyH - 0.08) / 2, -D / 2 + 0.12]}
            c={GLASS}
            o={MIRROR_OPTS}
          />
          {[-1, 1].map((side) => (
            <Box
              key={side}
              s={[0.05, H - bodyH - 0.16, 0.06]}
              p={[side * W * 0.3, bodyH + 0.1 + (H - bodyH - 0.08) / 2, -D / 2 + 0.1]}
              c={HARDWARE}
              o={BRASS_OPTS}
            />
          ))}
        </group>
      )}

      {/* Top styling */}
      <Vessel x={-W * 0.32} y={legH + bodyH + 0.035} z={0} r={0.055} h={0.17} c={p.secondary} />
      <SurfaceStack x={W * 0.28} y={legH + bodyH + 0.035} z={0.02} w={0.28} d={0.18} rot={-0.08} />
    </group>
  );
}
