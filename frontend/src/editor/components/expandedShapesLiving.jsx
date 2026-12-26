import { Circle, Ellipse, Group, Line, Rect } from "react-konva";
import { BOOK_COLORS, OUTLINE, PAPER, fade } from "./expandedShapeUtils";

// ---------------------------------------------------------------------------
// Seating
// ---------------------------------------------------------------------------
export function ExpandedSofa2D({ w, h, u, p, stroke, shadow, t }) {
  const seats = Math.max(1, Number(t.seats) || 3);
  const armW = t.arms === "pipe" ? u * 0.055 : t.arms === "slip" ? u * 0.14 : u * 0.15;
  const backH = t.back === "low" ? h * 0.17 : t.back === "tufted" ? h * 0.28 : h * 0.23;
  const seatX = -w / 2 + armW + u * 0.055;
  const seatW = Math.max(u * 0.15, w - armW * 2 - u * 0.11);
  const seatTop = -h / 2 + backH + u * 0.055;
  const seatH = Math.max(u * 0.14, h - backH - u * 0.13);
  const gap = u * 0.03;
  const cushionW = Math.max(u * 0.1, (seatW - gap * (seats - 1)) / seats);
  const curved = t.arms === "curved" || t.back === "curved" || t.base === "curved";
  const frameColor = t.legs === "metal" || t.legs === "frame" ? "#3d3a36" : p.dark;

  return (
    <Group>
      {/* Legs or plinth visible behind the footprint */}
      {t.legs === "plinth" || t.base === "plinth" ? (
        <Rect x={-w / 2 + u * 0.04} y={h / 2 - u * 0.05} width={w - u * 0.08} height={u * 0.05} fill={p.dark} opacity={0.75} />
      ) : t.legs === "hidden" ? null : (
        [-1, 1].map((sx) => (
          <Line
            key={sx}
            points={[
              sx * (w / 2 - u * 0.1), -h / 2 + u * 0.08,
              sx * (w / 2 - u * 0.04 + (t.legs === "splayed" ? sx * u * 0.04 : 0)), h / 2 - u * 0.03,
            ]}
            stroke={frameColor}
            strokeWidth={stroke * 1.35}
            lineCap="round"
          />
        ))
      )}

      <Rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        cornerRadius={curved ? Math.min(w, h) * 0.26 : u * 0.13}
        fill={p.primary}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...shadow}
      />

      {/* Back rail or channel-tufted back */}
      <Rect
        x={-w / 2 + (curved ? u * 0.16 : u * 0.055)}
        y={-h / 2 + u * 0.045}
        width={w - (curved ? u * 0.32 : u * 0.11)}
        height={backH - u * 0.02}
        cornerRadius={curved ? backH * 0.48 : u * 0.09}
        fill={p.secondary}
        stroke={fade(p.dark, 0.65)}
        strokeWidth={stroke * 0.85}
      />
      {t.back === "channel" && (
        Array.from({ length: Math.max(3, seats * 2) }).map((_, i, arr) => {
          const x = -w / 2 + u * 0.12 + ((w - u * 0.24) * i) / (arr.length - 1);
          return <Line key={i} points={[x, -h / 2 + u * 0.07, x, -h / 2 + backH - u * 0.01]} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.75} />;
        })
      )}
      {t.back === "tufted" && (
        <>
          {[-0.24, 0, 0.24].map((ratio) => (
            <Circle key={ratio} x={w * ratio} y={-h / 2 + backH * 0.52} radius={Math.max(1.2, u * 0.024)} fill={p.dark} opacity={0.6} />
          ))}
          <Line points={[-w * 0.32, -h / 2 + backH * 0.52, w * 0.32, -h / 2 + backH * 0.52]} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.65} dash={[u * 0.06, u * 0.045]} />
        </>
      )}

      {/* Arms expressed by type */}
      {t.arms === "rolled" ? (
        [-1, 1].map((side) => (
          <Group key={side}>
            <Ellipse
              x={side * (w / 2 - armW * 0.5)}
              y={-h * 0.02}
              radiusX={armW * 0.62}
              radiusY={h * 0.4}
              fill={p.primary}
              stroke={OUTLINE}
              strokeWidth={stroke}
            />
            <Ellipse
              x={side * (w / 2 - armW * 0.5)}
              y={-h * 0.02}
              radiusX={armW * 0.34}
              radiusY={h * 0.27}
              fill="none"
              stroke={fade(p.dark, 0.5)}
              strokeWidth={stroke * 0.7}
            />
          </Group>
        ))
      ) : t.arms === "pipe" ? (
        [-1, 1].map((side) => (
          <Line
            key={side}
            points={[
              side * (w / 2 - u * 0.035), -h / 2 + u * 0.12,
              side * (w / 2 - u * 0.035), h / 2 - u * 0.08,
            ]}
            stroke={frameColor}
            strokeWidth={stroke * 2}
            lineCap="round"
          />
        ))
      ) : t.arms === "curved" || t.arms === "slip" ? (
        [-1, 1].map((side) => (
          <Line
            key={side}
            points={[
              side * (w / 2 - u * 0.04), -h / 2 + u * 0.14,
              side * (w / 2 - armW * 0.42), -h / 2 + h * 0.35,
              side * (w / 2 - armW * 0.42), h / 2 - u * 0.16,
              side * (w / 2 - u * 0.08), h / 2 - u * 0.09,
            ]}
            tension={0.35}
            stroke={fade(p.dark, 0.75)}
            strokeWidth={stroke * 0.9}
            fill={t.arms === "slip" ? fade(p.secondary, 0.45) : undefined}
            closed={t.arms === "slip"}
          />
        ))
      ) : (
        [-1, 1].map((side) => (
          <Rect
            key={side}
            x={side < 0 ? -w / 2 + u * 0.025 : w / 2 - armW - u * 0.025}
            y={-h / 2 + backH * 0.65}
            width={armW - u * 0.025}
            height={h - backH * 0.65 - u * 0.045}
            cornerRadius={u * 0.05}
            fill={p.primary}
            stroke={fade(p.dark, 0.65)}
            strokeWidth={stroke * 0.85}
          />
        ))
      )}

      {/* Seat cushions */}
      {Array.from({ length: seats }, (_, i) => (
        <Rect
          key={i}
          x={seatX + i * (cushionW + gap)}
          y={seatTop}
          width={cushionW}
          height={seatH}
          cornerRadius={u * 0.075}
          fill={p.secondary}
          stroke={fade(p.dark, 0.55)}
          strokeWidth={stroke * 0.85}
        />
      ))}
      <Line points={[seatX, seatTop + seatH * 0.82, seatX + seatW, seatTop + seatH * 0.82]} stroke={fade(p.dark, 0.24)} strokeWidth={stroke * 0.65} />

      {/* Loose scatter cushions */}
      {(t.cushions ?? 0) > 0 &&
        (t.cushions >= 3 ? [-1, 0, 1] : [-1, 1]).map((side) => (
          <Rect
            key={side}
            x={side < 0 ? -w / 2 + armW + u * 0.02 : side > 0 ? w / 2 - armW - u * 0.25 : -u * 0.11}
            y={seatTop + seatH * 0.12}
            width={u * 0.23}
            height={u * 0.22}
            cornerRadius={u * 0.055}
            fill={side === 0 ? p.dark : p.dark}
            opacity={side === 0 ? 0.68 : 0.78}
            rotation={side * 9}
            stroke={fade(OUTLINE, 0.45)}
            strokeWidth={stroke * 0.6}
          />
        ))}
      {t.base === "skirt" && (
        <Line points={[-w / 2 + u * 0.05, h / 2 - u * 0.075, w / 2 - u * 0.05, h / 2 - u * 0.075]} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.8} dash={[u * 0.05, u * 0.03]} />
      )}
    </Group>
  );
}

export function ExpandedArmchair2D({ w, h, u, p, stroke, shadow, t }) {
  const rounded = t.shape === "round";
  const armW = t.arms === "none" ? 0 : t.arms === "metal" ? u * 0.06 : u * 0.15;
  const legColor = t.legs === "frame" || t.legs === "pedestal" ? "#3c3935" : p.dark;
  const wing = t.back === "wing";
  const shell = t.back === "shell" || t.back === "barrel";

  return (
    <Group>
      {t.legs === "pedestal" ? (
        <>
          <Circle y={h * 0.04} radius={Math.min(w, h) * 0.28} fill="none" stroke={legColor} strokeWidth={stroke * 1.5} />
          <Circle y={h * 0.04} radius={Math.min(w, h) * 0.08} fill={legColor} />
        </>
      ) : t.legs === "sled" ? (
        [-1, 1].map((side) => (
          <Rect key={side} x={side * w * 0.34 - u * 0.025} y={-h * 0.4} width={u * 0.05} height={h * 0.8} cornerRadius={u * 0.025} fill="none" stroke={legColor} strokeWidth={stroke * 1.3} />
        ))
      ) : t.legs !== "hidden" ? (
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => (
          <Line
            key={`${sx}:${sy}`}
            points={[
              sx * (w * 0.39), sy * (h * 0.38),
              sx * (w * 0.45 + (t.legs === "splayed" ? sx * u * 0.04 : 0)), sy * (h * 0.45 + (t.legs === "splayed" ? sy * u * 0.04 : 0)),
            ]}
            stroke={legColor}
            strokeWidth={t.legs === "turned" ? stroke * 2 : stroke * 1.35}
            lineCap="round"
          />
        ))
      ) : null}

      {rounded ? (
        <>
          <Ellipse radiusX={w / 2} radiusY={h / 2} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          {shell && (
            <Line
              points={[
                -w * 0.42, -h * 0.06, -w * 0.34, -h * 0.42, 0, -h * 0.5,
                w * 0.34, -h * 0.42, w * 0.42, -h * 0.06,
              ]}
              tension={0.45}
              stroke={fade(p.dark, 0.75)}
              strokeWidth={stroke * 0.9}
              fill={fade(p.secondary, 0.42)}
              closed
            />
          )}
          <Ellipse y={h * 0.08} radiusX={w * 0.32} radiusY={h * 0.31} fill={p.secondary} stroke={fade(p.dark, 0.6)} strokeWidth={stroke * 0.9} />
          {t.back === "channel" && [-0.18, 0, 0.18].map((ratio) => (
            <Line key={ratio} points={[w * ratio, -h * 0.4, w * ratio, -h * 0.12]} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.7} />
          ))}
          {t.back === "shell" && (
            <Line points={[-w * 0.28, -h * 0.2, 0, -h * 0.33, w * 0.28, -h * 0.2]} tension={0.5} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.7} />
          )}
        </>
      ) : (
        <>
          <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.15} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          {t.back === "sleigh" ? (
            <Line points={[-w * 0.43, -h * 0.38, 0, -h * 0.5, w * 0.43, -h * 0.38]} tension={0.5} stroke={fade(p.dark, 0.7)} strokeWidth={stroke * 1.05} />
          ) : (
            <Rect x={-w * 0.36} y={-h / 2 + u * 0.06} width={w * 0.72} height={h * 0.25} cornerRadius={u * 0.085} fill={p.secondary} stroke={fade(p.dark, 0.65)} strokeWidth={stroke * 0.85} />
          )}
          {t.back === "channel" && [-0.2, 0, 0.2].map((ratio) => (
            <Line key={ratio} points={[w * ratio, -h / 2 + u * 0.075, w * ratio, -h / 2 + h * 0.28]} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.75} />
          ))}
          {wing && [-1, 1].map((side) => (
            <Line
              key={side}
              points={[
                side * w * 0.36, -h * 0.08,
                side * w * 0.31, -h * 0.44,
                side * w * 0.47, -h * 0.34,
                side * w * 0.46, -h * 0.02,
              ]}
              closed
              fill={p.primary}
              stroke={fade(p.dark, 0.7)}
              strokeWidth={stroke * 0.8}
            />
          ))}
          {t.back === "slat" ? (
            [0.24, 0.32, 0.4].map((ratio) => (
              <Line key={ratio} points={[-w * 0.32, -h * ratio, w * 0.32, -h * ratio]} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.7} />
            ))
          ) : null}
          {t.back === "sling" && (
            <Line points={[-w * 0.28, -h * 0.38, 0, -h * 0.21, w * 0.28, -h * 0.38]} tension={0.45} stroke={fade(p.dark, 0.65)} strokeWidth={stroke * 0.8} fill={fade(p.secondary, 0.4)} closed />
          )}
          {armW > 0 ? (
            t.arms === "rolled" ? (
              [-1, 1].map((side) => (
                <Ellipse key={side} x={side * (w / 2 - armW / 2)} y={0} radiusX={armW * 0.58} radiusY={h * 0.34} fill={p.primary} stroke={fade(p.dark, 0.65)} strokeWidth={stroke * 0.85} />
              ))
            ) : t.arms === "wrap" ? (
              [-1, 1].map((side) => (
                <Line
                  key={side}
                  points={[side * w * 0.18, -h * 0.36, side * w * 0.41, -h * 0.24, side * w * 0.41, h * 0.26, side * w * 0.29, h * 0.38]}
                  tension={0.4}
                  stroke={fade(p.dark, 0.7)}
                  strokeWidth={stroke * 0.85}
                  fill={fade(p.primary, 0.85)}
                  closed
                />
              ))
            ) : (
              [-1, 1].map((side) => (
                <Rect
                  key={side}
                  x={side < 0 ? -w / 2 + u * 0.03 : w / 2 - armW - u * 0.03}
                  y={-h * 0.23}
                  width={armW}
                  height={h * 0.58}
                  cornerRadius={u * 0.06}
                  fill={p.primary}
                  stroke={fade(p.dark, 0.65)}
                  strokeWidth={stroke * 0.8}
                />
              ))
            )
          ) : null}
          <Rect x={-w * 0.29} y={-h * 0.14} width={w * 0.58} height={h * 0.5} cornerRadius={u * 0.085} fill={p.secondary} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.9} />
          {t.cushion && (
            <Rect x={-w * 0.12} y={-h * 0.04} width={w * 0.24} height={h * 0.24} cornerRadius={u * 0.055} fill={p.dark} opacity={0.72} rotation={-7} stroke={fade(OUTLINE, 0.4)} strokeWidth={stroke * 0.55} />
          )}
        </>
      )}
    </Group>
  );
}

// ---------------------------------------------------------------------------
// Tables and living storage
// ---------------------------------------------------------------------------
export function ExpandedCoffeeTable2D({ w, h, u, p, stroke, shadow, t }) {
  const round = t.shape === "round";
  const nest = t.shape === "nest";
  const glass = t.top === "glass";
  const marble = t.top === "marble";
  const topFill = glass ? fade(p.secondary, 0.55) : marble ? PAPER : p.primary;
  const baseColor = t.base === "hairpin" || t.base === "casters" ? "#3f3b36" : p.dark;

  const top = (key, x, y, width, height, radius) =>
    round ? (
      <Ellipse key={key} x={x} y={y} radiusX={width / 2} radiusY={height / 2} fill={topFill} stroke={OUTLINE} strokeWidth={stroke} {...(key === "main" ? shadow : {})} />
    ) : (
      <Rect key={key} x={x - width / 2} y={y - height / 2} width={width} height={height} cornerRadius={radius} fill={topFill} stroke={OUTLINE} strokeWidth={stroke} {...(key === "main" ? shadow : {})} />
    );

  return (
    <Group>
      {/* Underframe expressed from the top view */}
      {t.base === "trestle" && (
        <>
          <Rect x={-w * 0.36} y={-h / 2 + u * 0.03} width={w * 0.16} height={h - u * 0.06} cornerRadius={u * 0.04} fill={baseColor} opacity={0.82} />
          <Rect x={w * 0.2} y={-h / 2 + u * 0.03} width={w * 0.16} height={h - u * 0.06} cornerRadius={u * 0.04} fill={baseColor} opacity={0.82} />
        </>
      )}
      {t.base === "plinth" && (
        <Rect x={-w * 0.39} y={-h * 0.32} width={w * 0.78} height={h * 0.64} cornerRadius={u * 0.06} fill={baseColor} opacity={0.7} />
      )}
      {t.base === "pedestal" && <Circle radius={Math.min(w, h) * 0.24} fill={baseColor} opacity={0.78} />}
      {t.base === "tulip" && (
        <>
          <Ellipse radiusX={w * 0.22} radiusY={h * 0.22} fill={baseColor} opacity={0.72} />
          <Ellipse radiusX={w * 0.11} radiusY={h * 0.11} fill={p.primary} opacity={0.5} />
        </>
      )}
      {t.base === "hairpin" && [-1, 1].map((sx) => [-1, 1].map((sy) => (
        <Line key={`${sx}:${sy}`} points={[sx * w * 0.24, sy * h * 0.18, sx * w * 0.42, sy * h * 0.44]} stroke={baseColor} strokeWidth={stroke * 1.15} lineCap="round" />
      )))}
      {t.base === "casters" && [-1, 1].map((sx) => [-1, 1].map((sy) => (
        <Group key={`${sx}:${sy}`} x={sx * (w / 2 - u * 0.08)} y={sy * (h / 2 - u * 0.08)}>
          <Circle radius={u * 0.065} fill="#2f2c29" stroke={fade(PAPER, 0.6)} strokeWidth={stroke * 0.5} />
          <Line points={[-u * 0.07, 0, u * 0.07, 0]} stroke="#6d6861" strokeWidth={stroke * 0.7} />
        </Group>
      )))}
      {t.base === "frame" && (
        <Rect x={-w * 0.43} y={-h * 0.38} width={w * 0.86} height={h * 0.76} cornerRadius={u * 0.04} fill="none" stroke={baseColor} strokeWidth={stroke * 1.05} />
      )}

      {nest ? (
        <>
          {top("main", -w * 0.1, -h * 0.08, w * 0.68, h * 0.66, u * 0.12)}
          {top("second", w * 0.17, h * 0.13, w * 0.56, h * 0.56, u * 0.12)}
          <Ellipse x={w * 0.17} y={h * 0.13} radiusX={w * 0.18} radiusY={h * 0.18} fill="none" stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.7} />
        </>
      ) : (
        top("main", 0, 0, w, h, round ? 0 : Math.min(u * 0.12, h * 0.2))
      )}

      {t.shelf && (
        <Rect x={-w * 0.32} y={h * 0.12} width={w * 0.64} height={h * 0.2} cornerRadius={u * 0.03} fill="none" stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.7} dash={[u * 0.06, u * 0.045]} />
      )}

      {/* Surface detailing */}
      {marble && (
        <>
          <Line points={[-w * 0.3, -h * 0.14, -w * 0.14, -h * 0.02, -w * 0.22, h * 0.1, -w * 0.04, h * 0.2]} tension={0.35} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.7} />
          <Line points={[w * 0.04, -h * 0.22, w * 0.15, -h * 0.08, w * 0.28, -h * 0.12]} tension={0.35} stroke={fade(p.dark, 0.28)} strokeWidth={stroke * 0.6} />
        </>
      )}
      {glass && (
        <>
          <Line points={[-w * 0.28, -h * 0.16, w * 0.08, -h * 0.28]} stroke="rgba(255,255,255,0.75)" strokeWidth={stroke * 1.15} lineCap="round" />
          <Line points={[-w * 0.2, h * 0.18, w * 0.2, h * 0.04]} stroke="rgba(255,255,255,0.5)" strokeWidth={stroke * 0.8} lineCap="round" />
          <Rect x={-w * 0.36} y={-h * 0.4} width={w * 0.72} height={h * 0.8} cornerRadius={u * 0.05} fill="none" stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.65} />
        </>
      )}
      {t.top === "reclaimed" && [0.2, 0.4, 0.6, 0.8].map((ratio) => (
        <Line key={ratio} points={[-w * 0.42, -h / 2 + h * ratio, w * 0.42, -h / 2 + h * ratio]} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.65} />
      ))}
      {t.top === "plank" && [-0.22, 0, 0.22].map((ratio) => (
        <Line key={ratio} points={[w * ratio, -h * 0.42, w * ratio, h * 0.42]} stroke={fade(p.dark, 0.25)} strokeWidth={stroke * 0.6} />
      ))}

      {/* Styled tray, book and small vase */}
      {!nest && (
        <>
          <Rect x={w * 0.04} y={-h * 0.18} width={w * 0.26} height={h * 0.3} cornerRadius={u * 0.03} fill={PAPER} opacity={0.88} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.65} rotation={-6} />
          <Rect x={w * 0.08} y={-h * 0.11} width={w * 0.2} height={h * 0.05} fill={p.dark} opacity={0.55} rotation={-6} />
          <Circle x={-w * 0.24} y={h * 0.1} radius={u * 0.095} fill={p.secondary} stroke={fade(p.dark, 0.6)} strokeWidth={stroke * 0.6} />
          <Circle x={-w * 0.24} y={h * 0.1} radius={u * 0.04} fill={p.dark} opacity={0.45} />
        </>
      )}
    </Group>
  );
}

export function ExpandedMediaUnit2D({ w, h, u, p, stroke, shadow, t }) {
  const doors = Math.max(0, Number(t.doors) || 0);
  const slat = Boolean(t.slats);
  const wall = t.legs === "wall";
  const isTv = t.openShelf && h >= 0.39 && w >= 2.2;
  const legColor = t.legs === "frame" ? "#3d3934" : p.dark;

  return (
    <Group>
      {wall && (
        <>
          <Rect x={-w * 0.46} y={-h * 0.34} width={w * 0.92} height={h * 0.3} cornerRadius={u * 0.03} fill={p.dark} opacity={0.24} />
          <Line points={[-w * 0.32, -h * 0.19, w * 0.32, -h * 0.19]} stroke={fade(PAPER, 0.45)} strokeWidth={stroke * 0.6} />
        </>
      )}
      {t.legs === "splayed" && [-1, 1].map((sx) => (
        <Line key={sx} points={[sx * (w / 2 - u * 0.1), h * 0.34, sx * (w / 2 - u * 0.02), h * 0.5]} stroke={legColor} strokeWidth={stroke * 1.35} lineCap="round" />
      ))}
      {t.legs === "frame" && (
        <Rect x={-w / 2 + u * 0.03} y={-h * 0.46} width={w - u * 0.06} height={h * 0.92} cornerRadius={u * 0.025} fill="none" stroke={legColor} strokeWidth={stroke * 1.1} />
      )}
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={t.legs === "plinth" ? u * 0.035 : u * 0.075} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w / 2 + u * 0.045} y={-h / 2 + u * 0.04} width={w - u * 0.09} height={h - u * 0.08} cornerRadius={u * 0.04} fill={fade(p.secondary, 0.26)} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.65} />

      {slat && Array.from({ length: Math.max(8, Math.round(w / (u * 0.09))) }).map((_, i, arr) => {
        const x = -w / 2 + u * 0.085 + ((w - u * 0.17) * i) / (arr.length - 1);
        return <Line key={i} points={[x, -h / 2 + u * 0.065, x, h / 2 - u * 0.065]} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.62} />;
      })}

      {/* Open AV niche */}
      {t.openShelf && (
        <Rect
          x={0}
          y={-h * 0.19}
          width={w * 0.3}
          height={h * 0.38}
          cornerRadius={u * 0.025}
          fill="#2f2c29"
          stroke={fade(p.dark, 0.7)}
          strokeWidth={stroke * 0.7}
        />
      )}
      {t.openShelf && (
        <>
          <Rect x={-w * 0.12} y={-h * 0.1} width={w * 0.24} height={h * 0.045} cornerRadius={u * 0.012} fill={PAPER} opacity={0.24} />
          <Circle x={w * 0.11} y={0} radius={u * 0.018} fill={p.secondary} opacity={0.8} />
        </>
      )}

      {/* Doors with pulls and optional glass fronts */}
      {doors > 0 && Array.from({ length: doors }, (_, i) => {
        const left = -w / 2 + u * 0.075 + (i * w * 0.34) / doors;
        const width = (w * 0.34) / doors;
        return (
          <Group key={i}>
            <Rect x={left} y={-h / 2 + u * 0.085} width={Math.max(u * 0.08, width - u * 0.025)} height={h - u * 0.17} cornerRadius={u * 0.025} fill={p.secondary} opacity={0.42} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.65} />
            <Circle x={left + (width - u * 0.025) * (i % 2 === 0 ? 0.82 : 0.18)} y={0} radius={Math.max(1.2, u * 0.025)} fill={t.legs === "frame" ? "#d7d2c9" : "#b2925d"} stroke={fade(OUTLINE, 0.45)} strokeWidth={stroke * 0.4} />
          </Group>
        );
      })}
      {doors > 0 && Array.from({ length: doors }, (_, i) => {
        const left = w / 2 - u * 0.075 - ((doors - i) * w * 0.34) / doors;
        const width = (w * 0.34) / doors;
        return (
          <Group key={`r${i}`}>
            <Rect x={left} y={-h / 2 + u * 0.085} width={Math.max(u * 0.08, width - u * 0.025)} height={h - u * 0.17} cornerRadius={u * 0.025} fill={p.secondary} opacity={0.42} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.65} />
            <Circle x={left + (width - u * 0.025) * (i % 2 === 0 ? 0.18 : 0.82)} y={0} radius={Math.max(1.2, u * 0.025)} fill={t.legs === "frame" ? "#d7d2c9" : "#b2925d"} stroke={fade(OUTLINE, 0.45)} strokeWidth={stroke * 0.4} />
          </Group>
        );
      })}

      {/* Media device / speaker */}
      {!isTv && (
        <>
          <Rect x={-w * 0.2} y={-h * 0.34} width={w * 0.2} height={h * 0.08} cornerRadius={u * 0.02} fill="#2d2a27" />
          <Circle x={w * 0.24} y={h * 0.2} radius={u * 0.055} fill={p.dark} opacity={0.75} />
        </>
      )}
    </Group>
  );
}

export function ExpandedShelving2D({ w, h, u, p, stroke, shadow, t }) {
  const shelves = Math.max(1, Number(t.shelves) || 3);
  const style = t.style;
  const doorCount = Number(t.doors) || 0;
  const ladder = style === "ladder";
  const arch = style === "arch";
  const round = style === "corner" && Math.abs(w - h) < u * 0.2;
  const division = style === "sliding" ? 2 : 1;

  return (
    <Group>
      {ladder && [-1, 1].map((side) => (
        <Line key={side} points={[side * w * 0.27, -h / 2, side * w * 0.42, h / 2]} stroke={p.dark} strokeWidth={stroke * 1.4} />
      ))}
      {round ? (
        <Ellipse radiusX={w / 2} radiusY={h / 2} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      ) : (
        <Rect
          x={-w / 2}
          y={-h / 2}
          width={w}
          height={h}
          cornerRadius={arch ? Math.min(w, h) * 0.35 : style === "floating" ? u * 0.035 : u * 0.06}
          fill={p.primary}
          stroke={OUTLINE}
          strokeWidth={stroke}
          {...shadow}
        />
      )}
      <Rect x={-w / 2 + u * 0.055} y={-h / 2 + u * 0.055} width={w - u * 0.11} height={h - u * 0.11} cornerRadius={arch ? Math.min(w, h) * 0.28 : u * 0.03} fill={t.back ? p.secondary : fade(PAPER, 0.4)} opacity={t.back ? 0.45 : 0.7} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.7} />

      {/* Shelves run across the depth or length according to orientation */}
      {shelves > 1 && Array.from({ length: shelves - 1 }).map((_, i, arr) => {
        const vertical = h >= w;
        const ratio = (i + 1) / arr.length;
        return vertical ? (
          <Line key={i} points={[-w / 2 + u * 0.07, -h / 2 + h * ratio, w / 2 - u * 0.07, -h / 2 + h * ratio]} stroke={fade(p.dark, 0.62)} strokeWidth={stroke * 0.8} />
        ) : (
          <Line key={i} points={[-w / 2 + w * ratio, -h / 2 + u * 0.07, -w / 2 + w * ratio, h / 2 - u * 0.07]} stroke={fade(p.dark, 0.62)} strokeWidth={stroke * 0.8} />
        );
      })}
      {style === "cube" && (
        <>
          <Line points={[0, -h / 2 + u * 0.06, 0, h / 2 - u * 0.06]} stroke={fade(p.dark, 0.66)} strokeWidth={stroke * 0.8} />
          {[-1, 1].map((side) => (
            <Rect key={side} x={side * w * 0.25 - w * 0.18} y={-h * 0.18} width={w * 0.36} height={h * 0.36} cornerRadius={u * 0.025} fill={fade(p.dark, 0.14)} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.55} />
          ))}
        </>
      )}
      {arch && (
        <Line points={[-w * 0.32, -h * 0.1, -w * 0.26, -h * 0.3, 0, -h * 0.38, w * 0.26, -h * 0.3, w * 0.32, -h * 0.1]} tension={0.5} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.7} />
      )}
      {style === "glass" && [-1, 1].map((side) => (
        <Line key={side} points={[side * w * 0.18, -h * 0.38, side * w * 0.24, -h * 0.14]} stroke="rgba(255,255,255,0.65)" strokeWidth={stroke * 1.05} lineCap="round" />
      ))}
      {style === "corner" && !round && (
        <Line points={[w / 2 - u * 0.18, h / 2 - u * 0.05, w / 2 - u * 0.05, h / 2 - u * 0.18]} stroke={fade(p.dark, 0.6)} strokeWidth={stroke * 0.8} />
      )}
      {style === "locker" && <Line points={[0, -h / 2 + u * 0.06, 0, h / 2 - u * 0.06]} stroke={fade(p.dark, 0.7)} strokeWidth={stroke * 1.05} />}
      {style === "divider" && <Line points={[-w / 2 + u * 0.04, 0, w / 2 - u * 0.04, 0]} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.7} dash={[u * 0.06, u * 0.04]} />}

      {/* Door fronts for glass or sliding cabinets */}
      {doorCount > 0 && Array.from({ length: doorCount }, (_, i) => {
        const panelW = (w - u * 0.12) / doorCount;
        const x = -w / 2 + u * 0.06 + i * panelW;
        return (
          <Group key={`door-${i}`}>
            <Rect x={x + u * 0.012} y={-h / 2 + u * 0.06} width={panelW - u * 0.024} height={h - u * 0.12} cornerRadius={u * 0.02} fill={style === "glass" ? fade(PAPER, 0.36) : fade(p.secondary, 0.4)} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.65} />
            <Circle x={x + panelW * (i % 2 ? 0.18 : 0.82)} y={h * 0.04} radius={Math.max(1.2, u * 0.022)} fill={p.dark} />
          </Group>
        );
      })}

      {/* Books and objects on open shelves */}
      {doorCount === 0 && Array.from({ length: Math.min(4, shelves + 1) }, (_, i) => {
        const bw = u * 0.075;
        return (
          <Rect
            key={i}
            x={-w * 0.27 + i * u * 0.085}
            y={h / 2 - u * 0.24 - (i % 2) * u * 0.03}
            width={bw}
            height={u * 0.2}
            cornerRadius={u * 0.012}
            fill={BOOK_COLORS[i % BOOK_COLORS.length]}
            opacity={0.86}
            rotation={i % 2 ? 5 : 0}
          />
        );
      })}
      {division > 1 && <Line points={[0, -h / 2 + u * 0.06, 0, h / 2 - u * 0.06]} stroke={fade(p.dark, 0.48)} strokeWidth={stroke * 0.7} dash={[u * 0.08, u * 0.04]} />}
    </Group>
  );
}

export function ExpandedSideTable2D({ w, h, u, p, stroke, shadow, t }) {
  const round = t.shape === "round";
  const cShape = t.shape === "c";
  return (
    <Group>
      {t.base === "cantilever" && (
        <>
          <Rect x={-w * 0.46} y={-h * 0.44} width={w * 0.22} height={h * 0.88} cornerRadius={u * 0.04} fill={p.dark} opacity={0.5} />
          <Line points={[w * 0.08, h * 0.42, w * 0.44, h * 0.42]} stroke={p.dark} strokeWidth={stroke * 1.6} />
        </>
      )}
      {t.base === "drum" && <Ellipse radiusX={w * 0.4} radiusY={h * 0.4} fill={p.dark} opacity={0.65} />}
      {round ? (
        <Ellipse radiusX={w / 2} radiusY={h / 2} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      ) : (
        <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={cShape ? u * 0.16 : u * 0.09} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      )}
      {round ? (
        <>
          <Ellipse radiusX={w * 0.37} radiusY={h * 0.37} fill={p.secondary} opacity={0.5} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.75} />
          {t.base === "drum" && [0.5, 0.27, 0.12].map((ratio) => (
            <Ellipse key={ratio} radiusX={w * ratio} radiusY={h * ratio} fill="none" stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.6} />
          ))}
        </>
      ) : (
        <>
          <Rect x={-w / 2 + u * 0.065} y={-h / 2 + u * 0.065} width={w - u * 0.13} height={h - u * 0.13} cornerRadius={u * 0.045} fill={p.secondary} opacity={0.45} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.7} />
          {cShape && (
            <Line points={[w * 0.43, -h * 0.25, w * 0.2, -h * 0.25, w * 0.2, h * 0.25, w * 0.43, h * 0.25]} stroke={fade(PAPER, 0.85)} strokeWidth={stroke * 1.6} />
          )}
          {t.base === "cantilever" && (
            <Rect x={w * 0.16} y={-h * 0.42} width={w * 0.2} height={h * 0.84} cornerRadius={u * 0.03} fill="none" stroke={fade(p.dark, 0.6)} strokeWidth={stroke * 0.7} />
          )}
        </>
      )}
      <Circle x={-w * 0.18} y={-h * 0.16} radius={u * 0.105} fill={PAPER} opacity={0.86} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.55} />
      <Circle x={-w * 0.18} y={-h * 0.16} radius={u * 0.045} fill={p.dark} opacity={0.5} />
      {t.tier > 1 && <Circle x={w * 0.22} y={h * 0.14} radius={u * 0.09} fill="none" stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.6} />}
    </Group>
  );
}

// ---------------------------------------------------------------------------
// Bedroom
// ---------------------------------------------------------------------------
export function ExpandedBed2D({ w, h, u, p, stroke, shadow, t }) {
  const single = t.mattress === "single" || w <= 1.05;
  const pillows = Math.max(1, Number(t.pillows) || (single ? 1 : 2));
  const head = t.headboard;
  const canopy = Boolean(t.canopy);
  const storage = Boolean(t.storage);
  const frame = t.frame;

  return (
    <Group>
      {/* Bed frame and legs / drawers */}
      {frame === "platform" && <Rect x={-w / 2 - u * 0.03} y={-h / 2 - u * 0.02} width={w + u * 0.06} height={h + u * 0.04} cornerRadius={u * 0.05} fill={p.dark} opacity={0.42} />}
      {frame === "post" && [-1, 1].map((sx) => [-1, 1].map((sy) => (
        <Circle key={`${sx}:${sy}`} x={sx * (w / 2 - u * 0.02)} y={sy * (h / 2 - u * 0.02)} radius={u * 0.08} fill={p.dark} stroke={OUTLINE} strokeWidth={stroke * 0.8} />
      )))}
      {frame === "sleigh" && [-1, 1].map((side) => (
        <Line key={side} points={[side * w * 0.42, -h * 0.45, side * w * 0.49, -h * 0.2, side * w * 0.47, h * 0.4, side * w * 0.4, h * 0.49]} tension={0.4} stroke={p.dark} strokeWidth={stroke * 1.5} lineCap="round" />
      ))}
      {frame === "bunk" && (
        <>
          <Rect x={-w * 0.4} y={-h * 0.38} width={w * 0.8} height={h * 0.76} cornerRadius={u * 0.08} fill="none" stroke={fade(p.dark, 0.65)} strokeWidth={stroke * 1.1} />
          <Line points={[-w * 0.34, -h * 0.1, w * 0.34, -h * 0.1]} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.7} />
        </>
      )}

      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.085} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />

      {/* Headboard variants */}
      {head === "slat" ? (
        <Rect x={-w / 2} y={-h / 2} width={w} height={h * 0.23} cornerRadius={u * 0.07} fill={p.secondary} stroke={fade(p.dark, 0.65)} strokeWidth={stroke * 0.85} />
      ) : (
        <Rect x={-w / 2} y={-h / 2} width={w} height={head === "low" ? h * 0.12 : head === "sleigh" ? h * 0.2 : h * 0.2} cornerRadius={head === "sleigh" ? u * 0.06 : u * 0.05} fill={p.dark} opacity={0.8} stroke={OUTLINE} strokeWidth={stroke * 0.75} />
      )}
      {head === "slat" && [0.14, 0.3, 0.46, 0.62, 0.78, 0.9].map((ratio) => (
        <Line key={ratio} points={[w * (ratio - 0.5), -h / 2 + u * 0.055, w * (ratio - 0.5), -h / 2 + h * 0.2]} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.55} />
      ))}
      {head === "channel" && [-0.3, -0.15, 0, 0.15, 0.3].map((ratio) => (
        <Line key={ratio} points={[w * ratio, -h / 2 + u * 0.045, w * ratio, -h / 2 + h * 0.18]} stroke={fade(PAPER, 0.35)} strokeWidth={stroke * 0.65} />
      ))}
      {head === "sleigh" && (
        <Line points={[-w * 0.43, -h * 0.42, 0, -h * 0.47, w * 0.43, -h * 0.42]} tension={0.5} stroke={fade(PAPER, 0.35)} strokeWidth={stroke * 0.75} />
      )}

      {/* Mattress and duvet */}
      <Rect x={-w / 2 + u * 0.055} y={-h / 2 + h * 0.14} width={w - u * 0.11} height={h * 0.79} cornerRadius={u * 0.075} fill={PAPER} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.85} />
      <Rect x={-w / 2 + u * 0.04} y={-h / 2 + h * 0.36} width={w - u * 0.08} height={h * 0.53} cornerRadius={u * 0.065} fill={p.secondary} opacity={0.62} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.75} />
      <Line points={[-w / 2 + u * 0.06, -h / 2 + h * 0.42, w / 2 - u * 0.06, -h / 2 + h * 0.42]} stroke={fade(p.dark, 0.42)} strokeWidth={stroke * 0.7} />
      <Line points={[-w * 0.28, -h / 2 + h * 0.5, -w * 0.18, -h / 2 + h * 0.66]} tension={0.4} stroke={fade(PAPER, 0.55)} strokeWidth={stroke * 0.65} />
      <Rect x={-w / 2 + u * 0.06} y={h / 2 - h * 0.14} width={w - u * 0.12} height={h * 0.09} cornerRadius={u * 0.03} fill={p.dark} opacity={0.62} />

      {/* Pillows */}
      {Array.from({ length: pillows }, (_, i) => {
        const pw = (w - u * 0.17 - (pillows - 1) * u * 0.04) / pillows;
        return (
          <Rect
            key={i}
            x={-w / 2 + u * 0.085 + i * (pw + u * 0.04)}
            y={-h / 2 + h * 0.165}
            width={pw}
            height={h * 0.145}
            cornerRadius={u * 0.055}
            fill={PAPER}
            stroke={fade(p.dark, 0.45)}
            strokeWidth={stroke * 0.75}
          />
        );
      })}
      {!single && <Rect x={-w * 0.14} y={-h / 2 + h * 0.23} width={w * 0.28} height={h * 0.085} cornerRadius={u * 0.035} fill={p.primary} opacity={0.82} rotation={-4} />}

      {/* Storage drawers and canopy posts */}
      {storage && (
        <Group>
          <Rect x={-w / 2 - u * 0.055} y={h * 0.1} width={u * 0.055} height={h * 0.24} cornerRadius={u * 0.015} fill={p.dark} />
          <Rect x={w / 2} y={h * 0.1} width={u * 0.055} height={h * 0.24} cornerRadius={u * 0.015} fill={p.dark} />
          <Circle x={-w / 2 - u * 0.026} y={h * 0.22} radius={u * 0.016} fill={PAPER} opacity={0.75} />
          <Circle x={w / 2 + u * 0.026} y={h * 0.22} radius={u * 0.016} fill={PAPER} opacity={0.75} />
        </Group>
      )}
      {canopy && [-1, 1].map((sx) => [-1, 1].map((sy) => (
        <Circle key={`${sx}:${sy}`} x={sx * (w / 2 - u * 0.01)} y={sy * (h / 2 - u * 0.01)} radius={u * 0.065} fill={p.secondary} opacity={0.85} stroke={OUTLINE} strokeWidth={stroke * 0.8} />
      )))}
      {frame === "daybed" && (
        <>
          <Rect x={-w / 2 - u * 0.05} y={-h / 2 + u * 0.08} width={u * 0.05} height={h - u * 0.16} cornerRadius={u * 0.025} fill={p.dark} />
          <Rect x={w / 2} y={-h / 2 + u * 0.08} width={u * 0.05} height={h - u * 0.16} cornerRadius={u * 0.025} fill={p.dark} />
        </>
      )}
    </Group>
  );
}

export function ExpandedWardrobe2D({ w, h, u, p, stroke, shadow, t }) {
  const doors = Math.max(0, Number(t.doors) || 0);
  const style = t.style;
  const open = Boolean(t.open);
  const mirror = Boolean(t.mirror);
  const hinged = style === "hinged" || style === "armoire" || style === "locker";

  return (
    <Group>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={style === "corner" ? u * 0.3 : u * 0.045} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w / 2 + u * 0.045} y={-h / 2 + u * 0.045} width={w - u * 0.09} height={h - u * 0.09} cornerRadius={u * 0.025} fill={p.secondary} opacity={0.32} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.65} />
      {open ? (
        <>
          <Line points={[-w * 0.28, 0, w * 0.28, 0]} stroke="#b9a28c" strokeWidth={stroke * 1.1} />
          {[-0.22, -0.08, 0.08, 0.2].map((ratio) => (
            <Group key={ratio}>
              <Line points={[w * ratio, 0, w * ratio, h * 0.24]} stroke={fade(p.dark, 0.65)} strokeWidth={stroke * 0.65} />
              <Line points={[w * ratio - u * 0.09, h * 0.12, w * ratio, h * 0.24, w * ratio + u * 0.09, h * 0.12]} closed tension={0.25} stroke="#8a6b50" strokeWidth={stroke * 0.85} fill={fade(p.primary, 0.55)} />
            </Group>
          ))}
          <Rect x={w * 0.22} y={-h * 0.36} width={w * 0.24} height={h * 0.26} cornerRadius={u * 0.03} fill={p.primary} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.65} />
        </>
      ) : (
        Array.from({ length: Math.max(1, doors) }, (_, i) => {
          const panelW = (w - u * 0.1) / Math.max(1, doors);
          const x = -w / 2 + u * 0.05 + i * panelW;
          const isMirror = mirror && i === Math.floor(Math.max(1, doors) / 2);
          const isGlass = style === "locker" || isMirror;
          return (
            <Group key={i}>
              <Rect x={x + u * 0.012} y={-h / 2 + u * 0.055} width={Math.max(u * 0.08, panelW - u * 0.024)} height={h - u * 0.11} cornerRadius={u * 0.02} fill={isMirror ? "#c7d2d2" : fade(p.secondary, isGlass ? 0.55 : 0.38)} stroke={fade(p.dark, 0.58)} strokeWidth={stroke * 0.7} />
              {isMirror && <Line points={[x + panelW * 0.25, -h * 0.32, x + panelW * 0.5, -h * 0.12]} stroke="rgba(255,255,255,0.7)" strokeWidth={stroke * 0.85} lineCap="round" />}
              {!isMirror && style === "sliding" && <Line points={[x + panelW / 2, -h / 2 + u * 0.08, x + panelW / 2, h / 2 - u * 0.08]} stroke={fade(p.dark, 0.3)} strokeWidth={stroke * 0.6} />}
              {hinged && (
                <Circle x={x + panelW * (i % 2 === 0 ? 0.82 : 0.18)} y={0} radius={Math.max(1.3, u * 0.027)} fill="#b2925d" stroke={fade(OUTLINE, 0.45)} strokeWidth={stroke * 0.4} />
              )}
              {style === "sliding" && <Rect x={x + panelW * 0.16} y={-h * 0.09} width={panelW * 0.16} height={h * 0.18} cornerRadius={u * 0.01} fill={p.dark} opacity={0.45} />}
            </Group>
          );
        })
      )}
      {style === "corner" && (
        <>
          <Line points={[w / 2 - u * 0.3, h / 2 - u * 0.04, w / 2 - u * 0.04, h / 2 - u * 0.3]} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.8} />
          <Line points={[w / 2 - u * 0.3, -h / 2 + u * 0.04, w / 2 - u * 0.04, -h / 2 + u * 0.3]} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.8} />
        </>
      )}
      {style === "armoire" && (
        <Line points={[-w / 2 + u * 0.09, -h / 2 + u * 0.09, w / 2 - u * 0.09, -h / 2 + u * 0.09]} stroke="#b2925d" strokeWidth={stroke * 0.8} />
      )}
      {style === "locker" && [0.33, 0.66].map((ratio) => (
        <Line key={ratio} points={[-w / 2 + w * ratio, -h * 0.43, -w / 2 + w * ratio, h * 0.43]} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.6} />
      ))}
    </Group>
  );
}

export function ExpandedNightstand2D({ w, h, u, p, stroke, shadow, t }) {
  const round = t.style === "round";
  const floating = t.style === "float";
  const drawers = Math.max(1, Number(t.drawers) || 1);
  const legColor = p.dark;
  return (
    <Group>
      {!floating && t.style !== "glam" && [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => (
        <Circle key={`${sx}:${sy}`} x={sx * w * 0.36} y={sy * h * 0.36} radius={u * 0.055} fill={legColor} stroke={fade(PAPER, 0.6)} strokeWidth={stroke * 0.5} />
      ))}
      {t.style === "glam" && [-1, 1].map((side) => (
        <Line key={side} points={[side * w * 0.42, -h * 0.4, side * w * 0.42, h * 0.4]} stroke="#b2925d" strokeWidth={stroke * 1.4} lineCap="round" />
      ))}
      {round ? (
        <Ellipse radiusX={w / 2} radiusY={h / 2} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      ) : (
        <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.1} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      )}
      <Rect x={-w * 0.36} y={-h * 0.34} width={w * 0.72} height={h * 0.68} cornerRadius={u * 0.075} fill={p.secondary} opacity={0.46} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.7} />
      {Array.from({ length: drawers }, (_, i) => {
        const dh = (h * 0.64) / drawers;
        return (
          <Group key={i}>
            <Line points={[-w * 0.3, -h * 0.3 + (i + 1) * dh, w * 0.3, -h * 0.3 + (i + 1) * dh]} stroke={fade(p.dark, 0.48)} strokeWidth={stroke * 0.65} />
            <Circle x={0} y={-h * 0.32 + (i + 0.5) * dh} radius={Math.max(1.4, u * 0.04)} fill="#b2925d" stroke={fade(OUTLINE, 0.5)} strokeWidth={stroke * 0.45} />
          </Group>
        );
      })}
      {t.shelf && (
        <Rect x={-w * 0.34} y={h * 0.28} width={w * 0.68} height={h * 0.105} cornerRadius={u * 0.025} fill="none" stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.65} />
      )}
      {t.style === "glam" && (
        <Line points={[-w * 0.36, -h * 0.32, w * 0.36, -h * 0.32]} stroke="#b2925d" strokeWidth={stroke * 0.9} />
      )}
      {floating && (
        <Rect x={-w * 0.44} y={h * 0.44} width={w * 0.88} height={u * 0.05} fill={fade(p.dark, 0.35)} />
      )}
      <Circle x={w * 0.15} y={-h * 0.08} radius={u * 0.1} fill={PAPER} opacity={0.85} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.55} />
      <Line points={[w * 0.15, -h * 0.02, w * 0.15, -h * 0.14]} stroke={p.dark} strokeWidth={stroke * 0.6} />
    </Group>
  );
}

export function ExpandedDresser2D({ w, h, u, p, stroke, shadow, t }) {
  const rows = Math.max(1, Number(t.rows) || 2);
  const cols = Math.max(1, Number(t.cols) || 3);
  const mirror = Boolean(t.mirror);
  const style = t.style;
  const bodyH = mirror ? h * 0.72 : h;
  const bodyY = mirror ? h * 0.14 : 0;
  return (
    <Group>
      {mirror && (
        <>
          <Rect x={-w * 0.36} y={-h / 2} width={w * 0.72} height={h * 0.22} cornerRadius={u * 0.04} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          <Rect x={-w * 0.3} y={-h / 2 + u * 0.045} width={w * 0.6} height={h * 0.22 - u * 0.09} cornerRadius={u * 0.025} fill="#c7d2d2" stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.7} />
          <Line points={[-w * 0.15, -h / 2 + u * 0.085, w * 0.02, -h / 2 + h * 0.18]} stroke="rgba(255,255,255,0.72)" strokeWidth={stroke * 0.85} lineCap="round" />
        </>
      )}
      {style === "legs" && [[-1, 1]].flatMap(([sx]) => [-1, 1].map((sy) => (
        <Circle key={`${sx}:${sy}`} x={sx * w * 0.43} y={bodyY + sy * (bodyH * 0.4)} radius={u * 0.045} fill={p.dark} />
      )))}
      {style === "locker" && [-1, 1].map((side) => (
        <Rect key={side} x={side * w * 0.47 - u * 0.025} y={bodyY - bodyH / 2 + u * 0.03} width={u * 0.05} height={bodyH - u * 0.06} fill={p.dark} opacity={0.65} />
      ))}
      <Rect x={-w / 2} y={bodyY - bodyH / 2} width={w} height={bodyH} cornerRadius={u * 0.055} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w / 2 + u * 0.045} y={bodyY - bodyH / 2 + u * 0.045} width={w - u * 0.09} height={bodyH - u * 0.09} cornerRadius={u * 0.03} fill={fade(p.secondary, 0.32)} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.6} />
      {Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => {
          const cellW = (w - u * 0.13) / cols;
          const cellH = (bodyH - u * 0.13) / rows;
          const x = -w / 2 + u * 0.065 + c * cellW;
          const y = bodyY - bodyH / 2 + u * 0.065 + r * cellH;
          const handle = style === "locker" ? "#cfcac0" : "#b2925d";
          return (
            <Group key={`${r}:${c}`}>
              <Rect x={x + u * 0.012} y={y + u * 0.012} width={cellW - u * 0.024} height={cellH - u * 0.024} cornerRadius={u * 0.018} fill={fade(p.secondary, 0.35)} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.55} />
              <Circle x={x + cellW * (c % 2 === 0 ? 0.78 : 0.22)} y={y + cellH / 2} radius={Math.max(1.1, u * 0.028)} fill={handle} stroke={fade(OUTLINE, 0.4)} strokeWidth={stroke * 0.4} />
            </Group>
          );
        }),
      )}
      {style === "vanity" && <Rect x={-w * 0.2} y={h * 0.34} width={w * 0.4} height={h * 0.1} cornerRadius={u * 0.02} fill={fade(p.dark, 0.35)} />}
      {style === "locker" && <Circle x={0} y={bodyY} radius={u * 0.055} fill="none" stroke="#cfcac0" strokeWidth={stroke * 0.9} />}
    </Group>
  );
}

// ---------------------------------------------------------------------------
// Dining
// ---------------------------------------------------------------------------
export function ExpandedDiningTable2D({ w, h, u, p, stroke, shadow, t }) {
  const shape = t.shape;
  const round = shape === "round" || shape === "oval";
  const glass = t.top === "glass";
  const marble = t.top === "marble";
  const metal = t.top === "metal";
  const topFill = glass ? fade(p.secondary, 0.5) : marble ? PAPER : metal ? "#5d5a56" : p.primary;
  const rx = w / 2;
  const ry = h / 2;

  const topShape = (
    round ? (
      <Ellipse radiusX={rx} radiusY={ry} fill={topFill} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
    ) : (
      <Rect x={-rx} y={-ry} width={w} height={h} cornerRadius={u * 0.08} fill={topFill} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
    )
  );

  return (
    <Group>
      {/* Base structure */}
      {t.base === "trestle" && (
        <>
          <Rect x={-w * 0.34} y={-ry + u * 0.04} width={u * 0.09} height={h - u * 0.08} cornerRadius={u * 0.025} fill={p.dark} opacity={0.8} />
          <Rect x={w * 0.34 - u * 0.09} y={-ry + u * 0.04} width={u * 0.09} height={h - u * 0.08} cornerRadius={u * 0.025} fill={p.dark} opacity={0.8} />
          <Rect x={-u * 0.045} y={-ry + u * 0.04} width={u * 0.09} height={h - u * 0.08} fill={p.dark} opacity={0.8} />
        </>
      )}
      {t.base === "pedestal" && (
        <>
          <Ellipse radiusX={Math.min(w, h) * 0.23} radiusY={Math.min(w, h) * 0.23} fill={p.dark} opacity={0.78} />
          <Line points={[-w * 0.2, 0, w * 0.2, 0]} stroke={fade(p.dark, 0.7)} strokeWidth={stroke * 1.2} />
        </>
      )}
      {t.base === "tulip" && (
        <>
          <Ellipse radiusX={Math.min(w, h) * 0.28} radiusY={Math.min(w, h) * 0.28} fill="#4a4641" opacity={0.82} />
          <Ellipse radiusX={Math.min(w, h) * 0.14} radiusY={Math.min(w, h) * 0.14} fill="#7d7871" opacity={0.45} />
        </>
      )}
      {t.base === "cast-iron" && (
        <>
          <Circle radius={Math.min(w, h) * 0.09} fill="#2f2c29" />
          {[0, 60, 120].map((deg) => (
            <Line key={deg} points={[0, 0, Math.cos((deg * Math.PI) / 180) * w * 0.43, Math.sin((deg * Math.PI) / 180) * h * 0.43]} stroke="#34312d" strokeWidth={stroke * 1.5} lineCap="round" />
          ))}
          <Circle radius={Math.min(w, h) * 0.045} fill="#8b8680" />
        </>
      )}
      {t.base === "frame" && (
        <Rect x={-w * 0.41} y={-h * 0.37} width={w * 0.82} height={h * 0.74} cornerRadius={u * 0.03} fill="none" stroke="#393632" strokeWidth={stroke * 1.15} />
      )}
      {t.base === "legs" && [-1, 1].map((sx) => [-1, 1].map((sy) => (
        <Circle key={`${sx}:${sy}`} x={sx * (w / 2 - u * 0.12)} y={sy * (h / 2 - u * 0.12)} radius={u * 0.065} fill={p.dark} />
      )))}
      {t.base === "bistro" && [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => (
        <Circle key={`${sx}:${sy}`} x={sx * w * 0.3} y={sy * h * 0.3} radius={u * 0.055} fill="#34312d" />
      ))}

      {topShape}

      {/* Top surface detailing */}
      {round && (
        <Ellipse radiusX={rx * 0.86} radiusY={ry * 0.86} fill="none" stroke={fade(p.dark, glass ? 0.35 : 0.32)} strokeWidth={stroke * 0.65} />
      )}
      {!round && (
        <Rect x={-rx + u * 0.07} y={-ry + u * 0.07} width={w - u * 0.14} height={h - u * 0.14} cornerRadius={u * 0.045} fill="none" stroke={fade(p.dark, glass ? 0.35 : 0.32)} strokeWidth={stroke * 0.65} />
      )}
      {marble && (
        <>
          <Line points={[-w * 0.31, -h * 0.18, -w * 0.12, -h * 0.04, -w * 0.2, h * 0.12, w * 0.02, h * 0.25]} tension={0.35} stroke={fade(p.dark, 0.32)} strokeWidth={stroke * 0.65} />
          <Line points={[w * 0.08, -h * 0.27, w * 0.2, -h * 0.12, w * 0.36, -h * 0.17]} tension={0.35} stroke={fade(p.dark, 0.25)} strokeWidth={stroke * 0.55} />
        </>
      )}
      {glass && (
        <>
          <Line points={[-w * 0.27, -h * 0.2, w * 0.05, -h * 0.33]} stroke="rgba(255,255,255,0.75)" strokeWidth={stroke * 1.15} lineCap="round" />
          <Line points={[-w * 0.18, h * 0.23, w * 0.22, h * 0.07]} stroke="rgba(255,255,255,0.48)" strokeWidth={stroke * 0.8} lineCap="round" />
        </>
      )}
      {t.top === "reclaimed" && [0.2, 0.4, 0.6, 0.8].map((ratio) => (
        <Line key={ratio} points={[-w * 0.42, -ry + h * ratio, w * 0.42, -ry + h * ratio]} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.6} />
      ))}
      {shape === "oval" && <Line points={[-w * 0.3, -h * 0.08, w * 0.3, -h * 0.08]} stroke={fade(p.dark, 0.22)} strokeWidth={stroke * 0.55} />}

      {/* Extension leaf */}
      {t.extend && (
        <>
          <Line points={[0, -ry + u * 0.04, 0, ry - u * 0.04]} stroke={fade(p.dark, 0.6)} strokeWidth={stroke * 0.7} dash={[u * 0.07, u * 0.04]} />
          <Rect x={-u * 0.11} y={-u * 0.045} width={u * 0.22} height={u * 0.09} cornerRadius={u * 0.02} fill={p.dark} opacity={0.5} />
        </>
      )}

      {/* Place settings hint */}
      {!metal && Array.from({ length: Math.min(6, Math.max(2, Math.round(w / 0.55))) }).map((_, i, arr) => {
        const ratio = arr.length === 1 ? 0 : i / (arr.length - 1) - 0.5;
        const x = ratio * w * 0.58;
        const y = (i % 2 === 0 ? -1 : 1) * h * 0.27;
        if (Math.abs(x) > w * 0.34 && h < w * 0.75) return null;
        return (
          <Group key={i}>
            <Circle x={x} y={y} radius={u * 0.118} fill="none" stroke={fade(p.dark, 0.42)} strokeWidth={stroke * 0.65} />
            <Circle x={x} y={y} radius={u * 0.07} fill="none" stroke={fade(p.dark, 0.3)} strokeWidth={stroke * 0.5} />
            <Line points={[x - u * 0.035, y - h * 0.36, x, y - h * 0.43, x + u * 0.035, y - h * 0.36]} stroke={fade(p.dark, 0.42)} strokeWidth={stroke * 0.55} />
          </Group>
        );
      })}
    </Group>
  );
}

export function ExpandedDiningChair2D({ w, h, u, p, stroke, shadow, t }) {
  const back = t.back;
  const arm = Boolean(t.arm);
  const legColor = t.legs === "metal" || t.legs === "cantilever" ? "#35322e" : t.legs === "turned" ? p.dark : p.dark;
  const seatFill = t.seat === "wood" ? p.primary : t.seat === "metal" ? "#55514c" : p.secondary;
  const seatRound = back === "shield" || back === "wishbone" || back === "cane";

  return (
    <Group>
      {/* Legs */}
      {t.legs === "cantilever" ? (
        <>
          <Line points={[-w * 0.36, h * 0.38, w * 0.36, h * 0.38, w * 0.36, -h * 0.25, w * 0.2, -h * 0.38]} stroke={legColor} strokeWidth={stroke * 1.5} lineCap="round" />
          <Line points={[-w * 0.36, h * 0.38, -w * 0.36, h * 0.12]} stroke={legColor} strokeWidth={stroke * 1.5} lineCap="round" />
        </>
      ) : [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => (
        <Line
          key={`${sx}:${sy}`}
          points={[
            sx * w * 0.34, sy * h * 0.32,
            sx * w * (t.legs === "splayed" ? 0.46 : 0.38), sy * h * (t.legs === "splayed" ? 0.47 : 0.43),
          ]}
          stroke={legColor}
          strokeWidth={t.legs === "turned" ? stroke * 1.8 : stroke * 1.3}
          lineCap="round"
        />
      ))}

      {/* Backrest variants */}
      {back === "wishbone" && (
        <>
          <Line points={[-w * 0.36, -h * 0.16, -w * 0.24, -h * 0.44, 0, -h * 0.48, w * 0.24, -h * 0.44, w * 0.36, -h * 0.16]} tension={0.48} stroke={p.primary} strokeWidth={stroke * 1.9} lineCap="round" />
          <Line points={[-w * 0.2, -h * 0.3, 0, -h * 0.22, w * 0.2, -h * 0.3]} tension={0.4} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 1.05} />
        </>
      )}
      {back === "shield" && (
        <Line points={[-w * 0.35, -h * 0.13, -w * 0.26, -h * 0.43, 0, -h * 0.5, w * 0.26, -h * 0.43, w * 0.35, -h * 0.13]} closed tension={0.35} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke * 0.85} />
      )}
      {back === "slat" && (
        <>
          <Rect x={-w * 0.37} y={-h * 0.44} width={w * 0.74} height={h * 0.13} cornerRadius={u * 0.03} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke * 0.8} />
          {[-0.2, 0, 0.2].map((ratio) => (
            <Line key={ratio} points={[w * ratio, -h * 0.3, w * ratio, -h * 0.12]} stroke={fade(p.dark, 0.72)} strokeWidth={stroke * 0.85} />
          ))}
        </>
      )}
      {back === "shell" && (
        <Line points={[-w * 0.36, -h * 0.16, -w * 0.33, -h * 0.44, 0, -h * 0.47, w * 0.33, -h * 0.44, w * 0.36, -h * 0.16]} closed fill={p.primary} stroke={OUTLINE} strokeWidth={stroke * 0.85} tension={0.3} />
      )}
      {back === "ladder" && (
        <>
          {[-0.42, -0.3, -0.18].map((ratio) => (
            <Line key={ratio} points={[-w * 0.34, h * ratio, w * 0.34, h * ratio]} stroke={p.primary} strokeWidth={stroke * 1.7} lineCap="round" />
          ))}
          {[-1, 1].map((side) => <Line key={side} points={[side * w * 0.34, -h * 0.45, side * w * 0.34, -h * 0.1]} stroke={p.primary} strokeWidth={stroke * 1.3} />)}
        </>
      )}
      {back === "channel" && (
        <>
          <Rect x={-w * 0.38} y={-h * 0.45} width={w * 0.76} height={h * 0.25} cornerRadius={u * 0.075} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke * 0.85} />
          {[-0.2, 0, 0.2].map((ratio) => <Line key={ratio} points={[w * ratio, -h * 0.43, w * ratio, -h * 0.22]} stroke={fade(PAPER, 0.3)} strokeWidth={stroke * 0.6} />)}
        </>
      )}
      {back === "cane" && (
        <>
          <Rect x={-w * 0.36} y={-h * 0.43} width={w * 0.72} height={h * 0.22} cornerRadius={u * 0.075} fill={p.secondary} opacity={0.55} stroke={p.primary} strokeWidth={stroke * 1.4} />
          <Line points={[-w * 0.18, -h * 0.36, w * 0.18, -h * 0.25]} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.6} />
          <Line points={[-w * 0.18, -h * 0.25, w * 0.18, -h * 0.36]} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.6} />
        </>
      )}

      {/* Seat */}
      {seatRound ? (
        <Ellipse y={h * 0.12} radiusX={w * 0.37} radiusY={h * 0.3} fill={seatFill} stroke={OUTLINE} strokeWidth={stroke * 0.85} {...(back === "wishbone" ? shadow : {})} />
      ) : (
        <Rect x={-w * 0.37} y={-h * 0.02} width={w * 0.74} height={h * 0.42} cornerRadius={u * 0.08} fill={seatFill} stroke={OUTLINE} strokeWidth={stroke * 0.85} {...shadow} />
      )}
      {t.cushion && <Line points={[-w * 0.26, h * 0.26, w * 0.26, h * 0.26]} stroke={fade(p.dark, 0.48)} strokeWidth={stroke * 0.65} dash={[u * 0.055, u * 0.035]} />}

      {/* Arms */}
      {arm && [-1, 1].map((side) => (
        <Group key={side}>
          <Line points={[side * w * 0.39, -h * 0.22, side * w * 0.46, -h * 0.1, side * w * 0.43, h * 0.16]} tension={0.35} stroke={p.primary} strokeWidth={stroke * 1.7} lineCap="round" />
          <Circle x={side * w * 0.41} y={-h * 0.22} radius={u * 0.045} fill={p.primary} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.6} />
        </Group>
      ))}
    </Group>
  );
}

export function ExpandedBench2D({ w, h, u, p, stroke, shadow, t }) {
  const style = t.style;
  const storage = Boolean(t.storage);
  const curvedBack = Boolean(t.back);
  const legColor = t.legs === "frame" ? "#3d3934" : p.dark;
  return (
    <Group>
      {t.legs !== "hidden" && (
        <>
          {[-1, 1].map((side) => (
            <Line key={side} points={[side * w * 0.4, -h * 0.32, side * w * (t.legs === "splayed" ? 0.46 : 0.42), h * 0.42]} stroke={legColor} strokeWidth={stroke * 1.5} lineCap="round" />
          ))}
          {t.legs === "frame" && (
            <Rect x={-w * 0.44} y={-h * 0.34} width={w * 0.88} height={h * 0.68} cornerRadius={u * 0.03} fill="none" stroke={legColor} strokeWidth={stroke * 1.2} />
          )}
        </>
      )}
      {curvedBack && (
        <Line points={[-w * 0.44, -h * 0.12, -w * 0.34, -h * 0.4, 0, -h * 0.48, w * 0.34, -h * 0.4, w * 0.44, -h * 0.12]} tension={0.48} stroke={p.primary} strokeWidth={stroke * 2.2} lineCap="round" />
      )}
      <Rect x={-w / 2} y={-h / 2 + (curvedBack ? u * 0.1 : 0)} width={w} height={h - (curvedBack ? u * 0.1 : 0)} cornerRadius={style === "storage" ? u * 0.08 : u * 0.14} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      {style === "upholstered" ? (
        <>
          <Rect x={-w / 2 + u * 0.08} y={-h / 2 + u * 0.1} width={w - u * 0.16} height={h - u * 0.24} cornerRadius={u * 0.1} fill={p.secondary} opacity={0.55} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.7} />
          {[-0.28, -0.1, 0.1, 0.28].map((ratio) => (
            <Circle key={ratio} x={w * ratio} y={h * 0.02} radius={Math.max(1.2, u * 0.032)} fill={p.dark} opacity={0.55} />
          ))}
          <Line points={[-w * 0.42, h * 0.02, w * 0.42, h * 0.02]} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.6} dash={[u * 0.06, u * 0.04]} />
        </>
      ) : style === "storage" ? (
        <>
          <Line points={[0, -h * 0.34, 0, h * 0.32]} stroke={fade(p.dark, 0.65)} strokeWidth={stroke * 0.9} />
          <Rect x={-w * 0.2} y={-h * 0.06} width={w * 0.4} height={h * 0.14} cornerRadius={u * 0.03} fill={p.dark} opacity={0.55} />
          <Circle x={0} y={h * 0.015} radius={u * 0.035} fill="#b2925d" />
        </>
      ) : style === "trestle" ? (
        <>
          <Rect x={-w * 0.36} y={-h * 0.37} width={u * 0.09} height={h * 0.74} cornerRadius={u * 0.025} fill={p.dark} opacity={0.72} />
          <Rect x={w * 0.36 - u * 0.09} y={-h * 0.37} width={u * 0.09} height={h * 0.74} cornerRadius={u * 0.025} fill={p.dark} opacity={0.72} />
          {[0.22, 0.4, 0.6, 0.8].map((ratio) => (
            <Line key={ratio} points={[-w * 0.4, -h / 2 + h * ratio, w * 0.4, -h / 2 + h * ratio]} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.55} />
          ))}
        </>
      ) : (
        <>
          <Line points={[-w * 0.42, -h * 0.1, -w * 0.3, -h * 0.3, w * 0.3, -h * 0.3, w * 0.42, -h * 0.1]} tension={0.45} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.75} />
          <Circle x={-w * 0.26} y={h * 0.1} radius={u * 0.085} fill={p.dark} opacity={0.66} rotation={-12} />
        </>
      )}
      {storage && !["storage", "trestle"].includes(style) && (
        <Rect x={-w * 0.38} y={h * 0.25} width={w * 0.76} height={h * 0.09} cornerRadius={u * 0.025} fill="none" stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.65} />
      )}
    </Group>
  );
}

export function ExpandedStool2D({ w, h, u, p, stroke, shadow, t }) {
  const round = t.seat === "round";
  const back = t.back;
  const base = t.base;
  const frameColor = base === "pedestal" ? "#393632" : p.dark;
  return (
    <Group>
      {base === "pedestal" ? (
        <>
          <Circle radius={Math.min(w, h) * 0.42} fill="none" stroke={frameColor} strokeWidth={stroke * 1.2} />
          <Line points={[-w * 0.3, h * 0.26, w * 0.3, h * 0.26]} stroke={frameColor} strokeWidth={stroke * 1.5} />
          <Line points={[-w * 0.26, h * 0.18, w * 0.26, h * 0.18]} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.65} />
        </>
      ) : (
        [-1, 1].map((sx) => [-1, 1].map((sy) => (
          <Line
            key={`${sx}:${sy}`}
            points={[sx * w * 0.28, sy * h * 0.26, sx * w * (base === "splayed" ? 0.48 : 0.42), sy * h * (base === "splayed" ? 0.47 : 0.42)]}
            stroke={frameColor}
            strokeWidth={stroke * 1.3}
            lineCap="round"
          />
        )))
      )}
      {base === "frame" && (
        <>
          <Rect x={-w * 0.4} y={-h * 0.36} width={w * 0.8} height={h * 0.72} cornerRadius={u * 0.05} fill="none" stroke={frameColor} strokeWidth={stroke * 1.2} />
          {t.footrest && <Line points={[-w * 0.34, h * 0.22, w * 0.34, h * 0.22]} stroke={frameColor} strokeWidth={stroke * 1.1} />}
        </>
      )}
      {t.footrest && base === "pedestal" && (
        <Ellipse y={h * 0.26} radiusX={w * 0.34} radiusY={h * 0.09} fill="none" stroke="#b2925d" strokeWidth={stroke * 0.9} />
      )}
      {back === "wrap" && (
        <Line points={[-w * 0.46, 0, -w * 0.36, -h * 0.38, 0, -h * 0.48, w * 0.36, -h * 0.38, w * 0.46, 0]} tension={0.45} stroke={p.primary} strokeWidth={stroke * 2.4} lineCap="round" />
      )}
      {back === "low" && (
        <Line points={[-w * 0.34, -h * 0.24, 0, -h * 0.44, w * 0.34, -h * 0.24]} tension={0.45} stroke={p.primary} strokeWidth={stroke * 1.8} lineCap="round" />
      )}
      {round ? (
        <Ellipse radiusX={w * 0.44} radiusY={h * 0.42} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      ) : (
        <Rect x={-w * 0.43} y={-h * 0.42} width={w * 0.86} height={h * 0.84} cornerRadius={u * 0.11} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      )}
      {round ? (
        <>
          <Ellipse radiusX={w * 0.31} radiusY={h * 0.3} fill={p.secondary} opacity={0.55} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.65} />
          <Circle radius={u * 0.055} fill={p.dark} opacity={0.55} />
        </>
      ) : (
        <Rect x={-w * 0.31} y={-h * 0.3} width={w * 0.62} height={h * 0.6} cornerRadius={u * 0.07} fill={p.secondary} opacity={0.48} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.65} />
      )}
    </Group>
  );
}
