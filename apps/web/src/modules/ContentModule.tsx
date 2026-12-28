import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Activity,
  FlaskConical,
  Play,
  Plus,
  Radio,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { formatRelativeTime, uid } from "../lib/format";
import { ContentChannel, ContentStage } from "../types";
import {
  BreakoutPoint,
  BreakoutsScatterplot,
  CreatorNetworkGraph,
  CreatorNodeItem,
  DotMatrixGraphic,
} from "../components/ContentLabCharts";

type LabTab = "today" | "radar" | "breakouts" | "playbook" | "ideas" | "ledger";

interface LabSource {
  id: string;
  handle: string;
  name: string;
  channel: string;
  niche: string;
  x: number;
  y: number;
  reach: string;
  signal: string;
  unread?: boolean;
}

interface LabExperiment {
  id: string;
  title: string;
  hypothesis: string;
  channel: ContentChannel;
  result: string;
  delta: string;
  date: string;
}

const LAB_STORAGE_KEY = "agentcyos_content_lab_v1";

const DEFAULT_SOURCES: LabSource[] = [
  {
    id: "src_1",
    handle: "@nadia_ops",
    name: "Nadia Pillay",
    channel: "LinkedIn",
    niche: "Regulated Compliance Ops",
    x: 68,
    y: 44,
    reach: "42K/post",
    signal: "Covered Gemini 4 multi-doc audit triage — 3.9x normal saves",
    unread: true,
  },
  {
    id: "src_2",
    handle: "@za_founders",
    name: "Cape Ops Weekly",
    channel: "Newsletter",
    niche: "SA B2B Automation",
    x: 170,
    y: 34,
    reach: "18K subs",
    signal: "Teardown on human-in-the-loop approval gates gained +210% replies",
    unread: true,
  },
  {
    id: "src_3",
    handle: "@build_local",
    name: "Dev Signals",
    channel: "X",
    niche: "Local-First AI Tools",
    x: 268,
    y: 58,
    reach: "61K imp",
    signal: "First-look benchmark thread on agent latency & cost control",
    unread: false,
  },
  {
    id: "src_4",
    handle: "@fsca_watch",
    name: "Compliance Lab",
    channel: "LinkedIn",
    niche: "FSP & POPIA Workflows",
    x: 112,
    y: 118,
    reach: "29K/post",
    signal: "Shared 14-day evidence pack checklist — high partner bookmarks",
    unread: false,
  },
  {
    id: "src_5",
    handle: "@quill_radar",
    name: "Quill Signals",
    channel: "Case Study",
    niche: "Agency Playbooks",
    x: 230,
    y: 122,
    reach: "14K/post",
    signal: "Comparison posts with exact ZAR ROI metrics outperform generic tips 2.8x",
    unread: false,
  },
];

const DEFAULT_EXPERIMENTS: LabExperiment[] = [
  {
    id: "exp_1",
    title: "Exact ZAR hours-saved hook vs generic automation hook",
    hypothesis: "Leading with specific hours saved (15 hrs/wk) drives 2x more profile DMs.",
    channel: "LinkedIn",
    result: "Winner: 4.1% CTR & 6 inbound discovery calls",
    delta: "+112%",
    date: "2026-12-26",
  },
  {
    id: "exp_2",
    title: "Approval Gate UI screenshot in Newsletter",
    hypothesis: "Showing the 1-click sign-off drawer removes compliance risk objection.",
    channel: "Newsletter",
    result: "48% open rate · 14 replies asking for pilot spec",
    delta: "+28%",
    date: "2026-12-22",
  },
];

const BREAKOUT_POINTS: BreakoutPoint[] = [
  {
    id: "bp_1",
    dayOffset: 0.4,
    velocity: 32,
    label: "Weekly SaaS stack breakdown",
    creator: "@build_local",
    multiplier: "1.2x",
  },
  {
    id: "bp_2",
    dayOffset: 1.5,
    velocity: 44,
    label: "POPIA consent workflow diagram",
    creator: "@fsca_watch",
    multiplier: "1.6x",
  },
  {
    id: "bp_3",
    dayOffset: 2.3,
    velocity: 26,
    label: "Cold outreach prompt templates",
    creator: "@quill_radar",
    multiplier: "1.1x",
  },
  {
    id: "bp_4",
    dayOffset: 3.4,
    velocity: 58,
    label: "Manual evidence pack audit teardown",
    creator: "@nadia_ops",
    multiplier: "2.4x",
  },
  {
    id: "bp_5",
    dayOffset: 4.3,
    velocity: 41,
    label: "Client onboarding checklist",
    creator: "@za_founders",
    multiplier: "1.5x",
  },
  {
    id: "bp_6",
    dayOffset: 5.1,
    velocity: 91,
    label: "Gemini 4 first-look compliance triage test",
    creator: "@nadia_ops",
    multiplier: "4.2x",
    isBreakout: true,
  },
  {
    id: "bp_7",
    dayOffset: 5.7,
    velocity: 85,
    label: "Human-in-the-loop Gemini 4 approval latency",
    creator: "@build_local",
    multiplier: "3.7x",
    isBreakout: true,
  },
];

const CONTENT_STAGES: ContentStage[] = [
  "idea",
  "drafting",
  "review",
  "scheduled",
  "published",
];

const CHANNELS: ContentChannel[] = [
  "LinkedIn",
  "Newsletter",
  "Case Study",
  "X",
  "Blog",
];

export function ContentModule({
  onOpenApprovals,
}: {
  onOpenApprovals: () => void;
}) {
  const {
    workspace,
    createContent,
    updateContent,
    deleteContent,
    createApproval,
    chatAgent,
    notify,
  } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();

  const [tab, setTab] = useState<LabTab>(() =>
    searchParams.get("id") ? "ideas" : "today"
  );
  const [dateRange, setDateRange] = useState<"24h" | "7d" | "30d">("7d");
  const [reportMode, setReportMode] = useState<"brief" | "ask">("brief");
  const [syncedText, setSyncedText] = useState("Synced 2h ago");
  const [runningSync, setRunningSync] = useState(false);

  const [labQuery, setLabQuery] = useState("");
  const [labAnswer, setLabAnswer] = useState<string | null>(null);

  const [sources, setSources] = useState<LabSource[]>(() => {
    try {
      const raw = localStorage.getItem(LAB_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.sources)) return parsed.sources;
      }
    } catch {
      // ignore
    }
    return DEFAULT_SOURCES;
  });

  const [experiments, setExperiments] = useState<LabExperiment[]>(() => {
    try {
      const raw = localStorage.getItem(LAB_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.experiments)) return parsed.experiments;
      }
    } catch {
      // ignore
    }
    return DEFAULT_EXPERIMENTS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        LAB_STORAGE_KEY,
        JSON.stringify({ sources, experiments })
      );
    } catch {
      // ignore
    }
  }, [sources, experiments]);

  const [selectedCreatorId, setSelectedCreatorId] = useState(
    sources[0]?.id || "src_1"
  );
  const [selectedBreakout, setSelectedBreakout] = useState<BreakoutPoint>(
    BREAKOUT_POINTS[5]
  );

  // Modals
  const [showNew, setShowNew] = useState(false);
  const [showAddSource, setShowAddSource] = useState(false);
  const [showLogTest, setShowLogTest] = useState(false);

  // New content form
  const [title, setTitle] = useState("");
  const [channel, setChannel] = useState<ContentChannel>("LinkedIn");
  const [body, setBody] = useState("");
  const [stage, setStage] = useState<ContentStage>("idea");
  const [targetDate, setTargetDate] = useState(
    new Date().toISOString().slice(0, 10)
  );

  // Add source form
  const [srcHandle, setSrcHandle] = useState("");
  const [srcName, setSrcName] = useState("");
  const [srcChannel, setSrcChannel] = useState("LinkedIn");
  const [srcNiche, setSrcNiche] = useState("");

  // Log test form
  const [expTitle, setExpTitle] = useState("");
  const [expHypothesis, setExpHypothesis] = useState("");
  const [expChannel, setExpChannel] = useState<ContentChannel>("LinkedIn");
  const [expResult, setExpResult] = useState("");
  const [expDelta, setExpDelta] = useState("+24%");

  // Ideas / Content Studio state
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (searchParams.get("id")) {
      setTab("ideas");
    }
  }, [searchParams]);

  const selectedId =
    searchParams.get("id") || workspace.content[0]?.id || "";
  const active = workspace.content.find((c) => c.id === selectedId) || null;

  const [edTitle, setEdTitle] = useState("");
  const [edBody, setEdBody] = useState("");
  const [edChannel, setEdChannel] = useState<ContentChannel>("LinkedIn");
  const [edStage, setEdStage] = useState<ContentStage>("idea");
  const [edDate, setEdDate] = useState("");

  useEffect(() => {
    if (active) {
      setEdTitle(active.title);
      setEdBody(active.body);
      setEdChannel(active.channel);
      setEdStage(active.stage);
      setEdDate(active.targetDate);
    }
  }, [active?.id, active?.updatedAt]);

  const unreadRadarCount = sources.filter((s) => s.unread).length || sources.length;

  const activeCreator = useMemo(
    () => sources.find((s) => s.id === selectedCreatorId) || sources[0],
    [sources, selectedCreatorId]
  );

  const briefContent = useMemo(() => {
    if (dateRange === "24h") {
      return {
        headline:
          "Gemini 4 opened a window 30 hours ago; 2 tracked creators covered it, first looks broke out",
        sub1: "Hands-on compliance triage demos with side-by-side latency numbers averaged 3.9x baseline bookmarks across LinkedIn and X.",
        sub2: "Recommendation: Publish your local-first approval gate comparison before competitor agency threads saturate the feed.",
      };
    }
    if (dateRange === "30d") {
      return {
        headline:
          "30-day niche momentum shifted toward verifiable ROI teardowns and human-in-the-loop governance",
        sub1: "Posts citing exact operator hours saved (+10–15 hrs/wk) and ZAR retainer scopes converted 2.8x higher than abstract AI commentary.",
        sub2: "Your cadence sits +18% above your 30-day rolling average with 1 piece awaiting final approval.",
      };
    }
    return {
      headline:
        "Gemini 4 opened a window 30 hours ago; 2 tracked creators covered it, first looks broke out",
      sub1: "Tracked creators covering practical workflow gates and live evidence-pack runs pulled +240% to +320% engagement spikes.",
      sub2: "Window remains open for ~18h: frame around Agentcy's 14-day pilot rollout and 1-click sign-off guarantee.",
    };
  }, [dateRange]);

  const creatorPerformanceEntries = useMemo(
    () => [
      {
        num: "01",
        handle: "@nadia_ops",
        channel: "LinkedIn",
        title: "Gemini 4 multi-PDF evidence pack benchmark (with 1-click sign-off)",
        metric: "+320% vs norm",
        tone: "ok",
        angle:
          "We benchmarked Gemini 4 on real POPIA & FSCA evidence packs — here is why human approval gates still decide enterprise adoption.",
      },
      {
        num: "02",
        handle: "@build_local",
        channel: "X",
        title: "First look: local-first agent command centers under 200ms latency",
        metric: "3.7x saves",
        tone: "cyan",
        angle:
          "Why single-operator agencies are replacing 9 SaaS tabs with one local-first Command OS and an Approval Queue.",
      },
      {
        num: "03",
        handle: "@za_founders",
        channel: "Newsletter",
        title: "Inside a R42,000 Compliance Ops Sprint (14-day rollout breakdown)",
        metric: "+185% replies",
        tone: "gold",
        angle:
          "The exact 14-day compliance sprint architecture saving SA advisory firms 15 hours/week without adding headcount.",
      },
    ],
    []
  );

  async function handleRunNow() {
    setRunningSync(true);
    await new Promise((r) => setTimeout(r, 650));
    setSyncedText("Synced just now");
    setRunningSync(false);
    notify("Content Lab synced with creator radar & Brain");
  }

  async function handleAskLab(e: React.FormEvent) {
    e.preventDefault();
    const q = labQuery.trim();
    if (!q) return;
    setReportMode("ask");
    const brainHits = workspace.knowledge.filter(
      (k) =>
        k.title.toLowerCase().includes(q.toLowerCase()) ||
        k.content.toLowerCase().includes(q.toLowerCase())
    );
    const citation =
      brainHits[0]?.title || workspace.knowledge[0]?.title || "Knowledge Brain";
    setLabAnswer(
      `Lab Synthesis for "${q}": Cross-referencing ${sources.length} tracked creators and "${citation}", the highest-leverage format right now is a crisp 5-bullet field breakdown pairing a concrete time-saved proof point (10–15 hrs/wk) with an Approval Gate screenshot. Click "Make this" to spin a draft in Ideas.`
    );

    const quill =
      workspace.agents.find((a) => a.department === "content") ||
      workspace.agents[0];
    if (quill) {
      chatAgent(quill.id, `Content Lab query: ${q}`);
    }
  }

  async function handleMakeBreakout(
    headline: string,
    draftBody: string,
    preferredChannel: ContentChannel = "LinkedIn"
  ) {
    await createContent({
      title: headline,
      channel: preferredChannel,
      stage: "drafting",
      body: draftBody,
      targetDate: new Date(Date.now() + 86400_000).toISOString().slice(0, 10),
    });
    setTab("ideas");
    notify("Breakout turned into a draft in Ideas");
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await createContent({
      title: title.trim(),
      channel,
      stage,
      body,
      targetDate,
    });
    setShowNew(false);
    setTitle("");
    setBody("");
    setTab("ideas");
  }

  function handleAddSource(e: React.FormEvent) {
    e.preventDefault();
    if (!srcHandle.trim()) return;
    const handle = srcHandle.trim().startsWith("@")
      ? srcHandle.trim()
      : `@${srcHandle.trim()}`;
    const newItem: LabSource = {
      id: uid("src"),
      handle,
      name: srcName.trim() || handle,
      channel: srcChannel,
      niche: srcNiche.trim() || "AI Agency & Ops",
      x: 55 + ((sources.length * 63) % 230),
      y: 35 + ((sources.length * 41) % 95),
      reach: "New",
      signal: "Monitoring recent posts for breakout velocity",
      unread: true,
    };
    setSources((prev) => [newItem, ...prev]);
    setSelectedCreatorId(newItem.id);
    setShowAddSource(false);
    setSrcHandle("");
    setSrcName("");
    setSrcNiche("");
    notify(`Tracking ${handle} in Creator Network`);
  }

  function handleLogExperiment(e: React.FormEvent) {
    e.preventDefault();
    if (!expTitle.trim()) return;
    const exp: LabExperiment = {
      id: uid("exp"),
      title: expTitle.trim(),
      hypothesis: expHypothesis.trim() || "Test hook performance vs baseline",
      channel: expChannel,
      result: expResult.trim() || "Pending 48h readout",
      delta: expDelta.trim() || "Pending",
      date: new Date().toISOString().slice(0, 10),
    };
    setExperiments((prev) => [exp, ...prev]);
    setShowLogTest(false);
    setExpTitle("");
    setExpHypothesis("");
    setExpResult("");
    setTab("ledger");
    notify("Experiment logged to Content Ledger");
  }

  async function handleAskQuill() {
    const quill =
      workspace.agents.find((a) => a.department === "content") ||
      workspace.agents[0];
    if (!quill || generating) return;
    setGenerating(true);
    await chatAgent(
      quill.id,
      `Write a LinkedIn post based on our Knowledge Brain offers and compliance workflow wins`
    );
    setGenerating(false);
  }

  async function handleRequestPublish() {
    if (!active) return;
    await updateContent(active.id, {
      title: edTitle,
      body: edBody,
      channel: edChannel,
      stage: "review",
      targetDate: edDate,
    });
    await createApproval({
      title: `Publish ${edChannel} piece: ${edTitle}`,
      description:
        "Content Lab requested operator sign-off to move this piece to Scheduled.",
      agentId: active.authorAgentId || "agt_quill",
      agentName: "Quill",
      actionType: "publish_content",
      payload: {
        contentId: active.id,
        channel: edChannel,
        targetStage: "scheduled",
        title: edTitle,
        body: edBody,
      },
    });
    onOpenApprovals();
  }

  const filteredIdeas =
    stageFilter === "all"
      ? workspace.content
      : workspace.content.filter((c) => c.stage === stageFilter);

  const creatorNodes: CreatorNodeItem[] = sources.slice(0, 6).map((s) => ({
    id: s.id,
    handle: s.handle,
    name: s.name,
    niche: s.niche,
    x: s.x,
    y: s.y,
    reach: s.reach,
    signal: s.signal,
  }));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Breadcrumb & Heading */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 12,
              color: "var(--text-dim)",
              marginBottom: 4,
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <span>{workspace.settings.workspaceName}</span>
            <span>&gt;</span>
            <span style={{ color: "var(--text-muted)" }}>Content Lab</span>
          </div>
          <h1
            style={{
              fontSize: 22,
              fontWeight: 650,
              letterSpacing: "-0.025em",
            }}
          >
            Content Lab
          </h1>
        </div>

        {/* Pill Tabs */}
        <div
          style={{
            display: "flex",
            gap: 6,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          {(
            [
              ["today", "Today", null],
              ["radar", "Radar", unreadRadarCount],
              ["breakouts", "Breakouts", null],
              ["playbook", "Playbook", null],
              ["ideas", "Ideas", workspace.content.length],
              ["ledger", "Ledger", null],
            ] as [LabTab, string, number | null][]
          ).map(([id, label, count]) => {
            const activeTab = tab === id;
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
                  fontWeight: 550,
                  border: `1px solid ${
                    activeTab
                      ? "rgba(103, 232, 249, 0.38)"
                      : "var(--border)"
                  }`,
                  background: activeTab
                    ? "rgba(14, 116, 144, 0.24)"
                    : "var(--bg-elevated)",
                  color: activeTab ? "#ecfeff" : "var(--text-muted)",
                }}
              >
                <span>{label}</span>
                {count !== null && (
                  <span
                    style={{
                      fontSize: 11,
                      padding: "0 6px",
                      borderRadius: 999,
                      background: activeTab
                        ? "rgba(103, 232, 249, 0.2)"
                        : "rgba(255,255,255,0.06)",
                      color: activeTab ? "#67e8f9" : "var(--text-dim)",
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

      {/* Sync status, Ask the Lab, Compact Action Buttons */}
      <div
        className="card"
        style={{
          padding: "10px 14px",
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          alignItems: "center",
          justifyContent: "space-between",
          background: "#111318",
          borderColor: "rgba(148, 163, 184, 0.14)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            flex: "1 1 320px",
          }}
        >
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 12,
              color: "#94a3b8",
              whiteSpace: "nowrap",
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                background: runningSync ? "#fbbf24" : "#38bdf8",
              }}
            />
            {syncedText}
          </span>

          <form
            onSubmit={handleAskLab}
            style={{ position: "relative", flex: 1, maxWidth: 400 }}
          >
            <Search
              size={13}
              style={{
                position: "absolute",
                left: 10,
                top: "50%",
                transform: "translateY(-50%)",
                color: "#64748b",
              }}
            />
            <input
              className="input"
              style={{
                paddingLeft: 30,
                paddingTop: 6,
                paddingBottom: 6,
                fontSize: 12.5,
                background: "#0b0d11",
                borderColor: "rgba(148, 163, 184, 0.16)",
              }}
              value={labQuery}
              onChange={(e) => setLabQuery(e.target.value)}
              placeholder="Ask the Lab (e.g. best angle for Gemini 4 compliance post)…"
            />
          </form>
        </div>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button
            className="btn btn-sm"
            onClick={() => setShowAddSource(true)}
          >
            <Radio size={13} /> Add source
          </button>
          <button className="btn btn-sm" onClick={() => setShowNew(true)}>
            <Plus size={13} /> New idea
          </button>
          <button
            className="btn btn-sm"
            onClick={() => setShowLogTest(true)}
          >
            <FlaskConical size={13} /> Log a test
          </button>
          <button
            className="btn btn-sm"
            style={{
              background: "rgba(56, 189, 248, 0.14)",
              borderColor: "rgba(56, 189, 248, 0.35)",
              color: "#e0f2fe",
            }}
            onClick={handleRunNow}
            disabled={runningSync}
          >
            <Play size={12} /> {runningSync ? "Syncing…" : "Run now"}
          </button>
        </div>
      </div>

      {/* TAB: TODAY */}
      {tab === "today" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* Upper Lab Bento Grid */}
          <div className="lab-bento">
            {/* Left Stack: Dot-matrix KPI cards */}
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div
                className="card"
                style={{
                  background: "#101319",
                  borderColor: "rgba(148, 163, 184, 0.14)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 12,
                  flex: 1,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <span style={{ fontSize: 12.5, color: "#94a3b8" }}>
                    Your posts vs your normal
                  </span>
                  <span className="pill pill-ok tabular">+18%</span>
                </div>
                <DotMatrixGraphic value="+18%" activeColor="#4ade80" />
                <div style={{ fontSize: 11.5, color: "#64748b" }}>
                  {workspace.content.length} active pieces ·{" "}
                  {workspace.content.filter((c) => c.stage === "published").length} published
                </div>
              </div>

              <div
                className="card"
                style={{
                  background: "#101319",
                  borderColor: "rgba(148, 163, 184, 0.14)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 12,
                  flex: 1,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <span style={{ fontSize: 12.5, color: "#94a3b8" }}>
                    Breakouts in your niche
                  </span>
                  <span className="pill pill-err tabular">-2</span>
                </div>
                <DotMatrixGraphic value="-2" activeColor="#f87171" />
                <div style={{ fontSize: 11.5, color: "#64748b" }}>
                  2 fewer saturated topics vs last week — early window open
                </div>
              </div>
            </div>

            {/* Center Luminous Blue-Teal Card: Creator network */}
            <div
              className="card"
              style={{
                background:
                  "radial-gradient(circle at 30% 15%, rgba(14, 116, 144, 0.28), rgba(14, 18, 26, 0.96) 72%)",
                borderColor: "rgba(56, 189, 248, 0.24)",
                boxShadow: "0 14px 36px rgba(2, 132, 199, 0.08)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: 13.5, fontWeight: 600, color: "#f1f5f9" }}>
                  Creator network
                </span>
                <span style={{ fontSize: 11.5, color: "#67e8f9" }}>
                  {sources.length} tracked
                </span>
              </div>

              <CreatorNetworkGraph
                creators={creatorNodes}
                selectedId={activeCreator?.id || ""}
                onSelect={setSelectedCreatorId}
              />

              {activeCreator && (
                <div
                  style={{
                    paddingTop: 8,
                    borderTop: "1px solid rgba(103, 232, 249, 0.14)",
                    fontSize: 12,
                    color: "#cbd5e1",
                  }}
                >
                  <span style={{ color: "#67e8f9", fontWeight: 600 }}>
                    {activeCreator.handle}
                  </span>{" "}
                  · {activeCreator.niche} — {activeCreator.signal}
                </div>
              )}
            </div>

            {/* Right Luminous Blue-Teal Card: Breakouts */}
            <div
              className="card"
              style={{
                background:
                  "radial-gradient(circle at 75% 18%, rgba(8, 145, 178, 0.28), rgba(14, 18, 26, 0.96) 72%)",
                borderColor: "rgba(56, 189, 248, 0.24)",
                boxShadow: "0 14px 36px rgba(2, 132, 199, 0.08)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: 13.5, fontWeight: 600, color: "#f1f5f9" }}>
                  Breakouts
                </span>
                <span style={{ fontSize: 11.5, color: "#94a3b8" }}>
                  Last 7 days
                </span>
              </div>

              <BreakoutsScatterplot
                points={BREAKOUT_POINTS}
                selectedId={selectedBreakout.id}
                onSelect={setSelectedBreakout}
              />

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-end",
                  gap: 10,
                  paddingTop: 8,
                  borderTop: "1px solid rgba(103, 232, 249, 0.14)",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 10.5,
                      fontWeight: 650,
                      letterSpacing: "0.08em",
                      color: "#67e8f9",
                      marginBottom: 3,
                    }}
                  >
                    WINDOW
                  </div>
                  <div style={{ fontSize: 12, color: "#cbd5e1" }}>
                    {selectedBreakout.creator}: {selectedBreakout.label} (
                    {selectedBreakout.multiplier})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleMakeBreakout(
                      `First Look: ${selectedBreakout.label} for Regulated SMBs`,
                      `# Angle Inspired by ${selectedBreakout.creator} (${selectedBreakout.multiplier} breakout)\n\nKey takeaway:\n- ${selectedBreakout.label} is breaking out right now.\n- Connect it directly to Agentcy's 14-day pilot rollout & 1-click Approval Gate so operators ship safely without manual evidence chasing.\n\nCall to action:\nDM "PILOT" for our diagnostic blueprint.`,
                      "LinkedIn"
                    )
                  }
                  style={{
                    flexShrink: 0,
                    padding: "6px 12px",
                    borderRadius: 7,
                    background: "#e2e8f0",
                    color: "#0b0f17",
                    fontSize: 12,
                    fontWeight: 600,
                    border: "none",
                  }}
                >
                  Make this
                </button>
              </div>
            </div>
          </div>

          {/* Lower Wide Report Panel */}
          <div
            className="card"
            style={{
              background: "#101319",
              borderColor: "rgba(148, 163, 184, 0.14)",
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
              }}
            >
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${
                    reportMode === "brief" ? "btn-primary" : ""
                  }`}
                  onClick={() => setReportMode("brief")}
                >
                  Brief
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${
                    reportMode === "ask" ? "btn-primary" : ""
                  }`}
                  onClick={() => setReportMode("ask")}
                >
                  Ask the Lab
                </button>
              </div>

              <div style={{ display: "flex", gap: 6 }}>
                {(["24h", "7d", "30d"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`btn btn-sm ${
                      dateRange === r ? "pill-gold" : ""
                    }`}
                    onClick={() => setDateRange(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {reportMode === "ask" && labAnswer ? (
              <div
                style={{
                  padding: 14,
                  borderRadius: 9,
                  background: "rgba(14, 116, 144, 0.14)",
                  border: "1px solid rgba(103, 232, 249, 0.25)",
                  fontSize: 13.5,
                  color: "#e2e8f0",
                }}
              >
                {labAnswer}
              </div>
            ) : (
              <div>
                <h2
                  style={{
                    fontSize: 17,
                    fontWeight: 600,
                    letterSpacing: "-0.015em",
                    marginBottom: 6,
                    color: "#f8fafc",
                  }}
                >
                  {briefContent.headline}
                </h2>
                <p style={{ fontSize: 13, color: "#94a3b8", marginBottom: 4 }}>
                  {briefContent.sub1}
                </p>
                <p style={{ fontSize: 13, color: "#94a3b8" }}>
                  {briefContent.sub2}
                </p>
              </div>
            )}

            {/* 3 Numbered Creator-Performance Entries */}
            <div style={{ display: "grid", gap: 8 }}>
              {creatorPerformanceEntries.map((entry) => (
                <div
                  key={entry.num}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    flexWrap: "wrap",
                    padding: "10px 12px",
                    borderRadius: 8,
                    background: "#0c0f14",
                    border: "1px solid rgba(148, 163, 184, 0.12)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      minWidth: 0,
                      flex: 1,
                    }}
                  >
                    <span
                      className="mono"
                      style={{
                        fontSize: 11.5,
                        color: "#67e8f9",
                        fontWeight: 600,
                      }}
                    >
                      {entry.num}
                    </span>
                    <span
                      style={{
                        fontSize: 12.5,
                        fontWeight: 600,
                        color: "#e2e8f0",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {entry.handle}
                    </span>
                    <span className="pill">{entry.channel}</span>
                    <span
                      style={{
                        fontSize: 13,
                        color: "#94a3b8",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {entry.title}
                    </span>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span className="pill pill-ok tabular">{entry.metric}</span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() =>
                        handleMakeBreakout(
                          entry.title,
                          entry.angle,
                          entry.channel as ContentChannel
                        )
                      }
                    >
                      Draft angle
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: RADAR */}
      {tab === "radar" && (
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <span className="card-title">
              Tracked Creator Radar ({sources.length})
            </span>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => setShowAddSource(true)}
            >
              <Plus size={13} /> Add source
            </button>
          </div>
          <div style={{ display: "grid", gap: 10 }}>
            {sources.map((src) => (
              <div
                key={src.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                  padding: 12,
                  borderRadius: 8,
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border)",
                }}
              >
                <div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 4 }}>
                    <span style={{ fontWeight: 600, color: "#67e8f9" }}>
                      {src.handle}
                    </span>
                    <span style={{ fontWeight: 550 }}>{src.name}</span>
                    <span className="pill">{src.channel}</span>
                    <span className="pill">{src.niche}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                    {src.signal}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    className="btn btn-sm"
                    onClick={() =>
                      handleMakeBreakout(
                        `Response to ${src.handle}: ${src.niche}`,
                        `Signal observed from ${src.handle}:\n${src.signal}\n\nAgentcy angle:\n- `,
                        (CHANNELS.includes(src.channel as ContentChannel)
                          ? src.channel
                          : "LinkedIn") as ContentChannel
                      )
                    }
                  >
                    Turn into Idea
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      setSources((prev) => prev.filter((x) => x.id !== src.id))
                    }
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: BREAKOUTS */}
      {tab === "breakouts" && (
        <div className="grid-2">
          <div
            className="card"
            style={{
              background:
                "radial-gradient(circle at 70% 20%, rgba(8, 145, 178, 0.24), rgba(14, 18, 26, 0.96) 72%)",
              borderColor: "rgba(56, 189, 248, 0.24)",
            }}
          >
            <div className="card-header">
              <span className="card-title">7-Day Breakout Velocity</span>
              <span className="pill">Last 7 days</span>
            </div>
            <BreakoutsScatterplot
              points={BREAKOUT_POINTS}
              selectedId={selectedBreakout.id}
              onSelect={setSelectedBreakout}
            />
          </div>
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="card-title">Detected Windows</div>
            {BREAKOUT_POINTS.filter((b) => b.isBreakout || b.velocity > 50).map(
              (b) => (
                <div
                  key={b.id}
                  style={{
                    padding: 11,
                    borderRadius: 8,
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                      {b.label}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {b.creator} · {b.multiplier} above baseline
                    </div>
                  </div>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      handleMakeBreakout(
                        b.label,
                        `Breakout window (${b.multiplier}) spotted via ${b.creator}.\n\nDraft outline:\n1. Hook\n2. Proof\n3. CTA`,
                        "LinkedIn"
                      )
                    }
                  >
                    Make this
                  </button>
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* TAB: PLAYBOOK */}
      {tab === "playbook" && (
        <div className="grid-2">
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="card-title">Winning Agency Content Playbook</div>
            <div className="item-card">
              <div style={{ fontWeight: 600, marginBottom: 4 }}>
                1. Quantified Proof Hooks (+112% CTR)
              </div>
              <p style={{ fontSize: 13, color: "var(--text-muted)" }}>
                Lead with verified time/cost metrics (e.g., 15 hrs/week saved on FSCA/POPIA evidence packs) before naming AI models.
              </p>
            </div>
            <div className="item-card">
              <div style={{ fontWeight: 600, marginBottom: 4 }}>
                2. Approval-Gate Trust Architecture
              </div>
              <p style={{ fontSize: 13, color: "var(--text-muted)" }}>
                Show that every external email, post, or invoice stops at an operator sign-off drawer — eliminates compliance risk objections.
              </p>
            </div>
          </div>
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="card-title">Grounded Knowledge Brain Rules</div>
            {workspace.knowledge.slice(0, 4).map((doc) => (
              <div
                key={doc.id}
                style={{
                  padding: 10,
                  borderRadius: 8,
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border)",
                }}
              >
                <div style={{ fontWeight: 600, fontSize: 13 }}>{doc.title}</div>
                <div style={{ fontSize: 11.5, color: "var(--text-dim)" }}>
                  {doc.category} · {doc.tags.join(", ")}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: IDEAS (Full Content Studio & Quill Editor) */}
      {tab === "ideas" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div
            className="card"
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <button
                className={`btn btn-sm ${
                  stageFilter === "all" ? "btn-primary" : ""
                }`}
                onClick={() => setStageFilter("all")}
              >
                All ({workspace.content.length})
              </button>
              {CONTENT_STAGES.map((st) => (
                <button
                  key={st}
                  className={`btn btn-sm ${
                    stageFilter === st ? "btn-primary" : ""
                  }`}
                  onClick={() => setStageFilter(st)}
                >
                  {st} ({workspace.content.filter((c) => c.stage === st).length})
                </button>
              ))}
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <button
                className="btn btn-sm"
                onClick={handleAskQuill}
                disabled={generating}
              >
                <Sparkles size={14} />
                {generating ? "Drafting…" : "Generate via Quill"}
              </button>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => setShowNew(true)}
              >
                <Plus size={14} /> New Piece
              </button>
            </div>
          </div>

          <div className="split-pane">
            <div
              className="card"
              style={{ display: "flex", flexDirection: "column", gap: 8 }}
            >
              <div className="card-title">
                Pipeline ({filteredIdeas.length})
              </div>
              {filteredIdeas.length === 0 ? (
                <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
                  No pieces in this stage.
                </p>
              ) : (
                filteredIdeas.map((item) => {
                  const selected = item.id === active?.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setSearchParams({ id: item.id })}
                      style={{
                        textAlign: "left",
                        padding: 11,
                        borderRadius: 8,
                        border: `1px solid ${
                          selected
                            ? "rgba(212,180,131,0.4)"
                            : "var(--border)"
                        }`,
                        background: selected
                          ? "var(--accent-soft)"
                          : "var(--bg-elevated)",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          marginBottom: 4,
                        }}
                      >
                        <span className="pill pill-gold">{item.channel}</span>
                        <span className="pill">{item.stage}</span>
                      </div>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: 13.5,
                          marginBottom: 4,
                        }}
                      >
                        {item.title}
                      </div>
                      <div style={{ fontSize: 11.5, color: "var(--text-dim)" }}>
                        Target {item.targetDate} · Updated{" "}
                        {formatRelativeTime(item.updatedAt)}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {active ? (
              <div
                className="card"
                style={{ display: "flex", flexDirection: "column", gap: 12 }}
              >
                <div className="card-header" style={{ marginBottom: 0 }}>
                  <span className="card-title">Content Editor</span>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      className="btn btn-sm"
                      onClick={() =>
                        updateContent(active.id, {
                          title: edTitle,
                          body: edBody,
                          channel: edChannel,
                          stage: edStage,
                          targetDate: edDate,
                        })
                      }
                    >
                      Save Draft
                    </button>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={handleRequestPublish}
                    >
                      <Send size={13} /> Request Publish Approval
                    </button>
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => {
                        deleteContent(active.id);
                        setSearchParams({});
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="label">Title</label>
                  <input
                    className="input"
                    value={edTitle}
                    onChange={(e) => setEdTitle(e.target.value)}
                  />
                </div>

                <div className="grid-3">
                  <div>
                    <label className="label">Channel</label>
                    <select
                      className="select"
                      value={edChannel}
                      onChange={(e) =>
                        setEdChannel(e.target.value as ContentChannel)
                      }
                    >
                      {CHANNELS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label">Stage</label>
                    <select
                      className="select"
                      value={edStage}
                      onChange={(e) =>
                        setEdStage(e.target.value as ContentStage)
                      }
                    >
                      {CONTENT_STAGES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label">Target Date</label>
                    <input
                      type="date"
                      className="input"
                      value={edDate}
                      onChange={(e) => setEdDate(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="label">Body / Copy</label>
                  <textarea
                    className="textarea"
                    rows={13}
                    value={edBody}
                    onChange={(e) => setEdBody(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div className="card" style={{ padding: 36, textAlign: "center" }}>
                <p style={{ color: "var(--text-muted)" }}>
                  Select a content piece or create a new one.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: LEDGER */}
      {tab === "ledger" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="card" style={{ padding: 0 }}>
            <div
              className="card-header"
              style={{ padding: "16px 18px 12px", marginBottom: 0 }}
            >
              <span className="card-title">
                Content Experiments Ledger ({experiments.length})
              </span>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => setShowLogTest(true)}
              >
                <Activity size={13} /> Log a test
              </button>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Experiment</th>
                    <th>Channel</th>
                    <th>Result</th>
                    <th>Delta</th>
                  </tr>
                </thead>
                <tbody>
                  {experiments.map((exp) => (
                    <tr key={exp.id}>
                      <td className="tabular" style={{ fontSize: 12.5 }}>
                        {exp.date}
                      </td>
                      <td>
                        <div style={{ fontWeight: 550 }}>{exp.title}</div>
                        <div style={{ fontSize: 12, color: "var(--text-dim)" }}>
                          {exp.hypothesis}
                        </div>
                      </td>
                      <td>
                        <span className="pill">{exp.channel}</span>
                      </td>
                      <td style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                        {exp.result}
                      </td>
                      <td>
                        <span className="pill pill-ok tabular">{exp.delta}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card" style={{ padding: 0 }}>
            <div
              className="card-header"
              style={{ padding: "16px 18px 12px", marginBottom: 0 }}
            >
              <span className="card-title">
                Scheduled & Published Pieces (
                {
                  workspace.content.filter(
                    (c) => c.stage === "scheduled" || c.stage === "published"
                  ).length
                }
                )
              </span>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Channel</th>
                    <th>Stage</th>
                    <th>Target Date</th>
                  </tr>
                </thead>
                <tbody>
                  {workspace.content
                    .filter(
                      (c) => c.stage === "scheduled" || c.stage === "published"
                    )
                    .map((c) => (
                      <tr key={c.id}>
                        <td style={{ fontWeight: 550 }}>{c.title}</td>
                        <td>
                          <span className="pill pill-gold">{c.channel}</span>
                        </td>
                        <td>
                          <span className="pill pill-ok">{c.stage}</span>
                        </td>
                        <td className="tabular">{c.targetDate}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: New Content Piece */}
      {showNew && (
        <div className="modal-backdrop" onClick={() => setShowNew(false)}>
          <form
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreate}
            style={{ display: "grid", gap: 12 }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600 }}>New Content Idea</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowNew(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div>
              <label className="label">Headline / Title</label>
              <input
                required
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="grid-3">
              <div>
                <label className="label">Channel</label>
                <select
                  className="select"
                  value={channel}
                  onChange={(e) =>
                    setChannel(e.target.value as ContentChannel)
                  }
                >
                  {CHANNELS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Stage</label>
                <select
                  className="select"
                  value={stage}
                  onChange={(e) => setStage(e.target.value as ContentStage)}
                >
                  {CONTENT_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Target Date</label>
                <input
                  type="date"
                  className="input"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="label">Initial Draft / Notes</label>
              <textarea
                className="textarea"
                rows={5}
                value={body}
                onChange={(e) => setBody(e.target.value)}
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
                Create Idea
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Add Creator Source */}
      {showAddSource && (
        <div
          className="modal-backdrop"
          onClick={() => setShowAddSource(false)}
        >
          <form
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAddSource}
            style={{ display: "grid", gap: 12 }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600 }}>
                Add Radar Source
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowAddSource(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="grid-2">
              <div>
                <label className="label">Creator Handle</label>
                <input
                  required
                  className="input"
                  value={srcHandle}
                  onChange={(e) => setSrcHandle(e.target.value)}
                  placeholder="@creator_handle"
                />
              </div>
              <div>
                <label className="label">Channel</label>
                <select
                  className="select"
                  value={srcChannel}
                  onChange={(e) => setSrcChannel(e.target.value)}
                >
                  {CHANNELS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid-2">
              <div>
                <label className="label">Display Name</label>
                <input
                  className="input"
                  value={srcName}
                  onChange={(e) => setSrcName(e.target.value)}
                  placeholder="Optional name"
                />
              </div>
              <div>
                <label className="label">Niche / Topic</label>
                <input
                  className="input"
                  value={srcNiche}
                  onChange={(e) => setSrcNiche(e.target.value)}
                  placeholder="AI Compliance, Agency Ops"
                />
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setShowAddSource(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Track Source
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Log a Test */}
      {showLogTest && (
        <div className="modal-backdrop" onClick={() => setShowLogTest(false)}>
          <form
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleLogExperiment}
            style={{ display: "grid", gap: 12 }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600 }}>
                Log Content Experiment
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowLogTest(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div>
              <label className="label">Experiment Title</label>
              <input
                required
                className="input"
                value={expTitle}
                onChange={(e) => setExpTitle(e.target.value)}
                placeholder="e.g. Carousel vs text-only teardown"
              />
            </div>
            <div>
              <label className="label">Hypothesis</label>
              <input
                className="input"
                value={expHypothesis}
                onChange={(e) => setExpHypothesis(e.target.value)}
              />
            </div>
            <div className="grid-3">
              <div>
                <label className="label">Channel</label>
                <select
                  className="select"
                  value={expChannel}
                  onChange={(e) =>
                    setExpChannel(e.target.value as ContentChannel)
                  }
                >
                  {CHANNELS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Outcome</label>
                <input
                  className="input"
                  value={expResult}
                  onChange={(e) => setExpResult(e.target.value)}
                  placeholder="3.2x saves"
                />
              </div>
              <div>
                <label className="label">Lift / Delta</label>
                <input
                  className="input"
                  value={expDelta}
                  onChange={(e) => setExpDelta(e.target.value)}
                />
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setShowLogTest(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Save to Ledger
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
