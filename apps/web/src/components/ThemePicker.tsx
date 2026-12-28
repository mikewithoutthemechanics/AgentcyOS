import { useEffect, useState } from "react";
import { Palette } from "lucide-react";

export type GroundTheme = "grey" | "black" | "dots" | "white";
export type AccentTheme = "ice" | "mint" | "lime" | "ember" | "gold";

export const GROUNDS: { id: GroundTheme; label: string; swatch: string }[] = [
  { id: "grey", label: "Grey", swatch: "#18191d" },
  { id: "black", label: "Black", swatch: "#030304" },
  { id: "dots", label: "Dots", swatch: "radial-gradient(#424856 1.5px, #12141a 1.5px)" },
  { id: "white", label: "White", swatch: "#e8e8eb" },
];

export const ACCENTS: { id: AccentTheme; label: string; swatch: string }[] = [
  { id: "ice", label: "Ice", swatch: "#9fc6ff" },
  { id: "mint", label: "Mint", swatch: "#7bf0c8" },
  { id: "lime", label: "Lime", swatch: "#d4fc79" },
  { id: "ember", label: "Ember", swatch: "#ffa07a" },
  { id: "gold", label: "Gold", swatch: "#f5b841" },
];

export function useFounderTheme() {
  const [ground, setGround] = useState<GroundTheme>(() => {
    try {
      return (localStorage.getItem("agentcyos_ground") as GroundTheme) || "grey";
    } catch {
      return "grey";
    }
  });
  const [accent, setAccent] = useState<AccentTheme>(() => {
    try {
      return (localStorage.getItem("agentcyos_accent") as AccentTheme) || "ice";
    } catch {
      return "ice";
    }
  });

  useEffect(() => {
    document.documentElement.dataset.ground = ground;
    try {
      localStorage.setItem("agentcyos_ground", ground);
    } catch {
      // ignore
    }
  }, [ground]);

  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    try {
      localStorage.setItem("agentcyos_accent", accent);
    } catch {
      // ignore
    }
  }, [accent]);

  return { ground, setGround, accent, setAccent };
}

export function ThemePicker({
  ground,
  setGround,
  accent,
  setAccent,
}: {
  ground: GroundTheme;
  setGround: (g: GroundTheme) => void;
  accent: AccentTheme;
  setAccent: (a: AccentTheme) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div style={{ position: "relative" }}>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={() => setOpen((o) => !o)}
        title="Appearance & Ground Theme"
      >
        <Palette size={15} />
      </button>

      {open && (
        <>
          <div
            style={{ position: "fixed", inset: 0, zIndex: 55 }}
            onClick={() => setOpen(false)}
          />
          <div
            style={{
              position: "absolute",
              right: 0,
              top: "calc(100% + 8px)",
              width: 248,
              background: "var(--g-float)",
              border: "1px solid var(--g-line-strong)",
              borderRadius: 16,
              padding: 14,
              zIndex: 60,
              boxShadow: "var(--gl-shadow)",
              backdropFilter: "blur(24px)",
              display: "grid",
              gap: 12,
            }}
          >
            <div>
              <div className="label" style={{ marginBottom: 6 }}>
                Ground
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                {GROUNDS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    className={`btn btn-sm ${
                      ground === g.id ? "btn-accent" : ""
                    }`}
                    onClick={() => setGround(g.id)}
                    style={{ justifyContent: "flex-start", gap: 8 }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: "50%",
                        background: g.swatch,
                        border: "1px solid rgba(255,255,255,0.28)",
                      }}
                    />
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="label" style={{ marginBottom: 6 }}>
                Accent
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {ACCENTS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAccent(a.id)}
                    title={a.label}
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: "50%",
                      background: a.swatch,
                      border:
                        accent === a.id
                          ? "2px solid #ffffff"
                          : "1px solid rgba(255,255,255,0.25)",
                      boxShadow:
                        accent === a.id
                          ? `0 0 12px ${a.swatch}`
                          : undefined,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
