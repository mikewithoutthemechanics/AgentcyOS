import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Circle,
  Clock,
  Plus,
  Send,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { formatMoney, formatRelativeTime } from "../lib/format";
import { Department, Priority, TaskStatus } from "../types";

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
    chatAgent,
    decideApproval,
  } = useWorkspace();
  const navigate = useNavigate();

  const [newTitle, setNewTitle] = useState("");
  const [newDept, setNewDept] = useState<Department>("ops");
  const [newPriority, setNewPriority] = useState<Priority>("medium");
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

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {/* Welcome + Quick Chief-of-Staff command bar */}
      <div
        className="card"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          background:
            "linear-gradient(135deg, rgba(var(--g-accent-rgb), 0.11), var(--g-card) 58%)",
        }}
      >
        <div>
          <div style={{ fontSize: 12, color: "var(--accent)", fontWeight: 600 }}>
            DAILY OPERATING PICTURE · {workspace.settings.workspaceName.toUpperCase()}
          </div>
          <h1
            style={{
              fontSize: 22,
              fontWeight: 650,
              letterSpacing: "-0.02em",
              marginTop: 2,
            }}
          >
            Welcome back, {workspace.settings.operatorName}
          </h1>
          <p style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 2 }}>
            {pendingApprovals.length > 0
              ? `${pendingApprovals.length} agent action${pendingApprovals.length > 1 ? "s" : ""} waiting for your sign-off.`
              : "Approval queue is clear."}{" "}
            {openTasks.length} open task{openTasks.length === 1 ? "" : "s"} across departments.
          </p>
        </div>

        <form
          onSubmit={handleAskChief}
          style={{
            display: "flex",
            gap: 8,
            flex: "1 1 320px",
            maxWidth: 460,
          }}
        >
          <input
            className="input"
            value={quickPrompt}
            onChange={(e) => setQuickPrompt(e.target.value)}
            placeholder={`Ask ${workspace.agents[0]?.name || "Atlas"} (e.g. "Today's priority brief")…`}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={asking || !quickPrompt.trim()}
          >
            <Send size={14} />
            {asking ? "Running…" : "Ask"}
          </button>
        </form>
      </div>

      {/* KPI Strip */}
      <div className="grid-kpi">
        <Link to="/prospects" className="card" style={{ color: "inherit" }}>
          <div className="card-title">Open Pipeline</div>
          <div className="kpi-val tabular">
            {formatMoney(pipelineVal, cur)}
          </div>
          <div className="kpi-sub">
            {openProspects.length} active · {formatMoney(wonMonthly, cur)} won
          </div>
        </Link>

        <Link to="/usage" className="card" style={{ color: "inherit" }}>
          <div className="card-title">Cash Collected</div>
          <div className="kpi-val tabular" style={{ color: "var(--success)" }}>
            {formatMoney(paidCash, cur)}
          </div>
          <div className="kpi-sub">
            {formatMoney(outstandingCash, cur)} awaiting payment
          </div>
        </Link>

        <button
          onClick={onOpenApprovals}
          className="card"
          style={{ textAlign: "left", cursor: "pointer" }}
        >
          <div className="card-title">Approval Queue</div>
          <div
            className="kpi-val tabular"
            style={{
              color:
                pendingApprovals.length > 0
                  ? "var(--warning)"
                  : "var(--text)",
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

        <Link to="/content" className="card" style={{ color: "inherit" }}>
          <div className="card-title">Content & Brain</div>
          <div className="kpi-val tabular">
            {workspace.content.length} / {workspace.knowledge.length}
          </div>
          <div className="kpi-sub">
            {workspace.content.filter((c) => c.stage === "review").length} in review ·{" "}
            {workspace.knowledge.filter((k) => k.pinned).length} pinned docs
          </div>
        </Link>
      </div>

      {/* Main 2-column grid */}
      <div className="grid-2" style={{ alignItems: "start" }}>
        {/* Priority Tasks */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              Operator Tasks ({openTasks.length} open · {completedTasks.length} done)
            </span>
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
              style={{ width: 115 }}
              value={newDept}
              onChange={(e) => setNewDept(e.target.value as Department)}
            >
              <option value="ops">Ops</option>
              <option value="prospects">Prospects</option>
              <option value="content">Content</option>
              <option value="knowledge">Brain</option>
              <option value="cash">Cash</option>
            </select>
            <select
              className="select"
              style={{ width: 95 }}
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
              <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
                No tasks yet — add your top priority above.
              </p>
            ) : (
              workspace.tasks.map((task) => (
                <div
                  key={task.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    padding: "9px 11px",
                    borderRadius: 8,
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border)",
                    opacity: task.status === "done" ? 0.58 : 1,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      minWidth: 0,
                    }}
                  >
                    <button
                      className="btn-ghost"
                      style={{
                        border: "none",
                        background: "transparent",
                        padding: 2,
                        display: "grid",
                        placeItems: "center",
                        color:
                          task.status === "done"
                            ? "var(--success)"
                            : task.status === "in_progress"
                              ? "var(--accent)"
                              : "var(--text-dim)",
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
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 500,
                          textDecoration:
                            task.status === "done" ? "line-through" : "none",
                        }}
                      >
                        {task.title}
                      </div>
                      <div
                        style={{
                          display: "flex",
                          gap: 6,
                          alignItems: "center",
                          marginTop: 3,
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
                          <span style={{ fontSize: 11.5, color: "var(--text-dim)" }}>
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
              ))
            )}
          </div>
        </div>

        {/* Right column: Pending Approvals + Department Agents + System Health */}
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
              <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
                No pending approvals. Agents will queue external actions here.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {pendingApprovals.slice(0, 3).map((apr) => (
                  <div
                    key={apr.id}
                    style={{
                      padding: 11,
                      borderRadius: 8,
                      background: "var(--bg-elevated)",
                      border: "1px solid var(--border)",
                    }}
                  >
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
                      <span style={{ fontSize: 11.5, color: "var(--text-dim)" }}>
                        {formatRelativeTime(apr.createdAt)}
                      </span>
                    </div>
                    <div style={{ fontWeight: 500, fontSize: 13.5, marginBottom: 8 }}>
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
                Open Chat <ArrowRight size={13} />
              </Link>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              {workspace.agents.map((ag) => (
                <Link
                  key={ag.id}
                  to={`/agents?agent=${ag.id}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "8px 10px",
                    borderRadius: 8,
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border)",
                    color: "inherit",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ color: "var(--accent)", fontSize: 16 }}>
                      {ag.avatar || <Bot size={15} />}
                    </span>
                    <div>
                      <div style={{ fontWeight: 550, fontSize: 13.5 }}>
                        {ag.name}{" "}
                        <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>
                          · {ag.role}
                        </span>
                      </div>
                      <div style={{ fontSize: 11.5, color: "var(--text-dim)" }}>
                        {ag.model} · {ag.autonomy === "approval" ? "Approval gated" : ag.autonomy}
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
                    {ag.status === "waiting_approval" ? "Approval" : "Ready"}
                  </span>
                </Link>
              ))}
            </div>
          </div>

          {/* Honest Telemetry + Activity */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Activity & Honest Runtime</span>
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
                  color: "var(--text-muted)",
                  paddingBottom: 10,
                  marginBottom: 10,
                  borderBottom: "1px solid var(--border)",
                  display: "flex",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <span>Runtime: {apiStatus.go}</span>
                <span>Uptime: {apiStatus.uptime}</span>
                {apiStatus.postgres && <span>Postgres: {apiStatus.postgres}</span>}
                {apiStatus.redis && <span>Redis: {apiStatus.redis}</span>}
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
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
                    <span style={{ fontWeight: 500 }}>{evt.title}</span>{" "}
                    <span style={{ color: "var(--text-muted)" }}>
                      — {evt.detail}
                    </span>
                  </div>
                  <span
                    style={{
                      color: "var(--text-dim)",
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
  );
}
