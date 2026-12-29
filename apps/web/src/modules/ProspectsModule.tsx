import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Play,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { formatMoney, formatRelativeTime, uid } from "../lib/format";
import { ProspectStage } from "../types";
import { DotMatrixGraphic } from "../components/ContentLabCharts";

type FunnelTab = "overview" | "prospects" | "campaigns" | "messages";

interface FunnelCampaign {
  id: string;
  name: string;
  segment: string;
  channel: string;
  active: boolean;
  touches: number;
  replies: number;
  pitch: string;
}

const DEFAULT_CAMPAIGNS: FunnelCampaign[] = [
  {
    id: "cmp_1",
    name: "SA Financial Services Sprint",
    segment: "FSCA & Boutique Wealth Practices",
    channel: "Email + LinkedIn",
    active: true,
    touches: 38,
    replies: 4,
    pitch:
      "14-Day POPIA & FIC Compliance Evidence Pack Sprint — R42,000 fixed scope with operator approval gates.",
  },
  {
    id: "cmp_2",
    name: "B2B Ops Retainer Follow-Up",
    segment: "Mid-Market Legal & MedTech",
    channel: "Email",
    active: true,
    touches: 22,
    replies: 2,
    pitch:
      "Save 12-15 operator hours/week on client intake triage & audit packs without autonomous risk.",
  },
];

const STAGES: { key: ProspectStage; label: string }[] = [
  { key: "lead", label: "Lead" },
  { key: "qualified", label: "Qualified" },
  { key: "discovery", label: "Discovery" },
  { key: "proposal", label: "Proposal" },
  { key: "won", label: "Won" },
  { key: "lost", label: "Lost" },
];

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const TOUCH_SERIES_7D = [4, 7, 10, 12, 15, 19, 24];
const TOUCH_SERIES_30D = [18, 28, 34, 48, 56, 62, 74];
const REPLY_BARS_7D = [1, 2, 1, 4, 2, 5, 3];
const REPLY_BARS_30D = [3, 4, 2, 5, 4, 5, 4];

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
  const [windowMode, setWindowMode] = useState<"7d" | "30d">("7d");
  const [view, setView] = useState<"board" | "list">("board");
  const [search, setSearch] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showNewCampaign, setShowNewCampaign] = useState(false);

  const [campaigns, setCampaigns] = useState<FunnelCampaign[]>(() => {
    try {
      const raw = localStorage.getItem("agentcyos_funnel_campaigns_v1");
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return DEFAULT_CAMPAIGNS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        "agentcyos_funnel_campaigns_v1",
        JSON.stringify(campaigns)
      );
    } catch {
      // ignore
    }
  }, [campaigns]);

  // New Prospect Form
  const [contactName, setContactName] = useState("");
  const [company, setCompany] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [dealValue, setDealValue] = useState("15000");
  const [source, setSource] = useState("LinkedIn Inbound");
  const [notes, setNotes] = useState("");

  // New Campaign Form
  const [cmpName, setCmpName] = useState("");
  const [cmpSegment, setCmpSegment] = useState("");
  const [cmpChannel, setCmpChannel] = useState("Email + LinkedIn");
  const [cmpPitch, setCmpPitch] = useState("");

  // Drawer Editor
  const [drafting, setDrafting] = useState(false);
  const [draftSubject, setDraftSubject] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [edNextAction, setEdNextAction] = useState("");
  const [edNextDate, setEdNextDate] = useState("");
  const [edNotes, setEdNotes] = useState("");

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
      setEdNextAction(activeProspect.nextAction || "");
      setEdNextDate(activeProspect.nextActionDate || "");
      setEdNotes(activeProspect.notes || "");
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

  const baseTouches = campaigns.reduce((a, b) => a + b.touches, 0);
  const baseReplies = campaigns.reduce((a, b) => a + b.replies, 0);
  const touchesCount =
    windowMode === "7d"
      ? Math.max(24, baseTouches)
      : Math.max(85, baseTouches * 3);
  const repliesCount =
    windowMode === "7d"
      ? Math.max(3, baseReplies)
      : Math.max(11, baseReplies * 3);
  const replyPct = Math.round((repliesCount / touchesCount) * 100);
  const touchSeries = windowMode === "7d" ? TOUCH_SERIES_7D : TOUCH_SERIES_30D;
  const replyBars = windowMode === "7d" ? REPLY_BARS_7D : REPLY_BARS_30D;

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

  function handleCreateCampaign(e: React.FormEvent) {
    e.preventDefault();
    if (!cmpName.trim()) return;
    setCampaigns((prev) => [
      {
        id: uid("cmp"),
        name: cmpName.trim(),
        segment: cmpSegment.trim() || "Target SMB Accounts",
        channel: cmpChannel,
        active: true,
        touches: 0,
        replies: 0,
        pitch:
          cmpPitch.trim() ||
          "14-day Automation Sprint with guaranteed hours saved and approval gate governance.",
      },
      ...prev,
    ]);
    setCmpName("");
    setCmpSegment("");
    setCmpPitch("");
    setShowNewCampaign(false);
    notify("Campaign created");
  }

  async function handleRunCampaignPass(cmp?: FunnelCampaign) {
    const target =
      workspace.prospects.find(
        (p) => p.stage !== "won" && p.stage !== "lost"
      ) || workspace.prospects[0];
    if (!target) {
      notify("Add a prospect first", "warn");
      return;
    }
    const scout =
      workspace.agents.find((a) => a.department === "prospects") ||
      workspace.agents[0];
    if (scout) {
      await chatAgent(
        scout.id,
        `Draft outreach email for ${target.contactName || target.company} at ${target.company}${
          cmp ? ` (${cmp.name})` : ""
        }`
      );
    }
    if (cmp) {
      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === cmp.id ? { ...c, touches: c.touches + 1 } : c
        )
      );
    }
    notify(`Scout queued outreach pass for ${target.company}`);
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

  function stepStage(prospectId: string, current: ProspectStage, delta: -1 | 1) {
    const idx = STAGES.findIndex((s) => s.key === current);
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= STAGES.length) return;
    updateProspect(prospectId, { stage: STAGES[nextIdx].key });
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
                ["campaigns", "Campaigns", campaigns.length],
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
                <button
                  type="button"
                  className="pill"
                  onClick={() =>
                    setWindowMode((w) => (w === "7d" ? "30d" : "7d"))
                  }
                >
                  {windowMode}
                </button>
              </div>
              <DotMatrixGraphic value={`${touchesCount}`} height={38} />
              <svg viewBox="0 0 210 68" style={{ width: "100%", height: 68 }}>
                <polyline
                  fill="none"
                  stroke="#9fc6ff"
                  strokeWidth="1.8"
                  points={touchSeries
                    .map(
                      (val, idx) =>
                        `${15 + idx * 30},${
                          54 - (val / Math.max(...touchSeries)) * 42
                        }`
                    )
                    .join(" ")}
                />
                {touchSeries.map((val, idx) => (
                  <g key={idx}>
                    <circle
                      cx={15 + idx * 30}
                      cy={54 - (val / Math.max(...touchSeries)) * 42}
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
                {replyBars.map((count, dIdx) => (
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

            <div className="card kpi-card">
              <div className="kpi-label">Active Pipeline</div>
              <div className="kpi-value tabular">
                {formatMoney(totalPipeline, workspace.settings.currency)}
              </div>
              <div className="kpi-sub">
                {qualifiedCount} qualified · {wonCount} won
              </div>
            </div>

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
                  {campaigns.filter((c) => c.active).length} Active Campaigns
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
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => handleRunCampaignPass(campaigns[0])}
                >
                  <Play size={12} /> Run Scout Pass
                </button>
                <button
                  className="btn btn-sm"
                  onClick={() => setTab("prospects")}
                >
                  Board
                </button>
              </div>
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
              {STAGES.map((st, sIdx) => {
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
                      <div
                        key={p.id}
                        className="item-card"
                        style={{
                          cursor: "pointer",
                          display: "flex",
                          flexDirection: "column",
                          gap: 6,
                        }}
                        onClick={() => setSearchParams({ id: p.id })}
                      >
                        <div style={{ fontWeight: 600, fontSize: 13 }}>
                          {p.company}
                        </div>
                        <div style={{ fontSize: 12, color: "var(--g-muted)" }}>
                          {p.contactName}
                        </div>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginTop: 2,
                          }}
                        >
                          <span
                            className="tabular"
                            style={{ fontSize: 12, color: "var(--g-accent)" }}
                          >
                            {formatMoney(
                              p.dealValue,
                              workspace.settings.currency
                            )}
                          </span>
                          <div
                            style={{ display: "flex", gap: 3 }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ padding: "2px 4px" }}
                              disabled={sIdx === 0}
                              onClick={() => stepStage(p.id, p.stage, -1)}
                              title="Move back"
                            >
                              <ChevronLeft size={12} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ padding: "2px 4px" }}
                              disabled={sIdx === STAGES.length - 1}
                              onClick={() => stepStage(p.id, p.stage, 1)}
                              title="Advance stage"
                            >
                              <ChevronRight size={12} />
                            </button>
                          </div>
                        </div>
                      </div>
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
                      <th>Next Action</th>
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
                        <td style={{ color: "var(--g-muted)", fontSize: 12.5 }}>
                          {p.nextAction || p.source}
                        </td>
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
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <span className="card-title">
              Outbound Sequences ({campaigns.length})
            </span>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => setShowNewCampaign(true)}
            >
              <Plus size={13} /> New Campaign
            </button>
          </div>
          <div className="grid-2">
            {campaigns.map((cmp) => (
              <div
                key={cmp.id}
                className="card"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 8,
                    }}
                  >
                    <span style={{ fontWeight: 600, fontSize: 15 }}>
                      {cmp.name}
                    </span>
                    <button
                      type="button"
                      className={`pill ${cmp.active ? "pill-ok" : ""}`}
                      onClick={() =>
                        setCampaigns((prev) =>
                          prev.map((x) =>
                            x.id === cmp.id ? { ...x, active: !x.active } : x
                          )
                        )
                      }
                    >
                      {cmp.active ? "Active" : "Paused"}
                    </button>
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: "var(--g-dim)",
                      marginBottom: 8,
                    }}
                  >
                    {cmp.segment} · {cmp.channel}
                  </div>
                  <p style={{ fontSize: 13, color: "var(--g-muted)" }}>
                    {cmp.pitch}
                  </p>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    paddingTop: 8,
                    borderTop: "1px solid var(--g-line)",
                  }}
                >
                  <div style={{ fontSize: 12, color: "var(--g-muted)" }}>
                    <span className="tabular">{cmp.touches}</span> touches ·{" "}
                    <span className="tabular">{cmp.replies}</span> replies
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => handleRunCampaignPass(cmp)}
                    >
                      <Play size={12} /> Run Pass
                    </button>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() =>
                        setCampaigns((prev) =>
                          prev.filter((x) => x.id !== cmp.id)
                        )
                      }
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: MESSAGES */}
      {tab === "messages" && (
        <div className="card" style={{ display: "grid", gap: 10 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <span className="card-title">Gated Outreach & Dispatch Queue</span>
            <button className="btn btn-sm" onClick={onOpenApprovals}>
              Open Full Drawer
            </button>
          </div>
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
            style={{ width: "min(540px, 100%)" }}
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

              <div className="grid-2">
                <div>
                  <label className="label">Next Action</label>
                  <input
                    className="input"
                    value={edNextAction}
                    onChange={(e) => setEdNextAction(e.target.value)}
                    placeholder="Send proposal deck"
                  />
                </div>
                <div>
                  <label className="label">Target Date</label>
                  <input
                    type="date"
                    className="input"
                    value={edNextDate}
                    onChange={(e) => setEdNextDate(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="label">Account Notes</label>
                <textarea
                  className="textarea"
                  rows={3}
                  value={edNotes}
                  onChange={(e) => setEdNotes(e.target.value)}
                />
                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    marginTop: 6,
                  }}
                >
                  <button
                    className="btn btn-sm"
                    onClick={async () => {
                      await updateProspect(activeProspect.id, {
                        nextAction: edNextAction,
                        nextActionDate: edNextDate,
                        notes: edNotes,
                      });
                      notify("Prospect details saved");
                    }}
                  >
                    Save Account Details
                  </button>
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

      {/* MODAL: New Campaign */}
      {showNewCampaign && (
        <div
          className="modal-backdrop"
          onClick={() => setShowNewCampaign(false)}
        >
          <form
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateCampaign}
            style={{ display: "grid", gap: 12 }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600 }}>New Campaign</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowNewCampaign(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div>
              <label className="label">Campaign Name</label>
              <input
                required
                className="input"
                value={cmpName}
                onChange={(e) => setCmpName(e.target.value)}
                placeholder="e.g. Q1 Wealth Compliance Outreach"
              />
            </div>
            <div className="grid-2">
              <div>
                <label className="label">Target Segment</label>
                <input
                  className="input"
                  value={cmpSegment}
                  onChange={(e) => setCmpSegment(e.target.value)}
                  placeholder="Advisory firms 10-50 seats"
                />
              </div>
              <div>
                <label className="label">Channel</label>
                <input
                  className="input"
                  value={cmpChannel}
                  onChange={(e) => setCmpChannel(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="label">Core Offer Pitch</label>
              <textarea
                className="textarea"
                rows={3}
                value={cmpPitch}
                onChange={(e) => setCmpPitch(e.target.value)}
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setShowNewCampaign(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Launch Campaign
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
