import { useState } from "react";
import { Lock } from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";

export function LockScreen() {
  const { workspace, unlock } = useWorkspace();
  const [passcode, setPasscode] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!passcode.trim()) return;
    setSubmitting(true);
    await unlock(passcode);
    setSubmitting(false);
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: 20,
        background:
          "radial-gradient(ellipse 70% 50% at 50% 0%, rgba(159,198,255,0.12), var(--g-bg) 70%)",
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="card"
        style={{ width: "100%", maxWidth: 380, padding: 26 }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            marginBottom: 14,
          }}
        >
          <div className="os-logo">◈</div>
          <div>
            <div style={{ fontWeight: 650, fontSize: 16 }}>
              {workspace.settings.workspaceName} OS
            </div>
            <div style={{ fontSize: 12, color: "var(--g-muted)" }}>
              Operator session locked
            </div>
          </div>
        </div>

        <label className="label">Operator Passcode</label>
        <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
          <input
            autoFocus
            type="password"
            className="input"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Enter passcode…"
          />
        </div>

        <button
          type="submit"
          className="btn btn-primary"
          style={{ width: "100%" }}
          disabled={submitting}
        >
          <Lock size={14} />
          {submitting ? "Unlocking…" : "Unlock Command Center"}
        </button>
      </form>
    </div>
  );
}
