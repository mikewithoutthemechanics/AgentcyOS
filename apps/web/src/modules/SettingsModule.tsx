import { useEffect, useRef, useState } from "react";
import { Download, Lock, Palette, RotateCcw, Shield, Upload } from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { ApprovalPolicy, WorkspaceState } from "../types";
import { ACCENTS, GROUNDS, useFounderTheme } from "../components/ThemePicker";

export function SettingsModule() {
  const { ground, setGround, accent, setAccent } = useFounderTheme();
  const {
    workspace,
    apiStatus,
    mode,
    updateSettings,
    configurePasscode,
    lockNow,
    replaceWorkspace,
    notify,
  } = useWorkspace();

  const importRef = useRef<HTMLInputElement | null>(null);

  const [wsName, setWsName] = useState(workspace.settings.workspaceName);
  const [opName, setOpName] = useState(workspace.settings.operatorName);
  const [opRole, setOpRole] = useState(workspace.settings.operatorRole);
  const [currency, setCurrency] = useState(workspace.settings.currency);
  const [policy, setPolicy] = useState<ApprovalPolicy>(
    workspace.settings.approvalPolicy
  );
  const [newPasscode, setNewPasscode] = useState("");

  useEffect(() => {
    setWsName(workspace.settings.workspaceName);
    setOpName(workspace.settings.operatorName);
    setOpRole(workspace.settings.operatorRole);
    setCurrency(workspace.settings.currency);
    setPolicy(workspace.settings.approvalPolicy);
  }, [workspace.settings]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    await updateSettings({
      workspaceName: wsName.trim() || "Agentcy",
      operatorName: opName.trim() || "Operator",
      operatorRole: opRole.trim() || "Founder",
      currency,
      approvalPolicy: policy,
    });
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `agentcyos-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify("Backup exported");
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as WorkspaceState;
      if (!parsed || !Array.isArray(parsed.agents)) {
        throw new Error("Invalid workspace file");
      }
      await replaceWorkspace({ workspace: parsed });
    } catch {
      notify("Invalid backup JSON file", "err");
    }
    e.target.value = "";
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 920 }}>
      {/* FounderOS Appearance */}
      <div className="card" style={{ display: "grid", gap: 14 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <span className="card-title">
            <Palette size={13} style={{ verticalAlign: "middle", marginRight: 6 }} />
            FounderOS Glass Appearance
          </span>
          <span className="pill">
            {ground} · {accent}
          </span>
        </div>

        <div className="grid-2">
          <div>
            <div className="label">Ground Surface</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {GROUNDS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`btn btn-sm ${
                    ground === g.id ? "btn-accent" : ""
                  }`}
                  onClick={() => setGround(g.id)}
                >
                  <span
                    style={{
                      width: 11,
                      height: 11,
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
            <div className="label">Accent Glow</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {ACCENTS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`btn btn-sm ${
                    accent === a.id ? "btn-accent" : ""
                  }`}
                  onClick={() => setAccent(a.id)}
                >
                  <span
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: "50%",
                      background: a.swatch,
                    }}
                  />
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Workspace & Operator */}
      <form
        onSubmit={saveProfile}
        className="card"
        style={{ display: "grid", gap: 14 }}
      >
        <div className="card-header" style={{ marginBottom: 0 }}>
          <span className="card-title">Workspace & Operator Profile</span>
          <button type="submit" className="btn btn-primary btn-sm">
            Save Profile & Policy
          </button>
        </div>

        <div className="grid-2">
          <div>
            <label className="label">Workspace / Agency Name</label>
            <input
              className="input"
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Primary Currency</label>
            <select
              className="select"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              <option value="ZAR">ZAR (R)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
        </div>

        <div className="grid-2">
          <div>
            <label className="label">Operator Name</label>
            <input
              className="input"
              value={opName}
              onChange={(e) => setOpName(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Role</label>
            <input
              className="input"
              value={opRole}
              onChange={(e) => setOpRole(e.target.value)}
            />
          </div>
        </div>

        <div style={{ borderTop: "1px solid var(--border)", paddingTop: 14 }}>
          <div className="card-title" style={{ marginBottom: 10 }}>
            Approval Gate Policy
          </div>
          <div style={{ display: "grid", gap: 8 }}>
            {(
              [
                ["outboundEmail", "Require approval before sending outbound emails / DMs"],
                ["publishContent", "Require approval before scheduling or publishing content"],
                ["billingInvoiceSend", "Require approval before sending client invoices"],
                ["pipelineStageWonLost", "Require approval before marking deals Won or Lost"],
                ["knowledgeDelete", "Require approval before archiving Brain documents"],
              ] as [keyof ApprovalPolicy, string][]
            ).map(([key, label]) => (
              <label
                key={key}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  cursor: "pointer",
                  fontSize: 13.5,
                }}
              >
                <input
                  type="checkbox"
                  checked={policy[key]}
                  onChange={(e) =>
                    setPolicy((prev) => ({ ...prev, [key]: e.target.checked }))
                  }
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>
      </form>

      {/* Security / Passcode Auth */}
      <div className="card" style={{ display: "grid", gap: 12 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <span className="card-title">
            <Shield size={13} style={{ verticalAlign: "middle", marginRight: 5 }} />
            Operator Passcode Lock
          </span>
          <span
            className={`pill ${
              workspace.settings.lockEnabled ? "pill-ok" : ""
            }`}
          >
            {workspace.settings.lockEnabled ? "Lock Active" : "Unlocked Mode"}
          </span>
        </div>
        <p style={{ fontSize: 13, color: "var(--text-muted)" }}>
          Protect this workspace with a local passcode (uses signed HMAC session tokens when connected to the local API, or SHA-256 browser lock offline).
        </p>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <input
            type="password"
            className="input"
            style={{ maxWidth: 260 }}
            value={newPasscode}
            onChange={(e) => setNewPasscode(e.target.value)}
            placeholder="New passcode (min 4 chars)…"
          />
          <button
            className="btn btn-primary btn-sm"
            onClick={async () => {
              const ok = await configurePasscode(true, newPasscode);
              if (ok) setNewPasscode("");
            }}
          >
            {workspace.settings.lockEnabled ? "Update Passcode" : "Enable Lock"}
          </button>
          {workspace.settings.lockEnabled && (
            <>
              <button className="btn btn-sm" onClick={lockNow}>
                <Lock size={13} /> Lock Now
              </button>
              <button
                className="btn btn-danger btn-sm"
                onClick={() => configurePasscode(false)}
              >
                Disable Lock
              </button>
            </>
          )}
        </div>
      </div>

      {/* Backup & Reset */}
      <div className="card" style={{ display: "grid", gap: 12 }}>
        <div className="card-title">Local-First Data & Backups</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn btn-sm" onClick={exportBackup}>
            <Download size={14} /> Export JSON Backup
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            style={{ display: "none" }}
            onChange={handleImport}
          />
          <button
            className="btn btn-sm"
            onClick={() => importRef.current?.click()}
          >
            <Upload size={14} /> Import Backup
          </button>
          <button
            className="btn btn-sm"
            onClick={() => replaceWorkspace({ mode: "reset_starter" })}
          >
            <RotateCcw size={14} /> Reset Starter Data
          </button>
          <button
            className="btn btn-danger btn-sm"
            onClick={() => replaceWorkspace({ mode: "reset_empty" })}
          >
            Clear All Data (Start Empty)
          </button>
        </div>
      </div>

      {/* Diagnostics */}
      <div className="card">
        <div className="card-title" style={{ marginBottom: 10 }}>
          System Diagnostics
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 10,
            fontSize: 13,
          }}
        >
          <div>
            <div style={{ color: "var(--text-dim)", fontSize: 11.5 }}>Mode</div>
            <div>{mode}</div>
          </div>
          <div>
            <div style={{ color: "var(--text-dim)", fontSize: 11.5 }}>API Service</div>
            <div>{apiStatus ? `${apiStatus.service} v${apiStatus.version}` : "Offline"}</div>
          </div>
          <div>
            <div style={{ color: "var(--text-dim)", fontSize: 11.5 }}>Runtime</div>
            <div>{apiStatus ? `${apiStatus.go} · ${apiStatus.platform}` : "Browser"}</div>
          </div>
          <div>
            <div style={{ color: "var(--text-dim)", fontSize: 11.5 }}>Infra Probes</div>
            <div>
              Postgres: {apiStatus?.postgres || "n/a"} · Redis: {apiStatus?.redis || "n/a"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
