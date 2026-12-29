import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  CheckCircle2,
  Cpu,
  FileText,
  Layers,
  Play,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { uid } from "../lib/format";

interface StudioAsset {
  id: string;
  title: string;
  tag: string;
  format: string;
  desc: string;
  copy: string;
  path: string;
}

interface AgentSkill {
  id: string;
  name: string;
  agent: string;
  agentId: string;
  category: string;
  enabled: boolean;
  desc: string;
  prompt: string;
}

interface ComputeNode {
  id: string;
  name: string;
  provider: string;
  status: string;
  latency: string;
  role: string;
}

const STUDIO_STORAGE_KEY = "agentcyos_studio_assets_v1";
const SKILLS_STORAGE_KEY = "agentcyos_skills_v1";

const DEFAULT_STUDIO_ASSETS: StudioAsset[] = [
  {
    id: "st_offer",
    title: "Core Agency Offer & Guarantee",
    tag: "Offer Deck",
    format: "LinkedIn Carousel · 6 slides",
    desc: "14-Day Compliance Evidence Pack Sprint — R42,000 fixed scope with zero autonomous outbound risk.",
    copy: "14-Day Compliance Evidence Pack Sprint (R42,000 fixed). Audit trails, human approval gates, and POPIA-ready operator workflows.",
    path: "/knowledge",
  },
  {
    id: "st_brand",
    title: "FounderOS Visual Identity & Voice",
    tag: "Brand Guide",
    format: "Voice Spec · Operator",
    desc: "Sharp, verifiable metrics first (15 hrs/wk saved). Operator-grade tone without generic AI hype.",
    copy: "Lead with quantified founder time saved, show the approval drawer mechanism, avoid generic AI buzzwords.",
    path: "/content",
  },
  {
    id: "st_gate",
    title: "Approval Gate Walkthrough Deck",
    tag: "Sales Enablement",
    format: "Discovery One-Pager",
    desc: "1-click Approval Drawer proof slides used by Scout on qualified discovery calls.",
    copy: "Every external send — email, post, invoice — pauses cleanly in the Approval Drawer for single-click founder sign-off.",
    path: "/prospects",
  },
];

const DEFAULT_SKILLS: AgentSkill[] = [
  {
    id: "sk_discovery",
    name: "POPIA Compliance Audit",
    agent: "Atlas",
    agentId: "agt_atlas",
    category: "Compliance",
    enabled: true,
    desc: "Scans outbound messages, proposals, and Knowledge SOPs for consent and data protection gaps.",
    prompt: "Run a concise POPIA compliance check on our current outbound and client onboarding SOPs.",
  },
  {
    id: "sk_hook",
    name: "LinkedIn Hook Remixer",
    agent: "Quill",
    agentId: "agt_quill",
    category: "Content",
    enabled: true,
    desc: "Turns weekly delivery wins into 3 high-signal LinkedIn post hooks matching studio brand voice.",
    prompt: "Draft 3 high-signal LinkedIn hooks about eliminating 15 hours/week of admin overhead with approval gates.",
  },
  {
    id: "sk_signal",
    name: "Funnel Signal Qualifier",
    agent: "Scout",
    agentId: "agt_scout",
    category: "Sales",
    enabled: true,
    desc: "Scores inbound leads and enriches decision-maker next steps before queuing outreach approvals.",
    prompt: "Score our active funnel prospects and highlight the highest-leverage next step for today.",
  },
  {
    id: "sk_margin",
    name: "Retainer Margin Check",
    agent: "Ledger",
    agentId: "agt_ledger",
    category: "Finance",
    enabled: true,
    desc: "Reconciles LLM token spend against monthly retainers to protect net margin above 75%.",
    prompt: "Summarize net cash margin vs LLM token spend across active retainers.",
  },
];

export function StudioModule() {
  const { workspace, createKnowledge, createContent, chatAgent, notify } =
    useWorkspace();
  const navigate = useNavigate();

  const [assets, setAssets] = useState<StudioAsset[]>(() => {
    try {
      const raw = localStorage.getItem(STUDIO_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return DEFAULT_STUDIO_ASSETS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(assets));
    } catch {
      // ignore
    }
  }, [assets]);

  const [selectedId, setSelectedId] = useState(assets[0]?.id || "");
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState("");
  const [tag, setTag] = useState("Campaign Kit");
  const [format, setFormat] = useState("LinkedIn Post · Text");
  const [desc, setDesc] = useState("");
  const [copy, setCopy] = useState("");
  const [busyGen, setBusyGen] = useState(false);

  const selected = assets.find((a) => a.id === selectedId) || assets[0] || null;

  async function handleAddAsset(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const item: StudioAsset = {
      id: uid("st"),
      title: title.trim(),
      tag,
      format: format.trim() || "Playbook Asset",
      desc: desc.trim() || "Studio asset ready for Brain or Content Lab.",
      copy: copy.trim() || desc.trim() || title.trim(),
      path: "/content",
    };
    setAssets((prev) => [item, ...prev]);
    setSelectedId(item.id);
    setTitle("");
    setDesc("");
    setCopy("");
    setShowNew(false);
    notify(`Created Studio asset "${item.title}"`);
  }

  async function handleGenerateCopy(asset: StudioAsset) {
    setBusyGen(true);
    try {
      const quill =
        workspace.agents.find((a) => a.department === "content") ||
        workspace.agents[0];
      if (!quill) return;
      const reply = await chatAgent(
        quill.id,
        `Write sharp, studio-ready copy for "${asset.title}" (${asset.format}). Context: ${asset.desc}`
      );
      setAssets((prev) =>
        prev.map((a) => (a.id === asset.id ? { ...a, copy: reply } : a))
      );
      notify("Quill generated fresh Studio copy");
    } finally {
      setBusyGen(false);
    }
  }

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
        <div style={{ display: "flex", gap: 8 }}>
          <button
            className="btn btn-sm"
            onClick={() => navigate("/content")}
          >
            <Sparkles size={13} /> Content Lab
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => setShowNew(true)}
          >
            <Plus size={13} /> New Asset
          </button>
        </div>
      </div>

      <div className="split-pane">
        <div style={{ display: "grid", gap: 10, alignContent: "start" }}>
          {assets.map((a) => {
            const active = selected?.id === a.id;
            return (
              <div
                key={a.id}
                className={`item-card ${active ? "selected" : ""}`}
                style={{ cursor: "pointer" }}
                onClick={() => setSelectedId(a.id)}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 6,
                  }}
                >
                  <span className="pill pill-gold">{a.tag}</span>
                  <span style={{ fontSize: 11, color: "var(--g-dim)" }}>
                    {a.format}
                  </span>
                </div>
                <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>
                  {a.title}
                </div>
                <div style={{ fontSize: 12.5, color: "var(--g-muted)" }}>
                  {a.desc}
                </div>
              </div>
            );
          })}
        </div>

        <div className="card" style={{ display: "grid", gap: 14, alignContent: "start" }}>
          {selected ? (
            <>
              <div className="card-header" style={{ marginBottom: 0 }}>
                <div>
                  <span className="pill pill-gold">{selected.tag}</span>
                  <h2 style={{ fontSize: 17, fontWeight: 600, marginTop: 6 }}>
                    {selected.title}
                  </h2>
                </div>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setAssets((prev) => prev.filter((x) => x.id !== selected.id));
                    notify(`Removed "${selected.title}"`);
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>

              <div>
                <label className="label">Asset Copy / Spec</label>
                <textarea
                  className="textarea"
                  rows={6}
                  value={selected.copy}
                  onChange={(e) =>
                    setAssets((prev) =>
                      prev.map((a) =>
                        a.id === selected.id
                          ? { ...a, copy: e.target.value }
                          : a
                      )
                    )
                  }
                />
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  className="btn btn-sm"
                  disabled={busyGen}
                  onClick={() => handleGenerateCopy(selected)}
                >
                  <Sparkles size={13} />{" "}
                  {busyGen ? "Generating..." : "Refresh Copy (Quill)"}
                </button>
                <button
                  className="btn btn-sm"
                  onClick={async () => {
                    await createKnowledge({
                      title: selected.title,
                      category: "Playbook",
                      tags: ["studio", selected.tag.toLowerCase()],
                      content: `# ${selected.title}\n\nFormat: ${selected.format}\n\n${selected.copy}`,
                    });
                    notify(`Saved "${selected.title}" to Brain`);
                  }}
                >
                  <FileText size={13} /> Save to Brain
                </button>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={async () => {
                    await createContent({
                      title: selected.title,
                      channel: "LinkedIn",
                      stage: "drafting",
                      body: `${selected.desc}\n\n${selected.copy}`,
                      authorAgentId: "agt_quill",
                    });
                    notify(`Pushed "${selected.title}" to Content Lab`);
                  }}
                >
                  <Send size={13} /> Push to Content Lab
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => navigate(selected.path)}
                >
                  <Layers size={13} /> Open Module
                </button>
              </div>
            </>
          ) : (
            <div className="empty-state">Select or create a Studio asset.</div>
          )}
        </div>
      </div>

      {showNew && (
        <div className="modal-backdrop" onClick={() => setShowNew(false)}>
          <form
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAddAsset}
            style={{ display: "grid", gap: 12 }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600 }}>New Studio Asset</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowNew(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div>
              <label className="label">Title</label>
              <input
                required
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Q1 Executive Case Study Kit"
              />
            </div>
            <div className="grid-2">
              <div>
                <label className="label">Category Tag</label>
                <input
                  className="input"
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Format</label>
                <input
                  className="input"
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="label">Summary</label>
              <input
                className="input"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="What this asset delivers..."
              />
            </div>
            <div>
              <label className="label">Initial Copy</label>
              <textarea
                className="textarea"
                rows={4}
                value={copy}
                onChange={(e) => setCopy(e.target.value)}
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
                Save Asset
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function SkillsModule() {
  const { workspace, chatAgent, createKnowledge, notify } = useWorkspace();

  const [skills, setSkills] = useState<AgentSkill[]>(() => {
    try {
      const raw = localStorage.getItem(SKILLS_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return DEFAULT_SKILLS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(SKILLS_STORAGE_KEY, JSON.stringify(skills));
    } catch {
      // ignore
    }
  }, [skills]);

  const [contextInputs, setContextInputs] = useState<Record<string, string>>({});
  const [outputs, setOutputs] = useState<Record<string, string>>({});
  const [runningId, setRunningId] = useState<string | null>(null);

  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");
  const [agentId, setAgentId] = useState("agt_atlas");
  const [category, setCategory] = useState("Operations");
  const [desc, setDesc] = useState("");
  const [prompt, setPrompt] = useState("");

  async function handleRunSkill(skill: AgentSkill) {
    setRunningId(skill.id);
    try {
      const extra = (contextInputs[skill.id] || "").trim();
      const targetAgent =
        workspace.agents.find((a) => a.id === skill.agentId) ||
        workspace.agents.find((a) => a.name === skill.agent) ||
        workspace.agents[0];
      if (!targetAgent) return;
      const fullPrompt = extra
        ? `${skill.prompt}\n\nTarget context: ${extra}`
        : skill.prompt;
      const res = await chatAgent(targetAgent.id, fullPrompt);
      setOutputs((prev) => ({ ...prev, [skill.id]: res }));
      notify(`${targetAgent.name} finished skill "${skill.name}"`);
    } finally {
      setRunningId(null);
    }
  }

  function handleCreateSkill(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !prompt.trim()) return;
    const chosen = workspace.agents.find((a) => a.id === agentId);
    const created: AgentSkill = {
      id: uid("sk"),
      name: name.trim(),
      agent: chosen?.name || "Atlas",
      agentId,
      category: category.trim() || "Operations",
      enabled: true,
      desc: desc.trim() || prompt.trim(),
      prompt: prompt.trim(),
    };
    setSkills((prev) => [created, ...prev]);
    setName("");
    setDesc("");
    setPrompt("");
    setShowNew(false);
    notify(`Added skill "${created.name}"`);
  }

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
          <h1 style={{ fontSize: 22, fontWeight: 600 }}>Skills</h1>
          <p style={{ fontSize: 12.5, color: "var(--g-muted)" }}>
            Reusable automated workflows runnable on demand across your team
          </p>
        </div>
        <button
          className="btn btn-primary btn-sm"
          onClick={() => setShowNew(true)}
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
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 10,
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
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <span className="pill">{sk.category}</span>
                  <span className="pill pill-accent">{sk.agent}</span>
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <button
                    className={`pill ${sk.enabled ? "pill-ok" : ""}`}
                    onClick={() =>
                      setSkills((prev) =>
                        prev.map((x) =>
                          x.id === sk.id ? { ...x, enabled: !x.enabled } : x
                        )
                      )
                    }
                  >
                    <CheckCircle2 size={11} />{" "}
                    {sk.enabled ? "Active" : "Paused"}
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ padding: "2px 4px" }}
                    onClick={() =>
                      setSkills((prev) => prev.filter((x) => x.id !== sk.id))
                    }
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
              <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>
                {sk.name}
              </div>
              <p style={{ fontSize: 12.5, color: "var(--g-muted)" }}>
                {sk.desc}
              </p>
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <input
                className="input"
                style={{ flex: 1, fontSize: 12, padding: "6px 10px" }}
                value={contextInputs[sk.id] || ""}
                onChange={(e) =>
                  setContextInputs((prev) => ({
                    ...prev,
                    [sk.id]: e.target.value,
                  }))
                }
                placeholder="Optional account, topic, or target..."
              />
              <button
                className="btn btn-primary btn-sm"
                disabled={!sk.enabled || runningId === sk.id}
                onClick={() => handleRunSkill(sk)}
              >
                <Wrench size={12} />{" "}
                {runningId === sk.id ? "Running..." : "Run Skill"}
              </button>
            </div>

            {outputs[sk.id] && (
              <div
                className="well"
                style={{ display: "grid", gap: 8, fontSize: 12.5 }}
              >
                <div style={{ whiteSpace: "pre-wrap", color: "var(--g-ink)" }}>
                  {outputs[sk.id]}
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    className="btn btn-sm"
                    onClick={async () => {
                      await createKnowledge({
                        title: `${sk.name} Output`,
                        category: "Note",
                        tags: ["skill", sk.category.toLowerCase()],
                        content: outputs[sk.id],
                      });
                      notify(`Saved "${sk.name}" output to Brain`);
                    }}
                  >
                    <FileText size={11} /> Save to Brain
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {showNew && (
        <div className="modal-backdrop" onClick={() => setShowNew(false)}>
          <form
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateSkill}
            style={{ display: "grid", gap: 12 }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600 }}>Create Skill</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowNew(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div>
              <label className="label">Skill Name</label>
              <input
                required
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Executive Weekly Audit"
              />
            </div>
            <div className="grid-2">
              <div>
                <label className="label">Owner Agent</label>
                <select
                  className="select"
                  value={agentId}
                  onChange={(e) => setAgentId(e.target.value)}
                >
                  {workspace.agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.role})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Category</label>
                <input
                  className="input"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="label">Description</label>
              <input
                className="input"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="One-line summary"
              />
            </div>
            <div>
              <label className="label">Skill Prompt</label>
              <textarea
                required
                className="textarea"
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Prompt executed when running this skill..."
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
                Save Skill
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function ComputeModule() {
  const { workspace, mode, notify } = useWorkspace();

  const [nodes, setNodes] = useState<ComputeNode[]>([
    {
      id: "node_claude",
      name: "Anthropic Claude Cluster",
      provider: "anthropic",
      status: "active",
      latency: "412 ms",
      role: "Primary reasoning & compliance writing",
    },
    {
      id: "node_openai",
      name: "OpenAI GPT-4.1 Router",
      provider: "openai",
      status: "active",
      latency: "340 ms",
      role: "Structured JSON & prospect extraction",
    },
    {
      id: "node_groq",
      name: "Groq Fast Inference",
      provider: "groq",
      status: "standby",
      latency: "92 ms",
      role: "Sub-100ms command routing & classification",
    },
    {
      id: "node_sandbox",
      name: "Edge API Worker",
      provider: "vercel",
      status: "active",
      latency: "-- ms",
      role: `Runtime persistence (${mode} mode)`,
    },
  ]);

  const [probing, setProbing] = useState(false);

  async function runBenchmark() {
    setProbing(true);
    const t0 = performance.now();
    try {
      await fetch("/api/v1/status");
      const rtt = Math.max(12, Math.round(performance.now() - t0));
      setNodes((prev) =>
        prev.map((n) =>
          n.id === "node_sandbox"
            ? { ...n, latency: `${rtt} ms`, status: "active" }
            : n
        )
      );
      notify(`Edge API probe completed (${rtt} ms RTT)`);
    } catch {
      notify("Browser-local runtime responding immediately");
    } finally {
      setProbing(false);
    }
  }

  const totalTokens = workspace.aiUsage.reduce(
    (a, b) => a + b.inputTokens + b.outputTokens,
    0
  );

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
          <h1 style={{ fontSize: 22, fontWeight: 600 }}>Compute</h1>
          <p style={{ fontSize: 12.5, color: "var(--g-muted)" }}>
            Model clusters, live endpoint latency probes & runtime workers
          </p>
        </div>

        <button
          className="btn btn-primary btn-sm"
          disabled={probing}
          onClick={runBenchmark}
        >
          <Play size={12} /> {probing ? "Benchmarking..." : "Run Latency Probe"}
        </button>
      </div>

      <div className="grid-3">
        <div className="card kpi-card">
          <div className="kpi-label">Active Nodes</div>
          <div className="kpi-value tabular">
            {nodes.filter((n) => n.status === "active").length}/{nodes.length}
          </div>
          <div className="kpi-sub">Click a node badge to toggle standby</div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-label">Recorded Inference Calls</div>
          <div className="kpi-value tabular">{workspace.aiUsage.length}</div>
          <div className="kpi-sub">{totalTokens.toLocaleString()} tokens</div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-label">Persistence Mode</div>
          <div className="kpi-value" style={{ fontSize: 22 }}>
            {mode}
          </div>
          <div className="kpi-sub">Workspace sync healthy</div>
        </div>
      </div>

      <div className="grid-2">
        {nodes.map((n) => (
          <div key={n.id} className="card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 8,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Cpu size={16} color="var(--g-accent)" />
                <span style={{ fontWeight: 600, fontSize: 15 }}>{n.name}</span>
              </div>
              <button
                className={`pill ${n.status === "active" ? "pill-ok" : ""}`}
                onClick={() =>
                  setNodes((prev) =>
                    prev.map((x) =>
                      x.id === n.id
                        ? {
                            ...x,
                            status: x.status === "active" ? "standby" : "active",
                          }
                        : x
                    )
                  )
                }
              >
                <Activity size={11} /> {n.status}
              </button>
            </div>
            <p
              style={{
                fontSize: 12.5,
                color: "var(--g-muted)",
                marginBottom: 10,
              }}
            >
              {n.role}
            </p>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 12,
                color: "var(--g-dim)",
              }}
            >
              <span>Provider: {n.provider}</span>
              <span className="tabular">Latency: {n.latency}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
