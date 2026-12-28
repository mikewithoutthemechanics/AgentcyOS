import { useEffect, useState } from "react";

// Default to a relative base so requests go through the Vite dev proxy
// (see vite.config.ts) — this works in the browser preview, on LAN, and
// locally. Set VITE_API_URL to override (e.g. a deployed API).
const API_URL = import.meta.env.VITE_API_URL || "";

interface Status {
  status: string;
  service: string;
  version: string;
  uptime: string;
  go: string;
  platform: string;
  time: string;
}

export default function App() {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function fetchStatus() {
      try {
        const res = await fetch(`${API_URL}/api/v1/status`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!cancelled) {
          setStatus(data);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to reach API");
          setStatus(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchStatus();
    const id = setInterval(fetchStatus, 5000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return (
    <div style={styles.shell}>
      <header style={styles.header}>
        <div style={styles.brand}>
          <span style={styles.logo}>◈</span>
          <span style={styles.title}>AgentcyOS</span>
        </div>
        <div style={styles.badge}>
          {loading ? "Connecting…" : error ? "API offline" : "Live"}
        </div>
      </header>

      <main style={styles.main}>
        <section style={styles.hero}>
          <h1 style={styles.h1}>Command Center</h1>
          <p style={styles.sub}>
            Single-operator AI business OS for Agentcy. Local-first. Windows-ready.
          </p>
        </section>

        <section style={styles.grid}>
          <Card title="API Status">
            {loading && <p style={styles.muted}>Checking…</p>}
            {error && (
              <div>
                <p style={{ color: "var(--danger)", marginBottom: 8 }}>{error}</p>
                <p style={styles.muted}>
                  Start the API with{" "}
                  <code style={styles.code}>go run .</code> in{" "}
                  <code style={styles.code}>services/api</code>
                </p>
              </div>
            )}
            {status && (
              <dl style={styles.dl}>
                <div>
                  <dt>Status</dt>
                  <dd style={{ color: "var(--success)" }}>{status.status}</dd>
                </div>
                <div>
                  <dt>Version</dt>
                  <dd>{status.version}</dd>
                </div>
                <div>
                  <dt>Uptime</dt>
                  <dd>{status.uptime}</dd>
                </div>
                <div>
                  <dt>Runtime</dt>
                  <dd>
                    {status.go} · {status.platform}
                  </dd>
                </div>
              </dl>
            )}
          </Card>

          <Card title="Next Modules">
            <ul style={styles.list}>
              <li>Home / Daily operating picture</li>
              <li>Agents & Chat</li>
              <li>Prospects / Funnel</li>
              <li>Brain / Knowledge</li>
              <li>Connections</li>
            </ul>
          </Card>

          <Card title="Stack">
            <ul style={styles.list}>
              <li>Tauri 2 (desktop shell)</li>
              <li>React 19 + Vite</li>
              <li>Go + Chi</li>
              <li>Postgres 16 + pgvector</li>
              <li>Redis</li>
            </ul>
          </Card>
        </section>
      </main>

      <footer style={styles.footer}>
        <span>AgentcyOS v0.1.0</span>
        <span style={styles.muted}>Phase 0 foundation</span>
      </footer>
    </div>
  );
}

function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div style={styles.card}>
      <h2 style={styles.cardTitle}>{title}</h2>
      {children}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  shell: {
    minHeight: "100%",
    display: "flex",
    flexDirection: "column",
    background:
      "radial-gradient(ellipse 80% 50% at 50% -20%, rgba(212,180,131,0.08), transparent)",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "16px 28px",
    borderBottom: "1px solid var(--border)",
    background: "rgba(12,11,10,0.85)",
    backdropFilter: "blur(12px)",
  },
  brand: {
    display: "flex",
    alignItems: "center",
    gap: 10,
  },
  logo: {
    color: "var(--accent)",
    fontSize: 22,
  },
  title: {
    fontWeight: 600,
    letterSpacing: "-0.02em",
    fontSize: 18,
  },
  badge: {
    fontSize: 12,
    padding: "4px 10px",
    borderRadius: 999,
    background: "var(--bg-card)",
    border: "1px solid var(--border)",
    color: "var(--text-muted)",
  },
  main: {
    flex: 1,
    padding: "40px 28px 60px",
    maxWidth: 960,
    margin: "0 auto",
    width: "100%",
  },
  hero: {
    marginBottom: 40,
  },
  h1: {
    fontSize: 32,
    fontWeight: 650,
    letterSpacing: "-0.03em",
    marginBottom: 8,
  },
  sub: {
    color: "var(--text-muted)",
    fontSize: 16,
    maxWidth: 520,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
    gap: 20,
  },
  card: {
    background: "var(--bg-card)",
    border: "1px solid var(--border)",
    borderRadius: 12,
    padding: 20,
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.06em",
    color: "var(--text-muted)",
    marginBottom: 14,
  },
  muted: {
    color: "var(--text-muted)",
    fontSize: 14,
  },
  code: {
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    fontSize: 13,
    background: "var(--bg-elevated)",
    padding: "2px 6px",
    borderRadius: 4,
  },
  dl: {
    display: "grid",
    gap: 10,
    fontSize: 14,
  },
  list: {
    listStyle: "none",
    fontSize: 14,
    display: "grid",
    gap: 8,
    color: "var(--text)",
  },
  footer: {
    display: "flex",
    justifyContent: "space-between",
    padding: "14px 28px",
    borderTop: "1px solid var(--border)",
    fontSize: 12,
    color: "var(--text-muted)",
  },
};
