import { Circle, Ellipse, Group, Line, Rect } from "react-konva";
import { BOOK_COLORS, OUTLINE, PAPER, fade } from "./expandedShapeUtils";

// ---------------------------------------------------------------------------
// Kitchen
// ---------------------------------------------------------------------------
export function ExpandedKitchenRun2D({ w, h, u, p, stroke, shadow, t }) {
  const layout = t.layout;
  const door = t.door;
  const isCorner = layout === "corner";
  const wallCabinet = layout === "wall";
  const tall = layout === "tall";
  const bodyInset = u * 0.035;

  return (
    <Group>
      {isCorner ? (
        <>
          <Rect x={-w / 2} y={-h / 2} width={w * 0.56} height={h} cornerRadius={u * 0.04} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          <Rect x={-w / 2} y={h / 2 - h * 0.44} width={w} height={h * 0.44} cornerRadius={u * 0.04} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          <Rect x={-w / 2 + u * 0.05} y={-h / 2 + u * 0.05} width={w * 0.46} height={h * 0.44} cornerRadius={u * 0.03} fill={fade(PAPER, 0.36)} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.65} />
          <Rect x={-w / 2 + u * 0.05} y={h / 2 - h * 0.34} width={w - u * 0.1} height={h * 0.29} cornerRadius={u * 0.03} fill={fade(p.secondary, 0.42)} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.65} />
          <Line points={[w * 0.06, -h * 0.36, w * 0.06, h * 0.32]} stroke={fade(p.dark, 0.6)} strokeWidth={stroke * 0.85} />
        </>
      ) : (
        <>
          <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.04} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          <Rect x={-w / 2 + bodyInset} y={-h / 2 + bodyInset} width={w - bodyInset * 2} height={h - bodyInset * 2} cornerRadius={u * 0.028} fill={wallCabinet ? fade(PAPER, 0.34) : p.secondary} opacity={wallCabinet ? 0.8 : 0.36} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.65} />
          {/* Worktop stone rim for base/tall units */}
          {!wallCabinet && (
            <Rect x={-w / 2 + u * 0.02} y={h / 2 - u * 0.085} width={w - u * 0.04} height={u * 0.045} cornerRadius={u * 0.012} fill={STONE_HEX} opacity={0.75} />
          )}
        </>
      )}

      {/* Door style detailing */}
      {door === "shaker" && Array.from({ length: 2 }, (_, i) => {
        const panelW = (w - (isCorner ? w * 0.44 : 0) - u * 0.13) / 2;
        const x = -w / 2 + u * 0.065 + i * (panelW + u * 0.02);
        return (
          <Group key={i}>
            <Rect x={x + u * 0.015} y={-h / 2 + u * 0.07} width={panelW - u * 0.03} height={h - u * 0.14} cornerRadius={u * 0.018} fill="none" stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.7} />
            <Rect x={x + u * 0.05} y={-h / 2 + u * 0.105} width={panelW - u * 0.1} height={h - u * 0.21} cornerRadius={u * 0.012} fill="none" stroke={fade(p.dark, 0.38)} strokeWidth={stroke * 0.55} />
            <Circle x={x + panelW * (i === 0 ? 0.82 : 0.18)} y={h * (wallCabinet ? 0.28 : 0.25)} radius={Math.max(1.2, u * 0.026)} fill="#b2925d" stroke={fade(OUTLINE, 0.4)} strokeWidth={stroke * 0.4} />
          </Group>
        );
      })}
      {door === "handleless" && (
        <>
          <Line points={[-w / 2 + u * 0.09, -h / 2 + u * 0.068, w / 2 - u * 0.09, -h / 2 + u * 0.068]} stroke={fade(p.dark, 0.7)} strokeWidth={stroke * 1.1} />
          <Line points={[0, -h / 2 + u * 0.085, 0, h / 2 - u * 0.14]} stroke={fade(p.dark, 0.42)} strokeWidth={stroke * 0.65} />
          <Rect x={-w * 0.3} y={h * 0.1} width={w * 0.6} height={h * 0.1} cornerRadius={u * 0.025} fill="none" stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.55} />
        </>
      )}
      {door === "slat" && Array.from({ length: Math.max(8, Math.round(w / (u * 0.09))) }).map((_, i, arr) => {
        const x = -w / 2 + u * 0.075 + ((w - u * 0.15) * i) / (arr.length - 1);
        return <Line key={i} points={[x, -h / 2 + u * 0.07, x, h / 2 - u * 0.11]} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.62} />;
      })}
      {door === "flat" && (
        <>
          <Line points={[0, -h / 2 + u * 0.075, 0, h / 2 - u * 0.095]} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.65} />
          <Rect x={-w * 0.36} y={-h * 0.34} width={w * 0.26} height={h * 0.68} cornerRadius={u * 0.02} fill="none" stroke={fade(p.dark, 0.3)} strokeWidth={stroke * 0.55} />
          <Rect x={w * 0.1} y={-h * 0.34} width={w * 0.26} height={h * 0.68} cornerRadius={u * 0.02} fill="none" stroke={fade(p.dark, 0.3)} strokeWidth={stroke * 0.55} />
        </>
      )}
      {door === "glass" && (
        <>
          <Rect x={-w * 0.32} y={-h * 0.38} width={w * 0.64} height={h * 0.52} cornerRadius={u * 0.025} fill="#292725" opacity={0.82} stroke={fade(p.dark, 0.7)} strokeWidth={stroke * 0.7} />
          <Line points={[-w * 0.18, -h * 0.1, w * 0.05, -h * 0.3]} stroke="rgba(255,255,255,0.35)" strokeWidth={stroke * 0.85} lineCap="round" />
          <Circle x={w * 0.2} y={-h * 0.28} radius={u * 0.035} fill="#d8d1c5" opacity={0.75} />
        </>
      )}
      {door === "open" && (
        <>
          {[-0.28, -0.06, 0.16].map((ratio, i) => (
            <Rect key={ratio} x={w * ratio} y={-h * 0.2 + (i % 2) * h * 0.1} width={w * 0.16} height={h * 0.36} cornerRadius={u * 0.025} fill={i === 1 ? p.secondary : p.dark} opacity={0.62} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.55} />
          ))}
        </>
      )}

      {/* Sink */}
      {t.sink && (
        <Group x={-w * 0.06} y={-h * 0.02}>
          <Rect x={-w * 0.23} y={-h * 0.28} width={w * 0.46} height={h * 0.5} cornerRadius={u * 0.06} fill="#cfd9d8" opacity={0.85} stroke={fade(p.dark, 0.6)} strokeWidth={stroke * 0.75} />
          <Rect x={-w * 0.19} y={-h * 0.22} width={w * 0.38} height={h * 0.38} cornerRadius={u * 0.045} fill="#e7eeed" stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.5} />
          <Circle x={0} y={h * 0.03} radius={u * 0.035} fill={fade(p.dark, 0.65)} />
          <Line points={[0, -h * 0.25, 0, -h * 0.42]} stroke="#8d9292" strokeWidth={stroke * 1.25} lineCap="round" />
          <Line points={[0, -h * 0.42, w * 0.1, -h * 0.42, w * 0.1, -h * 0.32]} tension={0.3} stroke="#8d9292" strokeWidth={stroke * 1.1} lineCap="round" />
        </Group>
      )}

      {/* Hob */}
      {t.hob && !t.sink && (
        <Group x={w * 0.05} y={-h * 0.04}>
          <Rect x={-w * 0.28} y={-h * 0.28} width={w * 0.56} height={h * 0.5} cornerRadius={u * 0.035} fill="#292725" opacity={0.86} stroke={fade(p.dark, 0.6)} strokeWidth={stroke * 0.65} />
          {[[-0.11, -0.08], [0.11, -0.08], [-0.11, 0.1], [0.11, 0.1]].map(([ox, oy], i) => (
            <Circle key={i} x={w * ox} y={h * oy} radius={u * 0.08} fill="none" stroke="#c7c2b8" strokeWidth={stroke * 0.8} opacity={0.75} />
          ))}
        </Group>
      )}
      {tall && <Line points={[-w * 0.32, h * 0.3, w * 0.32, h * 0.3]} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.7} />}
    </Group>
  );
}

const STONE_HEX = "#d6cfc2";

export function ExpandedKitchenIsland2D({ w, h, u, p, stroke, shadow, t }) {
  const top = t.top;
  const cart = t.style === "cart";
  const waterfall = t.style === "waterfall";
  const breakfast = t.style === "breakfast";
  const topFill = top === "metal" ? "#514e49" : top === "butcher" ? p.secondary : STONE_HEX;

  return (
    <Group>
      {cart && (
        <>
          {[-1, 1].map((sx) => [-1, 1].map((sy) => (
            <Circle key={`${sx}:${sy}`} x={sx * (w / 2 - u * 0.09)} y={sy * (h / 2 - u * 0.09)} radius={u * 0.07} fill="#2f2c29" stroke={fade(PAPER, 0.65)} strokeWidth={stroke * 0.55} />
          )))}
          <Line points={[w * 0.36, -h * 0.36, w * 0.46, -h * 0.44]} stroke="#35322e" strokeWidth={stroke * 1.5} lineCap="round" />
        </>
      )}
      {!cart && <Rect x={-w / 2 + u * 0.04} y={-h / 2 + u * 0.04} width={w - u * 0.08} height={h - u * 0.08} cornerRadius={u * 0.04} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />}
      <Rect
        x={-w / 2 + (breakfast ? 0 : u * 0.03)}
        y={-h / 2 + u * 0.03}
        width={w - (breakfast ? u * 0.03 : u * 0.06)}
        height={h - u * 0.06}
        cornerRadius={u * 0.045}
        fill={topFill}
        stroke={OUTLINE}
        strokeWidth={stroke}
        {...(cart ? shadow : {})}
      />
      {top === "butcher" && [0.24, 0.42, 0.6, 0.78].map((ratio) => (
        <Line key={ratio} points={[-w * 0.43, -h / 2 + h * ratio, w * 0.43, -h / 2 + h * ratio]} stroke={fade(p.dark, 0.38)} strokeWidth={stroke * 0.55} />
      ))}
      {top === "stone" && (
        <Line points={[-w * 0.32, -h * 0.12, -w * 0.12, h * 0.02, -w * 0.2, h * 0.17, w * 0.05, h * 0.25]} tension={0.35} stroke={fade(p.dark, 0.28)} strokeWidth={stroke * 0.6} />
      )}
      {waterfall && [-1, 1].map((side) => (
        <Rect key={side} x={side * (w / 2 - u * 0.065) - u * 0.035} y={-h / 2 + u * 0.03} width={u * 0.07} height={h - u * 0.06} fill={STONE_HEX} opacity={0.85} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.55} />
      ))}
      {breakfast && (
        <>
          <Rect x={-w / 2} y={h / 2 - u * 0.17} width={w} height={u * 0.17} cornerRadius={u * 0.035} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke * 0.85} />
          {[-0.28, 0, 0.28].map((ratio) => (
            <Circle key={ratio} x={w * ratio} y={h / 2 - u * 0.18} radius={u * 0.085} fill={p.dark} opacity={0.72} stroke={fade(PAPER, 0.5)} strokeWidth={stroke * 0.55} />
          ))}
        </>
      )}
      {cart && [0.28, 0.62].map((ratio) => (
        <Rect key={ratio} x={-w * 0.42} y={-h / 2 + h * ratio} width={w * 0.84} height={h * 0.045} cornerRadius={u * 0.015} fill={fade(PAPER, 0.45)} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.55} />
      ))}
      {t.sink && (
        <Group x={w * 0.14} y={-h * 0.04}>
          <Rect x={-w * 0.18} y={-h * 0.22} width={w * 0.36} height={h * 0.42} cornerRadius={u * 0.055} fill="#cfd9d8" stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.7} />
          <Rect x={-w * 0.14} y={-h * 0.17} width={w * 0.28} height={h * 0.32} cornerRadius={u * 0.04} fill="#e7eeed" />
          <Line points={[0, -h * 0.24, 0, -h * 0.38]} stroke="#8d9292" strokeWidth={stroke * 1.15} lineCap="round" />
        </Group>
      )}
      {t.seating && (
        <Ellipse x={-w * 0.24} y={h * 0.1} radiusX={w * 0.1} radiusY={h * 0.2} fill="none" stroke={fade(p.dark, 0.3)} strokeWidth={stroke * 0.55} dash={[u * 0.06, u * 0.04]} />
      )}
      <Rect x={-w * 0.3} y={-h * 0.27} width={w * 0.27} height={h * 0.22} cornerRadius={u * 0.025} fill={PAPER} opacity={0.84} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.5} rotation={-5} />
      <Circle x={-w * 0.16} y={h * 0.18} radius={u * 0.09} fill={p.dark} opacity={0.74} />
      <Line points={[w * 0.25, h * 0.15, w * 0.41, h * 0.29]} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 1.1} lineCap="round" />
    </Group>
  );
}

export function ExpandedAppliance2D({ w, h, u, p, stroke, shadow, t }) {
  const style = t.style;
  const round = style === "retro" || style === "wine";
  const dark = "#2f2c29";
  return (
    <Group>
      {style === "hood" && (
        <>
          <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.04} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          <Rect x={-w * 0.34} y={-h * 0.34} width={w * 0.68} height={h * 0.68} cornerRadius={u * 0.03} fill={fade(p.secondary, 0.42)} stroke={fade(p.dark, 0.58)} strokeWidth={stroke * 0.7} />
          <Line points={[-w * 0.29, -h * 0.16, w * 0.29, -h * 0.16]} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.75} />
          <Line points={[-w * 0.29, h * 0.16, w * 0.29, h * 0.16]} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.75} />
          <Circle x={-w * 0.29} y={0} radius={u * 0.045} fill="#d5cfc5" opacity={0.5} />
          <Circle x={w * 0.29} y={0} radius={u * 0.045} fill="#d5cfc5" opacity={0.5} />
        </>
      )}
      {style === "microwave" && (
        <>
          <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.07} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          <Rect x={-w * 0.41} y={-h * 0.36} width={w * 0.55} height={h * 0.72} cornerRadius={u * 0.05} fill="#2a2826" stroke={fade(p.dark, 0.6)} strokeWidth={stroke * 0.65} />
          <Line points={[-w * 0.3, -h * 0.15, -w * 0.05, -h * 0.28]} stroke="rgba(255,255,255,0.34)" strokeWidth={stroke * 0.8} lineCap="round" />
          <Rect x={w * 0.22} y={-h * 0.34} width={w * 0.15} height={h * 0.68} cornerRadius={u * 0.025} fill={fade(p.secondary, 0.45)} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.5} />
          <Circle x={w * 0.295} y={-h * 0.18} radius={u * 0.045} fill={p.dark} opacity={0.55} />
          <Circle x={w * 0.295} y={h * 0.02} radius={u * 0.03} fill={p.dark} opacity={0.4} />
        </>
      )}
      {style === "hood" || style === "microwave" ? null : round ? (
        <>
          <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.11} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          <Ellipse radiusX={w * 0.37} radiusY={h * 0.35} fill={p.secondary} opacity={0.46} stroke={fade(p.dark, 0.48)} strokeWidth={stroke * 0.65} />
          {style === "wine" ? (
            <>
              <Line points={[0, -h * 0.3, 0, h * 0.3]} stroke={fade(p.dark, 0.65)} strokeWidth={stroke * 0.75} />
              {[-0.22, -0.08, 0.08, 0.22].map((ratio) => (
                <Line key={ratio} points={[-w * 0.3, h * ratio, w * 0.3, h * ratio]} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.55} />
              ))}
              <Circle x={w * 0.26} y={-h * 0.26} radius={u * 0.035} fill={p.dark} opacity={0.55} />
            </>
          ) : (
            <>
              <Line points={[0, -h * 0.41, 0, h * 0.41]} stroke={fade(p.dark, 0.52)} strokeWidth={stroke * 0.75} />
              <Line points={[-w * 0.22, 0, w * 0.22, 0]} stroke={fade(p.dark, 0.38)} strokeWidth={stroke * 0.6} />
              <Circle x={-w * 0.15} y={-h * 0.25} radius={u * 0.035} fill={p.dark} opacity={0.55} />
              <Circle x={w * 0.15} y={-h * 0.25} radius={u * 0.035} fill={p.dark} opacity={0.55} />
            </>
          )}
        </>
      ) : style === "chest" ? (
        <>
          <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.06} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          <Rect x={-w * 0.43} y={-h * 0.34} width={w * 0.86} height={h * 0.68} cornerRadius={u * 0.045} fill={p.secondary} opacity={0.46} stroke={fade(p.dark, 0.48)} strokeWidth={stroke * 0.65} />
          <Line points={[-w * 0.43, 0, w * 0.43, 0]} stroke={fade(p.dark, 0.58)} strokeWidth={stroke * 0.75} />
          <Circle x={-w * 0.26} y={h * 0.28} radius={u * 0.045} fill="#2f2c29" />
          <Circle x={w * 0.26} y={h * 0.28} radius={u * 0.045} fill="#2f2c29" />
          <Rect x={-w * 0.1} y={-h * 0.05} width={w * 0.2} height={h * 0.07} cornerRadius={u * 0.02} fill={fade(PAPER, 0.6)} />
        </>
      ) : style === "wall-oven" ? (
        <>
          <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.055} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          <Rect x={-w * 0.38} y={-h * 0.1} width={w * 0.76} height={h * 0.54} cornerRadius={u * 0.045} fill="#282623" stroke={fade(p.dark, 0.62)} strokeWidth={stroke * 0.65} />
          <Line points={[-w * 0.24, h * 0.12, w * 0.08, h * 0.02]} stroke="rgba(255,255,255,0.3)" strokeWidth={stroke * 0.8} lineCap="round" />
          <Rect x={-w * 0.38} y={-h * 0.4} width={w * 0.76} height={h * 0.2} cornerRadius={u * 0.035} fill={fade(p.secondary, 0.4)} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.55} />
          {[-0.22, 0, 0.22].map((ratio) => (
            <Circle key={ratio} x={w * ratio} y={-h * 0.3} radius={u * 0.04} fill={p.dark} opacity={0.6} />
          ))}
          <Line points={[-w * 0.4, h * 0.36, w * 0.4, h * 0.36]} stroke="#b2925d" strokeWidth={stroke * 0.85} />
        </>
      ) : (
        <>
          <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.05} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          <Line points={[0, -h / 2 + u * 0.05, 0, h * 0.08]} stroke={fade(p.dark, 0.58)} strokeWidth={stroke * 0.85} />
          <Line points={[-w * 0.44, h * 0.08, w * 0.44, h * 0.08]} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.8} />
          <Rect x={-w * 0.4} y={h * 0.14} width={w * 0.8} height={h * 0.28} cornerRadius={u * 0.025} fill={p.secondary} opacity={0.36} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.55} />
          {[-1, 1].map((side) => (
            <Line key={side} points={[side * w * 0.19, -h * 0.33, side * w * 0.19, -h * 0.08]} stroke="#d7d2c9" strokeWidth={stroke * 1.3} lineCap="round" />
          ))}
          <Line points={[-w * 0.38, h * 0.31, w * 0.38, h * 0.31]} stroke="#b2925d" strokeWidth={stroke * 1.15} lineCap="round" />
          <Rect x={w * 0.09} y={-h * 0.34} width={w * 0.26} height={h * 0.2} cornerRadius={u * 0.02} fill="#242220" opacity={0.8} />
          <Circle x={w * 0.16} y={-h * 0.24} radius={u * 0.025} fill="#b9b4aa" opacity={0.65} />
          <Circle x={w * 0.28} y={-h * 0.24} radius={u * 0.025} fill="#b9b4aa" opacity={0.65} />
        </>
      )}
      {dark && null}
    </Group>
  );
}

// ---------------------------------------------------------------------------
// Bathroom
// ---------------------------------------------------------------------------
export function ExpandedBathFixture2D({ w, h, u, p, stroke, shadow, t }) {
  const fixture = t.fixture;
  const style = t.style;
  const ceramic = p.primary;
  const water = "#cfdedd";

  if (fixture === "tub") {
    const doubleEnd = style === "freestanding" || style === "clawfoot";
    const innerRx = doubleEnd ? w * 0.4 : w * 0.4;
    return (
      <Group>
        {style === "freestanding" ? (
          <Ellipse radiusX={w / 2} radiusY={h / 2} fill={ceramic} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
        ) : (
          <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={style === "clawfoot" ? u * 0.3 : u * 0.07} fill={ceramic} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
        )}
        {style === "clawfoot" && [-1, 1].map((side) => (
          <Circle key={side} x={side * w * 0.36} y={h * 0.26} radius={u * 0.055} fill="#b2925d" stroke={OUTLINE} strokeWidth={stroke * 0.6} />
        ))}
        {style === "corner" && (
          <Line points={[-w / 2, h / 2, w / 2, -h / 2]} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.6} />
        )}
        {style === "freestanding" ? (
          <Ellipse radiusX={w * 0.38} radiusY={h * 0.36} fill={water} opacity={0.78} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.85} />
        ) : (
          <Rect x={-w * 0.4} y={-h * 0.34} width={w * 0.8} height={h * 0.68} cornerRadius={style === "clawfoot" ? u * 0.24 : u * 0.14} fill={water} opacity={0.78} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.85} />
        )}
        <Ellipse y={h * 0.02} radiusX={w * 0.13} radiusY={h * 0.12} fill="none" stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.55} />
        <Circle x={w * 0.12} y={h * 0.1} radius={u * 0.035} fill={fade(p.dark, 0.55)} />
        <Line points={[-w * 0.36, -h * 0.36, -w * 0.36, -h * 0.42]} stroke="#a8a3a0" strokeWidth={stroke * 1.1} lineCap="round" />
        <Line points={[-w * 0.36, -h * 0.42, -w * 0.27, -h * 0.42]} stroke="#a8a3a0" strokeWidth={stroke * 1.1} lineCap="round" />
        {doubleEnd && <Line points={[-w * 0.25, 0, w * 0.25, 0]} stroke={fade(PAPER, 0.48)} strokeWidth={stroke * 0.65} />}
      </Group>
    );
  }

  if (fixture === "shower") {
    const walkin = style === "walkin";
    const screen = style === "screen";
    return (
      <Group>
        <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.05} fill={ceramic} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
        <Rect x={-w / 2 + u * 0.075} y={-h / 2 + u * 0.075} width={w - u * 0.15} height={h - u * 0.15} cornerRadius={u * 0.035} fill={water} opacity={0.28} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.65} />
        {/* Tiled shower floor grid */}
        {[-0.25, 0, 0.25].map((ratio) => (
          <Group key={ratio}>
            <Line points={[w * ratio, -h * 0.42, w * ratio, h * 0.42]} stroke={fade(p.dark, 0.14)} strokeWidth={stroke * 0.45} />
            <Line points={[-w * 0.42, h * ratio, w * 0.42, h * ratio]} stroke={fade(p.dark, 0.14)} strokeWidth={stroke * 0.45} />
          </Group>
        ))}
        <Circle x={-w * 0.18} y={-h * 0.18} radius={u * 0.065} fill="none" stroke="#9ca4a3" strokeWidth={stroke * 0.75} />
        <Circle x={-w * 0.18} y={-h * 0.18} radius={u * 0.025} fill="#7f8786" />
        <Circle x={w * 0.23} y={h * 0.23} radius={u * 0.045} fill={fade(p.dark, 0.52)} />
        {(walkin || t.glass) && (
          <>
            <Line points={[-w * 0.42, h * 0.42, w * 0.42, h * 0.42]} stroke={p.dark} strokeWidth={stroke * 1.5} />
            <Line points={[w * 0.42, -h * 0.42, w * 0.42, h * 0.42]} stroke={p.dark} strokeWidth={stroke * 1.2} />
            <Line points={[-w * 0.24, -h * 0.16, w * 0.1, -h * 0.34]} stroke="rgba(255,255,255,0.7)" strokeWidth={stroke * 1.1} lineCap="round" />
          </>
        )}
        {screen && (
          <>
            <Line points={[-w * 0.36, -h * 0.42, -w * 0.36, h * 0.42]} stroke={p.dark} strokeWidth={stroke * 1.5} />
            <Line points={[-w * 0.36, -h * 0.18, -w * 0.12, -h * 0.38]} stroke="rgba(255,255,255,0.65)" strokeWidth={stroke * 1.05} lineCap="round" />
            <Circle x={-w * 0.36} y={0} radius={u * 0.05} fill="#b2925d" />
          </>
        )}
        {t.panels && style === "corner" && <Line points={[-w * 0.42, -h * 0.42, -w * 0.2, -h * 0.2]} stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.7} />}
      </Group>
    );
  }

  if (fixture === "vanity") {
    const basins = Math.max(1, Number(t.basins) || 1);
    const floating = style === "floating";
    const mirror = Boolean(t.mirror);
    return (
      <Group>
        {!floating && style === "legs" && [-1, 1].map((side) => (
          <Line key={side} points={[side * w * 0.34, h * 0.1, side * w * 0.38, h * 0.52]} stroke={p.dark} strokeWidth={stroke * 1.35} lineCap="round" />
        ))}
        <Rect x={-w / 2} y={-h / 2 - (mirror ? 0 : 0)} width={w} height={h} cornerRadius={u * 0.055} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
        <Rect x={-w / 2 + u * 0.035} y={-h / 2 + u * 0.035} width={w - u * 0.07} height={h - u * 0.07} cornerRadius={u * 0.04} fill={STONE_HEX} opacity={0.88} stroke={fade(p.dark, 0.42)} strokeWidth={stroke * 0.65} />
        {Array.from({ length: basins }, (_, i) => {
          const cx = basins === 1 ? 0 : (-w * 0.22 + i * w * 0.44);
          return (
            <Group key={i} x={cx}>
              <Ellipse y={-h * 0.04} radiusX={w * (basins === 1 ? 0.26 : 0.17)} radiusY={h * 0.24} fill="#eef2ef" stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.75} />
              <Ellipse y={-h * 0.04} radiusX={w * (basins === 1 ? 0.18 : 0.11)} radiusY={h * 0.16} fill={water} opacity={0.62} />
              <Circle y={-h * 0.04} radius={u * 0.03} fill={fade(p.dark, 0.55)} />
              <Line points={[0, h * 0.2, 0, h * 0.3]} stroke="#a9a39e" strokeWidth={stroke * 1.15} lineCap="round" />
              <Line points={[0, h * 0.2, w * 0.07, h * 0.2]} stroke="#a9a39e" strokeWidth={stroke * 0.9} lineCap="round" />
            </Group>
          );
        })}
        {t.drawers > 0 && (
          <>
            <Line points={[-w * 0.39, h * 0.35, w * 0.39, h * 0.35]} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.65} />
            {[-0.22, 0.22].map((ratio) => (
              <Line key={ratio} points={[w * ratio - u * 0.055, h * 0.24, w * ratio + u * 0.055, h * 0.24]} stroke="#b2925d" strokeWidth={stroke * 1.15} lineCap="round" />
            ))}
          </>
        )}
        {mirror && (
          <>
            <Rect x={-w * 0.39} y={-h / 2 + u * 0.05} width={w * 0.78} height={h * 0.2} cornerRadius={u * 0.025} fill="none" stroke={fade(PAPER, 0.55)} strokeWidth={stroke * 0.7} />
            <Circle x={w * 0.32} y={-h / 2 + u * 0.11} radius={u * 0.04} fill={PAPER} opacity={0.7} />
          </>
        )}
      </Group>
    );
  }

  if (fixture === "toilet" || fixture === "bidet") {
    const bidet = fixture === "bidet";
    return (
      <Group>
        <Rect x={-w / 2} y={h / 2 - h * 0.31} width={w} height={h * 0.31} cornerRadius={u * 0.09} fill={ceramic} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
        {t.style === "wall" ? (
          <Ellipse y={-h * 0.02} radiusX={w * 0.44} radiusY={h * 0.43} fill={ceramic} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
        ) : (
          <Ellipse y={-h * 0.05} radiusX={w * 0.42} radiusY={h * 0.38} fill={ceramic} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
        )}
        <Ellipse y={-h * 0.06} radiusX={w * 0.3} radiusY={h * 0.26} fill="#e9efee" stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.65} />
        <Ellipse y={-h * 0.04} radiusX={w * 0.14} radiusY={h * 0.12} fill={water} opacity={bidet ? 0.7 : 0.38} />
        {!bidet && <Ellipse y={-h * 0.04} radiusX={w * 0.1} radiusY={h * 0.085} fill="none" stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.55} />}
        <Rect x={-w * 0.35} y={h / 2 - h * 0.24} width={w * 0.7} height={h * 0.1} cornerRadius={u * 0.035} fill={fade(PAPER, 0.55)} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.5} />
        <Circle x={w * 0.22} y={h / 2 - h * 0.19} radius={u * 0.035} fill="#b2925d" />
        {bidet && <Circle x={0} y={h * 0.1} radius={u * 0.035} fill="#a9a39e" />}
      </Group>
    );
  }

  if (fixture === "basin") {
    return (
      <Group>
        {style === "pedestal" && <Ellipse y={h * 0.16} radiusX={w * 0.19} radiusY={h * 0.25} fill={p.dark} opacity={0.5} />}
        <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.1} fill={ceramic} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
        <Ellipse y={0} radiusX={w * 0.37} radiusY={h * 0.31} fill="#e9efee" stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.75} />
        <Ellipse y={0} radiusX={w * 0.24} radiusY={h * 0.19} fill={water} opacity={0.65} />
        <Circle y={0} radius={u * 0.036} fill={fade(p.dark, 0.55)} />
        <Line points={[0, -h * 0.38, 0, -h * 0.48]} stroke="#a9a39e" strokeWidth={stroke * 1.1} lineCap="round" />
        <Line points={[0, -h * 0.38, w * 0.08, -h * 0.38]} stroke="#a9a39e" strokeWidth={stroke * 0.9} lineCap="round" />
      </Group>
    );
  }

  if (fixture === "mirror") {
    return (
      <Group>
        <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.045} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
        <Rect x={-w / 2 + u * 0.035} y={-h / 2 + u * 0.035} width={w - u * 0.07} height={h - u * 0.07} cornerRadius={u * 0.03} fill="#c7d3d3" stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.65} />
        <Line points={[-w * 0.3, -h * 0.2, w * 0.05, -h * 0.33]} stroke="rgba(255,255,255,0.72)" strokeWidth={stroke * 0.9} lineCap="round" />
        <Line points={[-w * 0.2, h * 0.2, w * 0.28, h * 0.05]} stroke="rgba(255,255,255,0.4)" strokeWidth={stroke * 0.65} lineCap="round" />
        <Circle x={w * 0.34} y={h * 0.06} radius={u * 0.04} fill={PAPER} opacity={0.72} />
      </Group>
    );
  }

  // Heated towel ladder
  const rungs = Math.max(2, Number(t.rungs) || 5);
  return (
    <Group>
      {[-1, 1].map((side) => (
        <Line key={side} points={[side * w * 0.34, -h / 2 + u * 0.03, side * w * 0.34, h / 2 - u * 0.03]} stroke={p.primary} strokeWidth={stroke * 2.1} lineCap="round" />
      ))}
      {Array.from({ length: rungs }, (_, i) => {
        const y = -h / 2 + u * 0.06 + ((h - u * 0.12) * i) / Math.max(1, rungs - 1);
        return <Line key={i} points={[-w * 0.34, y, w * 0.34, y]} stroke={p.primary} strokeWidth={stroke * 1.5} lineCap="round" />;
      })}
      {[-1, 1].map((side) => <Circle key={side} x={side * w * 0.34} y={0} radius={u * 0.08} fill={fade(p.secondary, 0.6)} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.55} />)}
      {[-0.24, 0.24].map((ratio) => (
        <Circle key={ratio} x={0} y={h * ratio} radius={u * 0.075} fill="#b2925d" stroke={fade(OUTLINE, 0.45)} strokeWidth={stroke * 0.5} />
      ))}
      <Rect x={-w * 0.22} y={-h * 0.14} width={w * 0.44} height={h * 0.28} cornerRadius={u * 0.05} fill={PAPER} opacity={0.55} />
    </Group>
  );
}

// ---------------------------------------------------------------------------
// Office
// ---------------------------------------------------------------------------
export function ExpandedDesk2D({ w, h, u, p, stroke, shadow, t }) {
  const style = t.style;
  const drawers = Number(t.drawers) || 0;
  const topT = u * 0.09;
  const corner = style === "corner";
  const floating = style === "floating";
  const pedW = Math.min(w * 0.3, u * 0.42);
  const legColor = style === "pipe" ? "#3c3934" : p.dark;

  return (
    <Group>
      {!floating && !corner && style !== "pipe" && style !== "standing" && style !== "cabriole" && [[-1, -1], [1, -1], [-1, 1], [1, 1]].slice(0, 2).map(([sx, sy]) => (
        <Line key={`${sx}:${sy}`} points={[sx * w * 0.4, sy * h * 0.3, sx * w * (style === "writing" ? 0.46 : 0.42), sy * h * 0.46]} stroke={legColor} strokeWidth={stroke * 1.4} lineCap="round" />
      ))}
      {style === "standing" && (
        <>
          {[-1, 1].map((side) => (
            <Group key={side}>
              <Rect x={side * w * 0.36 - u * 0.035} y={-h * 0.42} width={u * 0.07} height={h * 0.84} cornerRadius={u * 0.02} fill={legColor} />
              <Rect x={side * w * 0.36 - u * 0.11} y={h * 0.36} width={u * 0.22} height={u * 0.07} cornerRadius={u * 0.02} fill={legColor} />
            </Group>
          ))}
        </>
      )}
      {style === "pipe" && [-1, 1].map((sx) => (
        <Group key={sx}>
          <Line points={[sx * w * 0.39, -h * 0.38, sx * w * 0.39, h * 0.38]} stroke={legColor} strokeWidth={stroke * 1.75} />
          <Line points={[sx * w * 0.39, h * 0.25, sx * w * 0.32, h * 0.44]} stroke={legColor} strokeWidth={stroke * 1.4} />
        </Group>
      ))}
      {corner && (
        <>
          <Rect x={-w / 2} y={-h / 2} width={w} height={h * 0.42} cornerRadius={u * 0.045} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          <Rect x={-w / 2} y={-h / 2 + h * 0.42} width={w * 0.46} height={h * 0.58} cornerRadius={u * 0.045} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          <Rect x={w * 0.04} y={h * 0.0} width={w * 0.4} height={h * 0.38} cornerRadius={u * 0.03} fill={fade(p.secondary, 0.42)} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.65} />
        </>
      )}
      {!corner && (
        <>
          <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={style === "executive" ? u * 0.09 : u * 0.06} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          <Rect x={-w / 2 + u * 0.055} y={-h / 2 + u * 0.055} width={w - u * 0.11} height={h - u * 0.11} cornerRadius={u * 0.035} fill={fade(p.secondary, 0.32)} stroke={fade(p.dark, 0.42)} strokeWidth={stroke * 0.65} />
        </>
      )}
      {floating && <Rect x={-w * 0.42} y={h * 0.39} width={w * 0.84} height={u * 0.055} fill={fade(p.dark, 0.38)} />}
      {style === "cabriole" && [-1, 1].map((side) => (
        <Line key={side} points={[side * w * 0.4, h * 0.15, side * w * 0.43, -h * 0.14, side * w * 0.38, -h * 0.43]} tension={0.45} stroke={p.dark} strokeWidth={stroke * 1.5} lineCap="round" />
      ))}
      {style === "executive" && (
        <>
          <Rect x={-w * 0.43} y={-h * 0.38} width={w * 0.86} height={h * 0.08} cornerRadius={u * 0.02} fill={p.dark} opacity={0.5} />
          <Rect x={-w * 0.43} y={h * 0.3} width={w * 0.86} height={h * 0.08} cornerRadius={u * 0.02} fill={p.dark} opacity={0.4} />
        </>
      )}
      {drawers > 0 && (
        <Group x={style === "secretary" ? 0 : w / 2 - pedW / 2 - u * 0.05} y={h * 0.12}>
          {Array.from({ length: Math.min(4, drawers) }).map((_, i, arr) => {
            const dh = (h * 0.38) / arr.length;
            return (
              <Group key={i}>
                <Line points={[-pedW * 0.38, -h * 0.19 + i * dh, pedW * 0.38, -h * 0.19 + i * dh]} stroke={fade(p.dark, 0.48)} strokeWidth={stroke * 0.6} />
                <Line points={[-pedW * 0.14, -h * 0.19 + (i + 0.5) * dh, pedW * 0.14, -h * 0.19 + (i + 0.5) * dh]} stroke="#b2925d" strokeWidth={stroke * 1.1} lineCap="round" />
              </Group>
            );
          })}
        </Group>
      )}
      {t.cable && (
        <Rect x={-w * 0.1} y={-h * 0.38} width={w * 0.2} height={u * 0.055} cornerRadius={u * 0.018} fill={fade(p.dark, 0.48)} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.5} />
      )}
      {style === "secretary" && (
        <Rect x={-w * 0.4} y={-h * 0.42} width={w * 0.8} height={h * 0.14} cornerRadius={u * 0.03} fill={fade(p.secondary, 0.6)} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.6} />
      )}
      {/* Laptop / desk pad and mug */}
      <Rect x={-w * 0.2} y={-h * 0.22} width={w * 0.25} height={h * 0.28} cornerRadius={u * 0.03} fill={fade(p.dark, 0.8)} stroke={fade(PAPER, 0.25)} strokeWidth={stroke * 0.5} rotation={-3} />
      <Rect x={-w * 0.09} y={h * 0.13} width={w * 0.16} height={h * 0.07} cornerRadius={u * 0.02} fill={PAPER} opacity={0.76} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.45} />
      <Circle x={-w * 0.2} y={h * 0.3} radius={u * 0.07} fill={PAPER} opacity={0.85} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.5} />
      <Circle x={-w * 0.2} y={h * 0.3} radius={u * 0.035} fill={p.dark} opacity={0.5} />
    </Group>
  );
}

export function ExpandedOfficeChair2D({ w, h, u, p, stroke, shadow, t }) {
  const base = t.base;
  const star = base === "star";
  const back = t.back;
  const style = t.style;
  const frame = "#35322e";
  return (
    <Group>
      {star ? (
        <>
          {[0, 72, 144, 216, 288].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <Line key={deg} points={[0, 0, Math.cos(rad) * w * 0.46, Math.sin(rad) * h * 0.46]} stroke={frame} strokeWidth={stroke * 1.3} lineCap="round" />
            );
          })}
          {[0, 72, 144, 216, 288].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return <Circle key={`w${deg}`} x={Math.cos(rad) * w * 0.45} y={Math.sin(rad) * h * 0.45} radius={u * 0.045} fill="#262421" />;
          })}
        </>
      ) : base === "cantilever" ? (
        <>
          <Line points={[-w * 0.38, h * 0.32, w * 0.38, h * 0.32]} stroke={frame} strokeWidth={stroke * 1.6} lineCap="round" />
          <Line points={[-w * 0.38, h * 0.32, -w * 0.38, -h * 0.12]} stroke={frame} strokeWidth={stroke * 1.6} lineCap="round" />
        </>
      ) : (
        <Circle radius={Math.min(w, h) * 0.42} fill="none" stroke={frame} strokeWidth={stroke * 1.5} />
      )}
      {back === "high" && (
        <Rect x={-w * 0.39} y={-h * 0.5} width={w * 0.78} height={h * 0.28} cornerRadius={u * 0.11} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke * 0.9} {...shadow} />
      )}
      {back === "mesh" && (
        <>
          <Rect x={-w * 0.36} y={-h * 0.47} width={w * 0.72} height={h * 0.3} cornerRadius={u * 0.1} fill={fade(p.primary, 0.4)} stroke={p.dark} strokeWidth={stroke * 1.1} />
          {[-0.2, 0, 0.2].map((ratio) => <Line key={ratio} points={[w * ratio, -h * 0.43, w * ratio, -h * 0.2]} stroke={fade(PAPER, 0.46)} strokeWidth={stroke * 0.55} />)}
          {[-0.36, -0.28, -0.2].map((ratio) => <Line key={ratio} points={[-w * 0.31, h * ratio, w * 0.31, h * ratio]} stroke={fade(PAPER, 0.38)} strokeWidth={stroke * 0.5} />)}
        </>
      )}
      {back === "shell" && (
        <Line points={[-w * 0.39, -h * 0.1, -w * 0.3, -h * 0.45, 0, -h * 0.49, w * 0.3, -h * 0.45, w * 0.39, -h * 0.1]} closed tension={0.35} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke * 0.9} />
      )}
      {back === "ribbed" && Array.from({ length: 4 }, (_, i) => {
        const y = -h * 0.44 + i * h * 0.075;
        return <Line key={i} points={[-w * 0.34, y, w * 0.34, y]} stroke={p.primary} strokeWidth={stroke * 1.9} lineCap="round" />;
      })}
      {back === "low" && <Line points={[-w * 0.34, -h * 0.22, 0, -h * 0.36, w * 0.34, -h * 0.22]} tension={0.45} stroke={p.primary} strokeWidth={stroke * 2} lineCap="round" />}
      {t.headrest && (
        <Rect x={-w * 0.2} y={-h * 0.53} width={w * 0.4} height={h * 0.08} cornerRadius={u * 0.06} fill={p.secondary} stroke={OUTLINE} strokeWidth={stroke * 0.75} />
      )}
      {/* Seat */}
      {style === "swivel" || style === "executive" ? (
        <Ellipse y={h * 0.08} radiusX={w * 0.35} radiusY={h * 0.28} fill={p.secondary} stroke={OUTLINE} strokeWidth={stroke * 0.9} {...shadow} />
      ) : (
        <Rect x={-w * 0.33} y={-h * 0.04} width={w * 0.66} height={h * 0.43} cornerRadius={u * 0.12} fill={p.secondary} stroke={OUTLINE} strokeWidth={stroke * 0.9} {...shadow} />
      )}
      {t.arms && [-1, 1].map((side) => (
        <Group key={side}>
          <Line points={[side * w * 0.39, -h * 0.13, side * w * 0.44, h * 0.1]} stroke={style === "guest" ? frame : p.dark} strokeWidth={stroke * 1.35} lineCap="round" />
          <Rect x={side * w * 0.39 - u * 0.055} y={-h * 0.15} width={u * 0.11} height={h * 0.15} cornerRadius={u * 0.045} fill={p.dark} opacity={0.8} />
        </Group>
      ))}
      <Line points={[-w * 0.22, h * 0.19, w * 0.22, h * 0.19]} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.6} />
      {style === "mesh" && <Line points={[-w * 0.24, -h * 0.1, w * 0.24, -h * 0.1]} stroke={fade(PAPER, 0.4)} strokeWidth={stroke * 0.55} />}
    </Group>
  );
}

export function ExpandedFilingStorage2D({ w, h, u, p, stroke, shadow, t }) {
  const type = t.type;
  const drawers = Math.max(0, Number(t.drawers) || 0);
  const wheels = Boolean(t.wheels);
  const lock = Boolean(t.lock);
  const round = type === "pedestal" && false;
  return (
    <Group>
      {wheels && [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => (
        <Circle key={`${sx}:${sy}`} x={sx * w * 0.38} y={sy * h * 0.4} radius={u * 0.06} fill="#2c2a27" />
      ))}
      {type === "bookcase" ? (
        <>
          <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.04} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          {[0.25, 0.5, 0.75].map((ratio) => (
            <Line key={ratio} points={[-w * 0.42, -h / 2 + h * ratio, w * 0.42, -h / 2 + h * ratio]} stroke={fade(p.dark, 0.58)} strokeWidth={stroke * 0.75} />
          ))}
          {[0, 1, 2, 3].map((i) => (
            <Rect key={i} x={-w * 0.32 + i * w * 0.15} y={-h * 0.2 - (i % 2) * h * 0.06} width={w * 0.09} height={h * 0.25} cornerRadius={u * 0.012} fill={BOOK_COLORS[i % BOOK_COLORS.length]} opacity={0.82} />
          ))}
        </>
      ) : (
        <>
          <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.055} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          <Rect x={-w / 2 + u * 0.04} y={-h / 2 + u * 0.04} width={w - u * 0.08} height={h - u * 0.08} cornerRadius={u * 0.03} fill={fade(p.secondary, 0.3)} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.6} />
          {type === "locker" && <Line points={[0, -h / 2 + u * 0.05, 0, h / 2 - u * 0.05]} stroke={fade(p.dark, 0.65)} strokeWidth={stroke * 0.95} />}
          {drawers > 0 && Array.from({ length: Math.min(4, drawers) }).map((_, i, arr) => {
            const horizontal = type === "lateral" || type === "credenza";
            if (horizontal && arr.length > 1) {
              const dw = (w - u * 0.12) / arr.length;
              const x = -w / 2 + u * 0.06 + i * dw;
              return (
                <Group key={i}>
                  <Line points={[x + (i ? 0 : u * 0.0), -h * 0.38, x, h * 0.38]} stroke={fade(p.dark, 0.48)} strokeWidth={stroke * 0.65} />
                  <Rect x={x + dw * 0.25} y={-u * 0.035} width={dw * 0.5} height={u * 0.07} cornerRadius={u * 0.025} fill="#b2925d" />
                </Group>
              );
            }
            const dh = (h - u * 0.15) / arr.length;
            const y = -h / 2 + u * 0.075 + i * dh;
            return (
              <Group key={i}>
                {i > 0 && <Line points={[-w * 0.4, y, w * 0.4, y]} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.6} />}
                <Line points={[-w * 0.14, y + dh * 0.5, w * 0.14, y + dh * 0.5]} stroke={type === "locker" ? "#d5cfc5" : "#b2925d"} strokeWidth={stroke * 1.15} lineCap="round" />
              </Group>
            );
          })}
          {type === "printer" && (
            <>
              <Rect x={-w * 0.34} y={-h * 0.32} width={w * 0.68} height={h * 0.32} cornerRadius={u * 0.035} fill="#302d2a" opacity={0.8} />
              <Rect x={-w * 0.2} y={-h * 0.28} width={w * 0.4} height={u * 0.03} fill={PAPER} opacity={0.75} />
              <Circle x={w * 0.22} y={-h * 0.18} radius={u * 0.035} fill={p.secondary} opacity={0.65} />
            </>
          )}
          {type === "credenza" && <Rect x={-w * 0.34} y={-h * 0.36} width={w * 0.2} height={h * 0.14} cornerRadius={u * 0.02} fill={fade(PAPER, 0.55)} />}
        </>
      )}
      {lock && <Circle x={w * 0.28} y={-h * 0.28} radius={u * 0.045} fill="none" stroke="#b2925d" strokeWidth={stroke * 0.9} />}
      {round && null}
    </Group>
  );
}

export function ExpandedHallStorage2D({ w, h, u, p, stroke, shadow, t }) {
  const style = t.style;
  if (style === "coat-rack") {
    const hooks = Math.max(3, Number(t.hooks) || 6);
    return (
      <Group>
        {Array.from({ length: hooks }, (_, i) => {
          const angle = (i * Math.PI * 2) / hooks;
          const x = Math.cos(angle) * w * 0.34;
          const y = Math.sin(angle) * h * 0.34;
          return (
            <Group key={i}>
              <Line points={[0, 0, x, y]} stroke={p.primary} strokeWidth={stroke * 1.5} lineCap="round" />
              <Line points={[x, y, x * 0.78, y * 0.78 + u * 0.07]} stroke={p.dark} strokeWidth={stroke * 1.25} lineCap="round" />
              <Circle x={x} y={y} radius={u * 0.045} fill={p.dark} opacity={0.6} />
            </Group>
          );
        })}
        <Circle radius={u * 0.12} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke * 0.85} />
        <Circle radius={u * 0.05} fill={p.secondary} />
      </Group>
    );
  }
  if (style === "hall-tree") {
    return (
      <Group>
        <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.07} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
        <Rect x={-w / 2} y={-h / 2} width={w} height={h * 0.22} cornerRadius={u * 0.05} fill={p.secondary} opacity={0.6} stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.7} />
        {[-0.3, -0.1, 0.1, 0.3].map((ratio) => (
          <Circle key={ratio} x={w * ratio} y={-h / 2 + h * 0.11} radius={u * 0.045} fill={p.dark} opacity={0.7} />
        ))}
        <Rect x={-w * 0.38} y={h * 0.08} width={w * 0.76} height={h * 0.25} cornerRadius={u * 0.04} fill="none" stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.65} />
        <Circle x={-w * 0.28} y={h * 0.3} radius={u * 0.055} fill="#3b3732" />
        <Circle x={w * 0.28} y={h * 0.3} radius={u * 0.055} fill="#3b3732" />
      </Group>
    );
  }
  if (style === "shoe-bench" || style === "ottoman" || style === "trunk") {
    return (
      <Group>
        <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={style === "ottoman" ? h * 0.28 : u * 0.11} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
        {style === "ottoman" && (
          <>
            <Rect x={-w / 2 + u * 0.07} y={-h / 2 + u * 0.07} width={w - u * 0.14} height={h - u * 0.14} cornerRadius={h * 0.22} fill="none" stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.65} dash={[u * 0.06, u * 0.04]} />
            {[-0.24, 0.24].map((ratio) => <Circle key={ratio} x={w * ratio} y={0} radius={u * 0.035} fill={p.dark} opacity={0.55} />)}
          </>
        )}
        {style === "shoe-bench" && (
          <>
            <Rect x={-w / 2 + u * 0.06} y={-h / 2 + u * 0.06} width={w - u * 0.12} height={h * 0.36} cornerRadius={u * 0.06} fill={p.secondary} opacity={0.55} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.6} />
            <Rect x={-w * 0.36} y={h * 0.05} width={w * 0.72} height={h * 0.3} cornerRadius={u * 0.035} fill="none" stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.65} />
            <Line points={[0, h * 0.05, 0, h * 0.35]} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.55} />
          </>
        )}
        {style === "trunk" && (
          <>
            <Rect x={-w * 0.41} y={-h * 0.36} width={w * 0.82} height={h * 0.72} cornerRadius={u * 0.035} fill="none" stroke={fade(p.dark, 0.6)} strokeWidth={stroke * 0.8} />
            {[-1, 1].map((side) => (
              <Rect key={side} x={side * w * 0.24 - u * 0.055} y={-h * 0.45} width={u * 0.11} height={h * 0.9} fill={fade(p.secondary, 0.5)} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.5} />
            ))}
            <Rect x={-w * 0.07} y={-h * 0.09} width={w * 0.14} height={h * 0.18} cornerRadius={u * 0.02} fill="#b2925d" stroke={OUTLINE} strokeWidth={stroke * 0.6} />
          </>
        )}
      </Group>
    );
  }
  // Console table
  return (
    <Group>
      {[-1, 1].map((sx) => (
        <Line key={sx} points={[sx * w * 0.42, -h * 0.34, sx * w * (t.style === "console" ? 0.46 : 0.4), h * 0.44]} stroke={p.dark} strokeWidth={stroke * 1.45} lineCap="round" />
      ))}
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.055} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Rect x={-w / 2 + u * 0.055} y={-h / 2 + u * 0.055} width={w - u * 0.11} height={h - u * 0.11} cornerRadius={u * 0.03} fill={fade(p.secondary, 0.35)} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.6} />
      {t.shelf && <Rect x={-w * 0.38} y={-h * 0.28} width={w * 0.76} height={h * 0.16} cornerRadius={u * 0.025} fill="none" stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.6} />}
      <Circle x={-w * 0.26} y={0} radius={u * 0.1} fill={PAPER} opacity={0.84} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.5} />
      <Rect x={w * 0.1} y={-h * 0.2} width={w * 0.22} height={h * 0.3} cornerRadius={u * 0.025} fill={p.dark} opacity={0.65} rotation={-5} />
    </Group>
  );
}

// ---------------------------------------------------------------------------
// Lighting, rugs, decor
// ---------------------------------------------------------------------------
export function ExpandedLighting2D({ w, h, u, p, stroke, shadow, t }) {
  const kind = t.kind;
  const shade = t.shade;
  const style = t.style;
  const rx = w / 2;
  const ry = h / 2;
  const round = shade !== "linear";
  const warm = "#f5e6c8";

  if (kind === "sconce") {
    return (
      <Group>
        <Rect x={-w * 0.32} y={-h * 0.45} width={w * 0.64} height={h * 0.16} cornerRadius={u * 0.03} fill={p.dark} />
        <Ellipse y={h * 0.04} radiusX={w * 0.36} radiusY={h * 0.34} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
        <Ellipse y={h * 0.04} radiusX={w * 0.24} radiusY={h * 0.22} fill={warm} opacity={0.65} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.65} />
        <Circle y={h * 0.04} radius={u * 0.065} fill={p.dark} opacity={0.55} />
        <Line points={[-w * 0.2, h * 0.04, -w * 0.36, h * 0.04]} stroke={fade(PAPER, 0.6)} strokeWidth={stroke * 0.7} />
      </Group>
    );
  }

  if (kind === "pendant" || kind === "ceiling") {
    if (shade === "linear") {
      return (
        <Group>
          <Rect x={-w * 0.06} y={-h * 0.18} width={w * 0.12} height={h * 0.36} cornerRadius={u * 0.03} fill={p.dark} />
          <Rect x={-w / 2} y={-h * 0.35} width={w} height={h * 0.7} cornerRadius={u * 0.08} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          <Line points={[-w * 0.44, 0, w * 0.44, 0]} stroke={warm} strokeWidth={stroke * 1.2} />
          {[-0.32, -0.16, 0, 0.16, 0.32].map((ratio) => (
            <Rect key={ratio} x={w * ratio - u * 0.035} y={-h * 0.24} width={u * 0.07} height={h * 0.48} cornerRadius={u * 0.025} fill={fade(p.secondary, 0.5)} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.45} />
          ))}
          {[-1, 1].map((side) => <Line key={side} points={[side * w * 0.42, -h * 0.2, side * w * 0.42, -h * 0.44]} stroke={p.dark} strokeWidth={stroke * 0.9} />)}
        </Group>
      );
    }
    if (style === "tiered" || style === "candelabra" || Number(t.arms) > 2) {
      const arms = Math.max(5, Number(t.arms) || 8);
      return (
        <Group>
          <Circle radius={Math.min(rx, ry) * 0.22} fill={p.dark} opacity={0.7} />
          {Array.from({ length: arms }, (_, i) => {
            const angle = (i * Math.PI * 2) / arms;
            const x = Math.cos(angle) * rx * 0.72;
            const y = Math.sin(angle) * ry * 0.72;
            return (
              <Group key={i}>
                <Line points={[0, 0, x, y]} stroke={p.primary} strokeWidth={stroke * 1.6} lineCap="round" />
                <Circle x={x} y={y} radius={u * 0.085} fill={warm} opacity={0.85} stroke={p.primary} strokeWidth={stroke} />
                <Circle x={x} y={y} radius={u * 0.03} fill={p.dark} opacity={0.45} />
              </Group>
            );
          })}
          <Circle radius={Math.min(rx, ry) * 0.3} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke * 0.85} />
          <Circle radius={Math.min(rx, ry) * 0.16} fill={p.secondary} opacity={0.65} />
        </Group>
      );
    }
    if (shade === "globe") {
      return (
        <Group>
          <Circle radius={rx} fill={PAPER} opacity={0.9} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          <Circle radius={rx * 0.74} fill={warm} opacity={0.62} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.65} />
          {[-0.3, 0, 0.3].map((ratio) => (
            <Line key={ratio} points={[-rx * 0.92, ry * ratio, rx * 0.92, ry * ratio]} stroke={fade(p.dark, 0.28)} strokeWidth={stroke * 0.55} />
          ))}
          <Circle radius={rx * 0.2} fill={p.primary} opacity={0.55} />
          {[-1, 1].map((side) => <Circle key={side} x={side * rx * 0.76} y={0} radius={u * 0.04} fill={p.dark} />)}
        </Group>
      );
    }
    return (
      <Group>
        <Ellipse radiusX={rx} radiusY={ry} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
        <Ellipse radiusX={rx * 0.76} radiusY={ry * 0.76} fill={warm} opacity={0.6} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.65} />
        {[0, 45, 90, 135].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          return <Line key={deg} points={[-Math.cos(rad) * rx * 0.9, -Math.sin(rad) * ry * 0.9, Math.cos(rad) * rx * 0.9, Math.sin(rad) * ry * 0.9]} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.55} />;
        })}
        <Circle radius={Math.min(rx, ry) * 0.22} fill={p.dark} opacity={0.65} />
        <Circle radius={Math.min(rx, ry) * 0.09} fill={p.secondary} />
        {kind === "ceiling" && (
          <Rect x={-rx * 0.88} y={-ry * 0.88} width={rx * 1.76} height={ry * 1.76} cornerRadius={Math.min(rx, ry) * 0.3} fill="none" stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.6} />
        )}
      </Group>
    );
  }

  // Floor and table lamps: base + shade projected from above
  if (style === "arc") {
    return (
      <Group>
        <Circle x={-w * 0.32} y={h * 0.26} radius={u * 0.16} fill={p.dark} opacity={0.74} stroke={OUTLINE} strokeWidth={stroke * 0.85} />
        <Line points={[-w * 0.32, h * 0.26, -w * 0.28, -h * 0.16, 0, -h * 0.38, w * 0.26, -h * 0.24]} tension={0.48} stroke="#b2925d" strokeWidth={stroke * 1.45} lineCap="round" />
        <Ellipse x={w * 0.26} y={-h * 0.1} radiusX={u * 0.25} radiusY={u * 0.22} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
        <Ellipse x={w * 0.26} y={-h * 0.1} radiusX={u * 0.18} radiusY={u * 0.15} fill={warm} opacity={0.6} />
        <Circle x={w * 0.26} y={-h * 0.1} radius={u * 0.055} fill={p.dark} opacity={0.5} />
      </Group>
    );
  }
  if (style === "tripod") {
    return (
      <Group>
        {[0, 120, 240].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          return <Line key={deg} points={[0, 0, Math.cos(rad) * w * 0.41, Math.sin(rad) * h * 0.41]} stroke={p.dark} strokeWidth={stroke * 1.45} lineCap="round" />;
        })}
        <Ellipse radiusX={u * 0.32} radiusY={u * 0.29} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
        <Ellipse radiusX={u * 0.23} radiusY={u * 0.2} fill={warm} opacity={0.62} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.6} />
        <Circle radius={u * 0.075} fill={p.dark} opacity={0.6} />
      </Group>
    );
  }
  const baseLabel = t.base;
  return (
    <Group>
      {/* Base footprint shows under/around the shade */}
      {baseLabel === "marble" || baseLabel === "stone" ? (
        <Ellipse x={-w * 0.22} y={h * 0.2} radiusX={u * 0.24} radiusY={u * 0.17} fill="#cfc8bc" opacity={0.85} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.7} />
      ) : baseLabel === "ceramic" ? (
        <Circle x={-w * 0.18} y={h * 0.18} radius={u * 0.17} fill={p.secondary} opacity={0.75} stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.65} />
      ) : baseLabel === "stem" || baseLabel === "round" ? (
        <Circle radius={Math.min(rx, ry) * 0.36} fill={p.dark} opacity={0.75} />
      ) : null}
      <Ellipse radiusX={rx * (kind === "table" ? 0.84 : 0.82)} radiusY={ry * (kind === "table" ? 0.78 : 0.82)} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
      <Ellipse radiusX={rx * 0.58} radiusY={ry * 0.56} fill={warm} opacity={style === "task" ? 0.72 : 0.58} stroke={fade(p.dark, 0.42)} strokeWidth={stroke * 0.65} />
      {shade === "drum" || shade === "empire" ? (
        <Circle radius={Math.min(rx, ry) * 0.34} fill={p.dark} opacity={0.66} />
      ) : shade === "dome" ? (
        <>
          <Circle radius={Math.min(rx, ry) * 0.5} fill={p.secondary} opacity={0.65} />
          <Circle radius={Math.min(rx, ry) * 0.3} fill={p.dark} opacity={0.55} />
        </>
      ) : shade === "task" ? (
        <Rect x={-rx * 0.3} y={-ry * 0.16} width={rx * 0.6} height={ry * 0.32} cornerRadius={u * 0.06} fill={p.dark} opacity={0.6} />
      ) : (
        <Circle radius={Math.min(rx, ry) * 0.22} fill={p.dark} opacity={0.55} />
      )}
      {[0, 45, 90, 135].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        return <Line key={deg} points={[-Math.cos(rad) * rx * 0.74, -Math.sin(rad) * ry * 0.74, Math.cos(rad) * rx * 0.74, Math.sin(rad) * ry * 0.74]} stroke={fade(p.dark, 0.3)} strokeWidth={stroke * 0.5} />;
      })}
      {kind === "floor" && <Line points={[-w * 0.36, h * 0.36, -w * 0.18, h * 0.2]} stroke={p.dark} strokeWidth={stroke * 0.6} />}
      {style === "mushroom" && <Circle radius={Math.min(rx, ry) * 0.36} fill={fade(PAPER, 0.22)} />}
    </Group>
  );
}

export function ExpandedRug2D({ w, h, u, p, stroke, shadow, t }) {
  const shape = t.shape;
  const pattern = t.pattern;
  const round = shape === "round";
  const runner = shape === "runner";
  const fringe = Boolean(t.fringe);
  const rx = w / 2;
  const ry = h / 2;

  const base = round ? (
    <Ellipse radiusX={rx} radiusY={ry} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
  ) : (
    <Rect x={-rx} y={-ry} width={w} height={h} cornerRadius={u * 0.035} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
  );

  return (
    <Group>
      {base}
      {round ? (
        <>
          <Ellipse radiusX={rx * 0.84} radiusY={ry * 0.84} fill="none" stroke={p.secondary} strokeWidth={u * 0.12} opacity={0.75} />
          {pattern === "braided" ? (
            [0.68, 0.54, 0.4, 0.26].map((ratio) => (
              <Ellipse key={ratio} radiusX={rx * ratio} radiusY={ry * ratio} fill="none" stroke={fade(p.dark, 0.5)} strokeWidth={stroke * 0.8} dash={[u * 0.09, u * 0.06]} />
            ))
          ) : (
            <>
              <Ellipse radiusX={rx * 0.58} radiusY={ry * 0.58} fill={p.secondary} opacity={0.5} />
              <Ellipse radiusX={rx * 0.36} radiusY={ry * 0.36} fill="none" stroke={p.dark} strokeWidth={stroke * 0.9} opacity={0.65} />
            </>
          )}
        </>
      ) : (
        <>
          <Rect x={-rx + u * 0.08} y={-ry + u * 0.08} width={w - u * 0.16} height={h - u * 0.16} cornerRadius={u * 0.025} fill="none" stroke={p.secondary} strokeWidth={u * 0.1} opacity={0.65} />
          {pattern === "stripe" && Array.from({ length: Math.max(4, Math.round(w / (u * 0.2))) }).map((_, i, arr) => {
            const x = -rx + (w * (i + 0.5)) / arr.length;
            return <Line key={i} points={[x, -ry + u * 0.15, x, ry - u * 0.15]} stroke={p.dark} strokeWidth={Math.max(stroke * 0.8, u * 0.035)} opacity={0.42} />;
          })}
          {pattern === "border" && (
            <>
              <Rect x={-rx + u * 0.16} y={-ry + u * 0.16} width={w - u * 0.32} height={h - u * 0.32} cornerRadius={u * 0.02} fill="none" stroke={p.secondary} strokeWidth={u * 0.065} opacity={0.8} />
              <Rect x={-rx + u * 0.24} y={-ry + u * 0.24} width={w - u * 0.48} height={h - u * 0.48} cornerRadius={u * 0.015} fill="none" stroke={fade(p.dark, 0.55)} strokeWidth={stroke * 0.65} dash={[u * 0.07, u * 0.04]} />
            </>
          )}
          {pattern === "kilim" && (
            <>
              {[-0.3, 0, 0.3].map((ratio, i) => (
                <Group key={ratio} x={w * ratio}>
                  <Line points={[0, -h * 0.24, w * 0.15, 0, 0, h * 0.24, -w * 0.15, 0]} closed fill={i === 1 ? p.secondary : fade(PAPER, 0.42)} stroke={p.dark} strokeWidth={stroke * 0.8} opacity={0.8} />
                  <Line points={[0, -h * 0.1, w * 0.06, 0, 0, h * 0.1, -w * 0.06, 0]} closed fill={p.dark} opacity={0.45} />
                </Group>
              ))}
            </>
          )}
          {pattern === "plain" && (
            <>
              <Rect x={-rx + u * 0.18} y={-ry + u * 0.18} width={w - u * 0.36} height={h - u * 0.36} cornerRadius={u * 0.04} fill={p.secondary} opacity={0.22} />
              {[-0.28, -0.12, 0.04, 0.2].map((ratio) => (
                <Line key={ratio} points={[-rx + u * 0.14, h * ratio, rx - u * 0.14, h * ratio - u * 0.02]} tension={0.4} stroke={fade(PAPER, 0.26)} strokeWidth={stroke * 1.1} />
              ))}
            </>
          )}
          {runner && (
            <>
              {[-0.26, 0.26].map((ratio) => (
                <Line key={ratio} points={[-rx + u * 0.15, h * ratio, rx - u * 0.15, h * ratio]} stroke={p.secondary} strokeWidth={stroke * 1.2} dash={[u * 0.12, u * 0.06]} />
              ))}
              <Line points={[0, -ry + u * 0.2, 0, ry - u * 0.2]} stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.65} />
            </>
          )}
        </>
      )}
      {fringe && (
        <>
          {[-0.38, -0.26, -0.14, -0.02, 0.1, 0.22, 0.34].map((ratio) => (
            <Group key={ratio}>
              <Line points={[-rx, h * ratio, -rx - u * 0.07, h * ratio + u * 0.025]} stroke={p.secondary} strokeWidth={stroke * 0.75} />
              <Line points={[rx, h * ratio, rx + u * 0.07, h * ratio + u * 0.025]} stroke={p.secondary} strokeWidth={stroke * 0.75} />
            </Group>
          ))}
        </>
      )}
      {t.pile === "shag" && (
        <>
          {[-0.3, 0.05].map((ratio) => (
            <Rect key={ratio} x={w * ratio} y={h * ratio - u * 0.05} width={w * 0.2} height={h * 0.18} cornerRadius={u * 0.08} fill="none" stroke={fade(PAPER, 0.25)} strokeWidth={stroke * 0.65} dash={[u * 0.05, u * 0.05, u * 0.02, u * 0.06]} />
          ))}
        </>
      )}
    </Group>
  );
}

export function ExpandedDecor2D({ w, h, u, p, stroke, shadow, t, item }) {
  const id = item?.id ?? "";
  if (id.startsWith("mirror")) {
    const arch = t.shape === "arch";
    const rx = w / 2;
    const ry = h / 2;
    if (arch) {
      return (
        <Group>
          <Rect x={-rx} y={-ry + h * 0.22} width={w} height={h * 0.78} cornerRadius={u * 0.06} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
          <Ellipse x={0} y={-ry + h * 0.3} radiusX={rx} radiusY={h * 0.3} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} />
          <Rect x={-rx + u * 0.085} y={-ry + h * 0.3} width={w - u * 0.17} height={h * 0.57} fill="#c8d4d4" stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.6} />
          <Ellipse x={0} y={-ry + h * 0.31} radiusX={rx - u * 0.085} radiusY={h * 0.3 - u * 0.075} fill="#c8d4d4" stroke={fade(p.dark, 0.45)} strokeWidth={stroke * 0.6} />
          <Line points={[-rx * 0.45, -ry + h * 0.42, rx * 0.08, -ry + h * 0.2]} stroke="rgba(255,255,255,0.7)" strokeWidth={stroke * 0.85} lineCap="round" />
          <Line points={[-rx * 0.3, ry * 0.45, rx * 0.27, ry * 0.15]} stroke="rgba(255,255,255,0.36)" strokeWidth={stroke * 0.65} lineCap="round" />
        </Group>
      );
    }
    return (
      <Group>
        <Circle radius={Math.min(rx, ry)} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
        <Circle radius={Math.min(rx, ry) * 0.84} fill="#c8d4d4" stroke={fade(p.dark, 0.48)} strokeWidth={stroke * 0.65} />
        <Line points={[-rx * 0.42, -ry * 0.2, rx * 0.1, -ry * 0.52]} stroke="rgba(255,255,255,0.72)" strokeWidth={stroke * 0.9} lineCap="round" />
        <Line points={[-rx * 0.25, ry * 0.3, rx * 0.32, ry * 0.02]} stroke="rgba(255,255,255,0.36)" strokeWidth={stroke * 0.65} lineCap="round" />
      </Group>
    );
  }
  if (id.startsWith("fireplace")) {
    return (
      <Group>
        <Rect x={-w / 2} y={-h / 2} width={w} height={h} cornerRadius={u * 0.03} fill={p.primary} stroke={OUTLINE} strokeWidth={stroke} {...shadow} />
        <Rect x={-w * 0.36} y={-h * 0.22} width={w * 0.72} height={h * 0.46} cornerRadius={u * 0.035} fill="#272421" stroke={fade(p.dark, 0.7)} strokeWidth={stroke * 0.7} />
        {[-0.18, 0, 0.18].map((ratio, i) => (
          <Line
            key={ratio}
            points={[
              w * ratio, h * 0.18,
              w * ratio - w * 0.055, h * 0.02,
              w * ratio + (i - 1) * w * 0.03, -h * 0.16,
              w * ratio + w * 0.045, h * 0.03,
            ]}
            tension={0.35}
            closed
            fill={i === 1 ? "#e8b06c" : "#c97b45"}
            opacity={0.9}
          />
        ))}
        <Rect x={-w * 0.4} y={h * 0.26} width={w * 0.8} height={u * 0.055} cornerRadius={u * 0.02} fill={fade("#b2925d", 0.9)} />
        {Array.from({ length: 5 }, (_, i) => (
          <Circle key={i} x={-w * 0.24 + i * w * 0.12} y={h * 0.18} radius={u * 0.035} fill="#d8b083" opacity={0.6} />
        ))}
      </Group>
    );
  }

  // Botanical decor
  const kind = t.kind;
  const leaves = Math.max(4, Number(t.leaves) || 8);
  const pot = t.pot;
  const potR = Math.min(w, h) * (kind === "tree" ? 0.2 : 0.24);
  return (
    <Group>
      {kind === "tree" && (
        <>
          <Circle radius={potR * 1.25} fill={p.dark} opacity={0.7} stroke={OUTLINE} strokeWidth={stroke * 0.75} />
          {[0, 60, 120].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return <Line key={deg} points={[0, 0, Math.cos(rad) * w * 0.46, Math.sin(rad) * h * 0.46]} stroke="#6b5640" strokeWidth={stroke * 1.5} lineCap="round" />;
          })}
        </>
      )}
      {kind === "trailing" ? (
        <>
          {[0, 72, 144, 216, 288].map((deg, i) => {
            const rad = (deg * Math.PI) / 180;
            const len = (0.34 + (i % 2) * 0.09) * Math.max(w, h);
            const x = Math.cos(rad) * len;
            const y = Math.sin(rad) * len;
            return (
              <Group key={deg}>
                <Line points={[x * 0.2, y * 0.2, x, y]} stroke="#6e7d55" strokeWidth={stroke * 0.95} />
                {[0.45, 0.72, 1].map((ratio) => (
                  <Ellipse key={ratio} x={x * ratio} y={y * ratio} radiusX={u * 0.095} radiusY={u * 0.055} rotation={(deg * 180) / Math.PI} fill={ratio === 1 ? p.primary : "#7d8d62"} stroke={fade(p.dark, 0.4)} strokeWidth={stroke * 0.5} />
                ))}
              </Group>
            );
          })}
          <Circle radius={potR} fill={pot === "basket" ? "#b99b72" : p.secondary} stroke={OUTLINE} strokeWidth={stroke * 0.85} />
          <Circle radius={potR * 0.62} fill="#70533f" opacity={0.55} />
        </>
      ) : (
        <>
          {Array.from({ length: leaves }, (_, i) => {
            const angle = (i * Math.PI * 2) / leaves + (i % 2) * 0.14;
            const dist = (kind === "tree" ? 0.32 : 0.3) * Math.min(w, h) + (i % 3) * u * 0.035;
            const x = Math.cos(angle) * dist;
            const y = Math.sin(angle) * dist;
            const leafRx = u * (kind === "tree" ? 0.075 : 0.115);
            const leafRy = u * (kind === "tree" ? 0.14 : 0.075);
            return (
              <Ellipse
                key={i}
                x={x}
                y={y}
                radiusX={leafRx}
                radiusY={leafRy}
                rotation={(angle * 180) / Math.PI + 60}
                fill={i % 3 === 0 ? p.primary : i % 3 === 1 ? "#6f7d55" : "#87956d"}
                stroke={fade(p.dark, 0.4)}
                strokeWidth={stroke * 0.55}
              />
            );
          })}
          <Circle radius={potR} fill={pot === "basket" ? "#b99b72" : pot === "stone" ? "#cfc8bc" : p.secondary} stroke={OUTLINE} strokeWidth={stroke * 0.85} {...shadow} />
          <Circle radius={potR * 0.72} fill="none" stroke={fade(p.dark, 0.35)} strokeWidth={stroke * 0.55} />
          <Circle radius={potR * 0.38} fill={p.dark} opacity={0.45} />
          {pot === "basket" && Array.from({ length: 8 }, (_, i) => {
            const angle = (i * Math.PI * 2) / 8;
            return <Line key={i} points={[Math.cos(angle) * potR * 0.62, Math.sin(angle) * potR * 0.62, Math.cos(angle) * potR * 0.95, Math.sin(angle) * potR * 0.95]} stroke={fade("#5f4732", 0.55)} strokeWidth={stroke * 0.55} />;
          })}
        </>
      )}
    </Group>
  );
}
