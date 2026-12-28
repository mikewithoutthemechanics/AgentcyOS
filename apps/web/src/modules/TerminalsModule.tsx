import { useState } from "react";
import { Play, Plus, Terminal as TerminalIcon } from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { uid } from "../lib/format";

interface TermPane {
  id: string;
  title: string;
  agent: string;
  lines: string[];
}

export function TerminalsModule() {
  const { workspace, mode, notify } = useWorkspace();

  const [panes, setPanes] = useState<TermPane[]>(() => [
    {
      id: "term_ops",
      title: "atlas-ops-runtime",
      agent: "Atlas",
      lines: [
        `AgentcyOS v0.2.0 FounderOS Shell (${mode} persistence)`,
        `Workspace: ${workspace.settings.workspaceName} · Currency: ${workspace.settings.currency}`,
        `Loaded ${workspace.agents.length} agents, ${workspace.knowledge.length} Brain files, ${workspace.prospects.length} funnel accounts.`,
        `Type "help", "status", "agents", "approvals", "brain", "sync", or "clear".`,
      ],
    },
    {
      id: "term_radar",
      title: "scout-radar-worker",
      agent: "Scout",
      lines: [
        `[08:00 SAST] Radar scan complete: 6 tracked creators · 3 breakout windows`,
        `[08:02 SAST] Flagged Kestrel Capital & Bluefin Advisory for follow-up`,
        `[08:05 SAST] Standing by for operator dispatch...`,
      ],
    },
  ]);

  const [activeId, setActiveId] = useState("term_ops");
  const [cmd, setCmd] = useState("");

  const active = panes.find((p) => p.id === activeId) || panes[0];

  function appendOutput(paneId: string, newLines: string[]) {
    setPanes((prev) =>
      prev.map((p) =>
        p.id === paneId ? { ...p, lines: [...p.lines, ...newLines] } : p
      )
    );
  }

  async function runCommand(rawCmd: string) {
    const trimmed = rawCmd.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();

    if (lower === "clear") {
      setPanes((prev) =>
        prev.map((p) => (p.id === active.id ? { ...p, lines: [] } : p))
      );
      return;
    }

    const out: string[] = [`$ ${trimmed}`];
    if (lower === "help") {
      out.push(
        "Available workspace commands: status, agents, approvals, brain, funnel, sync, clear"
      );
    } else if (lower === "status") {
      out.push(
        `Runtime: ${mode} | Agents ready: ${
          workspace.agents.filter((a) => a.status !== "waiting_approval").length
        }/${workspace.agents.length} | Pending approvals: ${
          workspace.approvals.filter((a) => a.status === "pending").length
        }`
      );
    } else if (lower === "agents") {
      workspace.agents.forEach((a) =>
        out.push(`- ${a.name} (${a.role}) [${a.model}] -> ${a.status}`)
      );
    } else if (lower === "approvals") {
      const pending = workspace.approvals.filter((a) => a.status === "pending");
      if (pending.length === 0) out.push("No pending approvals.");
      else pending.forEach((p) => out.push(`! [${p.agentName}] ${p.title}`));
    } else if (lower === "brain") {
      workspace.knowledge.forEach((d) =>
        out.push(`* ${d.title} [${d.category}] (${d.tags.join(", ")})`)
      );
    } else if (lower === "funnel") {
      workspace.prospects.forEach((p) =>
        out.push(`> ${p.company} (${p.contactName}) · stage=${p.stage} · ${p.dealValue}`)
      );
    } else if (lower === "sync") {
      notify("Workspace state verified live");
      out.push("Workspace synchronized with active store.");
    } else {
      out.push(`Executed "${trimmed}" in sandboxed ${active.title}.`);
    }

    appendOutput(active.id, out);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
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
          <h1
            style={{
              fontSize: 22,
              fontWeight: 600,
              letterSpacing: "-0.025em",
            }}
          >
            Terminals
          </h1>
          <p style={{ fontSize: 12.5, color: "var(--g-muted)" }}>
            Live workspace shells, agent worker telemetry & diagnostic probes
          </p>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button
            className="btn btn-sm"
            onClick={() => runCommand("status")}
          >
            <Play size={12} /> Probe Status
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              const id = uid("term");
              setPanes((prev) => [
                ...prev,
                {
                  id,
                  title: `worker-shell-${prev.length + 1}`,
                  agent: "Forge",
                  lines: ["Initialized clean AgentcyOS operator terminal."],
                },
              ]);
              setActiveId(id);
            }}
          >
            <Plus size={13} /> New Terminal
          </button>
        </div>
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {panes.map((p) => (
          <button
            key={p.id}
            className={`btn btn-sm ${
              p.id === active.id ? "btn-accent" : ""
            }`}
            onClick={() => setActiveId(p.id)}
          >
            <TerminalIcon size={12} /> {p.title}
          </button>
        ))}
      </div>

      <div
        className="card"
        style={{
          background: "rgba(8, 10, 14, 0.9)",
          borderColor: "var(--g-line-strong)",
          padding: 0,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: "10px 16px",
            borderBottom: "1px solid var(--g-line)",
            display: "flex",
            justifyContent: "space-between",
            fontSize: 12,
            color: "var(--g-muted)",
          }}
        >
          <span className="mono">
            {active.title} · owner={active.agent}
          </span>
          <span className="pill pill-ok">connected</span>
        </div>

        <div
          className="mono"
          style={{
            minHeight: 360,
            maxHeight: 460,
            overflowY: "auto",
            padding: 16,
            fontSize: 12.5,
            lineHeight: 1.6,
            color: "#dbe5f5",
          }}
        >
          {active.lines.map((line, i) => (
            <div
              key={i}
              style={{
                color: line.startsWith("$")
                  ? "var(--g-accent)"
                  : line.startsWith("!")
                    ? "var(--g-warn)"
                    : "#dbe5f5",
              }}
            >
              {line}
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const val = cmd;
            setCmd("");
            runCommand(val);
          }}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 16px",
            borderTop: "1px solid var(--g-line)",
          }}
        >
          <span className="mono" style={{ color: "var(--g-accent)" }}>
            $
          </span>
          <input
            className="mono"
            style={{
              flex: 1,
              background: "transparent",
              border: "none",
              outline: "none",
              color: "#ffffff",
              fontSize: 13,
            }}
            value={cmd}
            onChange={(e) => setCmd(e.target.value)}
            placeholder="Type status, agents, brain, approvals, sync, help..."
          />
          <button type="submit" className="btn btn-sm">
            Run
          </button>
        </form>
      </div>
    </div>
  );
}
