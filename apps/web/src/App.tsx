import { useEffect, useState } from "react";
import {
  BrowserRouter,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import {
  BookOpen,
  Bot,
  Briefcase,
  Coins,
  FileText,
  Home,
  Lock,
  Menu,
  Plug,
  Search,
  Settings,
  ShieldAlert,
  X,
} from "lucide-react";
import { WorkspaceProvider, useWorkspace } from "./lib/WorkspaceContext";
import { CommandPalette } from "./components/CommandPalette";
import { ApprovalDrawer } from "./components/ApprovalModal";
import { LockScreen } from "./components/LockScreen";
import { HomeModule } from "./modules/HomeModule";
import { AgentsModule } from "./modules/AgentsModule";
import { ProspectsModule } from "./modules/ProspectsModule";
import { ContentModule } from "./modules/ContentModule";
import { KnowledgeModule } from "./modules/KnowledgeModule";
import { ConnectionsModule } from "./modules/ConnectionsModule";
import { UsageModule } from "./modules/UsageModule";
import { SettingsModule } from "./modules/SettingsModule";

const NAV_ITEMS = [
  { to: "/", label: "Home / Command", icon: Home, section: "Command" },
  { to: "/agents", label: "Agents & Chat", icon: Bot, section: "Command" },
  { to: "/prospects", label: "Prospects / Funnel", icon: Briefcase, section: "Departments" },
  { to: "/content", label: "Content Engine", icon: FileText, section: "Departments" },
  { to: "/knowledge", label: "Brain / Knowledge", icon: BookOpen, section: "Departments" },
  { to: "/usage", label: "Usage & Billing", icon: Coins, section: "Departments" },
  { to: "/connections", label: "Connections", icon: Plug, section: "System" },
  { to: "/settings", label: "Settings", icon: Settings, section: "System" },
];

function Shell() {
  const { workspace, mode, locked, toasts, lockNow } = useWorkspace();
  const location = useLocation();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [approvalsOpen, setApprovalsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  if (locked) {
    return <LockScreen />;
  }

  const pendingApprovals = workspace.approvals.filter(
    (a) => a.status === "pending"
  ).length;
  const openTasks = workspace.tasks.filter((t) => t.status !== "done").length;

  const currentNav =
    NAV_ITEMS.find((n) =>
      n.to === "/" ? location.pathname === "/" : location.pathname.startsWith(n.to)
    ) || NAV_ITEMS[0];

  const sections = ["Command", "Departments", "System"] as const;

  return (
    <div className="os-shell">
      {mobileOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            zIndex: 45,
          }}
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`os-sidebar ${mobileOpen ? "open" : ""}`}>
        <div>
          <div className="os-sidebar-brand">
            <div className="os-brand-left">
              <div className="os-logo">◈</div>
              <div>
                <div className="os-brand-name">AgentcyOS</div>
                <div className="os-brand-sub">
                  {workspace.settings.workspaceName} · {workspace.settings.operatorName}
                </div>
              </div>
            </div>
            <button
              className="btn btn-ghost btn-sm mobile-menu-btn"
              onClick={() => setMobileOpen(false)}
            >
              <X size={16} />
            </button>
          </div>

          <nav className="os-nav">
            {sections.map((section) => (
              <div key={section}>
                <div className="os-nav-section">{section}</div>
                {NAV_ITEMS.filter((i) => i.section === section).map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === "/"}
                      className={({ isActive }) =>
                        `os-nav-item ${isActive ? "active" : ""}`
                      }
                    >
                      <span className="os-nav-left">
                        <Icon size={15} />
                        <span>{item.label}</span>
                      </span>
                      {item.to === "/" && openTasks > 0 && (
                        <span className="pill">{openTasks}</span>
                      )}
                      {item.to === "/agents" && pendingApprovals > 0 && (
                        <span className="pill pill-warn">{pendingApprovals}</span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        <div className="os-sidebar-footer">
          <button
            className="btn"
            style={{ width: "100%", justifyContent: "space-between" }}
            onClick={() => setApprovalsOpen(true)}
          >
            <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <ShieldAlert
                size={14}
                color={pendingApprovals > 0 ? "var(--warning)" : "var(--text-muted)"}
              />
              Approvals
            </span>
            <span className={`pill ${pendingApprovals > 0 ? "pill-warn" : ""}`}>
              {pendingApprovals}
            </span>
          </button>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: 11.5,
              color: "var(--text-dim)",
              padding: "2px 4px",
            }}
          >
            <span>
              {mode === "local-api"
                ? "● API Live"
                : mode === "vercel-local"
                  ? "● Vercel Live"
                  : mode === "connecting"
                    ? "○ Connecting…"
                    : "◐ Offline Store"}
            </span>
            <span>v0.2.0</span>
          </div>
        </div>
      </aside>

      <div className="os-main-col">
        <header className="os-topbar">
          <div className="os-topbar-left">
            <button
              className="btn btn-sm mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={16} />
            </button>
            <span className="os-topbar-title">{currentNav.label}</span>
          </div>

          <div className="os-topbar-right">
            <button
              className="btn btn-sm"
              onClick={() => setPaletteOpen(true)}
              title="Command Palette (Ctrl/Cmd + K)"
            >
              <Search size={13} />
              <span>Command</span>
              <span
                className="mono"
                style={{
                  fontSize: 10.5,
                  color: "var(--text-dim)",
                  border: "1px solid var(--border)",
                  borderRadius: 4,
                  padding: "0 4px",
                }}
              >
                ⌘K
              </span>
            </button>

            <button
              className={`btn btn-sm ${pendingApprovals > 0 ? "pill-warn" : ""}`}
              onClick={() => setApprovalsOpen(true)}
            >
              <ShieldAlert size={13} />
              <span>Approvals ({pendingApprovals})</span>
            </button>

            {workspace.settings.lockEnabled && (
              <button
                className="btn btn-sm"
                onClick={lockNow}
                title="Lock Workspace"
              >
                <Lock size={13} />
              </button>
            )}
          </div>
        </header>

        <main className="os-content">
          <Routes>
            <Route
              path="/"
              element={
                <HomeModule onOpenApprovals={() => setApprovalsOpen(true)} />
              }
            />
            <Route
              path="/agents"
              element={
                <AgentsModule onOpenApprovals={() => setApprovalsOpen(true)} />
              }
            />
            <Route
              path="/prospects"
              element={
                <ProspectsModule
                  onOpenApprovals={() => setApprovalsOpen(true)}
                />
              }
            />
            <Route
              path="/content"
              element={
                <ContentModule onOpenApprovals={() => setApprovalsOpen(true)} />
              }
            />
            <Route path="/knowledge" element={<KnowledgeModule />} />
            <Route path="/connections" element={<ConnectionsModule />} />
            <Route
              path="/usage"
              element={
                <UsageModule onOpenApprovals={() => setApprovalsOpen(true)} />
              }
            />
            <Route path="/settings" element={<SettingsModule />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onOpenApprovals={() => setApprovalsOpen(true)}
      />

      <ApprovalDrawer
        open={approvalsOpen}
        onClose={() => setApprovalsOpen(false)}
      />

      <div className="toast-stack">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background:
                  t.tone === "err"
                    ? "var(--danger)"
                    : t.tone === "warn"
                      ? "var(--warning)"
                      : "var(--success)",
              }}
            />
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <WorkspaceProvider>
        <Shell />
      </WorkspaceProvider>
    </BrowserRouter>
  );
}
