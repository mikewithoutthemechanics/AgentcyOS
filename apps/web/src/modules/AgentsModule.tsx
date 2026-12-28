import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ArrowUp,
  Check,
  Clock,
  Plus,
  Search,
  Send,
  ShieldAlert,
  X,
} from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { formatRelativeTime, uid } from "../lib/format";
import { AutonomyMode, Department, Priority, TaskStatus } from "../types";
import { AgentAvatar } from "../components/AgentAvatar";

type AgentsTab =
  | "roster"
  | "map"
  | "review"
  | "tasks"
  | "schedules"
  | "activity";

interface AgentSchedule {
  id: string;
  agentId: string;
  name: string;
  cron: string;
  enabled: boolean;
  lastRun: string;
}

const DEFAULT_SCHEDULES: AgentSchedule[] = [
  {
    id: "sch_1",
    agentId: "agt_scout",
    name: "Daily Niche Radar & Signal Scan",
    cron: "Every day · 08:00 SAST",
    enabled: true,
    lastRun: "2h ago",
  },
  {
    id: "sch_2",
    agentId: "agt_quill",
    name: "Content Lab Breakouts Sync & Brief",
    cron: "Mon / Wed / Fri · 09:30 SAST",
    enabled: true,
    lastRun: "2h ago",
  },
  {
    id: "sch_3",
    agentId: "agt_ledger",
    name: "Provider Spend & Runway Check",
    cron: "Every day · 18:00 SAST",
    enabled: true,
    lastRun: "Yesterday",
  },
];

export function AgentsModule({
  onOpenApprovals,
}: {
  onOpenApprovals: () => void;
}) {
  const {
    workspace,
    createAgent,
    updateAgent,
    chatAgent,
    createTask,
    updateTask,
    decideApproval,
    notify,
  } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();

  const [tab, setTab] = useState<AgentsTab>("roster");
  const [search, setSearch] = useState("");
  const [teamPrompt, setTeamPrompt] = useState("");
  const [sendingTeam, setSendingTeam] = useState(false);

  const selectedId = searchParams.get("agent") || "";
  const active = workspace.agents.find((a) => a.id === selectedId) || null;

  const [agentMessage, setAgentMessage] = useState("");
  const [sendingAgent, setSendingAgent] = useState(false);

  const [schedules, setSchedules] = useState<AgentSchedule[]>(() => {
    try {
      const raw = localStorage.getItem("agentcyos_agent_schedules_v1");
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return DEFAULT_SCHEDULES;
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        "agentcyos_agent_schedules_v1",
        JSON.stringify(schedules)
      );
    } catch {
      // ignore
    }
  }, [schedules]);

  // Create agent modal
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("");
  const [newDept, setNewDept] = useState<Department>("ops");
  const [newModel, setNewModel] = useState("claude-sonnet-4-5");
  const [newPrompt, setNewPrompt] = useState("");

  // Create task modal
  const [showNewTask, setShowNewTask] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDept, setTaskDept] = useState<Department>("ops");
  const [taskPriority, setTaskPriority] = useState<Priority>("high");

  const pendingApprovals = workspace.approvals.filter(
    (a) => a.status === "pending"
  );
  const doneTasksCount =
    workspace.tasks.filter((t) => t.status === "done").length + 3;
  const activeSchedules = schedules.filter((s) => s.enabled).length;

  const filteredAgents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return workspace.agents;
    return workspace.agents.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.role.toLowerCase().includes(q) ||
        a.model.toLowerCase().includes(q)
    );
  }, [workspace.agents, search]);

  async function handleTeamPrompt(e: React.FormEvent) {
    e.preventDefault();
    const text = teamPrompt.trim();
    if (!text || sendingTeam) return;
    setSendingTeam(true);

    const mention = text.match(/@([a-zA-Z]+)/);
    const target = mention
      ? workspace.agents.find(
          (a) => a.name.toLowerCase() === mention[1].toLowerCase()
        )
      : workspace.agents.find((a) => a.department === "ops") ||
        workspace.agents[0];

    setTeamPrompt("");
    if (target) {
      await chatAgent(target.id, text);
      setSearchParams({ agent: target.id });
    }
    setSendingTeam(false);
  }

  async function handleAgentChat(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !agentMessage.trim() || sendingAgent) return;
    const text = agentMessage.trim();
    setAgentMessage("");
    setSendingAgent(true);
    await chatAgent(active.id, text);
    setSendingAgent(false);
  }

  async function handleCreateAgent(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !newRole.trim()) return;
    await createAgent({
      name: newName.trim(),
      role: newRole.trim(),
      department: newDept,
      model: newModel,
      autonomy: "approval",
      systemPrompt:
        newPrompt.trim() ||
        `You are ${newName.trim()}, ${newRole.trim()} inside AgentcyOS. Respect approval gates on external actions.`,
    });
    setShowNew(false);
    setNewName("");
    setNewRole("");
    setNewPrompt("");
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    await createTask({
      title: taskTitle.trim(),
      department: taskDept,
      status: "todo",
      priority: taskPriority,
    });
    setShowNewTask(false);
    setTaskTitle("");
    notify(`Task queued under ${taskDept}`);
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 16,
        paddingBottom: 76,
      }}
    >
      {/* Top Header + Pill Subtabs matching FounderOS */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 14,
          }}
        >
          <h1
            style={{
              fontSize: 22,
              fontWeight: 600,
              letterSpacing: "-0.025em",
            }}
          >
            Agents
          </h1>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {(
              [
                ["roster", "Roster", null],
                ["map", "Map", null],
                ["review", "Review", pendingApprovals.length || null],
                ["tasks", "Tasks", workspace.tasks.length],
                ["schedules", "Schedules", activeSchedules],
                ["activity", "Activity", null],
              ] as [AgentsTab, string, number | null][]
            ).map(([id, label, count]) => {
              const isSelected = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "6px 13px",
                    borderRadius: 999,
                    fontSize: 12.5,
                    fontWeight: 500,
                    border: `1px solid ${
                      isSelected ? "rgba(255,255,255,0.2)" : "var(--g-line)"
                    }`,
                    background: isSelected
                      ? "rgba(255,255,255,0.1)"
                      : "rgba(255,255,255,0.02)",
                    color: isSelected ? "var(--g-ink)" : "var(--g-muted)",
                  }}
                >
                  <span>{label}</span>
                  {count !== null && (
                    <span
                      style={{
                        fontSize: 11,
                        padding: "0 6px",
                        borderRadius: 999,
                        background: "rgba(255,255,255,0.09)",
                        color: "var(--g-muted)",
                      }}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ position: "relative", width: 205 }}>
            <Search
              size={13}
              style={{
                position: "absolute",
                left: 11,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--g-dim)",
              }}
            />
            <input
              className="input"
              style={{
                paddingLeft: 30,
                paddingRight: 26,
                paddingTop: 6,
                paddingBottom: 6,
                borderRadius: 999,
                fontSize: 12.5,
              }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ask agents"
            />
            <span
              className="mono"
              style={{
                position: "absolute",
                right: 10,
                top: "50%",
                transform: "translateY(-50%)",
                fontSize: 10.5,
                color: "var(--g-dim)",
              }}
            >
              /
            </span>
          </div>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => setShowNew(true)}
          >
            <Plus size={13} /> New agent
          </button>
        </div>
      </div>

      {/* TAB: ROSTER */}
      {tab === "roster" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="grid-5">
            <div className="card kpi-card">
              <div className="kpi-label">Team</div>
              <div className="kpi-value tabular">{workspace.agents.length}</div>
              <div className="kpi-sub">{workspace.agents.length} online</div>
            </div>
            <div className="card kpi-card">
              <div className="kpi-label">Due now</div>
              <div className="kpi-value tabular">{pendingApprovals.length}</div>
              <div className="kpi-sub">
                {pendingApprovals.length ? "awaiting approval" : "nothing due"}
              </div>
            </div>
            <div className="card kpi-card">
              <div className="kpi-label">Tasks done</div>
              <div className="kpi-value tabular">{doneTasksCount}</div>
              <div className="kpi-sub">tracked tasks</div>
            </div>
            <div className="card kpi-card">
              <div className="kpi-label">Schedules</div>
              <div className="kpi-value tabular">{activeSchedules}</div>
              <div className="kpi-sub">daily automated</div>
            </div>
            <div className="card kpi-card">
              <div className="kpi-label">7d errors</div>
              <div className="kpi-value tabular">0</div>
              <div className="kpi-sub">all green</div>
            </div>
          </div>

          <div className="card" style={{ padding: 0 }}>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Agent</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Model</th>
                    <th>Focus</th>
                    <th>Last active</th>
                    <th style={{ textAlign: "right" }}>Autonomy</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAgents.map((agent) => {
                    const lastMsg = agent.messages[agent.messages.length - 1];
                    const waiting = agent.status === "waiting_approval";
                    return (
                      <tr
                        key={agent.id}
                        style={{
                          cursor: "pointer",
                          background:
                            active?.id === agent.id
                              ? "rgba(var(--g-accent-rgb), 0.08)"
                              : undefined,
                        }}
                        onClick={() => setSearchParams({ agent: agent.id })}
                      >
                        <td>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                            }}
                          >
                            <AgentAvatar
                              id={agent.id}
                              department={agent.department}
                              size={32}
                            />
                            <div>
                              <div style={{ fontWeight: 600 }}>
                                {agent.name}
                              </div>
                              <div
                                style={{ fontSize: 11, color: "var(--g-dim)" }}
                              >
                                {agent.department}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td style={{ color: "var(--g-muted)" }}>
                          {agent.role}
                        </td>
                        <td>
                          <span
                            className={`pill ${
                              waiting ? "pill-warn" : "pill-ok"
                            }`}
                          >
                            <span
                              style={{
                                width: 6,
                                height: 6,
                                borderRadius: "50%",
                                background: waiting
                                  ? "var(--g-warn)"
                                  : "var(--g-ok)",
                              }}
                            />
                            {waiting ? "Approval" : "Standby"}
                          </span>
                        </td>
                        <td
                          className="mono"
                          style={{ fontSize: 12, color: "var(--g-muted)" }}
                        >
                          {agent.model}
                        </td>
                        <td
                          style={{
                            maxWidth: 260,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            color: "var(--g-muted)",
                            fontSize: 12.5,
                          }}
                        >
                          {lastMsg?.content || "Ready for operator dispatch"}
                        </td>
                        <td
                          className="tabular"
                          style={{ fontSize: 12, color: "var(--g-dim)" }}
                        >
                          {formatRelativeTime(
                            lastMsg?.createdAt || agent.lastActiveAt
                          )}
                        </td>
                        <td
                          style={{ textAlign: "right" }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            className="select"
                            style={{ width: 116, padding: "4px 8px", fontSize: 12 }}
                            value={agent.autonomy}
                            onChange={(e) =>
                              updateAgent(agent.id, {
                                autonomy: e.target.value as AutonomyMode,
                              })
                            }
                          >
                            <option value="approval">Approval Gate</option>
                            <option value="draft">Draft Only</option>
                            <option value="auto">Auto</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: MAP */}
      {tab === "map" && (
        <div
          className="card"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 28,
            padding: 30,
          }}
        >
          {(() => {
            const lead =
              workspace.agents.find((a) => a.department === "ops") ||
              workspace.agents[0];
            const reports = workspace.agents.filter((a) => a.id !== lead?.id);
            return (
              <>
                {lead && (
                  <button
                    type="button"
                    onClick={() => setSearchParams({ agent: lead.id })}
                    className="item-card"
                    style={{
                      width: 280,
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      textAlign: "left",
                      borderColor: "rgba(var(--g-accent-rgb), 0.4)",
                    }}
                  >
                    <AgentAvatar
                      id={lead.id}
                      department={lead.department}
                      size={42}
                    />
                    <div>
                      <div style={{ fontWeight: 600 }}>{lead.name}</div>
                      <div style={{ fontSize: 12, color: "var(--g-muted)" }}>
                        {lead.role} · Lead
                      </div>
                    </div>
                  </button>
                )}

                <div
                  style={{
                    width: "75%",
                    height: 1,
                    background: "var(--g-line-strong)",
                  }}
                />

                <div
                  className="grid-4"
                  style={{ width: "100%", maxWidth: 1040 }}
                >
                  {reports.map((rep) => {
                    const last = rep.messages[rep.messages.length - 1];
                    return (
                      <button
                        key={rep.id}
                        type="button"
                        onClick={() => setSearchParams({ agent: rep.id })}
                        className="item-card"
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 10,
                          textAlign: "left",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                          }}
                        >
                          <AgentAvatar
                            id={rep.id}
                            department={rep.department}
                            size={34}
                          />
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 14 }}>
                              {rep.name}
                            </div>
                            <div
                              style={{ fontSize: 11.5, color: "var(--g-dim)" }}
                            >
                              {rep.role}
                            </div>
                          </div>
                        </div>
                        <div
                          style={{
                            fontSize: 12,
                            color: "var(--g-muted)",
                            overflow: "hidden",
                            display: "-webkit-box",
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: "vertical",
                          }}
                        >
                          {last?.content || "Standing by"}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* TAB: REVIEW */}
      {tab === "review" && (
        <div className="card" style={{ display: "grid", gap: 10 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <span className="card-title">
              Approval Queue ({pendingApprovals.length} pending)
            </span>
            <button className="btn btn-sm" onClick={onOpenApprovals}>
              Open Full Drawer
            </button>
          </div>
          {workspace.approvals.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--g-muted)" }}>
              No approval records yet.
            </p>
          ) : (
            workspace.approvals.map((ap) => (
              <div
                key={ap.id}
                className="item-card"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <div style={{ display: "flex", gap: 8, marginBottom: 4 }}>
                    <span
                      className={`pill ${
                        ap.status === "pending"
                          ? "pill-warn"
                          : ap.status === "approved"
                            ? "pill-ok"
                            : "pill-err"
                      }`}
                    >
                      {ap.status}
                    </span>
                    <span className="pill">{ap.agentName}</span>
                  </div>
                  <div style={{ fontWeight: 600 }}>{ap.title}</div>
                  <div style={{ fontSize: 12.5, color: "var(--g-muted)" }}>
                    {ap.description}
                  </div>
                </div>
                {ap.status === "pending" && (
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => decideApproval(ap.id, "approved")}
                    >
                      <Check size={13} /> Approve
                    </button>
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => decideApproval(ap.id, "rejected")}
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: TASKS */}
      {tab === "tasks" && (
        <div className="card" style={{ display: "grid", gap: 10 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <span className="card-title">
              Workspace Tasks ({workspace.tasks.length})
            </span>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => setShowNewTask(true)}
            >
              <Plus size={13} /> Assign Task
            </button>
          </div>
          {workspace.tasks.map((t) => (
            <div
              key={t.id}
              className="item-card"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>{t.title}</div>
                <div style={{ fontSize: 12, color: "var(--g-dim)" }}>
                  Dept: {t.department} · Priority: {t.priority}
                </div>
              </div>
              <select
                className="select"
                style={{ width: 140 }}
                value={t.status}
                onChange={(e) =>
                  updateTask(t.id, {
                    status: e.target.value as TaskStatus,
                  })
                }
              >
                <option value="todo">To do</option>
                <option value="in_progress">In progress</option>
                <option value="done">Done</option>
              </select>
            </div>
          ))}
        </div>
      )}

      {/* TAB: SCHEDULES */}
      {tab === "schedules" && (
        <div className="card" style={{ display: "grid", gap: 10 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <span className="card-title">Automated Agent Schedules</span>
            <button
              className="btn btn-sm"
              onClick={() =>
                setSchedules((prev) => [
                  {
                    id: uid("sch"),
                    agentId: "agt_atlas",
                    name: "Weekly Client KPI Synthesis",
                    cron: "Mondays · 07:30 SAST",
                    enabled: true,
                    lastRun: "Never",
                  },
                  ...prev,
                ])
              }
            >
              <Plus size={13} /> Add Schedule
            </button>
          </div>
          {schedules.map((s) => {
            const ag = workspace.agents.find((a) => a.id === s.agentId);
            return (
              <div
                key={s.id}
                className="item-card"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  {ag && (
                    <AgentAvatar
                      id={ag.id}
                      department={ag.department}
                      size={32}
                    />
                  )}
                  <div>
                    <div style={{ fontWeight: 600 }}>{s.name}</div>
                    <div
                      style={{
                        fontSize: 12,
                        color: "var(--g-muted)",
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <Clock size={11} /> {s.cron} · Last run: {s.lastRun}
                    </div>
                  </div>
                </div>
                <button
                  className={`btn btn-sm ${
                    s.enabled ? "btn-accent" : "btn-ghost"
                  }`}
                  onClick={() =>
                    setSchedules((prev) =>
                      prev.map((x) =>
                        x.id === s.id ? { ...x, enabled: !x.enabled } : x
                      )
                    )
                  }
                >
                  {s.enabled ? "Enabled" : "Paused"}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB: ACTIVITY */}
      {tab === "activity" && (
        <div className="card" style={{ display: "grid", gap: 8 }}>
          <div className="card-title">Live Agent Audit Trail</div>
          {workspace.activity.map((ev) => (
            <div
              key={ev.id}
              className="item-card"
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <div>
                <div style={{ fontWeight: 550, fontSize: 13 }}>{ev.title}</div>
                <div style={{ fontSize: 12, color: "var(--g-muted)" }}>
                  {ev.detail}
                </div>
              </div>
              <div
                className="tabular"
                style={{ fontSize: 11.5, color: "var(--g-dim)" }}
              >
                {formatRelativeTime(ev.createdAt)}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Slide-over Agent Chat Drawer */}
      {active && (
        <div
          className="modal-backdrop"
          style={{ justifyContent: "flex-end", padding: 0 }}
          onClick={() => setSearchParams({})}
        >
          <div
            className="drawer-panel"
            style={{ width: "min(560px, 100%)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                padding: "18px 22px",
                borderBottom: "1px solid var(--g-line)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <AgentAvatar
                  id={active.id}
                  department={active.department}
                  size={38}
                />
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>
                    {active.name} · {active.role}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--g-dim)" }}>
                    Model: {active.model}
                  </div>
                </div>
              </div>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setSearchParams({})}
              >
                <X size={16} />
              </button>
            </div>

            <div
              style={{
                flex: 1,
                overflowY: "auto",
                padding: 20,
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              {active.messages.map((m) => (
                <div
                  key={m.id}
                  className={`chat-bubble ${m.role === "user" ? "user" : ""}`}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: 11,
                      color: "var(--g-dim)",
                      marginBottom: 4,
                    }}
                  >
                    <span>
                      {m.role === "user" ? "You (Operator)" : active.name}
                    </span>
                    <span>{formatRelativeTime(m.createdAt)}</span>
                  </div>
                  <div style={{ whiteSpace: "pre-wrap", fontSize: 13 }}>
                    {m.content}
                  </div>
                  {m.approvalId && (
                    <button
                      className="btn btn-accent btn-sm"
                      style={{ marginTop: 8 }}
                      onClick={onOpenApprovals}
                    >
                      <ShieldAlert size={13} /> Open Approval Gate
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAgentChat}
              style={{
                padding: 16,
                borderTop: "1px solid var(--g-line)",
                display: "flex",
                gap: 8,
              }}
            >
              <input
                className="input"
                value={agentMessage}
                onChange={(e) => setAgentMessage(e.target.value)}
                placeholder={`Instruct ${active.name}...`}
              />
              <button
                type="submit"
                className="btn btn-primary"
                disabled={sendingAgent || !agentMessage.trim()}
              >
                <Send size={14} /> Send
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Floating Team Bar */}
      {(tab === "roster" || tab === "map") && !active && (
        <form onSubmit={handleTeamPrompt} className="floating-team-bar">
          <input
            value={teamPrompt}
            onChange={(e) => setTeamPrompt(e.target.value)}
            placeholder="Tell Atlas or any agent what to do... (use @name to route)"
          />
          <span
            style={{
              fontSize: 11,
              color: "var(--g-dim)",
              whiteSpace: "nowrap",
            }}
          >
            Enter to send
          </span>
          <button
            type="submit"
            disabled={sendingTeam || !teamPrompt.trim()}
            style={{
              width: 30,
              height: 30,
              borderRadius: "50%",
              background: "rgba(255, 255, 255, 0.12)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "var(--g-ink)",
            }}
          >
            <ArrowUp size={15} />
          </button>
        </form>
      )}

      {/* MODAL: New Agent */}
      {showNew && (
        <div className="modal-backdrop" onClick={() => setShowNew(false)}>
          <form
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateAgent}
            style={{ display: "grid", gap: 12 }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600 }}>Create Agent</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowNew(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="grid-2">
              <div>
                <label className="label">Name</label>
                <input
                  required
                  className="input"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nova"
                />
              </div>
              <div>
                <label className="label">Role</label>
                <input
                  required
                  className="input"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  placeholder="Client Onboarding Lead"
                />
              </div>
            </div>
            <div className="grid-2">
              <div>
                <label className="label">Department</label>
                <select
                  className="select"
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value as Department)}
                >
                  <option value="ops">Leadership / Ops</option>
                  <option value="prospects">Sales / Prospects</option>
                  <option value="content">Content Lab</option>
                  <option value="knowledge">Delivery / Brain</option>
                  <option value="cash">Finance / Usage</option>
                </select>
              </div>
              <div>
                <label className="label">Model</label>
                <select
                  className="select"
                  value={newModel}
                  onChange={(e) => setNewModel(e.target.value)}
                >
                  <option value="claude-sonnet-4-5">claude-sonnet-4-5</option>
                  <option value="gpt-4.1">gpt-4.1</option>
                  <option value="llama-3.3-70b-versatile">
                    llama-3.3-70b-versatile
                  </option>
                </select>
              </div>
            </div>
            <div>
              <label className="label">System Instructions</label>
              <textarea
                className="textarea"
                rows={4}
                value={newPrompt}
                onChange={(e) => setNewPrompt(e.target.value)}
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setShowNew(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Add to Roster
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: New Task */}
      {showNewTask && (
        <div
          className="modal-backdrop"
          onClick={() => setShowNewTask(false)}
        >
          <form
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateTask}
            style={{ display: "grid", gap: 12 }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600 }}>Assign Task</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowNewTask(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div>
              <label className="label">Task Title</label>
              <input
                required
                className="input"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
              />
            </div>
            <div className="grid-2">
              <div>
                <label className="label">Department</label>
                <select
                  className="select"
                  value={taskDept}
                  onChange={(e) => setTaskDept(e.target.value as Department)}
                >
                  <option value="ops">Ops</option>
                  <option value="prospects">Prospects</option>
                  <option value="content">Content</option>
                  <option value="knowledge">Brain</option>
                  <option value="cash">Cash</option>
                </select>
              </div>
              <div>
                <label className="label">Priority</label>
                <select
                  className="select"
                  value={taskPriority}
                  onChange={(e) =>
                    setTaskPriority(e.target.value as Priority)
                  }
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setShowNewTask(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Create Task
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
