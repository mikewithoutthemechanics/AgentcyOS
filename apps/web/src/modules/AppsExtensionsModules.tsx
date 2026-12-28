import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  Cpu,
  Layers,
  Plus,
  Sparkles,
  Wrench,
} from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";

export function StudioModule() {
  const { workspace, notify } = useWorkspace();
  const navigate = useNavigate();

  const assets = [
    {
      title: "Core Agency Offer & Guarantee",
      tag: "Offer Deck",
      desc: "14-Day Compliance Evidence Pack Sprint — R42,000 fixed scope with zero autonomous outbound risk.",
      path: "/knowledge",
    },
    {
      title: "FounderOS Visual Identity & Voice",
      tag: "Brand Guide",
      desc: "Sharp, verifiable metrics first (15 hrs/wk saved). Operator-grade tone without generic AI hype.",
      path: "/content",
    },
    {
      title: "Approval Gate Walkthrough Deck",
      tag: "Sales Enablement",
      desc: "1-click Approval Drawer proof slides used by Scout on qualified discovery calls.",
      path: "/prospects",
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 600 }}>Studio</h1>
          <p style={{ fontSize: 12.5, color: "var(--g-muted)" }}>
            Brand voice, packaged agency offers & client-ready enablement assets
          </p>
        </div>
        <button
          className="btn btn-primary btn-sm"
          onClick={() => navigate("/content")}
        >
          <Sparkles size={13} /> Open Content Lab
        </button>
      </div>

      <div className="grid-3">
        {assets.map((a) => (
          <div
            key={a.title}
            className="card"
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div>
              <span className="pill pill-gold" style={{ marginBottom: 8 }}>
                {a.tag}
              </span>
              <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 6 }}>
                {a.title}
              </div>
              <p style={{ fontSize: 13, color: "var(--g-muted)" }}>{a.desc}</p>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                className="btn btn-sm"
                onClick={() => navigate(a.path)}
              >
                <Layers size={12} /> Inspect
              </button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => notify(`Copied "${a.title}" brief to clipboard`)}
              >
                Copy brief
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-title" style={{ marginBottom: 10 }}>
          Workspace Brand Settings
        </div>
        <div className="grid-3">
          <div className="well">
            <div className="label">Workspace</div>
            <div style={{ fontWeight: 600 }}>
              {workspace.settings.workspaceName}
            </div>
          </div>
          <div className="well">
            <div className="label">Operator</div>
            <div style={{ fontWeight: 600 }}>
              {workspace.settings.operatorName}
            </div>
          </div>
          <div className="well">
            <div className="label">Currency</div>
            <div style={{ fontWeight: 600 }}>{workspace.settings.currency}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SkillsModule() {
  const { notify } = useWorkspace();
  const [skills, setSkills] = useState([
    {
      id: "sk_1",
      name: "POPIA / FSCA Compliance Triage",
      owner: "Forge",
      scope: "Brain + Client PDFs",
      enabled: true,
    },
    {
      id: "sk_2",
      name: "Approval-Gated LinkedIn & Email Send",
      owner: "Scout",
      scope: "Outbound Funnel",
      enabled: true,
    },
    {
      id: "sk_3",
      name: "Creator Breakout Velocity Scanner",
      owner: "Quill",
      scope: "Content Lab",
      enabled: true,
    },
    {
      id: "sk_4",
      name: "Claude Code Skills Brief Generator",
      owner: "Quill",
      scope: "Content Lab -> Ideas",
      enabled: true,
    },
    {
      id: "sk_5",
      name: "Provider Cost Anomaly Guard",
      owner: "Ledger",
      scope: "Usage & Billing",
      enabled: false,
    },
  ]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 600 }}>Skills</h1>
          <p style={{ fontSize: 12.5, color: "var(--g-muted)" }}>
            Reusable agent capabilities & governance skill modules
          </p>
        </div>
        <button
          className="btn btn-primary btn-sm"
          onClick={() => notify("Custom skill template ready in Brain Notes")}
        >
          <Plus size={13} /> New Skill
        </button>
      </div>

      <div className="grid-2">
        {skills.map((sk) => (
          <div
            key={sk.id}
            className="card"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  background: "var(--g-accent-soft)",
                  color: "var(--g-accent)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Wrench size={15} />
              </div>
              <div>
                <div style={{ fontWeight: 600 }}>{sk.name}</div>
                <div style={{ fontSize: 12, color: "var(--g-muted)" }}>
                  Owner: {sk.owner} · Scope: {sk.scope}
                </div>
              </div>
            </div>
            <button
              className={`btn btn-sm ${
                sk.enabled ? "btn-accent" : "btn-ghost"
              }`}
              onClick={() =>
                setSkills((prev) =>
                  prev.map((x) =>
                    x.id === sk.id ? { ...x, enabled: !x.enabled } : x
                  )
                )
              }
            >
              {sk.enabled ? "Enabled" : "Off"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ComputeModule() {
  const { workspace, mode, testConnection } = useWorkspace();
  const navigate = useNavigate();

  const activeCount = workspace.connections.filter(
    (c) => c.status === "connected" || c.status === "configured"
  ).length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 600 }}>Compute</h1>
          <p style={{ fontSize: 12.5, color: "var(--g-muted)" }}>
            Execution runtime, AI model endpoints & database probes
          </p>
        </div>
        <button
          className="btn btn-sm"
          onClick={() => navigate("/connections")}
        >
          Manage Keys
        </button>
      </div>

      <div className="grid-3">
        <div className="card kpi-card">
          <div className="kpi-label">Active Runtime</div>
          <div className="kpi-value" style={{ fontSize: 22 }}>
            {mode === "local-api" ? "Local Node / Go" : "Browser + Cloud"}
          </div>
          <div className="kpi-sub">Zero-config dual-mode parity</div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-label">Configured Endpoints</div>
          <div className="kpi-value tabular">
            {activeCount} / {workspace.connections.length}
          </div>
          <div className="kpi-sub">Providers & infrastructure</div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-label">Health</div>
          <div
            className="kpi-value"
            style={{ fontSize: 22, color: "var(--g-ok)" }}
          >
            Healthy
          </div>
          <div className="kpi-sub">All agent workers responsive</div>
        </div>
      </div>

      <div className="card" style={{ display: "grid", gap: 10 }}>
        <div className="card-title">Connected Compute Nodes</div>
        {workspace.connections.map((c) => (
          <div
            key={c.id}
            className="item-card"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Cpu size={16} color="var(--g-accent)" />
              <div>
                <div style={{ fontWeight: 600 }}>{c.name}</div>
                <div style={{ fontSize: 12, color: "var(--g-dim)" }}>
                  {c.provider} · {c.lastMessage}
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {c.status === "connected" && (
                <span className="pill pill-ok">
                  <CheckCircle2 size={11} /> Connected
                </span>
              )}
              <button
                className="btn btn-sm"
                onClick={() => testConnection(c.id)}
              >
                Probe
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
