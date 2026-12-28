import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  ExternalLink,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Agent, ContentPiece, KnowledgeDoc, Prospect, WorkspaceState } from "../types";
import { formatMoney } from "../lib/format";

export type BrainNodeKind =
  | "hub"
  | "knowledge"
  | "agent"
  | "prospect"
  | "content"
  | "tag";

export interface BrainNode {
  id: string;
  kind: BrainNodeKind;
  label: string;
  sublabel: string;
  rawId?: string;
  glyph?: string;
  pinned?: boolean;
  tags?: string[];
  degree: number;
  radius: number;
  color: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx?: number | null;
  fy?: number | null;
}

export interface BrainEdge {
  id: string;
  source: string;
  target: string;
  kind: "wikilink" | "citation" | "tag" | "department" | "hub";
  strength: number;
}

interface PulseWave {
  edgeId: string;
  from: string;
  to: string;
  progress: number;
  speed: number;
  color: string;
}

interface BrainGraphProps {
  workspace: WorkspaceState;
  selectedDocId?: string;
  searchQuery?: string;
  expanded?: boolean;
  onToggleExpand?: () => void;
  onSelectDoc: (docId: string) => void;
}

const NODE_COLORS: Record<BrainNodeKind, string> = {
  hub: "#d4b483",
  knowledge: "#e5c694",
  agent: "#4ade80",
  prospect: "#38bdf8",
  content: "#c084fc",
  tag: "#9d9387",
};

const KNOWN_CONCEPTS = [
  "compliance",
  "popia",
  "fsca",
  "offer",
  "offers",
  "pricing",
  "retainer",
  "sop",
  "outbound",
  "approvals",
  "approval",
  "agents",
  "linkedin",
  "onboarding",
  "audit",
];

function extractWikilinks(text: string): string[] {
  const matches: string[] = [];
  const re = /\[\[([^\]]+)\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    matches.push(m[1].trim().toLowerCase());
  }
  return matches;
}

function normalizeTag(raw: string): string {
  const t = raw.trim().toLowerCase().replace(/^#/, "");
  if (t === "offers") return "offer";
  if (t === "approvals") return "approval";
  if (t === "prompts") return "prompt";
  return t;
}

function buildGraphData(
  workspace: WorkspaceState,
  layers: Record<Exclude<BrainNodeKind, "hub">, boolean>
): { nodes: BrainNode[]; edges: BrainEdge[] } {
  const nodesMap = new Map<string, BrainNode>();
  const edges: BrainEdge[] = [];
  const edgeKeys = new Set<string>();

  function addEdge(
    source: string,
    target: string,
    kind: BrainEdge["kind"],
    strength = 1
  ) {
    if (source === target) return;
    if (!nodesMap.has(source) || !nodesMap.has(target)) return;
    const key =
      source < target ? `${source}::${target}::${kind}` : `${target}::${source}::${kind}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({ id: key, source, target, kind, strength });
  }

  // Central Brain Hub
  nodesMap.set("hub", {
    id: "hub",
    kind: "hub",
    label: `${workspace.settings.workspaceName} Brain`,
    sublabel: `${workspace.knowledge.length} docs · ${workspace.agents.length} agents`,
    glyph: "◈",
    degree: 0,
    radius: 26,
    color: NODE_COLORS.hub,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
  });

  // Knowledge Docs
  if (layers.knowledge) {
    workspace.knowledge.forEach((doc: KnowledgeDoc, idx) => {
      const angle = (idx / Math.max(1, workspace.knowledge.length)) * Math.PI * 2;
      const dist = doc.pinned ? 115 : 165;
      nodesMap.set(`doc:${doc.id}`, {
        id: `doc:${doc.id}`,
        kind: "knowledge",
        rawId: doc.id,
        label: doc.title,
        sublabel: `${doc.category}${doc.pinned ? " · Pinned" : ""}`,
        pinned: doc.pinned,
        tags: doc.tags,
        degree: 0,
        radius: doc.pinned ? 16 : 13,
        color: NODE_COLORS.knowledge,
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        vx: 0,
        vy: 0,
      });
      if (doc.pinned) {
        addEdge("hub", `doc:${doc.id}`, "hub", 0.9);
      }
    });
  }

  // Agents
  if (layers.agent) {
    workspace.agents.forEach((agent: Agent, idx) => {
      const angle =
        (idx / Math.max(1, workspace.agents.length)) * Math.PI * 2 + 0.4;
      const dist = 140;
      nodesMap.set(`agt:${agent.id}`, {
        id: `agt:${agent.id}`,
        kind: "agent",
        rawId: agent.id,
        label: agent.name,
        sublabel: `${agent.role} · ${agent.model}`,
        glyph: agent.avatar || "◆",
        degree: 0,
        radius: 15,
        color:
          agent.status === "waiting_approval" ? "#fbbf24" : NODE_COLORS.agent,
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        vx: 0,
        vy: 0,
      });
      addEdge("hub", `agt:${agent.id}`, "hub", 0.7);
    });
  }

  // Prospects
  if (layers.prospect) {
    workspace.prospects.forEach((p: Prospect, idx) => {
      const angle =
        (idx / Math.max(1, workspace.prospects.length)) * Math.PI * 2 + 0.8;
      const dist = 235;
      nodesMap.set(`prs:${p.id}`, {
        id: `prs:${p.id}`,
        kind: "prospect",
        rawId: p.id,
        label: p.company,
        sublabel: `${p.stage} · ${formatMoney(p.dealValue, p.currency)}`,
        tags: p.tags,
        degree: 0,
        radius: p.stage === "won" ? 13 : 11,
        color: NODE_COLORS.prospect,
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        vx: 0,
        vy: 0,
      });
    });
  }

  // Content
  if (layers.content) {
    workspace.content.forEach((c: ContentPiece, idx) => {
      const angle =
        (idx / Math.max(1, workspace.content.length)) * Math.PI * 2 + 1.3;
      const dist = 225;
      nodesMap.set(`cnt:${c.id}`, {
        id: `cnt:${c.id}`,
        kind: "content",
        rawId: c.id,
        label: c.title,
        sublabel: `${c.channel} · ${c.stage}`,
        tags: c.tags,
        degree: 0,
        radius: 11,
        color: NODE_COLORS.content,
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        vx: 0,
        vy: 0,
      });
    });
  }

  // Wikilink edges between Knowledge docs: [[Doc Title]]
  if (layers.knowledge) {
    workspace.knowledge.forEach((doc) => {
      const links = extractWikilinks(doc.content);
      links.forEach((targetTitle) => {
        const match = workspace.knowledge.find(
          (other) =>
            other.id !== doc.id &&
            (other.title.toLowerCase() === targetTitle ||
              other.title.toLowerCase().includes(targetTitle))
        );
        if (match) {
          addEdge(`doc:${doc.id}`, `doc:${match.id}`, "wikilink", 1.3);
        }
      });
    });
  }

  // Agent -> Citation links & Department links
  if (layers.agent) {
    workspace.agents.forEach((agent) => {
      // Connect via explicit citations in agent chat
      agent.messages.forEach((msg) => {
        (msg.citations || []).forEach((cite) => {
          const doc = workspace.knowledge.find(
            (d) =>
              d.title.toLowerCase() === cite.toLowerCase() ||
              d.title.toLowerCase().includes(cite.toLowerCase())
          );
          if (doc) {
            addEdge(`agt:${agent.id}`, `doc:${doc.id}`, "citation", 1.15);
          }
        });
      });

      // Department-based semantic links
      if (agent.department === "prospects") {
        workspace.prospects.forEach((p) => {
          if (p.stage !== "lost") {
            addEdge(`agt:${agent.id}`, `prs:${p.id}`, "department", 0.55);
          }
        });
        workspace.knowledge
          .filter((d) =>
            d.tags.some((t) =>
              ["sales", "outbound", "offer", "pricing", "sop"].includes(
                normalizeTag(t)
              )
            )
          )
          .forEach((d) =>
            addEdge(`agt:${agent.id}`, `doc:${d.id}`, "department", 0.65)
          );
      } else if (agent.department === "content") {
        workspace.content.forEach((c) => {
          if (c.authorAgentId === agent.id || !c.authorAgentId) {
            addEdge(`agt:${agent.id}`, `cnt:${c.id}`, "department", 0.7);
          }
        });
        workspace.knowledge
          .filter((d) =>
            d.tags.some((t) =>
              ["outbound", "copywriting", "prompt", "offer"].includes(
                normalizeTag(t)
              )
            )
          )
          .forEach((d) =>
            addEdge(`agt:${agent.id}`, `doc:${d.id}`, "department", 0.65)
          );
      } else if (agent.department === "ops") {
        workspace.knowledge
          .filter((d) => d.pinned || d.tags.some((t) => normalizeTag(t) === "governance"))
          .forEach((d) =>
            addEdge(`agt:${agent.id}`, `doc:${d.id}`, "department", 0.7)
          );
      } else if (agent.department === "knowledge") {
        workspace.knowledge.forEach((d) =>
          addEdge(`agt:${agent.id}`, `doc:${d.id}`, "department", 0.6)
        );
      } else if (agent.department === "cash") {
        workspace.knowledge
          .filter((d) =>
            d.tags.some((t) =>
              ["offer", "pricing", "governance"].includes(normalizeTag(t))
            )
          )
          .forEach((d) =>
            addEdge(`agt:${agent.id}`, `doc:${d.id}`, "department", 0.7)
          );
      }
    });
  }

  // Tag / Concept Hub Linking
  const tagOwners = new Map<string, Set<string>>();
  function registerTags(nodeId: string, tags: string[], text = "") {
    if (!nodesMap.has(nodeId)) return;
    const found = new Set(tags.map(normalizeTag).filter(Boolean));
    const lower = text.toLowerCase();
    KNOWN_CONCEPTS.forEach((c) => {
      if (lower.includes(c)) found.add(normalizeTag(c));
    });
    found.forEach((tag) => {
      if (!tagOwners.has(tag)) tagOwners.set(tag, new Set());
      tagOwners.get(tag)!.add(nodeId);
    });
  }

  workspace.knowledge.forEach((d) =>
    registerTags(`doc:${d.id}`, d.tags, `${d.title} ${d.content}`)
  );
  workspace.prospects.forEach((p) =>
    registerTags(`prs:${p.id}`, p.tags, `${p.notes} ${p.nextAction}`)
  );
  workspace.content.forEach((c) =>
    registerTags(`cnt:${c.id}`, c.tags, `${c.title} ${c.body}`)
  );

  const sharedTags = Array.from(tagOwners.entries()).filter(
    ([, owners]) => owners.size >= 2
  );

  if (layers.tag) {
    sharedTags.slice(0, 14).forEach(([tag, owners], idx) => {
      const tagId = `tag:${tag}`;
      const angle = (idx / Math.max(1, sharedTags.length)) * Math.PI * 2 + 0.2;
      nodesMap.set(tagId, {
        id: tagId,
        kind: "tag",
        label: `#${tag}`,
        sublabel: `${owners.size} linked nodes`,
        degree: 0,
        radius: 8 + Math.min(4, owners.size),
        color: NODE_COLORS.tag,
        x: Math.cos(angle) * 185,
        y: Math.sin(angle) * 185,
        vx: 0,
        vy: 0,
      });
      owners.forEach((ownerId) => {
        addEdge(tagId, ownerId, "tag", 0.65);
      });
    });
  } else {
    // If concept nodes are hidden, link items directly when they share >=1 concept
    sharedTags.forEach(([, owners]) => {
      const list = Array.from(owners);
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          addEdge(list[i], list[j], "tag", 0.45);
        }
      }
    });
  }

  // Ensure every node connects to at least hub if isolated
  nodesMap.forEach((node) => {
    if (node.id !== "hub") {
      const hasEdge = edges.some((e) => e.source === node.id || e.target === node.id);
      if (!hasEdge) {
        addEdge("hub", node.id, "hub", 0.4);
      }
    }
  });

  // Compute node degrees
  edges.forEach((e) => {
    const s = nodesMap.get(e.source);
    const t = nodesMap.get(e.target);
    if (s) s.degree += 1;
    if (t) t.degree += 1;
  });

  return { nodes: Array.from(nodesMap.values()), edges };
}

export function BrainGraph({
  workspace,
  selectedDocId,
  searchQuery = "",
  expanded = false,
  onToggleExpand,
  onSelectDoc,
}: BrainGraphProps) {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [layers, setLayers] = useState<Record<Exclude<BrainNodeKind, "hub">, boolean>>({
    knowledge: true,
    agent: true,
    prospect: true,
    content: true,
    tag: true,
  });
  const [physicsOn, setPhysicsOn] = useState(true);
  const [showAllLabels, setShowAllLabels] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);

  // Camera transform & interactive drag refs (mutated inside RAF loop without re-renders)
  const camRef = useRef({ x: 0, y: 0, zoom: 1 });
  const simRef = useRef<{ nodes: BrainNode[]; edges: BrainEdge[] }>({
    nodes: [],
    edges: [],
  });
  const pulsesRef = useRef<PulseWave[]>([]);
  const interactionRef = useRef<{
    draggingNodeId: string | null;
    panning: boolean;
    dragMoved: boolean;
    lastX: number;
    lastY: number;
    hoveredId: string | null;
    focusedId: string | null;
    physicsOn: boolean;
    showAllLabels: boolean;
    selectedDocId?: string;
    searchQuery: string;
  }>({
    draggingNodeId: null,
    panning: false,
    dragMoved: false,
    lastX: 0,
    lastY: 0,
    hoveredId: null,
    focusedId: null,
    physicsOn: true,
    showAllLabels: false,
    selectedDocId,
    searchQuery,
  });

  const graph = useMemo(
    () => buildGraphData(workspace, layers),
    [workspace, layers]
  );

  // Preserve previous coordinates for stable re-renders
  useEffect(() => {
    const prevPos = new Map(
      simRef.current.nodes.map((n) => [n.id, { x: n.x, y: n.y, vx: n.vx, vy: n.vy }])
    );
    const mergedNodes = graph.nodes.map((n) => {
      const old = prevPos.get(n.id);
      return old ? { ...n, x: old.x, y: old.y, vx: old.vx, vy: old.vy } : n;
    });
    simRef.current = { nodes: mergedNodes, edges: graph.edges };
  }, [graph]);

  useEffect(() => {
    interactionRef.current.hoveredId = hoveredId;
  }, [hoveredId]);

  useEffect(() => {
    interactionRef.current.focusedId = focusedId;
  }, [focusedId]);

  useEffect(() => {
    interactionRef.current.physicsOn = physicsOn;
  }, [physicsOn]);

  useEffect(() => {
    interactionRef.current.showAllLabels = showAllLabels;
  }, [showAllLabels]);

  useEffect(() => {
    interactionRef.current.selectedDocId = selectedDocId;
  }, [selectedDocId]);

  useEffect(() => {
    interactionRef.current.searchQuery = searchQuery.trim().toLowerCase();
  }, [searchQuery]);

  function triggerPulse(seedNodeId?: string) {
    const { nodes, edges } = simRef.current;
    if (!nodes.length || !edges.length) return;
    const origin =
      seedNodeId ||
      (selectedDocId ? `doc:${selectedDocId}` : null) ||
      focusedId ||
      "hub";

    const nextPulses: PulseWave[] = [];
    edges.forEach((e) => {
      if (e.source === origin || e.target === origin || origin === "hub") {
        const from = e.source === origin ? e.source : e.target === origin ? e.target : e.source;
        const to = from === e.source ? e.target : e.source;
        nextPulses.push({
          edgeId: e.id,
          from,
          to,
          progress: 0,
          speed: 0.015 + Math.random() * 0.012,
          color: e.kind === "citation" ? "#4ade80" : "#d4b483",
        });
      }
    });
    pulsesRef.current = [...pulsesRef.current.slice(-30), ...nextPulses];
  }

  // Trigger a soft neural pulse whenever query or selected doc changes
  useEffect(() => {
    if (selectedDocId) {
      triggerPulse(`doc:${selectedDocId}`);
    }
  }, [selectedDocId]);

  // Ambient subtle neural pulse every ~2.5s
  useEffect(() => {
    const iv = setInterval(() => {
      const { edges } = simRef.current;
      if (!edges.length) return;
      const e = edges[Math.floor(Math.random() * edges.length)];
      const forward = Math.random() > 0.5;
      pulsesRef.current = [
        ...pulsesRef.current.slice(-22),
        {
          edgeId: e.id,
          from: forward ? e.source : e.target,
          to: forward ? e.target : e.source,
          progress: 0,
          speed: 0.011 + Math.random() * 0.008,
          color:
            e.kind === "citation"
              ? "#4ade80"
              : e.kind === "wikilink"
                ? "#f5d7a1"
                : "#d4b483",
        },
      ];
    }, 900);
    return () => clearInterval(iv);
  }, []);

  // Main physics & render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let animId = 0;
    let width = container.clientWidth || 720;
    let height = container.clientHeight || 420;

    function syncSize() {
      if (!canvas || !container) return;
      const rect = container.getBoundingClientRect();
      width = Math.max(320, rect.width);
      height = Math.max(280, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    }

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let tickCount = 0;

    function stepAndDraw() {
      tickCount += 1;
      const { nodes, edges } = simRef.current;
      const st = interactionRef.current;
      const cam = camRef.current;

      // 1. Physics Simulation
      if (st.physicsOn && nodes.length > 0) {
        const nodeIndex = new Map(nodes.map((n) => [n.id, n]));

        // Centering gravity + subtle organic drift
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          if (n.fx != null && n.fy != null) {
            n.x = n.fx;
            n.y = n.fy;
            n.vx = 0;
            n.vy = 0;
            continue;
          }
          const gravity = n.id === "hub" ? 0.04 : 0.0045;
          n.vx -= n.x * gravity;
          n.vy -= n.y * gravity;
        }

        // Pairwise repulsion (Coulomb)
        for (let i = 0; i < nodes.length; i++) {
          const a = nodes[i];
          for (let j = i + 1; j < nodes.length; j++) {
            const b = nodes[j];
            let dx = b.x - a.x;
            let dy = b.y - a.y;
            let d2 = dx * dx + dy * dy;
            if (d2 < 4) {
              dx = (Math.random() - 0.5) * 4;
              dy = (Math.random() - 0.5) * 4;
              d2 = 16;
            }
            if (d2 > 95000) continue;
            const dist = Math.sqrt(d2);
            const force = 1550 / d2;
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;
            if (a.fx == null) {
              a.vx -= fx;
              a.vy -= fy;
            }
            if (b.fx == null) {
              b.vx += fx;
              b.vy += fy;
            }
          }
        }

        // Spring attraction along edges
        for (let i = 0; i < edges.length; i++) {
          const e = edges[i];
          const a = nodeIndex.get(e.source);
          const b = nodeIndex.get(e.target);
          if (!a || !b) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const targetLen =
            e.kind === "wikilink"
              ? 95
              : e.kind === "tag"
                ? 85
                : e.kind === "hub"
                  ? 135
                  : 120;
          const k = 0.018 * e.strength;
          const f = (dist - targetLen) * k;
          const fx = (dx / dist) * f;
          const fy = (dy / dist) * f;
          if (a.fx == null) {
            a.vx += fx;
            a.vy += fy;
          }
          if (b.fx == null) {
            b.vx -= fx;
            b.vy -= fy;
          }
        }

        // Integrate velocity + damping
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          if (n.fx != null) continue;
          n.vx *= 0.84;
          n.vy *= 0.84;
          const speed = Math.sqrt(n.vx * n.vx + n.vy * n.vy);
          if (speed > 8) {
            n.vx = (n.vx / speed) * 8;
            n.vy = (n.vy / speed) * 8;
          }
          n.x += n.vx;
          n.y += n.vy;
        }
      }

      // 2. Render Scene
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.clearRect(0, 0, width, height);

      // Subtle radial cosmic background
      const bgGrad = ctx!.createRadialGradient(
        width * 0.5,
        height * 0.45,
        10,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.72
      );
      bgGrad.addColorStop(0, "rgba(212, 180, 131, 0.06)");
      bgGrad.addColorStop(0.55, "rgba(20, 18, 16, 0.0)");
      bgGrad.addColorStop(1, "rgba(12, 11, 10, 0.35)");
      ctx!.fillStyle = bgGrad;
      ctx!.fillRect(0, 0, width, height);

      // Subtle dot grid
      ctx!.save();
      ctx!.translate(width / 2 + cam.x, height / 2 + cam.y);
      ctx!.scale(cam.zoom, cam.zoom);

      const gridStep = 64;
      const halfW = width / (2 * cam.zoom) + gridStep;
      const halfH = height / (2 * cam.zoom) + gridStep;
      const startX = Math.floor((-cam.x / cam.zoom - halfW) / gridStep) * gridStep;
      const startY = Math.floor((-cam.y / cam.zoom - halfH) / gridStep) * gridStep;
      ctx!.fillStyle = "rgba(243, 236, 226, 0.045)";
      for (let gx = startX; gx < -cam.x / cam.zoom + halfW; gx += gridStep) {
        for (let gy = startY; gy < -cam.y / cam.zoom + halfH; gy += gridStep) {
          ctx!.fillRect(gx - 0.75, gy - 0.75, 1.5, 1.5);
        }
      }

      // Active highlight set
      const activeTargetId =
        st.hoveredId ||
        st.focusedId ||
        (st.selectedDocId ? `doc:${st.selectedDocId}` : null);

      const neighborSet = new Set<string>();
      if (activeTargetId) {
        neighborSet.add(activeTargetId);
        edges.forEach((e) => {
          if (e.source === activeTargetId) neighborSet.add(e.target);
          if (e.target === activeTargetId) neighborSet.add(e.source);
        });
      }

      const searchMatchSet = new Set<string>();
      if (st.searchQuery) {
        nodes.forEach((n) => {
          if (
            n.label.toLowerCase().includes(st.searchQuery) ||
            n.sublabel.toLowerCase().includes(st.searchQuery) ||
            (n.tags || []).some((t) => t.toLowerCase().includes(st.searchQuery))
          ) {
            searchMatchSet.add(n.id);
          }
        });
      }

      const nodeMap = new Map(nodes.map((n) => [n.id, n]));

      // Draw Edges
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        const a = nodeMap.get(e.source);
        const b = nodeMap.get(e.target);
        if (!a || !b) continue;

        const isHighlighted =
          activeTargetId &&
          (e.source === activeTargetId || e.target === activeTargetId);
        const isSearchLinked =
          st.searchQuery &&
          (searchMatchSet.has(e.source) || searchMatchSet.has(e.target));

        let alpha = 0.2;
        if (activeTargetId) {
          alpha = isHighlighted ? 0.85 : 0.06;
        }
        if (isSearchLinked) alpha = Math.max(alpha, 0.65);

        ctx!.beginPath();
        ctx!.moveTo(a.x, a.y);
        ctx!.lineTo(b.x, b.y);
        if (e.kind === "wikilink") {
          ctx!.strokeStyle = `rgba(245, 215, 161, ${Math.min(1, alpha + 0.2)})`;
          ctx!.lineWidth = isHighlighted ? 2.2 : 1.5;
        } else if (e.kind === "citation") {
          ctx!.strokeStyle = `rgba(74, 222, 128, ${alpha})`;
          ctx!.lineWidth = isHighlighted ? 1.9 : 1.25;
        } else if (e.kind === "tag") {
          ctx!.strokeStyle = `rgba(212, 180, 131, ${alpha * 0.85})`;
          ctx!.lineWidth = isHighlighted ? 1.5 : 0.9;
        } else {
          ctx!.strokeStyle = `rgba(243, 236, 226, ${alpha * 0.75})`;
          ctx!.lineWidth = isHighlighted ? 1.6 : 0.95;
        }
        ctx!.stroke();
      }

      // Update & Draw Traveling Synaptic Pulses
      const nextPulses: PulseWave[] = [];
      for (let i = 0; i < pulsesRef.current.length; i++) {
        const p = pulsesRef.current[i];
        p.progress += p.speed;
        if (p.progress > 1) continue;
        nextPulses.push(p);

        const a = nodeMap.get(p.from);
        const b = nodeMap.get(p.to);
        if (!a || !b) continue;
        const px = a.x + (b.x - a.x) * p.progress;
        const py = a.y + (b.y - a.y) * p.progress;
        ctx!.beginPath();
        ctx!.arc(px, py, 2.7, 0, Math.PI * 2);
        ctx!.fillStyle = p.color;
        ctx!.shadowColor = p.color;
        ctx!.shadowBlur = 10;
        ctx!.fill();
        ctx!.shadowBlur = 0;
      }
      pulsesRef.current = nextPulses;

      // Draw Nodes
      const pulsePhase = Math.sin(tickCount * 0.045) * 0.5 + 0.5;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const isSelected =
          (st.selectedDocId && n.id === `doc:${st.selectedDocId}`) ||
          n.id === st.focusedId ||
          n.id === st.hoveredId;
        const isSearchMatch = st.searchQuery && searchMatchSet.has(n.id);
        const isDimmed =
          (activeTargetId && !neighborSet.has(n.id) && !isSearchMatch) ||
          (st.searchQuery &&
            searchMatchSet.size > 0 &&
            !isSearchMatch &&
            n.id !== activeTargetId);

        const alpha = isDimmed ? 0.22 : 1;

        ctx!.save();
        ctx!.globalAlpha = alpha;

        // Outer ambient halo for hub / selected / search match
        if (n.kind === "hub" || isSelected || isSearchMatch || n.pinned) {
          const haloRadius =
            n.radius + (isSelected || isSearchMatch ? 11 + pulsePhase * 5 : 7);
          const halo = ctx!.createRadialGradient(
            n.x,
            n.y,
            n.radius * 0.5,
            n.x,
            n.y,
            haloRadius
          );
          halo.addColorStop(0, `${n.color}44`);
          halo.addColorStop(1, "rgba(0,0,0,0)");
          ctx!.beginPath();
          ctx!.arc(n.x, n.y, haloRadius, 0, Math.PI * 2);
          ctx!.fillStyle = halo;
          ctx!.fill();
        }

        // Main Circle
        ctx!.beginPath();
        ctx!.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx!.fillStyle =
          n.kind === "hub"
            ? "#241d15"
            : n.kind === "tag"
              ? "#181512"
              : "#171411";
        ctx!.fill();

        ctx!.lineWidth = isSelected || isSearchMatch ? 2.6 : n.kind === "hub" ? 2.2 : 1.6;
        ctx!.strokeStyle = isSelected || isSearchMatch ? "#f5d7a1" : n.color;
        ctx!.stroke();

        // Inner core dot or glyph
        if (n.glyph) {
          ctx!.fillStyle = n.color;
          ctx!.font = `${n.kind === "hub" ? "600 15px" : "600 12px"} Inter, sans-serif`;
          ctx!.textAlign = "center";
          ctx!.textBaseline = "middle";
          ctx!.fillText(n.glyph, n.x, n.y + 0.5);
        } else {
          ctx!.beginPath();
          ctx!.arc(n.x, n.y, Math.max(3, n.radius * 0.34), 0, Math.PI * 2);
          ctx!.fillStyle = n.color;
          ctx!.fill();
        }

        // Labels
        const showLabel =
          st.showAllLabels ||
          n.kind === "hub" ||
          n.kind === "knowledge" ||
          n.kind === "agent" ||
          isSelected ||
          isSearchMatch ||
          (activeTargetId && neighborSet.has(n.id)) ||
          cam.zoom > 1.25;

        if (showLabel) {
          const shortLabel =
            n.label.length > 28 ? `${n.label.slice(0, 26)}…` : n.label;
          ctx!.font = `${
            n.kind === "hub" || isSelected ? "600 11.5px" : "500 10.5px"
          } Inter, system-ui, sans-serif`;
          ctx!.textAlign = "center";
          ctx!.textBaseline = "top";

          const textY = n.y + n.radius + 6;
          const textW = ctx!.measureText(shortLabel).width;
          ctx!.fillStyle = "rgba(12, 11, 10, 0.78)";
          ctx!.beginPath();
          ctx!.roundRect(
            n.x - textW / 2 - 5,
            textY - 2,
            textW + 10,
            15,
            4
          );
          ctx!.fill();

          ctx!.fillStyle = isSelected
            ? "#f5d7a1"
            : n.kind === "tag"
              ? "#9d9387"
              : "#f3ece2";
          ctx!.fillText(shortLabel, n.x, textY);
        }

        ctx!.restore();
      }

      ctx!.restore();
      animId = requestAnimationFrame(stepAndDraw);
    }

    animId = requestAnimationFrame(stepAndDraw);
    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
    };
  }, []);

  // Coordinate conversions
  function screenToWorld(clientX: number, clientY: number) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = camRef.current;
    return {
      x: (sx - rect.width / 2 - cam.x) / cam.zoom,
      y: (sy - rect.height / 2 - cam.y) / cam.zoom,
    };
  }

  function findNodeAt(wx: number, wy: number): BrainNode | null {
    const nodes = simRef.current.nodes;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      const dx = wx - n.x;
      const dy = wy - n.y;
      const hitRadius = n.radius + 6;
      if (dx * dx + dy * dy <= hitRadius * hitRadius) {
        return n;
      }
    }
    return null;
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const w = screenToWorld(e.clientX, e.clientY);
    const hit = findNodeAt(w.x, w.y);
    interactionRef.current.lastX = e.clientX;
    interactionRef.current.lastY = e.clientY;
    interactionRef.current.dragMoved = false;

    if (hit) {
      interactionRef.current.draggingNodeId = hit.id;
      hit.fx = hit.x;
      hit.fy = hit.y;
    } else {
      interactionRef.current.panning = true;
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const st = interactionRef.current;
    const dx = e.clientX - st.lastX;
    const dy = e.clientY - st.lastY;

    if (st.draggingNodeId) {
      if (Math.abs(dx) + Math.abs(dy) > 2) st.dragMoved = true;
      const w = screenToWorld(e.clientX, e.clientY);
      const node = simRef.current.nodes.find((n) => n.id === st.draggingNodeId);
      if (node) {
        node.fx = w.x;
        node.fy = w.y;
        node.x = w.x;
        node.y = w.y;
      }
      st.lastX = e.clientX;
      st.lastY = e.clientY;
      return;
    }

    if (st.panning) {
      if (Math.abs(dx) + Math.abs(dy) > 2) st.dragMoved = true;
      camRef.current.x += dx;
      camRef.current.y += dy;
      st.lastX = e.clientX;
      st.lastY = e.clientY;
      return;
    }

    const w = screenToWorld(e.clientX, e.clientY);
    const hit = findNodeAt(w.x, w.y);
    const nextHover = hit?.id || null;
    if (nextHover !== hoveredId) {
      setHoveredId(nextHover);
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    const st = interactionRef.current;
    if (st.draggingNodeId) {
      const node = simRef.current.nodes.find((n) => n.id === st.draggingNodeId);
      if (node) {
        node.fx = null;
        node.fy = null;
      }
      if (!st.dragMoved && node) {
        setFocusedId(node.id);
        triggerPulse(node.id);
        if (node.kind === "knowledge" && node.rawId) {
          onSelectDoc(node.rawId);
        }
      }
    } else if (st.panning && !st.dragMoved) {
      setFocusedId(null);
    }
    st.draggingNodeId = null;
    st.panning = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  }

  function handleWheel(e: React.WheelEvent<HTMLCanvasElement>) {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const nextZoom = Math.min(2.6, Math.max(0.45, camRef.current.zoom * factor));
    camRef.current.zoom = nextZoom;
  }

  function resetView() {
    camRef.current = { x: 0, y: 0, zoom: 1 };
    setFocusedId(null);
  }

  const inspectedNode = useMemo(() => {
    const targetId =
      hoveredId || focusedId || (selectedDocId ? `doc:${selectedDocId}` : null);
    if (!targetId) return null;
    return graph.nodes.find((n) => n.id === targetId) || null;
  }, [hoveredId, focusedId, selectedDocId, graph.nodes]);

  const inspectedConnections = useMemo(() => {
    if (!inspectedNode) return [];
    const nodeLookup = new Map(graph.nodes.map((n) => [n.id, n]));
    const related: { node: BrainNode; kind: BrainEdge["kind"] }[] = [];
    graph.edges.forEach((e) => {
      if (e.source === inspectedNode.id) {
        const target = nodeLookup.get(e.target);
        if (target) related.push({ node: target, kind: e.kind });
      } else if (e.target === inspectedNode.id) {
        const source = nodeLookup.get(e.source);
        if (source) related.push({ node: source, kind: e.kind });
      }
    });
    return related;
  }, [inspectedNode, graph]);

  return (
    <div
      className="card"
      style={{
        padding: 0,
        overflow: "hidden",
        position: "relative",
        height: expanded ? "calc(100vh - 190px)" : 410,
        minHeight: expanded ? 520 : 380,
        background:
          "linear-gradient(180deg, rgba(20,18,16,0.96) 0%, rgba(12,11,10,0.98) 100%)",
      }}
    >
      {/* Top Left HUD: Legend & Layer Toggles */}
      <div
        style={{
          position: "absolute",
          top: 12,
          left: 12,
          zIndex: 10,
          display: "flex",
          flexWrap: "wrap",
          gap: 6,
          maxWidth: "70%",
        }}
      >
        <span
          className="pill pill-gold"
          style={{
            background: "rgba(18, 16, 13, 0.85)",
            backdropFilter: "blur(8px)",
          }}
        >
          <Activity size={11} />
          {graph.nodes.length} nodes · {graph.edges.length} synapses
        </span>

        {(
          [
            ["knowledge", "Docs", NODE_COLORS.knowledge],
            ["agent", "Agents", NODE_COLORS.agent],
            ["prospect", "Prospects", NODE_COLORS.prospect],
            ["content", "Content", NODE_COLORS.content],
            ["tag", "Concepts", NODE_COLORS.tag],
          ] as [Exclude<BrainNodeKind, "hub">, string, string][]
        ).map(([key, label, dotColor]) => {
          const active = layers[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() =>
                setLayers((prev) => ({ ...prev, [key]: !prev[key] }))
              }
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "4px 9px",
                borderRadius: 999,
                fontSize: 11.5,
                fontWeight: 550,
                background: active
                  ? "rgba(25, 22, 18, 0.9)"
                  : "rgba(15, 13, 12, 0.55)",
                border: `1px solid ${
                  active ? "rgba(212,180,131,0.32)" : "var(--border)"
                }`,
                color: active ? "var(--text)" : "var(--text-dim)",
                backdropFilter: "blur(8px)",
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  background: active ? dotColor : "transparent",
                  border: `1px solid ${dotColor}`,
                }}
              />
              {label}
            </button>
          );
        })}
      </div>

      {/* Top Right HUD: Graph Controls */}
      <div
        style={{
          position: "absolute",
          top: 12,
          right: 12,
          zIndex: 10,
          display: "flex",
          gap: 6,
          flexWrap: "wrap",
        }}
      >
        <button
          type="button"
          className="btn btn-sm"
          style={{ background: "rgba(20,18,16,0.88)" }}
          onClick={() => triggerPulse()}
          title="Pulse neural connections"
        >
          <Sparkles size={13} color="var(--accent)" /> Pulse
        </button>
        <button
          type="button"
          className="btn btn-sm"
          style={{ background: "rgba(20,18,16,0.88)" }}
          onClick={() => setShowAllLabels((v) => !v)}
          title="Toggle all node labels"
        >
          {showAllLabels ? "Auto Labels" : "All Labels"}
        </button>
        <button
          type="button"
          className="btn btn-sm"
          style={{ background: "rgba(20,18,16,0.88)" }}
          onClick={() => setPhysicsOn((v) => !v)}
          title={physicsOn ? "Freeze layout" : "Resume physics"}
        >
          {physicsOn ? <Pause size={13} /> : <Play size={13} />}
        </button>
        <button
          type="button"
          className="btn btn-sm"
          style={{ background: "rgba(20,18,16,0.88)" }}
          onClick={() => {
            camRef.current.zoom = Math.min(2.6, camRef.current.zoom * 1.18);
          }}
          title="Zoom in"
        >
          <ZoomIn size={13} />
        </button>
        <button
          type="button"
          className="btn btn-sm"
          style={{ background: "rgba(20,18,16,0.88)" }}
          onClick={() => {
            camRef.current.zoom = Math.max(0.45, camRef.current.zoom * 0.85);
          }}
          title="Zoom out"
        >
          <ZoomOut size={13} />
        </button>
        <button
          type="button"
          className="btn btn-sm"
          style={{ background: "rgba(20,18,16,0.88)" }}
          onClick={resetView}
          title="Reset camera"
        >
          <RotateCcw size={13} />
        </button>
        {onToggleExpand && (
          <button
            type="button"
            className="btn btn-sm"
            style={{ background: "rgba(20,18,16,0.88)" }}
            onClick={onToggleExpand}
            title={expanded ? "Exit Full Brain" : "Expand Full Brain"}
          >
            {expanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>
        )}
      </div>

      {/* Canvas */}
      <div
        ref={containerRef}
        style={{
          width: "100%",
          height: "100%",
          cursor: hoveredId ? "pointer" : "grab",
        }}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onWheel={handleWheel}
          style={{ display: "block", touchAction: "none" }}
        />
      </div>

      {/* Bottom Left Hint */}
      <div
        style={{
          position: "absolute",
          bottom: 12,
          left: 14,
          zIndex: 10,
          fontSize: 11.5,
          color: "var(--text-dim)",
          pointerEvents: "none",
          background: "rgba(12,11,10,0.72)",
          padding: "4px 9px",
          borderRadius: 6,
        }}
      >
        Drag nodes · Scroll to zoom · Drag space to pan · Use{" "}
        <span className="mono">[[Doc Title]]</span> inside notes to link nodes
      </div>

      {/* Bottom Right Floating Inspector */}
      {inspectedNode && (
        <div
          style={{
            position: "absolute",
            bottom: 12,
            right: 12,
            zIndex: 10,
            width: 290,
            maxWidth: "calc(100% - 24px)",
            background: "rgba(19, 17, 15, 0.92)",
            border: "1px solid var(--border-strong)",
            borderRadius: 10,
            padding: 12,
            backdropFilter: "blur(10px)",
            boxShadow: "0 12px 32px rgba(0,0,0,0.45)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 6,
            }}
          >
            <span
              className="pill"
              style={{
                borderColor: `${inspectedNode.color}55`,
                color: inspectedNode.color,
              }}
            >
              {inspectedNode.kind}
            </span>
            <span style={{ fontSize: 11, color: "var(--text-dim)" }}>
              {inspectedConnections.length} links
            </span>
          </div>

          <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 2 }}>
            {inspectedNode.label}
          </div>
          <div
            style={{
              fontSize: 12,
              color: "var(--text-muted)",
              marginBottom: 8,
            }}
          >
            {inspectedNode.sublabel}
          </div>

          {inspectedConnections.length > 0 && (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 4,
                marginBottom: 8,
              }}
            >
              {inspectedConnections.slice(0, 5).map(({ node }) => (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => {
                    setFocusedId(node.id);
                    triggerPulse(node.id);
                    if (node.kind === "knowledge" && node.rawId) {
                      onSelectDoc(node.rawId);
                    }
                  }}
                  style={{
                    fontSize: 10.5,
                    padding: "2px 7px",
                    borderRadius: 999,
                    border: "1px solid var(--border)",
                    background: "var(--bg-elevated)",
                    color: "var(--text-muted)",
                  }}
                >
                  {node.label.length > 20
                    ? `${node.label.slice(0, 18)}…`
                    : node.label}
                </button>
              ))}
            </div>
          )}

          {inspectedNode.kind === "agent" && inspectedNode.rawId && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ width: "100%" }}
              onClick={() =>
                navigate(`/agents?agent=${inspectedNode.rawId}`)
              }
            >
              <ExternalLink size={12} /> Open {inspectedNode.label} Chat
            </button>
          )}
          {inspectedNode.kind === "prospect" && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ width: "100%" }}
              onClick={() => navigate("/prospects")}
            >
              <ExternalLink size={12} /> Open in Prospects Funnel
            </button>
          )}
          {inspectedNode.kind === "content" && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ width: "100%" }}
              onClick={() => navigate("/content")}
            >
              <ExternalLink size={12} /> Open in Content Engine
            </button>
          )}
        </div>
      )}
    </div>
  );
}
