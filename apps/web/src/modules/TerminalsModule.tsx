import { useState } from "react";
import { Columns2, Play, Plus, Terminal as TerminalIcon, X } from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { uid } from "../lib/format";

interface TermPane {
  id: string;
  title: string;
  agent: string;
  lines: string[];
  history: string[];
}

const KNOWN_COMMANDS = [
  "help",
  "status",
  "agents",
  "tasks",
  "task add ",
  "approvals",
  "brain",
  "funnel",
  "usage",
  "probe",
  "ask Atlas ",
  "sync",
  "clear",
];

export function TerminalsModule() {
  const {
    workspace,
    mode,
    createTask,
    chatAgent,
    refresh,
    notify,
  } = useWorkspace();

  const [panes, setPanes] = useState<TermPane[]>(() => [
    {
      id: "term_ops",
      title: "atlas-ops-runtime",
      agent: "Atlas",
      lines: [
        `AgentcyOS v0.2.0 FounderOS Shell (${mode} persistence)`,
        `Workspace: ${workspace.settings.workspaceName} · Currency: ${workspace.settings.currency}`,
        `Loaded ${workspace.agents.length} agents, ${workspace.knowledge.length} Brain files, ${workspace.prospects.length} funnel accounts.`,
        `Try: "help", "status", "tasks", "task add Review pipeline", "ask Atlas status?", "probe"`,
      ],
      history: ["status", "tasks"],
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
      history: ["funnel"],
    },
  ]);

  const [activeId, setActiveId] = useState("term_ops");
  const [splitView, setSplitView] = useState(false);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [histIdx, setHistIdx] = useState<Record<string, number>>({});

  const active = panes.find((p) => p.id === activeId) || panes[0];

  function appendOutput(
    paneId: string,
    newLines: string[],
    executedCmd?: string
  ) {
    setPanes((prev) =>
      prev.map((p) =>
        p.id === paneId
          ? {
              ...p,
              lines: [...p.lines, ...newLines],
              history: executedCmd
                ? [...p.history, executedCmd]
                : p.history,
            }
          : p
      )
    );
  }

  async function runCommand(pane: TermPane, rawCmd: string) {
    const trimmed = rawCmd.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();

    if (lower === "clear") {
      setPanes((prev) =>
        prev.map((p) => (p.id === pane.id ? { ...p, lines: [] } : p))
      );
      return;
    }

    const out: string[] = [`$ ${trimmed}`];

    if (lower === "help") {
      out.push(
        "Commands: status | agents | tasks | task add <title> | approvals | brain | funnel | usage | ask <agent> <msg> | probe | sync | clear"
      );
    } else if (lower === "status") {
      out.push(
        `Runtime: ${mode} | Agents ready: ${
          workspace.agents.filter((a) => a.status !== "waiting_approval").length
        }/${workspace.agents.length} | Open tasks: ${
          workspace.tasks.filter((t) => t.status !== "done").length
        } | Pending approvals: ${
          workspace.approvals.filter((a) => a.status === "pending").length
        }`
      );
    } else if (lower === "agents") {
      workspace.agents.forEach((a) =>
        out.push(`- ${a.name} (${a.role}) [${a.model}] -> ${a.status}`)
      );
    } else if (lower === "tasks") {
      workspace.tasks.slice(0, 12).forEach((t) =>
        out.push(`- [${t.status}] ${t.title} (${t.priority}) · ${t.department}`)
      );
    } else if (lower.startsWith("task add ")) {
      const title = trimmed.slice("task add ".length).trim();
      if (!title) {
        out.push("Usage: task add <title>");
      } else {
        await createTask({
          title,
          status: "todo",
          priority: "medium",
          department: "ops",
        });
        out.push(`+ Created workspace task "${title}"`);
      }
    } else if (lower.startsWith("ask ")) {
      const rest = trimmed.slice(4).trim();
      const firstSpace = rest.indexOf(" ");
      const agentQuery =
        firstSpace === -1 ? rest : rest.slice(0, firstSpace);
      const message =
        firstSpace === -1
          ? "Give a crisp live status update."
          : rest.slice(firstSpace + 1).trim();
      const target =
        workspace.agents.find(
          (a) => a.name.toLowerCase() === agentQuery.toLowerCase()
        ) || workspace.agents[0];
      if (!target) {
        out.push("No agents found.");
      } else {
        appendOutput(
          pane.id,
          [`$ ${trimmed}`, `... dispatching to ${target.name} ...`],
          trimmed
        );
        const reply = await chatAgent(target.id, message);
        appendOutput(pane.id, [`[${target.name}] ${reply}`]);
        return;
      }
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
        out.push(
          `> ${p.company} (${p.contactName}) · stage=${p.stage} · ${p.dealValue}`
        )
      );
    } else if (lower === "usage") {
      const tokens = workspace.aiUsage.reduce(
        (a, b) => a + b.inputTokens + b.outputTokens,
        0
      );
      const cost = workspace.aiUsage.reduce((a, b) => a + b.costUsd, 0);
      out.push(
        `Usage logs: ${workspace.aiUsage.length} calls · ${tokens.toLocaleString()} tokens · $${cost.toFixed(4)} USD`
      );
    } else if (lower === "probe") {
      appendOutput(pane.id, [`$ ${trimmed}`, "Probing /api/v1/status..."], trimmed);
      try {
        const res = await fetch("/api/v1/status");
        const data = await res.json();
        appendOutput(pane.id, [
          `HTTP ${res.status} · service=${data.service || "api"} · mode=${
            data.persistence || mode
          }`,
        ]);
      } catch {
        appendOutput(pane.id, [`Local browser runtime active (${mode} mode).`]);
      }
      return;
    } else if (lower === "sync") {
      await refresh();
      notify("Workspace state synchronized");
      out.push("Workspace synchronized with active store.");
    } else {
      out.push(
        `Unknown command "${trimmed}". Type "help" to list live workspace commands.`
      );
    }

    appendOutput(pane.id, out, trimmed);
  }

  function renderPane(pane: TermPane) {
    const val = inputs[pane.id] || "";
    return (
      <div
        key={pane.id}
        className="card"
        style={{
          background: "rgba(8, 10, 14, 0.92)",
          borderColor:
            pane.id === activeId
              ? "rgba(159, 198, 255, 0.3)"
              : "var(--g-line-strong)",
          padding: 0,
          overflow: "hidden",
        }}
        onClick={() => setActiveId(pane.id)}
      >
        <div
          style={{
            padding: "9px 14px",
            borderBottom: "1px solid var(--g-line)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 12,
            color: "var(--g-muted)",
          }}
        >
          <span className="mono">
            {pane.title} · owner={pane.agent}
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span className="pill pill-ok">connected</span>
            {panes.length > 1 && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: "2px 5px" }}
                onClick={(e) => {
                  e.stopPropagation();
                  setPanes((prev) => {
                    const next = prev.filter((x) => x.id !== pane.id);
                    if (activeId === pane.id && next[0]) setActiveId(next[0].id);
                    return next;
                  });
                }}
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>

        <div
          className="mono"
          style={{
            minHeight: splitView ? 300 : 370,
            maxHeight: 460,
            overflowY: "auto",
            padding: "14px 16px",
            fontSize: 12.5,
            lineHeight: 1.65,
            color: "#d4dce8",
            display: "grid",
            alignContent: "start",
            gap: 3,
          }}
        >
          {pane.lines.map((line, idx) => (
            <div
              key={idx}
              style={{
                color: line.startsWith("$")
                  ? "#9fc6ff"
                  : line.startsWith("!")
                    ? "#f5b841"
                    : line.startsWith("+") || line.startsWith("[")
                      ? "#4fd1c5"
                      : "#d4dce8",
                whiteSpace: "pre-wrap",
              }}
            >
              {line}
            </div>
          ))}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const current = val;
            setInputs((prev) => ({ ...prev, [pane.id]: "" }));
            setHistIdx((prev) => ({ ...prev, [pane.id]: -1 }));
            await runCommand(pane, current);
          }}
          style={{
            borderTop: "1px solid var(--g-line)",
            padding: "10px 14px",
            display: "flex",
            alignItems: "center",
            gap: 10,
            background: "rgba(255,255,255,0.02)",
          }}
        >
          <span className="mono" style={{ color: "#4fd1c5", fontSize: 13 }}>
            $
          </span>
          <input
            className="mono"
            style={{
              flex: 1,
              background: "transparent",
              border: "none",
              outline: "none",
              color: "var(--g-ink)",
              fontSize: 13,
            }}
            value={val}
            onChange={(e) =>
              setInputs((prev) => ({ ...prev, [pane.id]: e.target.value }))
            }
            onKeyDown={(e) => {
              if (e.key === "ArrowUp") {
                e.preventDefault();
                if (!pane.history.length) return;
                const cur = histIdx[pane.id] ?? -1;
                const nextIdx =
                  cur === -1
                    ? pane.history.length - 1
                    : Math.max(0, cur - 1);
                setHistIdx((prev) => ({ ...prev, [pane.id]: nextIdx }));
                setInputs((prev) => ({
                  ...prev,
                  [pane.id]: pane.history[nextIdx],
                }));
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                const cur = histIdx[pane.id] ?? -1;
                if (cur === -1) return;
                if (cur >= pane.history.length - 1) {
                  setHistIdx((prev) => ({ ...prev, [pane.id]: -1 }));
                  setInputs((prev) => ({ ...prev, [pane.id]: "" }));
                } else {
                  const nextIdx = cur + 1;
                  setHistIdx((prev) => ({ ...prev, [pane.id]: nextIdx }));
                  setInputs((prev) => ({
                    ...prev,
                    [pane.id]: pane.history[nextIdx],
                  }));
                }
              } else if (e.key === "Tab") {
                e.preventDefault();
                const lower = val.toLowerCase();
                const match = KNOWN_COMMANDS.find((c) =>
                  c.toLowerCase().startsWith(lower)
                );
                if (match) {
                  setInputs((prev) => ({ ...prev, [pane.id]: match }));
                }
              }
            }}
            placeholder='Command... (Tab autocomplete · ↑/↓ history · "help")'
          />
          <button type="submit" className="btn btn-primary btn-sm">
            Run
          </button>
        </form>
      </div>
    );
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

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            className={`btn btn-sm ${splitView ? "btn-accent" : ""}`}
            onClick={() => setSplitView((v) => !v)}
          >
            <Columns2 size={13} /> {splitView ? "Single Pane" : "Split View"}
          </button>
          <button
            className="btn btn-sm"
            onClick={() => runCommand(active, "probe")}
          >
            <Play size={12} /> Probe API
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
                  history: [],
                },
              ]);
              setActiveId(id);
            }}
          >
            <Plus size={13} /> New Terminal
          </button>
        </div>
      </div>

      {/* Tab selector + quick command chips */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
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

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {["status", "tasks", "approvals", "ask Atlas brief?"].map((q) => (
            <button
              key={q}
              className="btn btn-ghost btn-sm mono"
              style={{ fontSize: 11.5 }}
              onClick={() => runCommand(active, q)}
            >
              $ {q}
            </button>
          ))}
        </div>
      </div>

      {splitView && panes.length >= 2 ? (
        <div className="grid-2">{panes.slice(0, 2).map(renderPane)}</div>
      ) : (
        renderPane(active)
      )}
    </div>
  );
}
