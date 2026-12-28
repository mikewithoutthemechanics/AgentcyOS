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
};

export function DotMatrixGraphic({
  value,
  activeColor = "#67e8f9",
  dimColor = "rgba(148, 163, 184, 0.14)",
}: {
  value: string;
  activeColor?: string;
  dimColor?: string;
}) {
  const chars = value.split("");
  const dotSize = 3.2;
  const gap = 5.6;
  const charGap = 10;
  const charWidth = 5 * gap;
  const totalWidth = chars.length * charWidth + Math.max(0, chars.length - 1) * charGap;
  const totalHeight = 7 * gap;

  return (
    <svg
      viewBox={`0 0 ${totalWidth + 4} ${totalHeight + 4}`}
      style={{
        width: "auto",
        height: 44,
        maxWidth: "100%",
        display: "block",
      }}
      aria-label={value}
    >
      {chars.map((ch, ci) => {
        const rows = GLYPHS[ch] || GLYPHS["0"];
        const offsetX = 2 + ci * (charWidth + charGap);
        return rows.map((row, r) =>
          row.split("").map((cell, c) => {
            const on = cell === "1";
            return (
              <circle
                key={`${ci}-${r}-${c}`}
                cx={offsetX + c * gap + dotSize / 2}
                cy={2 + r * gap + dotSize / 2}
                r={on ? dotSize / 2 : dotSize / 2.6}
                fill={on ? activeColor : dimColor}
              />
            );
          })
        );
      })}
    </svg>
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
      viewBox="0 0 340 165"
      style={{ width: "100%", height: 165, display: "block" }}
    >
      <defs>
        <radialGradient id="cnGlow" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="rgba(56, 189, 248, 0.22)" />
          <stop offset="100%" stopColor="rgba(15, 23, 42, 0)" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="340" height="165" fill="url(#cnGlow)" rx="8" />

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
                ? "rgba(103, 232, 249, 0.72)"
                : "rgba(148, 163, 184, 0.22)"
            }
            strokeWidth={highlighted ? 1.6 : 1}
          />
        );
      })}

      {creators.map((c) => {
        const isActive = c.id === activeId;
        return (
          <g
            key={c.id}
            style={{ cursor: "pointer" }}
            onMouseEnter={() => setHoverId(c.id)}
            onMouseLeave={() => setHoverId(null)}
            onClick={() => onSelect(c.id)}
          >
            {isActive && (
              <circle
                cx={c.x}
                cy={c.y}
                r={13}
                fill="rgba(56, 189, 248, 0.16)"
                stroke="rgba(103, 232, 249, 0.45)"
                strokeWidth="1"
              />
            )}
            <circle
              cx={c.x}
              cy={c.y}
              r={isActive ? 6 : 4.5}
              fill={isActive ? "#67e8f9" : "#38bdf8"}
              stroke="#0c1520"
              strokeWidth="1.5"
            />
            <text
              x={c.x}
              y={c.y + 16}
              textAnchor="middle"
              fill={isActive ? "#f8fafc" : "#94a3b8"}
              fontSize="10"
              fontWeight={isActive ? 600 : 500}
              fontFamily="Inter, system-ui, sans-serif"
            >
              {c.handle}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export interface BreakoutPoint {
  id: string;
  dayOffset: number; // 0..6 (Last 7 days)
  velocity: number; // 0..100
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
  const h = 148;
  const padL = 24;
  const padR = 16;
  const padT = 18;
  const padB = 26;

  function px(dayOffset: number) {
    return padL + (dayOffset / 6) * (w - padL - padR);
  }
  function py(vel: number) {
    return h - padB - (vel / 100) * (h - padT - padB);
  }

  return (
    <div style={{ position: "relative" }}>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        style={{ width: "100%", height: 148, display: "block" }}
      >
        {/* Subtle horizontal reference lines */}
        {[25, 55, 80].map((level) => (
          <line
            key={level}
            x1={padL}
            y1={py(level)}
            x2={w - padR}
            y2={py(level)}
            stroke={
              level === 80
                ? "rgba(103, 232, 249, 0.25)"
                : "rgba(148, 163, 184, 0.1)"
            }
            strokeDasharray={level === 80 ? "3 3" : undefined}
          />
        ))}

        {/* X axis ticks */}
        {["6d", "5d", "4d", "3d", "2d", "1d", "Now"].map((lbl, i) => (
          <text
            key={lbl}
            x={px(i)}
            y={h - 7}
            textAnchor="middle"
            fill="#64748b"
            fontSize="9.5"
            fontFamily="Inter, system-ui, sans-serif"
          >
            {lbl}
          </text>
        ))}

        {points.map((pt) => {
          const cx = px(pt.dayOffset);
          const cy = py(pt.velocity);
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
                  r={active ? 13 : 10}
                  fill="rgba(34, 211, 238, 0.14)"
                  stroke="rgba(103, 232, 249, 0.45)"
                  strokeWidth="1"
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={pt.isBreakout ? 5 : active ? 4.5 : 3.3}
                fill={
                  pt.isBreakout
                    ? "#67e8f9"
                    : active
                      ? "#93c5fd"
                      : "rgba(148, 163, 184, 0.55)"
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
            top: 6,
            right: 8,
            background: "rgba(10, 14, 22, 0.94)",
            border: "1px solid rgba(103, 232, 249, 0.35)",
            borderRadius: 7,
            padding: "5px 9px",
            fontSize: 11,
            pointerEvents: "none",
          }}
        >
          <div style={{ fontWeight: 600, color: "#f8fafc" }}>
            {hovered.creator} ·{" "}
            <span style={{ color: "#67e8f9" }}>{hovered.multiplier}</span>
          </div>
          <div style={{ color: "#94a3b8" }}>{hovered.label}</div>
        </div>
      )}
    </div>
  );
}
