import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  LayoutGrid,
  List,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { formatMoney, formatRelativeTime } from "../lib/format";
import { ProspectStage } from "../types";
import { DotMatrixGraphic } from "../components/ContentLabCharts";

type FunnelTab = "overview" | "prospects" | "campaigns" | "messages";

const STAGES: { key: ProspectStage; label: string }[] = [
  { key: "lead", label: "Lead" },
  { key: "qualified", label: "Qualified" },
  { key: "discovery", label: "Discovery" },
  { key: "proposal", label: "Proposal" },
  { key: "won", label: "Won" },
  { key: "lost", label: "Lost" },
];

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const TOUCH_SERIES = [4, 7, 10, 12, 15, 19, 24];
const REPLY_BARS = [1, 2, 1, 4, 2, 5, 3];

export function ProspectsModule({
  onOpenApprovals,
}: {
  onOpenApprovals: () => void;
}) {
  const {
    workspace,
    createProspect,
    updateProspect,
    deleteProspect,
    createApproval,
    chatAgent,
    notify,
  } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();

  const [tab, setTab] = useState<FunnelTab>(() =>
    searchParams.get("id") ? "prospects" : "overview"
  );
  const [view, setView] = useState<"board" | "list">("board");
  const [search, setSearch] = useState("");
  const [showNew, setShowNew] = useState(false);

  const [contactName, setContactName] = useState("");
  const [company, setCompany] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [dealValue, setDealValue] = useState("15000");
  const [source, setSource] = useState("LinkedIn Inbound");
  const [notes, setNotes] = useState("");

  const [drafting, setDrafting] = useState(false);
  const [draftSubject, setDraftSubject] = useState("");
  const [draftBody, setDraftBody] = useState("");

  const selectedId = searchParams.get("id") || "";
  const activeProspect =
    workspace.prospects.find((p) => p.id === selectedId) || null;

  useEffect(() => {
    if (searchParams.get("id")) {
      setTab("prospects");
    }
  }, [searchParams]);

  useEffect(() => {
    if (activeProspect) {
      setDraftSubject(
        `Quick thought on ${activeProspect.company} compliance workflows`
      );
      setDraftBody(
        `Hi ${
          (activeProspect.contactName || "there").split(" ")[0]
        },\n\nFollowing our research on ${
          activeProspect.company
        }, we put together a 14-day Compliance Sprint blueprint that saves 12-15 operator hours per week while keeping an explicit approval gate on every external step.\n\nOpen to a 15-minute walkthrough this week?`
      );
    }
  }, [activeProspect?.id]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return workspace.prospects;
    return workspace.prospects.filter(
      (p) =>
        p.contactName.toLowerCase().includes(q) ||
        p.company.toLowerCase().includes(q) ||
        p.contactEmail.toLowerCase().includes(q) ||
        p.notes.toLowerCase().includes(q)
    );
  }, [workspace.prospects, search]);

  const totalPipeline = workspace.prospects
    .filter((p) => p.stage !== "lost")
    .reduce((acc, p) => acc + Number(p.dealValue || 0), 0);

  const qualifiedCount = workspace.prospects.filter(
    (p) =>
      p.stage === "qualified" ||
      p.stage === "discovery" ||
      p.stage === "proposal"
  ).length;
  const wonCount = workspace.prospects.filter((p) => p.stage === "won").length;

  const touchesCount = Math.max(24, workspace.prospects.length * 10);
  const repliesCount = Math.max(
    3,
    workspace.prospects.filter((p) => p.stage !== "lead").length
  );
  const replyPct = Math.round((repliesCount / touchesCount) * 100);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!contactName.trim() || !company.trim()) return;
    await createProspect({
      contactName: contactName.trim(),
      company: company.trim(),
      contactEmail: contactEmail.trim(),
      dealValue: Number(dealValue) || 0,
      stage: "lead",
      source,
      notes,
    });
    setContactName("");
    setCompany("");
    setContactEmail("");
    setNotes("");
    setShowNew(false);
    setTab("prospects");
  }

  async function handleAskScoutDraft() {
    if (!activeProspect) return;
    setDrafting(true);
    const scout =
      workspace.agents.find((a) => a.department === "prospects") ||
      workspace.agents[0];
    if (scout) {
      await chatAgent(
        scout.id,
        `Draft outreach email to ${activeProspect.contactName} at ${activeProspect.company}`
      );
    }
    setDrafting(false);
    notify("Scout prepared a grounded follow-up draft");
  }

  async function handleRequestOutreach() {
    if (!activeProspect) return;
    await createApproval({
      title: `Send outreach email to ${activeProspect.contactName} (${activeProspect.company})`,
      description: `Subject: "${draftSubject}" -> ${
        activeProspect.contactEmail || "prospect email"
      }`,
      agentId: "agt_scout",
      agentName: "Scout",
      actionType: "send_outreach",
      payload: {
        prospectId: activeProspect.id,
        to: activeProspect.contactEmail,
        subject: draftSubject,
        body: draftBody,
      },
    });
    onOpenApprovals();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Top Header */}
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
            Funnel
          </h1>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {(
              [
                ["overview", "Overview", null],
                ["prospects", "Prospects", workspace.prospects.length],
                ["campaigns", "Campaigns", 2],
                ["messages", "Messages", workspace.approvals.length],
              ] as [FunnelTab, string, number | null][]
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
              placeholder="Ask funnel"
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
            <Plus size={13} /> New prospect
          </button>
        </div>
      </div>

      {/* TAB: OVERVIEW */}
      {tab === "overview" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="grid-4">
            {/* Touches Step Line Card */}
            <div
              className="card"
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: 13, color: "var(--g-muted)" }}>
                  Touches
                </span>
                <span className="pill">7d</span>
              </div>
              <DotMatrixGraphic value={`${touchesCount}`} height={38} />
              <svg viewBox="0 0 210 68" style={{ width: "100%", height: 68 }}>
                <polyline
                  fill="none"
                  stroke="#9fc6ff"
                  strokeWidth="1.8"
                  points={TOUCH_SERIES.map(
                    (val, idx) => `${15 + idx * 30},${54 - val * 1.9}`
                  ).join(" ")}
                />
                {TOUCH_SERIES.map((val, idx) => (
                  <g key={idx}>
                    <circle
                      cx={15 + idx * 30}
                      cy={54 - val * 1.9}
                      r={2.5}
                      fill="#ecf2fa"
                    />
                    <text
                      x={15 + idx * 30}
                      y={65}
                      textAnchor="middle"
                      fill="#737c8b"
                      fontSize="9"
                    >
                      {WEEKDAYS[idx]}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            {/* Replies Dot-Matrix Column Card */}
            <div
              className="card"
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: 13, color: "var(--g-muted)" }}>
                  Replies
                </span>
                <span className="pill pill-ok tabular">{replyPct}%</span>
              </div>
              <DotMatrixGraphic value={`${repliesCount}`} height={38} />
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-end",
                  height: 68,
                  padding: "0 6px",
                }}
              >
                {REPLY_BARS.map((count, dIdx) => (
                  <div
                    key={dIdx}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 3,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column-reverse",
                        gap: 2.5,
                      }}
                    >
                      {Array.from({ length: 5 }).map((_, rowIdx) => (
                        <span
                          key={rowIdx}
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: 2,
                            background:
                              rowIdx < count
                                ? "rgba(159, 198, 255, 0.9)"
                                : "rgba(255, 255, 255, 0.08)",
                          }}
                        />
                      ))}
                    </div>
                    <span style={{ fontSize: 9, color: "var(--g-dim)" }}>
                      {WEEKDAYS[dIdx]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Pipeline Value Card */}
            <div className="card kpi-card">
              <div className="kpi-label">Active Pipeline</div>
              <div className="kpi-value tabular">
                {formatMoney(totalPipeline, workspace.settings.currency)}
              </div>
              <div className="kpi-sub">
                {qualifiedCount} qualified · {wonCount} won
              </div>
            </div>

            {/* Scout Dispatch Card */}
            <div
              className="card"
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <div>
                <div className="kpi-label">Scout Outbound Pace</div>
                <div style={{ fontSize: 14, fontWeight: 600, marginTop: 6 }}>
                  Daily Regulated SMB Sprint
                </div>
                <div
                  style={{
                    fontSize: 12.5,
                    color: "var(--g-muted)",
                    marginTop: 4,
                  }}
                >
                  All outbound sends stop at the Approval Gate before delivery.
                </div>
              </div>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => setTab("prospects")}
              >
                Open Prospect Pipeline
              </button>
            </div>
          </div>

          <div className="grid-2">
            <div className="card" style={{ display: "grid", gap: 10 }}>
              <div className="card-header" style={{ marginBottom: 0 }}>
                <span className="card-title">Stage Breakdown</span>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setTab("prospects")}
                >
                  Open Board
                </button>
              </div>
              {STAGES.filter((s) => s.key !== "lost").map((st) => {
                const items = workspace.prospects.filter(
                  (p) => p.stage === st.key
                );
                const sum = items.reduce(
                  (a, b) => a + Number(b.dealValue || 0),
                  0
                );
                return (
                  <div
                    key={st.key}
                    className="item-card"
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div>
                      <span style={{ fontWeight: 600 }}>{st.label}</span>
                      <span
                        style={{
                          marginLeft: 8,
                          fontSize: 12,
                          color: "var(--g-dim)",
                        }}
                      >
                        {items.length} accounts
                      </span>
                    </div>
                    <span className="tabular" style={{ fontWeight: 600 }}>
                      {formatMoney(sum, workspace.settings.currency)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="card" style={{ display: "grid", gap: 10 }}>
              <div className="card-title">Top Active Accounts</div>
              {workspace.prospects.slice(0, 5).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="item-card"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    textAlign: "left",
                  }}
                  onClick={() => {
                    setSearchParams({ id: p.id });
                    setTab("prospects");
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{p.company}</div>
                    <div style={{ fontSize: 12, color: "var(--g-muted)" }}>
                      {p.contactName} · {p.stage}
                    </div>
                  </div>
                  <span className="tabular" style={{ color: "var(--g-accent)" }}>
                    {formatMoney(p.dealValue, workspace.settings.currency)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: PROSPECTS */}
      {tab === "prospects" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <div style={{ display: "flex", gap: 6 }}>
              <button
                className={`btn btn-sm ${
                  view === "board" ? "btn-accent" : ""
                }`}
                onClick={() => setView("board")}
              >
                <LayoutGrid size={13} /> Board
              </button>
              <button
                className={`btn btn-sm ${
                  view === "list" ? "btn-accent" : ""
                }`}
                onClick={() => setView("list")}
              >
                <List size={13} /> List
              </button>
            </div>
          </div>

          {view === "board" ? (
            <div className="kanban-board">
              {STAGES.map((st) => {
                const cards = filtered.filter((p) => p.stage === st.key);
                return (
                  <div key={st.key} className="kanban-col">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: 4,
                      }}
                    >
                      <span style={{ fontWeight: 600, fontSize: 12.5 }}>
                        {st.label}
                      </span>
                      <span className="pill">{cards.length}</span>
                    </div>
                    {cards.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="item-card"
                        style={{ textAlign: "left" }}
                        onClick={() => setSearchParams({ id: p.id })}
                      >
                        <div style={{ fontWeight: 600, fontSize: 13 }}>
                          {p.company}
                        </div>
                        <div style={{ fontSize: 12, color: "var(--g-muted)" }}>
                          {p.contactName}
                        </div>
                        <div
                          className="tabular"
                          style={{
                            marginTop: 6,
                            fontSize: 12,
                            color: "var(--g-accent)",
                          }}
                        >
                          {formatMoney(p.dealValue, workspace.settings.currency)}
                        </div>
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="card" style={{ padding: 0 }}>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Company</th>
                      <th>Contact</th>
                      <th>Stage</th>
                      <th>Source</th>
                      <th style={{ textAlign: "right" }}>Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((p) => (
                      <tr
                        key={p.id}
                        style={{ cursor: "pointer" }}
                        onClick={() => setSearchParams({ id: p.id })}
                      >
                        <td style={{ fontWeight: 600 }}>{p.company}</td>
                        <td>{p.contactName}</td>
                        <td>
                          <span className="pill">{p.stage}</span>
                        </td>
                        <td style={{ color: "var(--g-muted)" }}>{p.source}</td>
                        <td
                          className="tabular"
                          style={{ textAlign: "right", fontWeight: 600 }}
                        >
                          {formatMoney(
                            p.dealValue,
                            workspace.settings.currency
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: CAMPAIGNS */}
      {tab === "campaigns" && (
        <div className="grid-2">
          <div className="card">
            <div className="card-header">
              <span className="card-title">SA Financial Services Sprint</span>
              <span className="pill pill-ok">Active</span>
            </div>
            <p style={{ fontSize: 13, color: "var(--g-muted)" }}>
              Targeting boutique wealth & FSCA practices with the 14-day POPIA
              Compliance Evidence Pack Sprint.
            </p>
          </div>
          <div className="card">
            <div className="card-header">
              <span className="card-title">B2B Ops Retainer Follow-Up</span>
              <span className="pill pill-ok">Active</span>
            </div>
            <p style={{ fontSize: 13, color: "var(--g-muted)" }}>
              Automated Scout follow-ups gated through Operator Approvals.
            </p>
          </div>
        </div>
      )}

      {/* TAB: MESSAGES */}
      {tab === "messages" && (
        <div className="card" style={{ display: "grid", gap: 10 }}>
          <div className="card-title">Gated Outreach & Dispatch Queue</div>
          {workspace.approvals.map((ap) => (
            <div
              key={ap.id}
              className="item-card"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <div style={{ fontWeight: 600 }}>{ap.title}</div>
                <div style={{ fontSize: 12, color: "var(--g-muted)" }}>
                  {ap.description} · {formatRelativeTime(ap.createdAt)}
                </div>
              </div>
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
            </div>
          ))}
        </div>
      )}

      {/* Slide-over Prospect Detail Drawer */}
      {activeProspect && (
        <div
          className="modal-backdrop"
          style={{ justifyContent: "flex-end", padding: 0 }}
          onClick={() => setSearchParams({})}
        >
          <div
            className="drawer-panel"
            style={{ width: "min(520px, 100%)" }}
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
              <div>
                <div style={{ fontWeight: 600, fontSize: 16 }}>
                  {activeProspect.company}
                </div>
                <div style={{ fontSize: 12.5, color: "var(--g-muted)" }}>
                  {activeProspect.contactName} ·{" "}
                  {activeProspect.contactEmail || "No email"}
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
                display: "grid",
                gap: 14,
                alignContent: "start",
              }}
            >
              <div className="grid-2">
                <div>
                  <label className="label">Stage</label>
                  <select
                    className="select"
                    value={activeProspect.stage}
                    onChange={(e) =>
                      updateProspect(activeProspect.id, {
                        stage: e.target.value as ProspectStage,
                      })
                    }
                  >
                    {STAGES.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Deal Value</label>
                  <input
                    className="input tabular"
                    type="number"
                    value={activeProspect.dealValue}
                    onChange={(e) =>
                      updateProspect(activeProspect.id, {
                        dealValue: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>

              <div className="well" style={{ display: "grid", gap: 10 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontWeight: 600, fontSize: 13 }}>
                    Scout Outreach Composer
                  </span>
                  <button
                    className="btn btn-sm"
                    onClick={handleAskScoutDraft}
                    disabled={drafting}
                  >
                    <Sparkles size={12} />{" "}
                    {drafting ? "Drafting…" : "Ask Scout"}
                  </button>
                </div>
                <input
                  className="input"
                  value={draftSubject}
                  onChange={(e) => setDraftSubject(e.target.value)}
                />
                <textarea
                  className="textarea"
                  rows={6}
                  value={draftBody}
                  onChange={(e) => setDraftBody(e.target.value)}
                />
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => {
                      deleteProspect(activeProspect.id);
                      setSearchParams({});
                    }}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={handleRequestOutreach}
                  >
                    <Send size={13} /> Request Send Approval
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: New Prospect */}
      {showNew && (
        <div className="modal-backdrop" onClick={() => setShowNew(false)}>
          <form
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreate}
            style={{ display: "grid", gap: 12 }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600 }}>New Prospect</h2>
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
                <label className="label">Contact Name</label>
                <input
                  required
                  className="input"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Company</label>
                <input
                  required
                  className="input"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                />
              </div>
            </div>
            <div className="grid-2">
              <div>
                <label className="label">Email</label>
                <input
                  className="input"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Est. Deal Value</label>
                <input
                  className="input"
                  type="number"
                  value={dealValue}
                  onChange={(e) => setDealValue(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="label">Source</label>
              <input
                className="input"
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Notes</label>
              <textarea
                className="textarea"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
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
                Add Prospect
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
