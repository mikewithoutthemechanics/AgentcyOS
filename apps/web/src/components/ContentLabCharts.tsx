import { useState } from "react";

const GLYPHS: Record<string, string[]> = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  ".": ["000", "000", "000", "000", "000", "010", "010"],
  "x": ["00000", "00000", "10001", "01010", "00100", "01010", "10001"],
  "M": ["10001", "11011", "10101", "10001", "10001", "10001", "10001"],
  "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
};

export function DotMatrixGraphic({
  value,
  activeColor = "#ecf2fa",
  height = 42,
}: {
  value: string;
  activeColor?: string;
  height?: number;
}) {
  const chars = value.split("");
  const dotSize = 3.2;
  const gap = 5.4;
  const charGap = 7;

  let curX = 2;
  const placements: { ch: string; x: number; cols: number }[] = chars.map((ch) => {
    const rows = GLYPHS[ch] || GLYPHS["0"];
    const cols = rows[0].length;
    const item = { ch, x: curX, cols };
    curX += cols * gap + charGap;
    return item;
  });

  const totalWidth = Math.max(20, curX - charGap + 2);
  const totalHeight = 7 * gap + 2;

  return (
    <svg
      viewBox={`0 0 ${totalWidth} ${totalHeight}`}
      style={{
        width: "auto",
        height,
        maxWidth: "100%",
        display: "block",
      }}
      aria-label={value}
    >
      {placements.map(({ ch, x }, ci) => {
        const rows = GLYPHS[ch] || GLYPHS["0"];
        return rows.map((row, r) =>
          row.split("").map((cell, c) =>
            cell === "1" ? (
              <circle
                key={`${ci}-${r}-${c}`}
                cx={x + c * gap + dotSize / 2}
                cy={2 + r * gap + dotSize / 2}
                r={dotSize / 2}
                fill={activeColor}
              />
            ) : null
          )
        );
      })}
    </svg>
  );
}

export function DotCompareBar({
  leftLabel,
  rightLabel,
  countText,
  leftFilled = 6,
  rightFilled = 9,
  totalDots = 10,
}: {
  leftLabel: string;
  rightLabel: string;
  countText: string;
  leftFilled?: number;
  rightFilled?: number;
  totalDots?: number;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, width: "100%" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <div style={{ display: "flex", gap: 3 }}>
          {Array.from({ length: totalDots }).map((_, i) => (
            <span
              key={`l-${i}`}
              style={{
                width: 3.5,
                height: 3.5,
                borderRadius: "50%",
                background: i < leftFilled ? "rgba(236, 242, 250, 0.72)" : "rgba(255, 255, 255, 0.12)",
              }}
            />
          ))}
        </div>
        <div style={{ display: "flex", gap: 3 }}>
          {Array.from({ length: totalDots }).map((_, i) => (
            <span
              key={`r-${i}`}
              style={{
                width: 3.5,
                height: 3.5,
                borderRadius: "50%",
                background: i < rightFilled ? "rgba(236, 242, 250, 0.92)" : "rgba(255, 255, 255, 0.12)",
              }}
            />
          ))}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 10.5,
          color: "var(--g-dim)",
        }}
      >
        <span>{leftLabel}</span>
        <span>{rightLabel}</span>
        <span className="tabular">{countText}</span>
      </div>
    </div>
  );
}

export interface CreatorNodeItem {
  id: string;
  handle: string;
  name: string;
  niche: string;
  x: number;
  y: number;
  reach: string;
  signal: string;
  featured?: boolean;
}

export function CreatorNetworkGraph({
  creators,
  selectedId,
  onSelect,
}: {
  creators: CreatorNodeItem[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const [hoverId, setHoverId] = useState<string | null>(null);
  const activeId = hoverId || selectedId;

  const edges: [number, number][] = [];
  for (let i = 0; i < creators.length; i++) {
    if (i + 1 < creators.length) edges.push([i, i + 1]);
    if (i + 2 < creators.length && i % 2 === 0) edges.push([i, i + 2]);
  }
  if (creators.length >= 4) edges.push([0, creators.length - 1]);

  return (
    <svg
      viewBox="0 0 320 210"
      style={{ width: "100%", height: 210, display: "block" }}
    >
      {edges.map(([aIdx, bIdx], idx) => {
        const a = creators[aIdx];
        const b = creators[bIdx];
        if (!a || !b) return null;
        const highlighted = a.id === activeId || b.id === activeId;
        return (
          <line
            key={idx}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={
              highlighted
                ? "rgba(159, 198, 255, 0.55)"
                : "rgba(255, 255, 255, 0.11)"
            }
            strokeWidth={highlighted ? 1.3 : 0.9}
          />
        );
      })}

      {creators.map((c) => {
        const isActive = c.id === activeId;
        const showPill = c.featured || isActive;
        const pillWidth = Math.max(76, c.handle.length * 6.4 + 14);
        return (
          <g
            key={c.id}
            style={{ cursor: "pointer" }}
            onMouseEnter={() => setHoverId(c.id)}
            onMouseLeave={() => setHoverId(null)}
            onClick={() => onSelect(c.id)}
          >
            {(isActive || c.featured) && (
              <circle
                cx={c.x}
                cy={c.y}
                r={isActive ? 13 : 10}
                fill="rgba(159, 198, 255, 0.18)"
              />
            )}
            <circle
              cx={c.x}
              cy={c.y}
              r={isActive ? 5.5 : c.featured ? 4.8 : 4}
              fill={isActive ? "#ffffff" : c.featured ? "#9fc6ff" : "#5f86c9"}
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="1"
            />
            {showPill && (
              <g transform={`translate(${Math.min(Math.max(c.x, pillWidth / 2 + 4), 316 - pillWidth / 2)}, ${c.y - 18})`}>
                <rect
                  x={-pillWidth / 2}
                  y={-10}
                  width={pillWidth}
                  height={18}
                  rx={9}
                  fill="rgba(18, 20, 26, 0.85)"
                  stroke="rgba(255, 255, 255, 0.16)"
                />
                <text
                  x={0}
                  y={2.5}
                  textAnchor="middle"
                  fill="#ecf2fa"
                  fontSize="9.5"
                  fontWeight="500"
                  fontFamily="Inter, system-ui, sans-serif"
                >
                  {c.handle}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export interface BreakoutPoint {
  id: string;
  dayOffset: number; // 0..14 (14d ago -> now)
  ratio: number; // 0.1..10
  label: string;
  creator: string;
  multiplier: string;
  isBreakout?: boolean;
}

export function BreakoutsScatterplot({
  points,
  selectedId,
  onSelect,
}: {
  points: BreakoutPoint[];
  selectedId?: string;
  onSelect?: (p: BreakoutPoint) => void;
}) {
  const [hovered, setHovered] = useState<BreakoutPoint | null>(null);

  const w = 320;
  const h = 196;
  const padL = 32;
  const padR = 24;
  const padT = 14;
  const padB = 26;

  function px(dayOffset: number) {
    return padL + (dayOffset / 14) * (w - padL - padR);
  }

  // Log10 scale from 0.1 to 10
  function py(ratio: number) {
    const clamped = Math.max(0.1, Math.min(10, ratio));
    const norm = (Math.log10(clamped) - Math.log10(0.1)) / (Math.log10(10) - Math.log10(0.1));
    return h - padB - norm * (h - padT - padB);
  }

  const yTicks = [10, 5, 3, 2, 1, 0.5, 0.2, 0.1];
  const xMid = px(7);

  return (
    <div
      style={{
        position: "relative",
        background: "rgba(10, 12, 17, 0.72)",
        borderRadius: 14,
        border: "1px solid rgba(255, 255, 255, 0.08)",
        overflow: "hidden",
      }}
    >
      <svg
        viewBox={`0 0 ${w} ${h}`}
        style={{ width: "100%", height: 196, display: "block" }}
      >
        {/* Last 7 days shaded panel */}
        <rect
          x={xMid}
          y={padT}
          width={w - padR - xMid}
          height={h - padT - padB}
          fill="rgba(255, 255, 255, 0.04)"
        />
        <text
          x={xMid + 6}
          y={padT + 11}
          fill="#98a2b3"
          fontSize="9.5"
          fontWeight="500"
          fontFamily="Inter, system-ui, sans-serif"
        >
          Last 7 days
        </text>

        {/* Horizontal log ticks */}
        {yTicks.map((t) => {
          const y = py(t);
          const isThreshold = t === 3;
          const isBaseline = t === 1;
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={w - padR}
                y2={y}
                stroke={
                  isThreshold
                    ? "rgba(255, 255, 255, 0.35)"
                    : isBaseline
                      ? "rgba(255, 255, 255, 0.2)"
                      : "rgba(255, 255, 255, 0.07)"
                }
                strokeDasharray={isThreshold ? "3 3" : undefined}
              />
              <text
                x={padL - 5}
                y={y + 3}
                textAnchor="end"
                fill="#737c8b"
                fontSize="8.5"
                fontFamily="Inter, system-ui, sans-serif"
              >
                {t}x
              </text>
              {(t === 3 || t === 1 || t === 0.3 || t === 0.1) && (
                <text
                  x={w - padR + 4}
                  y={y + 3}
                  textAnchor="start"
                  fill="#737c8b"
                  fontSize="8.5"
                  fontFamily="Inter, system-ui, sans-serif"
                >
                  {t}x
                </text>
              )}
            </g>
          );
        })}

        {/* X ticks */}
        <text x={padL} y={h - 8} fill="#737c8b" fontSize="9">
          14d ago
        </text>
        <text x={xMid} y={h - 8} textAnchor="middle" fill="#737c8b" fontSize="9">
          7d
        </text>
        <text x={w - padR} y={h - 8} textAnchor="end" fill="#737c8b" fontSize="9">
          now
        </text>

        {points.map((pt) => {
          const cx = px(pt.dayOffset);
          const cy = py(pt.ratio);
          const active = hovered?.id === pt.id || selectedId === pt.id;
          return (
            <g
              key={pt.id}
              style={{ cursor: "pointer" }}
              onMouseEnter={() => setHovered(pt)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => onSelect?.(pt)}
            >
              {pt.isBreakout && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={active ? 9 : 7}
                  fill="rgba(159, 198, 255, 0.22)"
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={pt.isBreakout ? 3.8 : 2.2}
                fill={
                  pt.isBreakout
                    ? "#9fc6ff"
                    : active
                      ? "#ecf2fa"
                      : "rgba(168, 178, 193, 0.45)"
                }
              />
            </g>
          );
        })}
      </svg>

      {hovered && (
        <div
          style={{
            position: "absolute",
            top: 8,
            left: 38,
            background: "rgba(15, 17, 22, 0.94)",
            border: "1px solid rgba(159, 198, 255, 0.35)",
            borderRadius: 8,
            padding: "4px 9px",
            fontSize: 11,
            pointerEvents: "none",
          }}
        >
          <span style={{ fontWeight: 600, color: "#ecf2fa" }}>
            {hovered.creator}
          </span>{" "}
          <span style={{ color: "#9fc6ff" }}>{hovered.multiplier}</span> ·{" "}
          <span style={{ color: "#98a2b3" }}>{hovered.label}</span>
        </div>
      )}
    </div>
  );
}
