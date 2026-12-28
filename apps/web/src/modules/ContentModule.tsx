import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Activity,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Send,
  SlidersHorizontal,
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
  DotCompareBar,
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
  featured?: boolean;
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

const LAB_STORAGE_KEY = "agentcyos_content_lab_v2";

const DEFAULT_SOURCES: LabSource[] = [
  {
    id: "src_1",
    handle: "@thelocalgrowthlab",
    name: "Local Growth Lab",
    channel: "LinkedIn",
    niche: "Regulated SMB Ops",
    x: 190,
    y: 118,
    reach: "42K/post",
    signal: "Gemini 4 opened a window 30 hours ago; 2 tracked creators covered it, first looks broke out.",
    featured: true,
    unread: true,
  },
  {
    id: "src_2",
    handle: "@automateyourshop",
    name: "Automate Your Shop",
    channel: "LinkedIn",
    niche: "Agency Workflows",
    x: 132,
    y: 132,
    reach: "61K/post",
    signal: "6.2x breakout on real-world operator triage scripts with approval gates.",
    featured: true,
    unread: true,
  },
  {
    id: "src_3",
    handle: "@frontdeskfixes",
    name: "Frontdesk Fixes",
    channel: "X",
    niche: "Compliance Automation",
    x: 214,
    y: 162,
    reach: "34K imp",
    signal: "5.2x saves on local-first client evidence collection walkthrough.",
    featured: true,
    unread: false,
  },
  {
    id: "src_4",
    handle: "@dentalmarketingdaily",
    name: "Dental Marketing Daily",
    channel: "Newsletter",
    niche: "Practice Ops",
    x: 92,
    y: 52,
    reach: "29K subs",
    signal: "5.2x replies covering patient intake triage workflows.",
    unread: false,
  },
  {
    id: "src_5",
    handle: "@capeopsweekly",
    name: "Cape Ops Weekly",
    channel: "LinkedIn",
    niche: "SA B2B Automation",
    x: 245,
    y: 56,
    reach: "18K/post",
    signal: "R42,000 Compliance Sprint breakdown outperformed generic tips 2.8x.",
    unread: false,
  },
  {
    id: "src_6",
    handle: "@quill_radar",
    name: "Quill Signals",
    channel: "Case Study",
    niche: "Founder Systems",
    x: 168,
    y: 44,
    reach: "15K/post",
    signal: "Human-in-the-loop screenshots doubled inbound demo requests.",
    unread: false,
  },
];

const DEFAULT_EXPERIMENTS: LabExperiment[] = [
  {
    id: "exp_1",
    title: "Exact hours-saved hook vs generic automation hook",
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
  { id: "bp_1", dayOffset: 1.2, ratio: 4.8, label: "Workflow teardown", creator: "@automateyourshop", multiplier: "4.8x", isBreakout: true },
  { id: "bp_2", dayOffset: 2.1, ratio: 1.4, label: "POPIA checklist", creator: "@capeopsweekly", multiplier: "1.4x" },
  { id: "bp_3", dayOffset: 3.1, ratio: 3.8, label: "Audit pack demo", creator: "@frontdeskfixes", multiplier: "3.8x", isBreakout: true },
  { id: "bp_4", dayOffset: 4.0, ratio: 4.6, label: "Agent intake flow", creator: "@dentalmarketingdaily", multiplier: "4.6x", isBreakout: true },
  { id: "bp_5", dayOffset: 5.2, ratio: 0.7, label: "Tool round-up", creator: "@quill_radar", multiplier: "0.7x" },
  { id: "bp_6", dayOffset: 6.1, ratio: 1.1, label: "Pricing note", creator: "@capeopsweekly", multiplier: "1.1x" },
  { id: "bp_7", dayOffset: 7.4, ratio: 6.2, label: "Gemini 4 first look & skills", creator: "@automateyourshop", multiplier: "6.2x", isBreakout: true },
  { id: "bp_8", dayOffset: 8.6, ratio: 5.2, label: "Gemini 4 evidence triage", creator: "@frontdeskfixes", multiplier: "5.2x", isBreakout: true },
  { id: "bp_9", dayOffset: 9.8, ratio: 5.2, label: "Practice automation first look", creator: "@dentalmarketingdaily", multiplier: "5.2x", isBreakout: true },
  { id: "bp_10", dayOffset: 10.9, ratio: 3.4, label: "Claude Code skills preview", creator: "@thelocalgrowthlab", multiplier: "3.4x", isBreakout: true },
  { id: "bp_11", dayOffset: 12.1, ratio: 4.3, label: "Local-first agency stack", creator: "@automateyourshop", multiplier: "4.3x", isBreakout: true },
  { id: "bp_12", dayOffset: 13.4, ratio: 3.1, label: "Approval gate pattern", creator: "@quill_radar", multiplier: "3.1x", isBreakout: true },
  // Baseline noise dots
  { id: "bn_1", dayOffset: 1.8, ratio: 0.85, label: "Weekly note", creator: "@quill_radar", multiplier: "0.9x" },
  { id: "bn_2", dayOffset: 3.6, ratio: 1.3, label: "Case recap", creator: "@capeopsweekly", multiplier: "1.3x" },
  { id: "bn_3", dayOffset: 5.9, ratio: 0.45, label: "Status update", creator: "@frontdeskfixes", multiplier: "0.5x" },
  { id: "bn_4", dayOffset: 8.1, ratio: 0.9, label: "Routine tip", creator: "@capeopsweekly", multiplier: "0.9x" },
  { id: "bn_5", dayOffset: 11.4, ratio: 0.6, label: "Thread test", creator: "@quill_radar", multiplier: "0.6x" },
];

const PLATFORMS = ["All platforms", "LinkedIn", "X", "Newsletter", "Case Study"] as const;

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
  const [dateRange, setDateRange] = useState<"7 days" | "30 days" | "90 days">(
    "30 days"
  );
  const [platformIdx, setPlatformIdx] = useState(0);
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
    BREAKOUT_POINTS[6]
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

  const unreadRadarCount = sources.filter((s) => s.unread).length || 2;
  const activePlatform = PLATFORMS[platformIdx];

  const activeCreator = useMemo(
    () => sources.find((s) => s.id === selectedCreatorId) || sources[0],
    [sources, selectedCreatorId]
  );

  const briefContent = useMemo(() => {
    if (dateRange === "7 days") {
      return {
        headline:
          "Gemini 4 opened a window 30 hours ago; 2 tracked creators covered it, first looks broke out.",
        line1: "Your last post ran at 0.6x your normal, inside your usual swing.",
        line2: `${workspace.content.length} ideas are grounded and waiting for a script.`,
      };
    }
    if (dateRange === "90 days") {
      return {
        headline:
          "90-day niche momentum shifted toward verifiable ROI teardowns and approval-gated AI ops.",
        line1: "Posts citing exact operator hours saved (+10–15 hrs/wk) averaged 1.4x your baseline.",
        line2: `${workspace.content.length} ideas are grounded and waiting for a script.`,
      };
    }
    return {
      headline:
        "Gemini 4 opened a window 30 hours ago; 2 tracked creators covered it, first looks broke out.",
      line1: "Your last post ran at 0.6x your normal, inside your usual swing.",
      line2: `${workspace.content.length} ideas are grounded and waiting for a script.`,
    };
  }, [dateRange, workspace.content.length]);

  const creatorRankings = [
    {
      num: 1,
      handle: "automateyourshop",
      score: "6.2x",
      channel: "LinkedIn" as ContentChannel,
      title: "Gemini 4 multi-PDF compliance triage benchmark (with 1-click sign-off)",
    },
    {
      num: 2,
      handle: "frontdeskfixes",
      score: "5.2x",
      channel: "X" as ContentChannel,
      title: "First look: local-first evidence collection under 200ms",
    },
    {
      num: 3,
      handle: "dentalmarketingdaily",
      score: "5.2x",
      channel: "Newsletter" as ContentChannel,
      title: "Inside a 14-day regulated intake sprint (hours-saved breakdown)",
    },
  ];

  async function handleRunNow() {
    setRunningSync(true);
    await new Promise((r) => setTimeout(r, 600));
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
      `Lab Synthesis for "${q}": Cross-referencing ${sources.length} tracked creators and "${citation}", the highest-leverage format right now is a real-examples breakdown pairing Claude Code skills / Gemini 4 workflows with a concrete Approval Gate proof point. Click "Make this" to open a draft in Ideas.`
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
    notify("Breakout turned into a grounded draft in Ideas");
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
      x: 55 + ((sources.length * 63) % 210),
      y: 35 + ((sources.length * 41) % 130),
      reach: "New",
      signal: "Monitoring recent posts for breakout velocity",
      featured: true,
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

  const creatorNodes: CreatorNodeItem[] = sources.slice(0, 7).map((s) => ({
    id: s.id,
    handle: s.handle,
    name: s.name,
    niche: s.niche,
    x: s.x,
    y: s.y,
    reach: s.reach,
    signal: s.signal,
    featured: s.featured,
  }));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Top Row: Heading + Pill Tabs + Synced + Ask the Lab */}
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
            Content Lab
          </h1>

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
                    fontWeight: 500,
                    border: `1px solid ${
                      activeTab
                        ? "rgba(255, 255, 255, 0.2)"
                        : "var(--g-line)"
                    }`,
                    background: activeTab
                      ? "rgba(255, 255, 255, 0.1)"
                      : "rgba(255, 255, 255, 0.02)",
                    color: activeTab ? "var(--g-ink)" : "var(--g-muted)",
                    boxShadow: activeTab ? "var(--gl-shadow-sm)" : undefined,
                  }}
                >
                  <span>{label}</span>
                  {count !== null && (
                    <span
                      style={{
                        fontSize: 11,
                        padding: "0 6px",
                        borderRadius: 999,
                        background: "rgba(255, 255, 255, 0.09)",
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

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontSize: 12, color: "var(--g-dim)" }}>
            {syncedText}
          </span>
          <form
            onSubmit={handleAskLab}
            style={{ position: "relative", width: 205 }}
          >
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
              value={labQuery}
              onChange={(e) => setLabQuery(e.target.value)}
              placeholder="Ask the Lab"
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
          </form>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setTab("playbook")}
            title="Playbook & Filters"
          >
            <SlidersHorizontal size={14} />
          </button>
        </div>
      </div>

      {/* Compact Action Strip */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <button className="btn btn-sm" onClick={() => setShowAddSource(true)}>
          <Plus size={12} /> Add source
        </button>
        <button className="btn btn-sm" onClick={() => setShowNew(true)}>
          New idea
        </button>
        <button className="btn btn-sm" onClick={() => setShowLogTest(true)}>
          Log a test
        </button>
        <button
          className="btn btn-primary btn-sm"
          onClick={handleRunNow}
          disabled={runningSync}
        >
          {runningSync ? "Running…" : "Run now"}
        </button>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => setShowNew(true)}
          title="Quick actions"
        >
          <Plus size={13} />
          <ChevronDown size={12} />
        </button>
      </div>

      {/* TAB: TODAY */}
      {tab === "today" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* 4-column Lab Bento matching screenshot */}
          <div className="lab-bento">
            {/* Left pair wrapped cleanly in grid columns 1 & 2 with shared footer platform switcher */}
            <div
              style={{
                gridColumn: "span 2",
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <div className="grid-2" style={{ flex: 1 }}>
                {/* Card 1: Your posts vs your normal */}
                <div
                  className="card"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "space-between",
                    textAlign: "center",
                    gap: 12,
                  }}
                >
                  <div style={{ fontSize: 12.5, color: "var(--g-muted)" }}>
                    Your posts vs your normal
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <DotMatrixGraphic value="1.4x" height={42} />
                    <span className="pill pill-ok tabular">+18%</span>
                  </div>
                  <DotCompareBar
                    leftLabel="last 30d"
                    rightLabel="this 30d"
                    countText="n 7"
                    leftFilled={6}
                    rightFilled={9}
                  />
                </div>

                {/* Card 2: Breakouts in your niche */}
                <div
                  className="card"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "space-between",
                    textAlign: "center",
                    gap: 12,
                  }}
                >
                  <div style={{ fontSize: 12.5, color: "var(--g-muted)" }}>
                    Breakouts in your niche
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <DotMatrixGraphic value="6" height={42} />
                    <span className="pill pill-err tabular">-2</span>
                    <span style={{ fontSize: 12, color: "var(--g-muted)" }}>
                      of 9 tracked posts
                    </span>
                  </div>
                  <DotCompareBar
                    leftLabel="last wk"
                    rightLabel="this wk"
                    countText="n 9"
                    leftFilled={8}
                    rightFilled={6}
                  />
                </div>
              </div>

              {/* Platform selector strip under the two KPI cards */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 20,
                  padding: "4px 0",
                  fontSize: 12.5,
                  color: "var(--g-muted)",
                }}
              >
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    setPlatformIdx(
                      (i) => (i - 1 + PLATFORMS.length) % PLATFORMS.length
                    )
                  }
                >
                  <ChevronLeft size={14} />
                </button>
                <span style={{ minWidth: 96, textAlign: "center" }}>
                  {activePlatform}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    setPlatformIdx((i) => (i + 1) % PLATFORMS.length)
                  }
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>

            {/* Card 3: Creator network (Luminous Blue-Teal Pool) */}
            <div
              className="card card-pool"
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <div style={{ fontSize: 13.5, fontWeight: 550 }}>
                Creator network
              </div>

              <CreatorNetworkGraph
                creators={creatorNodes}
                selectedId={activeCreator?.id || ""}
                onSelect={setSelectedCreatorId}
              />

              <div
                style={{
                  fontSize: 12,
                  lineHeight: 1.45,
                  color: "var(--g-muted)",
                }}
              >
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 600,
                    letterSpacing: "0.06em",
                    marginRight: 6,
                    color: "var(--g-ink)",
                  }}
                >
                  BRIEF
                </span>
                <span
                  style={{
                    textDecoration: "underline",
                    textDecorationColor: "rgba(255,255,255,0.28)",
                    textUnderlineOffset: 3,
                    color: "var(--g-ink)",
                  }}
                >
                  {activeCreator?.signal ||
                    "Gemini 4 opened a window 30 hours ago; 2 tracked creators covered it, first looks broke out."}
                </span>
              </div>
            </div>

            {/* Card 4: Breakouts (Luminous Blue-Teal Pool + Log Scatterplot + WINDOW + Make this) */}
            <div
              className="card card-pool"
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <div style={{ fontSize: 13.5, fontWeight: 550 }}>Breakouts</div>

              <BreakoutsScatterplot
                points={BREAKOUT_POINTS}
                selectedId={selectedBreakout.id}
                onSelect={setSelectedBreakout}
              />

              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ fontSize: 12, lineHeight: 1.45 }}>
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 600,
                      letterSpacing: "0.06em",
                      marginRight: 6,
                      color: "var(--g-ink)",
                    }}
                  >
                    WINDOW
                  </span>
                  <span
                    style={{
                      textDecoration: "underline",
                      textDecorationColor: "rgba(255,255,255,0.28)",
                      textUnderlineOffset: 3,
                      color: "var(--g-ink)",
                    }}
                  >
                    Claude Code skills, closes in 13 days. Recommended: Real
                    examples. No tracked creator has used it yet.
                  </span>
                </div>

                <div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      handleMakeBreakout(
                        "Real Examples: Claude Code Skills for Agency Ops",
                        `# Window Brief: ${selectedBreakout.label}\n\nNo tracked creator has published real client examples yet — 13-day first-mover window.\n\n## Outline\n1. Real compliance triage skill workflow in AgentcyOS\n2. 1-click Approval Gate screenshot (no autonomous risk)\n3. Before/after operator hours saved (15 hrs/wk -> 45 mins)\n\nCTA: Comment "SKILLS" for our 14-day pilot playbook.`,
                        "LinkedIn"
                      )
                    }
                  >
                    Make this
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Lower Wide Report Panel */}
          <div
            className="card"
            style={{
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
                    reportMode === "brief" ? "btn-accent" : ""
                  }`}
                  onClick={() => setReportMode("brief")}
                >
                  Brief
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${
                    reportMode === "ask" ? "btn-accent" : ""
                  }`}
                  onClick={() => setReportMode("ask")}
                >
                  Ask the Lab
                </button>
              </div>

              <div style={{ display: "flex", gap: 6 }}>
                {(["7 days", "30 days", "90 days"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`btn btn-sm ${
                      dateRange === r ? "btn-accent" : "btn-ghost"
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
                className="well"
                style={{ fontSize: 13.5, color: "var(--g-ink)" }}
              >
                {labAnswer}
              </div>
            ) : (
              <div>
                <h2
                  style={{
                    fontSize: 17,
                    fontWeight: 500,
                    letterSpacing: "-0.015em",
                    marginBottom: 10,
                  }}
                >
                  {briefContent.headline}
                </h2>
                <p
                  style={{
                    fontSize: 12.5,
                    color: "var(--g-muted)",
                    marginBottom: 5,
                  }}
                >
                  {briefContent.line1}
                </p>
                <p style={{ fontSize: 12.5, color: "var(--g-muted)" }}>
                  {briefContent.line2}
                </p>
              </div>
            )}

            {/* Numbered creator-performance inline strip matching screenshot */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 18,
                alignItems: "center",
                paddingTop: 4,
              }}
            >
              {creatorRankings.map((item) => (
                <button
                  key={item.num}
                  type="button"
                  onClick={() =>
                    handleMakeBreakout(
                      item.title,
                      `Angle inspired by @${item.handle} (${item.score}):\n\n${item.title}\n\n- `,
                      item.channel
                    )
                  }
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 7,
                    fontSize: 12,
                    color: "var(--g-muted)",
                  }}
                >
                  <span
                    style={{
                      width: 17,
                      height: 17,
                      borderRadius: "50%",
                      border: "1px solid var(--g-line-strong)",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 10,
                      color: "var(--g-dim)",
                    }}
                  >
                    {item.num}
                  </span>
                  <span>
                    {item.handle}:{" "}
                    <span style={{ color: "var(--g-ink)" }}>{item.score}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: RADAR */}
      {tab === "radar" && (
        <div
          className="card"
          style={{ display: "flex", flexDirection: "column", gap: 12 }}
        >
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
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      alignItems: "center",
                      marginBottom: 4,
                    }}
                  >
                    <span style={{ fontWeight: 600, color: "var(--g-accent)" }}>
                      {src.handle}
                    </span>
                    <span style={{ fontWeight: 550 }}>{src.name}</span>
                    <span className="pill">{src.channel}</span>
                    <span className="pill">{src.niche}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--g-muted)" }}>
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
                    Make this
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
          <div className="card card-pool">
            <div className="card-header">
              <span className="card-title">14-Day Breakout Log Scale</span>
              <span className="pill">Last 7 days highlighted</span>
            </div>
            <BreakoutsScatterplot
              points={BREAKOUT_POINTS}
              selectedId={selectedBreakout.id}
              onSelect={setSelectedBreakout}
            />
          </div>
          <div
            className="card"
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            <div className="card-title">Detected Windows</div>
            {BREAKOUT_POINTS.filter((b) => b.isBreakout).map((b) => (
              <div
                key={b.id}
                className="item-card"
                style={{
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
                  <div style={{ fontSize: 12, color: "var(--g-muted)" }}>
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
            ))}
          </div>
        </div>
      )}

      {/* TAB: PLAYBOOK */}
      {tab === "playbook" && (
        <div className="grid-2">
          <div
            className="card"
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            <div className="card-title">Winning Agency Content Playbook</div>
            <div className="item-card">
              <div style={{ fontWeight: 600, marginBottom: 4 }}>
                1. Quantified Proof Hooks (+112% CTR)
              </div>
              <p style={{ fontSize: 13, color: "var(--g-muted)" }}>
                Lead with verified time/cost metrics (e.g., 15 hrs/week saved on
                FSCA/POPIA evidence packs) before naming AI models.
              </p>
            </div>
            <div className="item-card">
              <div style={{ fontWeight: 600, marginBottom: 4 }}>
                2. Approval-Gate Trust Architecture
              </div>
              <p style={{ fontSize: 13, color: "var(--g-muted)" }}>
                Show that every external email, post, or invoice stops at an
                operator sign-off drawer — eliminates compliance risk objections.
              </p>
            </div>
          </div>
          <div
            className="card"
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            <div className="card-title">Grounded Knowledge Brain Rules</div>
            {workspace.knowledge.slice(0, 4).map((doc) => (
              <div key={doc.id} className="item-card">
                <div style={{ fontWeight: 600, fontSize: 13 }}>{doc.title}</div>
                <div style={{ fontSize: 11.5, color: "var(--g-dim)" }}>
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
                <p style={{ color: "var(--g-muted)", fontSize: 13 }}>
                  No pieces in this stage.
                </p>
              ) : (
                filteredIdeas.map((item) => {
                  const selected = item.id === active?.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setSearchParams({ id: item.id })}
                      className="item-card"
                      style={{
                        textAlign: "left",
                        borderColor: selected
                          ? "rgba(var(--g-accent-rgb), 0.45)"
                          : undefined,
                        background: selected
                          ? "var(--g-accent-soft)"
                          : undefined,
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
                      <div style={{ fontSize: 11.5, color: "var(--g-dim)" }}>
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
                <p style={{ color: "var(--g-muted)" }}>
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
              style={{ padding: "16px 20px 12px", marginBottom: 0 }}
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
                        <div style={{ fontSize: 12, color: "var(--g-dim)" }}>
                          {exp.hypothesis}
                        </div>
                      </td>
                      <td>
                        <span className="pill">{exp.channel}</span>
                      </td>
                      <td style={{ fontSize: 12.5, color: "var(--g-muted)" }}>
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
              style={{ padding: "16px 20px 12px", marginBottom: 0 }}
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
