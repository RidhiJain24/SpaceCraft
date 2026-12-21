const FALLBACK_PATHS = (
  <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" fill="none">
    <path d="M60 40H170M230 40H530" strokeWidth="3" />
    <path d="M530 40V140M530 190V340" strokeWidth="3" />
    <path d="M60 340H530" strokeWidth="3" />
    <path d="M60 40V155M60 210V340" strokeWidth="3" />
    <path d="M170 35H230M170 45H230" strokeWidth="1.25" />
    <path d="M525 140V190M535 140V190" strokeWidth="1.25" />
    <path d="M60 155H115" strokeWidth="1.25" />
    <path d="M115 155A55 55 0 0 0 60 210" strokeWidth="1" strokeDasharray="3 4" />
    <path d="M315 40V150M315 200V340" strokeWidth="2.25" />
    <path d="M315 150H365" strokeWidth="1.25" />
    <path d="M365 150A50 50 0 0 1 315 200" strokeWidth="1" strokeDasharray="3 4" />
    <rect x="103" y="262" width="150" height="44" rx="10" strokeWidth="1.4" />
    <path d="M103 273H253M128 273V306M228 273V306" strokeWidth="1" />
    <circle cx="178" cy="226" r="21" strokeWidth="1.4" />
    <rect x="104" y="94" width="54" height="52" rx="8" strokeWidth="1.4" />
    <path d="M104 108H158M104 132H158" strokeWidth="1" />
    <circle cx="184" cy="120" r="13" strokeWidth="1.25" />
    <circle cx="422" cy="188" r="38" strokeWidth="1.5" />
    <rect x="401" y="130" width="42" height="18" rx="6" strokeWidth="1.25" />
    <rect x="401" y="228" width="42" height="18" rx="6" strokeWidth="1.25" />
    <rect x="364" y="167" width="18" height="42" rx="6" strokeWidth="1.25" />
    <rect x="462" y="167" width="18" height="42" rx="6" strokeWidth="1.25" />
  </g>
);

const FURNITURE_FILLS = [
  { match: /sofa|couch|armchair|chair|stool|bench|seating/i, fill: "#d49674", stroke: "#7d4b32" },
  { match: /bed|mattress/i, fill: "#d9d2c3", stroke: "#8a7d69" },
  { match: /rug|carpet/i, fill: "#e7d8c3", stroke: "#b39b7e" },
  { match: /table|desk|console|island|dining/i, fill: "#c7a479", stroke: "#775a38" },
  { match: /wardrobe|shelf|cabinet|storage|dresser|drawer|bookcase/i, fill: "#b9a288", stroke: "#6f5b47" },
  { match: /lamp|light|pendant|sconce/i, fill: "#e2c17f", stroke: "#9a7a3e" },
  { match: /plant|tree|flower/i, fill: "#a8b69a", stroke: "#56654c" },
  { match: /sink|bath|toilet|shower|tub/i, fill: "#d7e1de", stroke: "#71827e" },
  { match: /tv|screen|media|computer/i, fill: "#a7a6a1", stroke: "#4d4b48" },
];

function furnitureStyle(item) {
  const key = `${item.type ?? ""} ${item.name ?? ""}`;
  return (
    FURNITURE_FILLS.find((entry) => entry.match.test(key)) ?? {
      fill: "#ceb79e",
      stroke: "#755e48",
    }
  );
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function RealPlanArt({ room, furniture }) {
  const viewW = 600;
  const viewH = 400;
  const padX = 86;
  const padY = 66;
  const availableW = viewW - padX * 2;
  const availableH = viewH - padY * 2;

  const roomW = Number.isFinite(Number(room.width)) && Number(room.width) > 0 ? Number(room.width) : 8;
  const roomL =
    Number.isFinite(Number(room.length)) && Number(room.length) > 0 ? Number(room.length) : 6;
  const scale = Math.min(availableW / roomW, availableH / roomL);
  const drawW = roomW * scale;
  const drawH = roomL * scale;
  const originX = padX + (availableW - drawW) / 2;
  const originY = padY + (availableH - drawH) / 2;

  const gridStep = scale * (roomW >= 9 || roomL >= 9 ? 2 : 1);
  const gridLines = [];
  for (let x = originX + gridStep; x < originX + drawW - 4; x += gridStep) {
    gridLines.push(<line key={`vx-${x}`} x1={x} y1={originY} x2={x} y2={originY + drawH} />);
  }
  for (let y = originY + gridStep; y < originY + drawH - 4; y += gridStep) {
    gridLines.push(<line key={`hy-${y}`} x1={originX} y1={y} x2={originX + drawW} y2={y} />);
  }

  const items = Array.isArray(furniture) ? furniture : [];
  const ordered = [...items].sort((a, b) => {
    const aRug = /rug|carpet/i.test(`${a.type ?? ""} ${a.name ?? ""}`) ? 0 : 1;
    const bRug = /rug|carpet/i.test(`${b.type ?? ""} ${b.name ?? ""}`) ? 0 : 1;
    return aRug - bRug;
  });

  const doorX = Math.max(10, Math.min(drawW * 0.16, 58));
  const doorSpan = Math.min(52, Math.max(30, drawW * 0.16));

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      fill="none"
      className="h-full w-full"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <pattern id="plan-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="#27221d" strokeOpacity="0.11" strokeWidth="1" />
        </pattern>
        <linearGradient id="plan-floor" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f5ecdf" />
          <stop offset="100%" stopColor="#eadcc7" />
        </linearGradient>
        <filter id="plan-shadow" x="-10%" y="-10%" width="120%" height="130%">
          <feDropShadow dx="0" dy="12" stdDeviation="10" floodColor="#27221d" floodOpacity="0.14" />
        </filter>
      </defs>

      <g opacity="0.5">
        <path d="M30 36H18V24M570 36H582V24M30 364H18V376M570 364H582V376" stroke="#27221d" strokeWidth="1.2" />
      </g>
      <text x="30" y="356" fill="#74665a" fontSize="11" fontWeight="600" letterSpacing="0.14em">
        PLAN STUDY
      </text>

      <g filter="url(#plan-shadow)">
        <rect x={originX} y={originY} width={drawW} height={drawH} fill="url(#plan-floor)" />
        <rect
          x={originX}
          y={originY}
          width={drawW}
          height={drawH}
          fill="url(#plan-hatch)"
          opacity="0.55"
        />
        <g stroke="#27221d" strokeOpacity="0.08" strokeWidth="1">
          {gridLines}
        </g>
      </g>

      {/* Wall poché */}
      <rect
        x={originX - 5}
        y={originY - 5}
        width={drawW + 10}
        height={drawH + 10}
        stroke="#2c2621"
        strokeWidth="6"
      />
      <rect
        x={originX}
        y={originY}
        width={drawW}
        height={drawH}
        stroke="#fbf7f1"
        strokeOpacity="0.65"
        strokeWidth="1.2"
      />

      {/* Door opening and swing on the lower wall */}
      <g stroke="#2c2621" strokeLinecap="round">
        <line
          x1={originX + doorX + doorSpan}
          y1={originY + drawH}
          x2={originX + doorX + doorSpan * 2}
          y2={originY + drawH}
          stroke="#f3e9db"
          strokeWidth="7"
        />
        <line
          x1={originX + doorX + doorSpan}
          y1={originY + drawH}
          x2={originX + doorX + doorSpan}
          y2={originY + drawH - doorSpan * 0.88}
          strokeWidth="2"
        />
        <path
          d={`M ${originX + doorX + doorSpan} ${originY + drawH - doorSpan * 0.88} A ${
            doorSpan * 0.88
          } ${doorSpan * 0.88} 0 0 1 ${originX + doorX + doorSpan * 1.88} ${originY + drawH}`}
          strokeWidth="1.4"
          strokeDasharray="4 5"
          opacity="0.6"
        />
      </g>

      {/* Real furniture footprints */}
      {ordered.map((item, index) => {
        const itemX = Number(item.x);
        const itemY = Number(item.y);
        const itemW = Number(item.width);
        const itemH = Number(item.height);
        if (![itemX, itemY, itemW, itemH].every(Number.isFinite) || itemW <= 0 || itemH <= 0) {
          return null;
        }
        const cx = originX + clamp(itemX + itemW / 2, 0, roomW) * scale;
        const cy = originY + clamp(itemY + itemH / 2, 0, roomL) * scale;
        const w = Math.min(drawW, Math.max(5, itemW * scale));
        const h = Math.min(drawH, Math.max(5, itemH * scale));
        const rotation = Number.isFinite(Number(item.rotation)) ? Number(item.rotation) : 0;
        const style = furnitureStyle(item);
        const isRug = /rug|carpet/i.test(`${item.type ?? ""} ${item.name ?? ""}`);
        return (
          <g
            key={item.id ?? `${item.type}-${index}`}
            transform={`rotate(${rotation} ${cx} ${cy})`}
            opacity={item.hidden ? 0.35 : 1}
          >
            <rect
              x={cx - w / 2}
              y={cy - h / 2}
              width={w}
              height={h}
              rx={Math.min(8, Math.max(2.5, Math.min(w, h) * 0.18))}
              fill={style.fill}
              stroke={style.stroke}
              strokeWidth={isRug ? 1 : 1.6}
              strokeDasharray={isRug ? "5 4" : undefined}
              fillOpacity={isRug ? 0.55 : 0.94}
            />
            {!isRug && Math.min(w, h) > 14 && (
              <rect
                x={cx - w / 2 + 3}
                y={cy - h / 2 + 3}
                width={Math.max(0, w - 6)}
                height={Math.max(0, h - 6)}
                rx={Math.min(5, Math.max(1.5, Math.min(w, h) * 0.12))}
                fill="none"
                stroke="#fffdf9"
                strokeOpacity="0.35"
                strokeWidth="1"
              />
            )}
          </g>
        );
      })}

      {/* Registration marks */}
      <g stroke="#27221d" strokeOpacity="0.28" strokeWidth="1">
        <path d={`M${originX} ${originY - 22}V${originY - 14}M${originX - 8} ${originY - 22}H${originX + 8}`} />
        <path
          d={`M${originX + drawW} ${originY + drawH + 22}V${originY + drawH + 14}M${
            originX + drawW - 8
          } ${originY + drawH + 22}H${originX + drawW + 8}`}
        />
      </g>
    </svg>
  );
}

export default function RoomPlanArt({ className = "", room = null, furniture = null }) {
  if (room) {
    return (
      <div className={className}>
        <RealPlanArt room={room} furniture={furniture ?? []} />
      </div>
    );
  }

  return (
    <svg
      viewBox="0 0 590 380"
      fill="none"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {FALLBACK_PATHS}
      <g stroke="currentColor" strokeWidth="1" opacity="0.35">
        <path d="M26 40H14V28M564 40H576V28M26 340H14V352M564 340H576V352" />
      </g>
    </svg>
  );
}
