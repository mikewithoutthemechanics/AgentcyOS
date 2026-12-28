import { useEffect, useState } from "react";
import {
  Bell,
  Bot,
  Briefcase,
  ChevronRight,
  Globe,
  LayoutGrid,
  Lock,
  Menu,
  MessageSquare,
  Orbit,
  PanelLeft,
  Search,
  Settings,
  ShieldAlert,
  Terminal,
  X,
} from "lucide-react";
import {
  BrowserRouter,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { WorkspaceProvider, useWorkspace } from "./lib/WorkspaceContext";
import { CommandPalette } from "./components/CommandPalette";
import { ApprovalDrawer } from "./components/ApprovalModal";
import { LockScreen } from "./components/LockScreen";
import { ALL_APPS, AppsDrawer } from "./components/AppsDrawer";
import { ThemePicker, useFounderTheme } from "./components/ThemePicker";
import { HomeModule } from "./modules/HomeModule";
import { AgentsModule } from "./modules/AgentsModule";
import { ProspectsModule } from "./modules/ProspectsModule";
import { ContentModule } from "./modules/ContentModule";
import { KnowledgeModule } from "./modules/KnowledgeModule";
import { ConnectionsModule } from "./modules/ConnectionsModule";
import { UsageModule } from "./modules/UsageModule";
import { SettingsModule } from "./modules/SettingsModule";
import { ChatModule } from "./modules/ChatModule";
import { TerminalsModule } from "./modules/TerminalsModule";
import {
  ComputeModule,
  SkillsModule,
  StudioModule,
} from "./modules/AppsExtensionsModules";

const CORE_RAIL = [
  { to: "/", label: "Work", icon: Briefcase },
  { to: "/terminals", label: "Terminals", icon: Terminal },
  { to: "/knowledge", label: "Brain", icon: Orbit },
  { to: "/agents", label: "Agents", icon: Bot },
];

const DEFAULT_PINS = ["/content", "/prospects", "/chat", "/usage"];

function Shell() {
  const { workspace, mode, locked, toasts, lockNow } = useWorkspace();
  const { ground, setGround, accent, setAccent } = useFounderTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [approvalsOpen, setApprovalsOpen] = useState(false);
  const [appsOpen, setAppsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const [pinnedPaths, setPinnedPaths] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("agentcyos_pinned_apps_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_PINS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        "agentcyos_pinned_apps_v1",
        JSON.stringify(pinnedPaths)
      );
    } catch {
      // ignore
    }
  }, [pinnedPaths]);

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

  const currentApp =
    ALL_APPS.find((a) =>
      a.path === "/"
        ? location.pathname === "/"
        : location.pathname.startsWith(a.path)
    ) ||
    (location.pathname.startsWith("/brain")
      ? ALL_APPS.find((a) => a.path === "/knowledge")
      : location.pathname.startsWith("/funnel")
        ? ALL_APPS.find((a) => a.path === "/prospects")
        : location.pathname.startsWith("/settings")
          ? { path: "/settings", label: "Settings" }
          : ALL_APPS[0]);

  function togglePin(path: string) {
    setPinnedPaths((prev) =>
      prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]
    );
  }

  const pinnedItems = ALL_APPS.filter(
    (a) =>
      pinnedPaths.includes(a.path) &&
      !CORE_RAIL.some((core) => core.to === a.path)
  );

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

      {/* Minimalist FounderOS 2.2 Left Rail */}
      <aside
        className={`os-sidebar ${mobileOpen ? "open" : ""} ${
          collapsed ? "collapsed" : ""
        }`}
      >
        <div>
          <div className="os-sidebar-brand">
            <div className="os-brand-left">
              <div className="os-logo">
                <Globe size={18} strokeWidth={1.6} />
              </div>
              <span className="os-brand-name brand-word">AgentcyOS</span>
            </div>
            <button
              className="btn btn-ghost btn-sm mobile-menu-btn"
              onClick={() => setMobileOpen(false)}
            >
              <X size={16} />
            </button>
          </div>

          <nav className="os-nav">
            {CORE_RAIL.map((item) => {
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
                    <span className="rail-label">{item.label}</span>
                  </span>
                  {item.to === "/agents" && pendingApprovals > 0 && (
                    <span className="pill pill-warn rail-label">
                      {pendingApprovals}
                    </span>
                  )}
                </NavLink>
              );
            })}

            {/* Apps Launcher Row */}
            <button
              type="button"
              onClick={() => setAppsOpen((o) => !o)}
              className={`os-nav-item ${appsOpen ? "active" : ""}`}
            >
              <span className="os-nav-left">
                <LayoutGrid size={15} />
                <span className="rail-label">Apps</span>
              </span>
              <ChevronRight size={13} className="rail-chevron" />
            </button>

            {/* User-pinned App Shortcuts */}
            {pinnedItems.length > 0 && (
              <div style={{ marginTop: 8 }}>
                <div className="os-nav-section rail-label">Pinned</div>
                {pinnedItems.map((app) => {
                  const Icon = app.icon;
                  return (
                    <NavLink
                      key={app.path}
                      to={app.path}
                      className={({ isActive }) =>
                        `os-nav-item ${isActive ? "active" : ""}`
                      }
                    >
                      <span className="os-nav-left">
                        <Icon size={15} />
                        <span className="rail-label">{app.label}</span>
                      </span>
                    </NavLink>
                  );
                })}
              </div>
            )}
          </nav>
        </div>

        <div className="os-sidebar-footer">
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              `os-nav-item ${isActive ? "active" : ""}`
            }
          >
            <span className="os-nav-left">
              <Settings size={15} />
              <span className="rail-label">Settings</span>
            </span>
          </NavLink>

          <div className="os-account-row">
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <div
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: "50%",
                  background: "var(--g-accent-soft)",
                  color: "var(--g-accent)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 11,
                  fontWeight: 600,
                  flexShrink: 0,
                }}
              >
                {(workspace.settings.operatorName || "OP")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div className="account-meta">
                <div style={{ fontSize: 12.5, fontWeight: 550 }}>
                  {workspace.settings.operatorName}
                </div>
                <div style={{ fontSize: 11, color: "var(--g-dim)" }}>
                  {mode === "local-api"
                    ? "API Live"
                    : mode === "vercel-local"
                      ? "Cloud Live"
                      : "Local Store"}
                </div>
              </div>
            </div>
            {workspace.settings.lockEnabled && (
              <button
                type="button"
                className="btn btn-ghost btn-sm rail-label"
                onClick={lockNow}
                title="Lock Workspace"
              >
                <Lock size={13} />
              </button>
            )}
          </div>
        </div>
      </aside>

      <div className="os-main-col">
        {/* Clean FounderOS Top Bar */}
        <header className="os-topbar">
          <div className="os-topbar-left">
            <button
              className="btn btn-ghost btn-sm mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={16} />
            </button>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setCollapsed((c) => !c)}
              title="Toggle Sidebar"
            >
              <PanelLeft size={15} />
            </button>

            <button
              type="button"
              onClick={() => navigate("/")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "4px 10px",
                borderRadius: 999,
                background: "rgba(255, 255, 255, 0.04)",
                border: "1px solid var(--g-line)",
                fontSize: 12.5,
                color: "var(--g-muted)",
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  background: "var(--g-ok)",
                }}
              />
              <span style={{ color: "var(--g-ink)", fontWeight: 500 }}>
                {workspace.settings.workspaceName}
              </span>
            </button>

            <ChevronRight size={13} color="var(--g-dim)" />
            <span style={{ fontSize: 13, fontWeight: 500 }}>
              {currentApp?.label || "Work"}
            </span>
          </div>

          <div className="os-topbar-right">
            <button
              className="btn btn-sm"
              onClick={() => setPaletteOpen(true)}
              title="Command Palette (Ctrl/Cmd + K)"
            >
              <Search size={13} />
              <span>Search</span>
              <span
                className="mono"
                style={{
                  fontSize: 10.5,
                  color: "var(--g-dim)",
                  border: "1px solid var(--g-line)",
                  borderRadius: 5,
                  padding: "0 5px",
                }}
              >
                ⌘K
              </span>
            </button>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => navigate("/chat")}
              title="Team Chat"
            >
              <MessageSquare size={15} />
            </button>

            <button
              type="button"
              className={`btn btn-sm ${
                pendingApprovals > 0 ? "pill-warn" : "btn-ghost"
              }`}
              onClick={() => setApprovalsOpen(true)}
              title="Approval Queue"
            >
              <ShieldAlert size={14} />
              {pendingApprovals > 0 && <span>{pendingApprovals}</span>}
            </button>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setApprovalsOpen(true)}
              title="Notifications"
            >
              <Bell size={15} />
            </button>

            <ThemePicker
              ground={ground}
              setGround={setGround}
              accent={accent}
              setAccent={setAccent}
            />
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
              path="/chat"
              element={
                <ChatModule onOpenApprovals={() => setApprovalsOpen(true)} />
              }
            />
            <Route path="/terminals" element={<TerminalsModule />} />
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
              path="/funnel"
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
            <Route path="/brain" element={<KnowledgeModule />} />
            <Route path="/studio" element={<StudioModule />} />
            <Route path="/skills" element={<SkillsModule />} />
            <Route path="/compute" element={<ComputeModule />} />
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

      <AppsDrawer
        open={appsOpen}
        pinnedPaths={pinnedPaths}
        onTogglePin={togglePin}
        onSelectApp={(path) => navigate(path)}
        onClose={() => setAppsOpen(false)}
      />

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
                    ? "var(--g-err)"
                    : t.tone === "warn"
                      ? "var(--g-warn)"
                      : "var(--g-ok)",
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
