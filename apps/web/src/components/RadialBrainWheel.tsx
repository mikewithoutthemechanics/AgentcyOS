import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUp, ExternalLink, FileText, Plus, Sparkles, X } from "lucide-react";
import { Agent, KnowledgeDoc, WorkspaceState } from "../types";
import { useWorkspace } from "../lib/WorkspaceContext";
import { AgentAvatar } from "./AgentAvatar";

interface RadialBrainWheelProps {
  workspace: WorkspaceState;
  selectedDocId?: string;
  searchQuery?: string;
  onSelectDoc: (docId: string) => void;
  onOpenEditor: (docId?: string) => void;
}

interface DeptCluster {
  id: string;
  label: string;
  angleDeg: number;
  agent?: Agent;
  docs: KnowledgeDoc[];
  color: string;
  extraCount: number;
}

export function RadialBrainWheel({
  workspace,
  selectedDocId,
  searchQuery = "",
  onSelectDoc,
  onOpenEditor,
}: RadialBrainWheelProps) {
  const navigate = useNavigate();
  const { createKnowledge, chatAgent, notify } = useWorkspace();

  const [hoveredDept, setHoveredDept] = useState<string | null>(null);
  const [pinnedDeptId, setPinnedDeptId] = useState<string | null>(null);
  const [hoveredLeaf, setHoveredLeaf] = useState<KnowledgeDoc | null>(null);
  const [brainAsk, setBrainAsk] = useState("");
  const [lastQuery, setLastQuery] = useState("");
  const [brainReply, setBrainReply] = useState<{
    answer: string;
    citations: KnowledgeDoc[];
  } | null>(null);

  const clusters: DeptCluster[] = useMemo(() => {
    const atlas = workspace.agents.find((a) => a.department === "ops");
    const scout = workspace.agents.find((a) => a.department === "prospects");
    const quill = workspace.agents.find((a) => a.department === "content");
    const forge = workspace.agents.find((a) => a.department === "knowledge");
    const ledger = workspace.agents.find((a) => a.department === "cash");

    const byDept = (tags: string[], fallbackMod: number) => {
      const matched = workspace.knowledge.filter(
        (d) =>
          d.tags.some((t) => tags.includes(t.toLowerCase())) ||
          tags.some((kw) => d.title.toLowerCase().includes(kw))
      );
      return matched.length
        ? matched
        : workspace.knowledge.filter((_, i) => i % 5 === fallbackMod);
    };

    return [
      {
        id: "leadership",
        label: "LEADERSHIP",
        angleDeg: -90,
        agent: atlas,
        docs: byDept(["offer", "governance", "pinned", "briefing"], 0),
        color: "#5eead4",
        extraCount: workspace.tasks.length,
      },
      {
        id: "sales",
        label: "SALES",
        angleDeg: -22,
        agent: scout,
        docs: byDept(["sales", "outbound", "discovery", "offer"], 1),
        color: "#f5b841",
        extraCount: workspace.prospects.length,
      },
      {
        id: "content",
        label: "CONTENT",
        angleDeg: 36,
        agent: quill,
        docs: byDept(["copywriting", "prompts", "outbound", "compliance"], 2),
        color: "#e9c46a",
        extraCount: workspace.content.length,
      },
      {
        id: "delivery",
        label: "DELIVERY",
        angleDeg: 138,
        agent: forge,
        docs: byDept(["onboarding", "sop", "popia", "fsca"], 3),
        color: "#9fc6ff",
        extraCount: workspace.knowledge.length,
      },
      {
        id: "operations",
        label: "OPERATIONS",
        angleDeg: 198,
        agent: ledger,
        docs: byDept(["approvals", "governance", "pricing"], 4),
        color: "#c4b5fd",
        extraCount: workspace.transactions.length,
      },
    ];
  }, [workspace]);

  const totalAssets =
    workspace.knowledge.length +
    workspace.prospects.length +
    workspace.content.length +
    workspace.tasks.length;

  const q = (brainAsk || searchQuery).trim().toLowerCase();
  const pinnedCluster = clusters.find((c) => c.id === pinnedDeptId) || null;
  const activeDeptFocus = pinnedDeptId || hoveredDept;

  function handleAskBrain(e: React.FormEvent) {
    e.preventDefault();
    const prompt = brainAsk.trim();
    if (!prompt) return;
    setLastQuery(prompt);
    const lower = prompt.toLowerCase();
    const matches = workspace.knowledge.filter(
      (d) =>
        d.title.toLowerCase().includes(lower) ||
        d.content.toLowerCase().includes(lower) ||
        d.tags.some((t) => lower.includes(t.toLowerCase()))
    );
    const chosen = matches.length ? matches : workspace.knowledge.slice(0, 2);
    if (chosen[0]) onSelectDoc(chosen[0].id);
    setBrainReply({
      answer: matches.length
        ? `Found ${matches.length} grounded Brain record${
            matches.length > 1 ? "s" : ""
          } for "${prompt}": ${matches.map((d) => `"${d.title}"`).join(", ")}.`
        : `No exact match for "${prompt}" yet — save it directly as a new Brain note or ask Forge to synthesize.`,
      citations: chosen,
    });
  }

  const cx = 430;
  const cy = 248;
  const innerRadius = 104;
  const leafRadius = 164;
  const outerRingRadius = 205;
  const labelRadius = 248;
  const dotCount = 112;

  return (
    <div
      className="card"
      style={{
        position: "relative",
        minHeight: 540,
        padding: 16,
        overflow: "hidden",
        background:
          "radial-gradient(circle at 50% 44%, rgba(72, 128, 176, 0.14) 0%, rgba(18, 20, 26, 0.72) 55%, rgba(14, 15, 19, 0.92) 100%)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      <div style={{ position: "relative", width: "100%", flex: 1 }}>
        <svg
          viewBox="0 0 860 500"
          style={{
            width: "100%",
            height: 475,
            display: "block",
            margin: "0 auto",
          }}
        >
          <defs>
            <radialGradient id="brainCoreGlow" cx="50%" cy="46%" r="54%">
              <stop offset="0%" stopColor="rgba(159, 198, 255, 0.35)" />
              <stop offset="48%" stopColor="rgba(95, 134, 201, 0.12)" />
              <stop offset="100%" stopColor="rgba(24, 25, 29, 0)" />
            </radialGradient>
            <radialGradient id="sphereGlass" cx="45%" cy="35%" r="65%">
              <stop offset="0%" stopColor="rgba(180, 214, 255, 0.24)" />
              <stop offset="65%" stopColor="rgba(34, 38, 48, 0.65)" />
              <stop offset="100%" stopColor="rgba(18, 20, 26, 0.88)" />
            </radialGradient>
          </defs>

          <circle cx={cx} cy={cy} r={240} fill="url(#brainCoreGlow)" />

          {Array.from({ length: dotCount }).map((_, idx) => {
            const rad = (idx / dotCount) * Math.PI * 2;
            const dx = cx + Math.cos(rad) * outerRingRadius;
            const dy = cy + Math.sin(rad) * outerRingRadius;
            const major = idx % 8 === 0;
            return (
              <circle
                key={idx}
                cx={dx}
                cy={dy}
                r={major ? 1.8 : 1.05}
                fill={
                  major
                    ? "rgba(236, 242, 250, 0.55)"
                    : "rgba(168, 178, 193, 0.22)"
                }
              />
            );
          })}

          <circle
            cx={cx}
            cy={cy}
            r={innerRadius}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="1"
          />

          {clusters.map((cl) => {
            const baseRad = (cl.angleDeg * Math.PI) / 180;
            const ax = cx + Math.cos(baseRad) * innerRadius;
            const ay = cy + Math.sin(baseRad) * innerRadius;
            const isClusterActive = !activeDeptFocus || activeDeptFocus === cl.id;

            const lx = cx + Math.cos(baseRad) * labelRadius;
            const ly = cy + Math.sin(baseRad) * labelRadius;
            const textAnchor =
              Math.cos(baseRad) > 0.35
                ? "start"
                : Math.cos(baseRad) < -0.35
                  ? "end"
                  : "middle";

            return (
              <g
                key={cl.id}
                style={{
                  opacity: isClusterActive ? 1 : 0.26,
                  transition: "opacity 0.2s ease",
                }}
                onMouseEnter={() => setHoveredDept(cl.id)}
                onMouseLeave={() => setHoveredDept(null)}
              >
                <line
                  x1={cx}
                  y1={cy}
                  x2={ax}
                  y2={ay}
                  stroke={cl.color}
                  strokeOpacity={activeDeptFocus === cl.id ? 0.78 : 0.32}
                  strokeWidth={activeDeptFocus === cl.id ? 1.6 : 1}
                />

                {cl.docs.slice(0, 6).map((doc, dIdx) => {
                  const spread = 0.22;
                  const count = Math.min(6, cl.docs.length);
                  const offset = (dIdx - (count - 1) / 2) * spread;
                  const lRad = baseRad + offset;
                  const fx = cx + Math.cos(lRad) * leafRadius;
                  const fy = cy + Math.sin(lRad) * leafRadius;
                  const matched =
                    (q &&
                      (doc.title.toLowerCase().includes(q) ||
                        doc.content.toLowerCase().includes(q))) ||
                    selectedDocId === doc.id ||
                    hoveredLeaf?.id === doc.id;

                  return (
                    <g key={doc.id}>
                      <path
                        d={`M ${ax} ${ay} Q ${(ax + fx) / 2} ${(ay + fy) / 2} ${fx} ${fy}`}
                        fill="none"
                        stroke={matched ? "#ecf2fa" : cl.color}
                        strokeOpacity={matched ? 0.85 : 0.28}
                        strokeWidth={matched ? 1.5 : 0.9}
                      />
                      <circle
                        cx={fx}
                        cy={fy}
                        r={matched ? 5.5 : 3.8}
                        fill={matched ? "#ffffff" : "#18191d"}
                        stroke={matched ? "#9fc6ff" : cl.color}
                        strokeWidth={matched ? 2 : 1.5}
                        style={{ cursor: "pointer" }}
                        onMouseEnter={() => setHoveredLeaf(doc)}
                        onMouseLeave={() => setHoveredLeaf(null)}
                        onClick={() => {
                          onSelectDoc(doc.id);
                          onOpenEditor(doc.id);
                        }}
                      />
                    </g>
                  );
                })}

                {[-0.3, -0.15, 0, 0.15, 0.3].map((off, sIdx) => {
                  const sRad = baseRad + off;
                  const sx = cx + Math.cos(sRad) * (leafRadius + 24);
                  const sy = cy + Math.sin(sRad) * (leafRadius + 24);
                  return (
                    <circle
                      key={sIdx}
                      cx={sx}
                      cy={sy}
                      r={1.7}
                      fill={cl.color}
                      fillOpacity={0.45}
                    />
                  );
                })}

                <text
                  x={lx}
                  y={ly - 4}
                  textAnchor={textAnchor}
                  fill={pinnedDeptId === cl.id ? "#9fc6ff" : "#ecf2fa"}
                  fontSize="11.5"
                  fontWeight="500"
                  letterSpacing="0.16em"
                  style={{ cursor: "pointer" }}
                  onClick={() =>
                    setPinnedDeptId((cur) => (cur === cl.id ? null : cl.id))
                  }
                >
                  {cl.label}
                </text>
                <text
                  x={lx}
                  y={ly + 12}
                  textAnchor={textAnchor}
                  fill="#737c8b"
                  fontSize="10.5"
                  style={{ cursor: "pointer" }}
                  onClick={() =>
                    setPinnedDeptId((cur) => (cur === cl.id ? null : cl.id))
                  }
                >
                  {cl.agent ? "1 agent" : "0 agents"} ·{" "}
                  {cl.docs.length + cl.extraCount} items
                </text>
              </g>
            );
          })}

          <g>
            <circle
              cx={cx}
              cy={cy}
              r={46}
              fill="url(#sphereGlass)"
              stroke="rgba(255, 255, 255, 0.25)"
              strokeWidth="1.2"
            />
            <circle cx={cx} cy={cy - 12} r={3} fill="#9fc6ff" />
            <text
              x={cx}
              y={cy + 6}
              textAnchor="middle"
              fill="#ecf2fa"
              fontSize="11.5"
              fontWeight="600"
              letterSpacing="0.14em"
            >
              {workspace.settings.workspaceName.toUpperCase()}
            </text>
            <text
              x={cx}
              y={cy + 21}
              textAnchor="middle"
              fill="#98a2b3"
              fontSize="10"
            >
              {totalAssets} items · live
            </text>
          </g>
        </svg>

        {clusters.map((cl) => {
          const rad = (cl.angleDeg * Math.PI) / 180;
          const pctX = ((cx + Math.cos(rad) * innerRadius) / 860) * 100;
          const pctY = ((cy + Math.sin(rad) * innerRadius) / 500) * 100;
          if (!cl.agent) return null;
          return (
            <button
              key={`avatar-${cl.id}`}
              type="button"
              onMouseEnter={() => setHoveredDept(cl.id)}
              onMouseLeave={() => setHoveredDept(null)}
              onClick={() =>
                setPinnedDeptId((cur) => (cur === cl.id ? null : cl.id))
              }
              title={`${cl.agent.name} · ${cl.agent.role}`}
              style={{
                position: "absolute",
                left: `${pctX}%`,
                top: `${(pctY * 475) / 500}%`,
                transform: "translate(-50%, -50%)",
                borderRadius: "50%",
                padding: 0,
                boxShadow:
                  activeDeptFocus === cl.id
                    ? "0 0 18px rgba(159, 198, 255, 0.45)"
                    : "0 4px 12px rgba(0, 0, 0, 0.45)",
              }}
            >
              <AgentAvatar
                id={cl.agent.id}
                department={cl.agent.department}
                size={36}
              />
            </button>
          );
        })}

        {/* Floating leaf preview */}
        {hoveredLeaf && (
          <div
            style={{
              position: "absolute",
              top: 12,
              right: 12,
              width: 270,
              background: "var(--g-float)",
              border: "1px solid var(--g-line-strong)",
              borderRadius: 14,
              padding: 12,
              backdropFilter: "blur(16px)",
              pointerEvents: "none",
            }}
          >
            <div className="pill pill-gold" style={{ marginBottom: 6 }}>
              {hoveredLeaf.category}
            </div>
            <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>
              {hoveredLeaf.title}
            </div>
            <div style={{ fontSize: 11.5, color: "var(--g-muted)" }}>
              Click node to edit in Brain Notes
            </div>
          </div>
        )}

        {/* Pinned Department Inspector Panel */}
        {pinnedCluster && (
          <div
            style={{
              position: "absolute",
              top: 12,
              left: 12,
              width: 290,
              background: "var(--g-float)",
              border: "1px solid var(--g-line-strong)",
              borderRadius: 16,
              padding: 14,
              backdropFilter: "blur(18px)",
              display: "grid",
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
              <span
                style={{
                  fontSize: 11.5,
                  fontWeight: 600,
                  letterSpacing: "0.1em",
                }}
              >
                {pinnedCluster.label}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setPinnedDeptId(null)}
              >
                <X size={13} />
              </button>
            </div>
            {pinnedCluster.agent && (
              <div
                className="item-card"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "8px 10px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <AgentAvatar
                    id={pinnedCluster.agent.id}
                    department={pinnedCluster.agent.department}
                    size={28}
                  />
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                      {pinnedCluster.agent.name}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--g-dim)" }}>
                      {pinnedCluster.agent.role}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() =>
                    navigate(`/agents?agent=${pinnedCluster.agent!.id}`)
                  }
                >
                  Chat
                </button>
              </div>
            )}
            <div style={{ display: "grid", gap: 5 }}>
              {pinnedCluster.docs.slice(0, 4).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className="item-card"
                  style={{
                    textAlign: "left",
                    padding: "7px 10px",
                    fontSize: 12,
                  }}
                  onClick={() => {
                    onSelectDoc(d.id);
                    onOpenEditor(d.id);
                  }}
                >
                  {d.title}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={async () => {
                await createKnowledge({
                  title: `${pinnedCluster.label} Playbook Note`,
                  category: "SOP",
                  tags: [pinnedCluster.id.toLowerCase()],
                  content: `# ${pinnedCluster.label} SOP\n\n- Captured from Brain Wheel`,
                });
                onOpenEditor();
              }}
            >
              <Plus size={12} /> Add {pinnedCluster.label} Note
            </button>
          </div>
        )}
      </div>

      {/* Answer banner */}
      {brainReply && (
        <div
          className="well"
          style={{
            marginBottom: 10,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontSize: 12.5 }}>{brainReply.answer}</span>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {brainReply.citations.slice(0, 2).map((doc) => (
              <button
                key={doc.id}
                type="button"
                className="btn btn-sm btn-accent"
                onClick={() => onOpenEditor(doc.id)}
              >
                <FileText size={12} />{" "}
                {doc.title.length > 20 ? `${doc.title.slice(0, 18)}…` : doc.title}
              </button>
            ))}
            {lastQuery && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={async () => {
                  const forge =
                    workspace.agents.find((a) => a.department === "knowledge") ||
                    workspace.agents[0];
                  if (forge) {
                    await chatAgent(forge.id, lastQuery);
                    notify("Forge answered in Agent Chat");
                    navigate(`/agents?agent=${forge.id}`);
                  }
                }}
              >
                <Sparkles size={12} /> Ask Forge
              </button>
            )}
            {lastQuery && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={async () => {
                  await createKnowledge({
                    title: lastQuery.slice(0, 64),
                    category: "Note",
                    tags: ["brain-capture"],
                    content: `# ${lastQuery}\n\nCaptured via Brain Wheel search.`,
                  });
                  onOpenEditor();
                }}
              >
                <Plus size={12} /> Save as Note
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bottom Live indicator + Ask bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span className="pill pill-ok">
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: "var(--g-ok)",
              }}
            />
            Live
          </span>
          <span style={{ fontSize: 11.5, color: "var(--g-dim)" }}>
            Click any department spoke or leaf dot to inspect
          </span>
        </div>

        <form
          onSubmit={handleAskBrain}
          style={{
            flex: "1 1 320px",
            maxWidth: 460,
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            gap: 8,
            background: "rgba(255, 255, 255, 0.04)",
            border: "1px solid var(--g-line-strong)",
            borderRadius: 999,
            padding: "5px 6px 5px 16px",
          }}
        >
          <input
            style={{
              flex: 1,
              background: "transparent",
              border: "none",
              outline: "none",
              fontSize: 13,
              color: "var(--g-ink)",
            }}
            value={brainAsk}
            onChange={(e) => setBrainAsk(e.target.value)}
            placeholder="Ask what the brain knows"
          />
          <button
            type="submit"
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

        <button
          type="button"
          className="btn btn-sm"
          onClick={() => onOpenEditor()}
        >
          <ExternalLink size={12} /> Open Files & Editor
        </button>
      </div>
    </div>
  );
}
