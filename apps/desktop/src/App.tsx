import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8801";

export default function App() {
  const [apiOk, setApiOk] = useState<boolean | null>(null);

  useEffect(() => {
    fetch(`${API_URL}/health`)
      .then((r) => setApiOk(r.ok))
      .catch(() => setApiOk(false));
  }, []);

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 16,
        background:
          "radial-gradient(ellipse at top, rgba(212,180,131,0.12), transparent 60%)",
      }}
    >
      <div style={{ fontSize: 48, color: "var(--accent)" }}>◈</div>
      <h1 style={{ fontSize: 28, fontWeight: 650, letterSpacing: "-0.03em" }}>
        AgentcyOS
      </h1>
      <p style={{ color: "var(--muted)", fontSize: 15 }}>
        Desktop shell · Phase 0 foundation
      </p>
      <div
        style={{
          marginTop: 12,
          padding: "8px 16px",
          borderRadius: 999,
          border: "1px solid var(--border)",
          background: "var(--card)",
          fontSize: 13,
          color: apiOk === null ? "var(--muted)" : apiOk ? "#4ade80" : "#f87171",
        }}
      >
        {apiOk === null
          ? "Checking API…"
          : apiOk
            ? "API connected"
            : "API offline — start services/api"}
      </div>
      <p style={{ marginTop: 24, fontSize: 12, color: "var(--muted)" }}>
        Web UI also available at http://127.0.0.1:5173
      </p>
    </div>
  );
}
