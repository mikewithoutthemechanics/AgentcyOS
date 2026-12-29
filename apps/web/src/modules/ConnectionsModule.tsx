import { useMemo, useState } from "react";
import { CheckCircle2, KeyRound, RefreshCw, Trash2 } from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { formatRelativeTime } from "../lib/format";
import { Connection } from "../types";

export function ConnectionsModule() {
  const { workspace, mode, updateConnection, testConnection, notify } =
    useWorkspace();
  const [catFilter, setCatFilter] = useState("all");
  const [keyDrafts, setKeyDrafts] = useState<Record<string, string>>({});
  const [endpointDrafts, setEndpointDrafts] = useState<Record<string, string>>(
    {}
  );
  const [modelDrafts, setModelDrafts] = useState<Record<string, string>>({});
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testingAll, setTestingAll] = useState(false);

  const visible = useMemo(() => {
    if (catFilter === "all") return workspace.connections;
    return workspace.connections.filter((c) => c.category === catFilter);
  }, [workspace.connections, catFilter]);

  async function handleSave(c: Connection) {
    await updateConnection(c.id, {
      endpoint: endpointDrafts[c.id] ?? c.endpoint,
      model: modelDrafts[c.id] ?? c.model,
      apiKey: keyDrafts[c.id] || undefined,
    });
    setKeyDrafts((prev) => ({ ...prev, [c.id]: "" }));
  }

  async function handleTest(id: string) {
    setTestingId(id);
    await testConnection(id);
    setTestingId(null);
  }

  async function handleTestAll() {
    setTestingAll(true);
    for (const c of visible) {
      await testConnection(c.id);
    }
    setTestingAll(false);
    notify(`Tested ${visible.length} connections`);
  }

  const statusTone = (status: Connection["status"]) => {
    if (status === "connected") return "pill-ok";
    if (status === "configured") return "pill-gold";
    if (status === "error") return "pill-err";
    return "";
  };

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
          <h1
            style={{
              fontSize: 22,
              fontWeight: 600,
              letterSpacing: "-0.025em",
            }}
          >
            Connections
          </h1>
          <p style={{ fontSize: 12.5, color: "var(--g-muted)" }}>
            Model API providers, local LLM endpoints & runtime infrastructure
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span className="pill">
            {mode === "local-api"
              ? "Local API (.agentcyos)"
              : "Browser Local Store"}
          </span>
          <button
            className="btn btn-primary btn-sm"
            disabled={testingAll}
            onClick={handleTestAll}
          >
            <RefreshCw size={12} />{" "}
            {testingAll ? "Testing All..." : "Test All"}
          </button>
        </div>
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {[
          ["all", "All"],
          ["llm", "Model Providers"],
          ["database", "Databases"],
          ["cache", "Cache"],
        ].map(([id, label]) => (
          <button
            key={id}
            className={`btn btn-sm ${catFilter === id ? "btn-accent" : ""}`}
            onClick={() => setCatFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid-2">
        {visible.map((con) => {
          const isKeyProvider =
            con.provider === "anthropic" ||
            con.provider === "openai" ||
            con.provider === "groq";

          return (
            <div
              key={con.id}
              className="card"
              style={{ display: "flex", flexDirection: "column", gap: 11 }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>
                    {con.name}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--g-dim)" }}>
                    {con.category.toUpperCase()} · {con.provider}
                  </div>
                </div>
                <span className={`pill ${statusTone(con.status)}`}>
                  {con.status.replace("_", " ")}
                </span>
              </div>

              <div
                className="well"
                style={{ fontSize: 12.5, color: "var(--g-muted)" }}
              >
                {con.lastMessage || "Ready to configure"}
                {con.lastCheckedAt && (
                  <span style={{ color: "var(--g-dim)" }}>
                    {" "}
                    · checked {formatRelativeTime(con.lastCheckedAt)}
                  </span>
                )}
              </div>

              <div className="grid-2">
                <div>
                  <label className="label">Endpoint</label>
                  <input
                    className="input mono"
                    style={{ fontSize: 12 }}
                    value={endpointDrafts[con.id] ?? con.endpoint}
                    onChange={(e) =>
                      setEndpointDrafts((p) => ({
                        ...p,
                        [con.id]: e.target.value,
                      }))
                    }
                  />
                </div>
                <div>
                  <label className="label">Default Model / Target</label>
                  <input
                    className="input mono"
                    style={{ fontSize: 12 }}
                    value={modelDrafts[con.id] ?? con.model}
                    onChange={(e) =>
                      setModelDrafts((p) => ({
                        ...p,
                        [con.id]: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              {isKeyProvider && (
                <div>
                  <label className="label">
                    API Key{" "}
                    {con.hasKey && (
                      <span style={{ color: "var(--g-ok)" }}>
                        (Saved: {con.apiKeyMasked})
                      </span>
                    )}
                  </label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      type="password"
                      className="input mono"
                      style={{ fontSize: 12 }}
                      value={keyDrafts[con.id] ?? ""}
                      onChange={(e) =>
                        setKeyDrafts((p) => ({
                          ...p,
                          [con.id]: e.target.value,
                        }))
                      }
                      placeholder={
                        con.hasKey
                          ? "Enter new key to replace…"
                          : "Paste API key…"
                      }
                    />
                    {con.hasKey && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        title="Clear saved key"
                        onClick={() =>
                          updateConnection(con.id, { clearKey: true })
                        }
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div style={{ display: "flex", gap: 8, marginTop: "auto" }}>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => handleSave(con)}
                >
                  {isKeyProvider ? (
                    <KeyRound size={13} />
                  ) : (
                    <CheckCircle2 size={13} />
                  )}
                  Save
                </button>
                <button
                  className="btn btn-sm"
                  disabled={testingId === con.id}
                  onClick={() => handleTest(con.id)}
                >
                  <RefreshCw size={13} />
                  {testingId === con.id ? "Testing…" : "Test Connection"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
