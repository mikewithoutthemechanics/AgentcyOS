import {
  Activity,
  Bot,
  Briefcase,
  Cpu,
  Flame,
  Layers,
  MessageSquare,
  Network,
  Orbit,
  Pin,
  Sparkles,
  Terminal,
  Wrench,
  X,
} from "lucide-react";

export interface AppCatalogEntry {
  path: string;
  label: string;
  desc: string;
  icon: typeof Briefcase;
}

export const ALL_APPS: AppCatalogEntry[] = [
  {
    path: "/",
    label: "Work",
    desc: "Overview, active sprints & priority actions",
    icon: Briefcase,
  },
  {
    path: "/chat",
    label: "Chat",
    desc: "Team channels with @agent mentions",
    icon: MessageSquare,
  },
  {
    path: "/terminals",
    label: "Terminals",
    desc: "Live operator shells & node diagnostics",
    icon: Terminal,
  },
  {
    path: "/knowledge",
    label: "Brain",
    desc: "Radial wheel, neural constellation & notes",
    icon: Orbit,
  },
  {
    path: "/agents",
    label: "Agents",
    desc: "Team roster, org map, tasks & schedules",
    icon: Bot,
  },
  {
    path: "/content",
    label: "Content Lab",
    desc: "Radar, breakouts, playbook, ideas & ledger",
    icon: Sparkles,
  },
  {
    path: "/prospects",
    label: "Funnel",
    desc: "Touches, reply rates & prospect pipeline",
    icon: Flame,
  },
  {
    path: "/usage",
    label: "Usage",
    desc: "12-month token heatmap & cash ledger",
    icon: Activity,
  },
  {
    path: "/studio",
    label: "Studio",
    desc: "Brand voice, offers & landing assets",
    icon: Layers,
  },
  {
    path: "/skills",
    label: "Skills",
    desc: "Reusable compliance & agent skill modules",
    icon: Wrench,
  },
  {
    path: "/compute",
    label: "Compute",
    desc: "Local runtime, API workers & cloud parity",
    icon: Cpu,
  },
  {
    path: "/connections",
    label: "Connections",
    desc: "Providers, API keys, webhooks & Postgres",
    icon: Network,
  },
];

export function AppsDrawer({
  open,
  pinnedPaths,
  onTogglePin,
  onSelectApp,
  onClose,
}: {
  open: boolean;
  pinnedPaths: string[];
  onTogglePin: (path: string) => void;
  onSelectApp: (path: string) => void;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <>
      <div
        style={{ position: "fixed", inset: 0, zIndex: 45 }}
        onClick={onClose}
      />
      <div className="apps-popover" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 12,
          }}
        >
          <div>
            <div style={{ fontWeight: 600, fontSize: 14 }}>All Apps</div>
            <div style={{ fontSize: 11.5, color: "var(--g-dim)" }}>
              Click to open · Pin icons keep modules in your left rail
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
          >
            <X size={15} />
          </button>
        </div>

        <div className="grid-2" style={{ gap: 8 }}>
          {ALL_APPS.map((app) => {
            const Icon = app.icon;
            const isPinned = pinnedPaths.includes(app.path);
            return (
              <div
                key={app.path}
                className="item-card"
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: 8,
                  padding: "10px 12px",
                  cursor: "pointer",
                }}
                onClick={() => {
                  onSelectApp(app.path);
                  onClose();
                }}
              >
                <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      background: "var(--g-accent-soft)",
                      color: "var(--g-accent)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      marginTop: 1,
                    }}
                  >
                    <Icon size={14} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>
                      {app.label}
                    </div>
                    <div
                      style={{
                        fontSize: 11.5,
                        color: "var(--g-dim)",
                        lineHeight: 1.35,
                      }}
                    >
                      {app.desc}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTogglePin(app.path);
                  }}
                  title={isPinned ? "Unpin from rail" : "Pin to rail"}
                  style={{
                    padding: 4,
                    color: isPinned ? "var(--g-accent)" : "var(--g-dim)",
                  }}
                >
                  <Pin size={13} />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
