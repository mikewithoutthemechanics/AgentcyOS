import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bot,
  BookOpen,
  Briefcase,
  CheckSquare,
  Coins,
  Cpu,
  FileText,
  Home,
  Layers,
  MessageSquare,
  Plug,
  Search,
  Settings,
  ShieldAlert,
  Terminal,
  Wrench,
  X,
} from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { formatMoney } from "../lib/format";

interface PaletteItem {
  id: string;
  label: string;
  sub: string;
  group: string;
  icon: React.ReactNode;
  action: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onOpenApprovals,
}: {
  open: boolean;
  onClose: () => void;
  onOpenApprovals: () => void;
}) {
  const { workspace } = useWorkspace();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIndex(0);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteItem[] = [
      {
        id: "nav-home",
        label: "Work / Command",
        sub: "Daily operating picture",
        group: "Modules",
        icon: <Home size={15} />,
        action: () => navigate("/"),
      },
      {
        id: "nav-chat",
        label: "Team Chat",
        sub: "Channels with @agent routing & /dispatch",
        group: "Modules",
        icon: <MessageSquare size={15} />,
        action: () => navigate("/chat"),
      },
      {
        id: "nav-terminals",
        label: "Terminals",
        sub: "Live operator shells & node telemetry",
        group: "Modules",
        icon: <Terminal size={15} />,
        action: () => navigate("/terminals"),
      },
      {
        id: "nav-agents",
        label: "Agents & Roster",
        sub: `${workspace.agents.length} department agents`,
        group: "Modules",
        icon: <Bot size={15} />,
        action: () => navigate("/agents"),
      },
      {
        id: "nav-prospects",
        label: "Funnel / Prospects",
        sub: `${workspace.prospects.length} pipeline opportunities`,
        group: "Modules",
        icon: <Briefcase size={15} />,
        action: () => navigate("/prospects"),
      },
      {
        id: "nav-content",
        label: "Content Lab",
        sub: `${workspace.content.length} posts & drafts`,
        group: "Modules",
        icon: <FileText size={15} />,
        action: () => navigate("/content"),
      },
      {
        id: "nav-knowledge",
        label: "Brain",
        sub: `Radial wheel & ${workspace.knowledge.length} SOPs`,
        group: "Modules",
        icon: <BookOpen size={15} />,
        action: () => navigate("/knowledge"),
      },
      {
        id: "nav-studio",
        label: "Studio",
        sub: "Brand voice & agency offer decks",
        group: "Modules",
        icon: <Layers size={15} />,
        action: () => navigate("/studio"),
      },
      {
        id: "nav-skills",
        label: "Skills",
        sub: "Agent skill & governance catalog",
        group: "Modules",
        icon: <Wrench size={15} />,
        action: () => navigate("/skills"),
      },
      {
        id: "nav-compute",
        label: "Compute",
        sub: "Runtime workers & model endpoints",
        group: "Modules",
        icon: <Cpu size={15} />,
        action: () => navigate("/compute"),
      },
      {
        id: "nav-connections",
        label: "Connections",
        sub: "LLM providers, Postgres, Redis, Vercel",
        group: "Modules",
        icon: <Plug size={15} />,
        action: () => navigate("/connections"),
      },
      {
        id: "nav-usage",
        label: "Usage & Billing",
        sub: "Cashflow, retainers & AI token spend",
        group: "Modules",
        icon: <Coins size={15} />,
        action: () => navigate("/usage"),
      },
      {
        id: "nav-settings",
        label: "Settings",
        sub: "Workspace, approval policies, passcode lock, backup",
        group: "Modules",
        icon: <Settings size={15} />,
        action: () => navigate("/settings"),
      },
      {
        id: "act-approvals",
        label: "Open Approval Queue",
        sub: `${workspace.approvals.filter((a) => a.status === "pending").length} pending sign-off`,
        group: "Actions",
        icon: <ShieldAlert size={15} />,
        action: () => onOpenApprovals(),
      },
    ];

    for (const a of workspace.agents) {
      list.push({
        id: `agt-${a.id}`,
        label: `Chat with ${a.name}`,
        sub: `${a.role} · ${a.model}`,
        group: "Agents",
        icon: <Bot size={15} />,
        action: () => navigate(`/agents?agent=${a.id}`),
      });
    }

    for (const p of workspace.prospects) {
      list.push({
        id: `prs-${p.id}`,
        label: p.company,
        sub: `${p.contactName || "No contact"} · ${p.stage} · ${formatMoney(p.dealValue, p.currency)}`,
        group: "Prospects",
        icon: <Briefcase size={15} />,
        action: () => navigate(`/prospects?id=${p.id}`),
      });
    }

    for (const k of workspace.knowledge) {
      list.push({
        id: `knw-${k.id}`,
        label: k.title,
        sub: `${k.category}${k.tags.length ? ` · ${k.tags.join(", ")}` : ""}`,
        group: "Brain",
        icon: <BookOpen size={15} />,
        action: () => navigate(`/knowledge?id=${k.id}`),
      });
    }

    for (const c of workspace.content) {
      list.push({
        id: `cnt-${c.id}`,
        label: c.title,
        sub: `${c.channel} · ${c.stage}`,
        group: "Content",
        icon: <FileText size={15} />,
        action: () => navigate(`/content?id=${c.id}`),
      });
    }

    for (const t of workspace.tasks.filter((x) => x.status !== "done")) {
      list.push({
        id: `tsk-${t.id}`,
        label: t.title,
        sub: `${t.department} · ${t.priority} priority`,
        group: "Tasks",
        icon: <CheckSquare size={15} />,
        action: () => navigate("/"),
      });
    }

    if (!q) return list.slice(0, 12);
    return list
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.sub.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      )
      .slice(0, 14);
  }, [query, workspace, navigate, onOpenApprovals]);

  useEffect(() => {
    if (selectedIndex >= items.length) setSelectedIndex(0);
  }, [items.length, selectedIndex]);

  if (!open) return null;

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => (items.length ? (i + 1) % items.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) =>
        items.length ? (i - 1 + items.length) % items.length : 0
      );
    } else if (e.key === "Enter" && items[selectedIndex]) {
      e.preventDefault();
      items[selectedIndex].action();
      onClose();
    } else if (e.key === "Escape") {
      onClose();
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-box"
        style={{ padding: 0, overflow: "hidden", maxWidth: 560 }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "12px 16px",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <Search size={16} color="var(--accent)" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search modules, prospects, Brain docs, agents, tasks…"
            style={{
              flex: 1,
              background: "transparent",
              border: "none",
              outline: "none",
              fontSize: 14,
            }}
          />
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div style={{ maxHeight: 380, overflowY: "auto", padding: 8 }}>
          {items.length === 0 ? (
            <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)" }}>
              No matching records found.
            </div>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                onClick={() => {
                  item.action();
                  onClose();
                }}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  padding: "9px 11px",
                  borderRadius: 7,
                  border: "none",
                  background:
                    idx === selectedIndex ? "var(--accent-soft)" : "transparent",
                  color:
                    idx === selectedIndex ? "var(--accent)" : "var(--text)",
                  textAlign: "left",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                  <span style={{ color: "var(--accent)", flexShrink: 0 }}>
                    {item.icon}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 500,
                        fontSize: 13.5,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {item.label}
                    </div>
                    <div
                      style={{
                        fontSize: 11.5,
                        color: "var(--text-muted)",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {item.sub}
                    </div>
                  </div>
                </div>
                <span className="pill">{item.group}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
