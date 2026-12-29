import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Plus,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { formatMoney, formatRelativeTime } from "../lib/format";
import { Department, Priority, Task, TaskStatus } from "../types";
import { AgentAvatar } from "../components/AgentAvatar";

type WorkTab = "today" | "tasks" | "approvals" | "briefing";

export function HomeModule({
  onOpenApprovals,
}: {
  onOpenApprovals: () => void;
}) {
  const {
    workspace,
    apiStatus,
    mode,
    createTask,
    updateTask,
    deleteTask,
    createKnowledge,
    chatAgent,
    decideApproval,
    notify,
  } = useWorkspace();
  const navigate = useNavigate();

  const [tab, setTab] = useState<WorkTab>("today");
  const [newTitle, setNewTitle] = useState("");
  const [newDept, setNewDept] = useState<Department>("ops");
  const [newPriority, setNewPriority] = useState<Priority>("medium");
  const [deptFilter, setDeptFilter] = useState<string>("all");
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTaskNotes, setEditTaskNotes] = useState("");
  const [editTaskDue, setEditTaskDue] = useState("");

  const [quickPrompt, setQuickPrompt] = useState("");
  const [asking, setAsking] = useState(false);

  const cur = workspace.settings.currency;
  const pendingApprovals = workspace.approvals.filter(
    (a) => a.status === "pending"
  );
  const openProspects = workspace.prospects.filter(
    (p) => p.stage !== "won" && p.stage !== "lost"
  );
  const pipelineVal = openProspects.reduce(
    (sum, p) => sum + Number(p.dealValue || 0),
    0
  );
  const wonMonthly = workspace.prospects
    .filter((p) => p.stage === "won")
    .reduce((sum, p) => sum + Number(p.dealValue || 0), 0);

  const paidCash = workspace.transactions
    .filter((t) => t.type !== "expense" && t.status === "paid")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const outstandingCash = workspace.transactions
    .filter(
      (t) =>
        t.type !== "expense" && (t.status === "sent" || t.status === "overdue")
    )
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const openTasks = workspace.tasks.filter((t) => t.status !== "done");
  const completedTasks = workspace.tasks.filter((t) => t.status === "done");

  const filteredTasks = useMemo(() => {
    if (deptFilter === "all") return workspace.tasks;
    return workspace.tasks.filter((t) => t.department === deptFilter);
  }, [workspace.tasks, deptFilter]);

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await createTask({
      title: newTitle.trim(),
      department: newDept,
      priority: newPriority,
      status: "todo",
    });
    setNewTitle("");
  }

  async function handleAskChief(e: React.FormEvent) {
    e.preventDefault();
    if (!quickPrompt.trim() || asking) return;
    const chief = workspace.agents[0];
    if (!chief) return;
    setAsking(true);
    await chatAgent(chief.id, quickPrompt.trim());
    setAsking(false);
    setQuickPrompt("");
    navigate(`/agents?agent=${chief.id}`);
  }

  function cycleTaskStatus(status: TaskStatus): TaskStatus {
    if (status === "todo") return "in_progress";
    if (status === "in_progress") return "done";
    return "todo";
  }

  function openTaskEdit(task: Task) {
    if (editingTaskId === task.id) {
      setEditingTaskId(null);
      return;
    }
    setEditingTaskId(task.id);
    setEditTaskNotes(task.notes || "");
    setEditTaskDue(task.dueDate || "");
  }

  const dailyBriefMarkdown = useMemo(() => {
    return [
      `# Daily Operating Brief · ${workspace.settings.workspaceName}`,
      `Date: ${new Date().toISOString().slice(0, 10)} · Operator: ${workspace.settings.operatorName}`,
      ``,
      `## Funnel & Revenue`,
      `- Open Pipeline: ${formatMoney(pipelineVal, cur)} across ${openProspects.length} active deals`,
      `- Won Retainers: ${formatMoney(wonMonthly, cur)}`,
      `- Cash Collected: ${formatMoney(paidCash, cur)} (${formatMoney(outstandingCash, cur)} awaiting payment)`,
      ``,
      `## Priority Execution`,
      `- Pending Approvals: ${pendingApprovals.length}`,
      ...pendingApprovals.map((a) => `  - [${a.agentName}] ${a.title}`),
      `- Open Tasks: ${openTasks.length}`,
      ...openTasks.slice(0, 5).map((t) => `  - (${t.priority}) ${t.title} [${t.department}]`),
      ``,
      `## Content Lab & Brain`,
      `- Tracked Content Pieces: ${workspace.content.length} (${workspace.content.filter((c) => c.stage === "review").length} in review)`,
      `- Grounded Brain Files: ${workspace.knowledge.length}`,
    ].join("\n");
  }, [
    workspace,
    pipelineVal,
    openProspects.length,
    wonMonthly,
    paidCash,
    outstandingCash,
    pendingApprovals,
    openTasks,
    cur,
  ]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Top Row: Work Heading + Pill Subtabs + Quick Ask Atlas */}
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
            Work
          </h1>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {(
              [
                ["today", "Today", null],
                ["tasks", "Tasks", openTasks.length],
                ["approvals", "Approvals", pendingApprovals.length || null],
                ["briefing", "Briefing", null],
              ] as [WorkTab, string, number | null][]
            ).map(([id, label, count]) => {
              const active = tab === id;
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
                      active ? "rgba(255,255,255,0.2)" : "var(--g-line)"
                    }`,
                    background: active
                      ? "rgba(255,255,255,0.1)"
                      : "rgba(255,255,255,0.02)",
                    color: active ? "var(--g-ink)" : "var(--g-muted)",
                  }}
                >
                  <span>{label}</span>
                  {count !== null && (
                    <span
                      style={{
                        fontSize: 11,
                        padding: "0 6px",
                        borderRadius: 999,
                        background:
                          id === "approvals" && pendingApprovals.length > 0
                            ? "var(--g-warn-soft)"
                            : "rgba(255,255,255,0.09)",
                        color:
                          id === "approvals" && pendingApprovals.length > 0
                            ? "var(--g-warn)"
                            : "var(--g-muted)",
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

        <form
          onSubmit={handleAskChief}
          style={{
            display: "flex",
            gap: 8,
            flex: "0 1 360px",
            minWidth: 260,
          }}
        >
          <input
            className="input"
            style={{
              borderRadius: 999,
              paddingTop: 6,
              paddingBottom: 6,
              fontSize: 12.5,
            }}
            value={quickPrompt}
            onChange={(e) => setQuickPrompt(e.target.value)}
            placeholder={`Ask ${workspace.agents[0]?.name || "Atlas"} to triage or brief…`}
          />
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={asking || !quickPrompt.trim()}
          >
            <Send size={13} />
            {asking ? "…" : "Ask"}
          </button>
        </form>
      </div>

      {/* TAB: TODAY */}
      {tab === "today" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Hero Banner */}
          <div
            className="card"
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
              background:
                "linear-gradient(135deg, rgba(var(--g-accent-rgb), 0.12), var(--g-card) 58%)",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: 11.5,
                  color: "var(--g-accent)",
                  fontWeight: 600,
                  letterSpacing: "0.06em",
                }}
              >
                DAILY OPERATING PICTURE ·{" "}
                {workspace.settings.workspaceName.toUpperCase()}
              </div>
              <h2
                style={{
                  fontSize: 20,
                  fontWeight: 600,
                  letterSpacing: "-0.02em",
                  marginTop: 3,
                }}
              >
                Welcome back, {workspace.settings.operatorName}
              </h2>
              <p
                style={{
                  color: "var(--g-muted)",
                  fontSize: 13,
                  marginTop: 3,
                }}
              >
                {pendingApprovals.length > 0
                  ? `${pendingApprovals.length} agent action${
                      pendingApprovals.length > 1 ? "s" : ""
                    } waiting for your sign-off.`
                  : "Approval queue is clear."}{" "}
                {openTasks.length} open task{openTasks.length === 1 ? "" : "s"}{" "}
                across departments.
              </p>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                className="btn btn-sm"
                onClick={() => setTab("briefing")}
              >
                <Sparkles size={13} /> Morning Brief
              </button>
              <button
                className="btn btn-primary btn-sm"
                onClick={onOpenApprovals}
              >
                <ShieldAlert size={13} /> Review Queue ({pendingApprovals.length})
              </button>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid-4">
            <Link to="/prospects" className="card kpi-card">
              <div className="kpi-label">Open Pipeline</div>
              <div className="kpi-value tabular">
                {formatMoney(pipelineVal, cur)}
              </div>
              <div className="kpi-sub">
                {openProspects.length} active · {formatMoney(wonMonthly, cur)}{" "}
                won
              </div>
            </Link>

            <Link to="/usage" className="card kpi-card">
              <div className="kpi-label">Cash Collected</div>
              <div
                className="kpi-value tabular"
                style={{ color: "var(--g-ok)" }}
              >
                {formatMoney(paidCash, cur)}
              </div>
              <div className="kpi-sub">
                {formatMoney(outstandingCash, cur)} awaiting payment
              </div>
            </Link>

            <button
              onClick={onOpenApprovals}
              className="card kpi-card"
              style={{ textAlign: "left" }}
            >
              <div className="kpi-label">Approval Queue</div>
              <div
                className="kpi-value tabular"
                style={{
                  color:
                    pendingApprovals.length > 0
                      ? "var(--g-warn)"
                      : "var(--g-ink)",
                }}
              >
                {pendingApprovals.length}
              </div>
              <div className="kpi-sub">
                {pendingApprovals.length > 0
                  ? "Click to review & sign off"
                  : "No pending agent actions"}
              </div>
            </button>

            <Link to="/content" className="card kpi-card">
              <div className="kpi-label">Content & Brain</div>
              <div className="kpi-value tabular">
                {workspace.content.length} / {workspace.knowledge.length}
              </div>
              <div className="kpi-sub">
                {workspace.content.filter((c) => c.stage === "review").length} in
                review ·{" "}
                {workspace.knowledge.filter((k) => k.pinned).length} pinned
              </div>
            </Link>
          </div>

          {/* Main 2-column grid */}
          <div className="grid-2" style={{ alignItems: "start" }}>
            {/* Priority Tasks */}
            <div className="card">
              <div className="card-header">
                <span className="card-title">
                  Operator Tasks ({openTasks.length} open ·{" "}
                  {completedTasks.length} done)
                </span>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setTab("tasks")}
                >
                  Board View <ArrowRight size={12} />
                </button>
              </div>

              <form
                onSubmit={handleAddTask}
                style={{
                  display: "flex",
                  gap: 8,
                  marginBottom: 14,
                  flexWrap: "wrap",
                }}
              >
                <input
                  className="input"
                  style={{ flex: "1 1 180px" }}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Add priority task…"
                />
                <select
                  className="select"
                  style={{ width: 112 }}
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value as Department)}
                >
                  <option value="ops">Ops</option>
                  <option value="prospects">Funnel</option>
                  <option value="content">Content</option>
                  <option value="knowledge">Brain</option>
                  <option value="cash">Cash</option>
                </select>
                <select
                  className="select"
                  style={{ width: 92 }}
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as Priority)}
                >
                  <option value="high">High</option>
                  <option value="medium">Med</option>
                  <option value="low">Low</option>
                </select>
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={14} /> Add
                </button>
              </form>

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {workspace.tasks.length === 0 ? (
                  <p style={{ color: "var(--g-muted)", fontSize: 13 }}>
                    No tasks yet — add your top priority above.
                  </p>
                ) : (
                  workspace.tasks.map((task) => {
                    const isEditing = editingTaskId === task.id;
                    return (
                      <div
                        key={task.id}
                        className="item-card"
                        style={{
                          opacity: task.status === "done" ? 0.58 : 1,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 10,
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                              minWidth: 0,
                              flex: 1,
                            }}
                          >
                            <button
                              type="button"
                              style={{
                                padding: 2,
                                display: "grid",
                                placeItems: "center",
                                color:
                                  task.status === "done"
                                    ? "var(--g-ok)"
                                    : task.status === "in_progress"
                                      ? "var(--g-accent)"
                                      : "var(--g-dim)",
                              }}
                              title={`Status: ${task.status} (click to cycle)`}
                              onClick={() =>
                                updateTask(task.id, {
                                  status: cycleTaskStatus(task.status),
                                })
                              }
                            >
                              {task.status === "done" ? (
                                <CheckCircle2 size={17} />
                              ) : task.status === "in_progress" ? (
                                <Clock size={17} />
                              ) : (
                                <Circle size={17} />
                              )}
                            </button>
                            <div
                              style={{ minWidth: 0, cursor: "pointer", flex: 1 }}
                              onClick={() => openTaskEdit(task)}
                            >
                              <div
                                style={{
                                  fontWeight: 550,
                                  textDecoration:
                                    task.status === "done"
                                      ? "line-through"
                                      : "none",
                                }}
                              >
                                {task.title}
                              </div>
                              <div
                                style={{
                                  display: "flex",
                                  gap: 6,
                                  alignItems: "center",
                                  marginTop: 4,
                                  flexWrap: "wrap",
                                }}
                              >
                                <span className="pill">{task.department}</span>
                                <span
                                  className={`pill ${
                                    task.priority === "high"
                                      ? "pill-err"
                                      : task.priority === "medium"
                                        ? "pill-warn"
                                        : ""
                                  }`}
                                >
                                  {task.priority}
                                </span>
                                {task.dueDate && (
                                  <span
                                    style={{
                                      fontSize: 11.5,
                                      color: "var(--g-dim)",
                                    }}
                                  >
                                    Due {task.dueDate}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => deleteTask(task.id)}
                            title="Delete task"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>

                        {isEditing && (
                          <div
                            style={{
                              marginTop: 10,
                              paddingTop: 10,
                              borderTop: "1px solid var(--g-line)",
                              display: "grid",
                              gap: 8,
                            }}
                          >
                            <div className="grid-2">
                              <div>
                                <label className="label">Due Date</label>
                                <input
                                  type="date"
                                  className="input"
                                  value={editTaskDue}
                                  onChange={(e) =>
                                    setEditTaskDue(e.target.value)
                                  }
                                />
                              </div>
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "flex-end",
                                  justifyContent: "flex-end",
                                  gap: 6,
                                }}
                              >
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  onClick={async () => {
                                    await updateTask(task.id, {
                                      dueDate: editTaskDue,
                                      notes: editTaskNotes,
                                    });
                                    setEditingTaskId(null);
                                    notify("Task updated");
                                  }}
                                >
                                  <Check size={12} /> Save
                                </button>
                              </div>
                            </div>
                            <textarea
                              className="textarea"
                              rows={2}
                              value={editTaskNotes}
                              onChange={(e) => setEditTaskNotes(e.target.value)}
                              placeholder="Operator notes / context..."
                            />
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right column: Pending Approvals + Department Agents + Activity */}
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="card">
                <div className="card-header">
                  <span className="card-title">
                    Pending Approvals ({pendingApprovals.length})
                  </span>
                  <button className="btn btn-sm" onClick={onOpenApprovals}>
                    Open Queue <ArrowRight size={13} />
                  </button>
                </div>
                {pendingApprovals.length === 0 ? (
                  <p style={{ color: "var(--g-muted)", fontSize: 13 }}>
                    No pending approvals. Agents will queue external actions
                    here.
                  </p>
                ) : (
                  <div
                    style={{ display: "flex", flexDirection: "column", gap: 8 }}
                  >
                    {pendingApprovals.slice(0, 3).map((apr) => (
                      <div key={apr.id} className="item-card">
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            marginBottom: 4,
                          }}
                        >
                          <span className="pill pill-gold">
                            <ShieldAlert size={11} /> {apr.agentName}
                          </span>
                          <span
                            style={{ fontSize: 11.5, color: "var(--g-dim)" }}
                          >
                            {formatRelativeTime(apr.createdAt)}
                          </span>
                        </div>
                        <div
                          style={{
                            fontWeight: 550,
                            fontSize: 13.5,
                            marginBottom: 8,
                          }}
                        >
                          {apr.title}
                        </div>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => decideApproval(apr.id, "approved")}
                          >
                            Approve
                          </button>
                          <button
                            className="btn btn-sm"
                            onClick={onOpenApprovals}
                          >
                            Inspect / Edit
                          </button>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => decideApproval(apr.id, "rejected")}
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="card">
                <div className="card-header">
                  <span className="card-title">Department Agents</span>
                  <Link to="/agents" className="btn btn-sm">
                    Open Roster <ArrowRight size={13} />
                  </Link>
                </div>
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 7 }}
                >
                  {workspace.agents.map((ag) => (
                    <Link
                      key={ag.id}
                      to={`/agents?agent=${ag.id}`}
                      className="item-card"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "9px 12px",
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
                          id={ag.id}
                          department={ag.department}
                          size={30}
                        />
                        <div>
                          <div style={{ fontWeight: 550, fontSize: 13.5 }}>
                            {ag.name}{" "}
                            <span
                              style={{
                                color: "var(--g-muted)",
                                fontWeight: 400,
                              }}
                            >
                              · {ag.role}
                            </span>
                          </div>
                          <div
                            style={{ fontSize: 11.5, color: "var(--g-dim)" }}
                          >
                            {ag.model} ·{" "}
                            {ag.autonomy === "approval"
                              ? "Approval gated"
                              : ag.autonomy}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`pill ${
                          ag.status === "waiting_approval"
                            ? "pill-warn"
                            : "pill-ok"
                        }`}
                      >
                        {ag.status === "waiting_approval"
                          ? "Approval"
                          : "Ready"}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <span className="card-title">Activity & Runtime</span>
                  <span
                    className={`pill ${
                      mode === "local-api"
                        ? "pill-ok"
                        : mode === "vercel-local"
                          ? "pill-gold"
                          : "pill-warn"
                    }`}
                  >
                    {mode === "local-api"
                      ? "API + File Store"
                      : mode === "vercel-local"
                        ? "Vercel + Browser Store"
                        : "Offline Browser Store"}
                  </span>
                </div>
                {apiStatus && (
                  <div
                    style={{
                      fontSize: 12,
                      color: "var(--g-muted)",
                      paddingBottom: 10,
                      marginBottom: 10,
                      borderBottom: "1px solid var(--g-line)",
                      display: "flex",
                      gap: 12,
                      flexWrap: "wrap",
                    }}
                  >
                    <span>Runtime: {apiStatus.go}</span>
                    <span>Uptime: {apiStatus.uptime}</span>
                    {apiStatus.postgres && (
                      <span>Postgres: {apiStatus.postgres}</span>
                    )}
                    {apiStatus.redis && <span>Redis: {apiStatus.redis}</span>}
                  </div>
                )}
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 8 }}
                >
                  {workspace.activity.slice(0, 6).map((evt) => (
                    <div
                      key={evt.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 10,
                        fontSize: 12.5,
                      }}
                    >
                      <div>
                        <span style={{ fontWeight: 550 }}>{evt.title}</span>{" "}
                        <span style={{ color: "var(--g-muted)" }}>
                          — {evt.detail}
                        </span>
                      </div>
                      <span
                        style={{
                          color: "var(--g-dim)",
                          fontSize: 11.5,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formatRelativeTime(evt.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: TASKS KANBAN */}
      {tab === "tasks" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div
            className="card"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {["all", "ops", "prospects", "content", "knowledge", "cash"].map(
                (d) => (
                  <button
                    key={d}
                    className={`btn btn-sm ${
                      deptFilter === d ? "btn-accent" : ""
                    }`}
                    onClick={() => setDeptFilter(d)}
                  >
                    {d === "all" ? "All departments" : d}
                  </button>
                )
              )}
            </div>
            <button
              className="btn btn-sm"
              onClick={async () => {
                const atlas = workspace.agents[0];
                if (!atlas) return;
                await chatAgent(
                  atlas.id,
                  "Prioritize our open tasks and highlight any blockers."
                );
                navigate(`/agents?agent=${atlas.id}`);
              }}
            >
              <Sparkles size={13} /> Ask Atlas to Triage
            </button>
          </div>

          <div className="grid-3">
            {(
              [
                ["todo", "To Do"],
                ["in_progress", "In Progress"],
                ["done", "Completed"],
              ] as [TaskStatus, string][]
            ).map(([statusKey, label]) => {
              const colTasks = filteredTasks.filter(
                (t) => t.status === statusKey
              );
              return (
                <div key={statusKey} className="kanban-col">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 4,
                    }}
                  >
                    <span style={{ fontWeight: 600, fontSize: 13 }}>
                      {label}
                    </span>
                    <span className="pill">{colTasks.length}</span>
                  </div>
                  {colTasks.map((t) => (
                    <div key={t.id} className="item-card">
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          marginBottom: 6,
                        }}
                      >
                        <span className="pill">{t.department}</span>
                        <span
                          className={`pill ${
                            t.priority === "high"
                              ? "pill-err"
                              : t.priority === "medium"
                                ? "pill-warn"
                                : ""
                          }`}
                        >
                          {t.priority}
                        </span>
                      </div>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: 13,
                          marginBottom: 8,
                        }}
                      >
                        {t.title}
                      </div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        <select
                          className="select"
                          style={{ padding: "4px 8px", fontSize: 11.5 }}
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
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => deleteTask(t.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB: APPROVALS */}
      {tab === "approvals" && (
        <div className="card" style={{ display: "grid", gap: 10 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <span className="card-title">
              Approval Queue ({pendingApprovals.length} pending)
            </span>
            <button className="btn btn-sm" onClick={onOpenApprovals}>
              Inspect Drafts in Drawer
            </button>
          </div>
          {workspace.approvals.map((apr) => (
            <div
              key={apr.id}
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
                      apr.status === "pending"
                        ? "pill-warn"
                        : apr.status === "approved"
                          ? "pill-ok"
                          : "pill-err"
                    }`}
                  >
                    {apr.status}
                  </span>
                  <span className="pill">{apr.agentName}</span>
                </div>
                <div style={{ fontWeight: 600 }}>{apr.title}</div>
                <div style={{ fontSize: 12.5, color: "var(--g-muted)" }}>
                  {apr.description}
                </div>
              </div>
              {apr.status === "pending" && (
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => decideApproval(apr.id, "approved")}
                  >
                    Approve & Execute
                  </button>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => decideApproval(apr.id, "rejected")}
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* TAB: BRIEFING */}
      {tab === "briefing" && (
        <div className="card" style={{ display: "grid", gap: 14 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <span className="card-title">Synthesized CEO Daily Brief</span>
              <div style={{ fontSize: 12, color: "var(--g-dim)", marginTop: 2 }}>
                Live snapshot compiled across Funnel, Usage, Content Lab & Brain
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                className="btn btn-sm"
                onClick={async () => {
                  try {
                    await navigator.clipboard?.writeText(dailyBriefMarkdown);
                  } catch {
                    // ignore
                  }
                  notify("Daily Brief copied");
                }}
              >
                Copy Markdown
              </button>
              <button
                className="btn btn-primary btn-sm"
                onClick={async () => {
                  await createKnowledge({
                    title: `Daily Brief — ${new Date().toISOString().slice(0, 10)}`,
                    category: "Note",
                    tags: ["briefing", "ops"],
                    content: dailyBriefMarkdown,
                  });
                  navigate("/knowledge");
                }}
              >
                <BookOpen size={13} /> Save to Brain
              </button>
            </div>
          </div>
          <pre
            className="well mono"
            style={{
              whiteSpace: "pre-wrap",
              fontSize: 12.5,
              lineHeight: 1.6,
              color: "var(--g-ink)",
            }}
          >
            {dailyBriefMarkdown}
          </pre>
        </div>
      )}
    </div>
  );
}
