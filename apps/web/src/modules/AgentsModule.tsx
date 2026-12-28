import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Bot,
  Eraser,
  Plus,
  Send,
  Settings2,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { formatRelativeTime } from "../lib/format";
import { AutonomyMode, Department } from "../types";

export function AgentsModule({
  onOpenApprovals,
}: {
  onOpenApprovals: () => void;
}) {
  const {
    workspace,
    chatAgent,
    createAgent,
    updateAgent,
    clearAgentMessages,
  } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get("agent") || workspace.agents[0]?.id || "";
  const activeAgent =
    workspace.agents.find((a) => a.id === selectedId) || workspace.agents[0];

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [showNewModal, setShowNewModal] = useState(false);
  const [showConfig, setShowConfig] = useState(false);

  // New agent form
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("");
  const [newDept, setNewDept] = useState<Department>("ops");
  const [newModel, setNewModel] = useState("claude-sonnet-4-5");
  const [newAutonomy, setNewAutonomy] = useState<AutonomyMode>("approval");
  const [newPrompt, setNewPrompt] = useState("");

  // Edit current agent config
  const [editAutonomy, setEditAutonomy] = useState<AutonomyMode>("approval");
  const [editModel, setEditModel] = useState("");
  const [editPrompt, setEditPrompt] = useState("");

  useEffect(() => {
    if (activeAgent) {
      setEditAutonomy(activeAgent.autonomy);
      setEditModel(activeAgent.model);
      setEditPrompt(activeAgent.systemPrompt);
    }
  }, [activeAgent?.id]);

  const hasLiveLlm = workspace.connections.some(
    (c) => c.category === "llm" && (c.hasKey || c.status === "connected")
  );

  async function handleSend(e?: React.FormEvent, overridePrompt?: string) {
    if (e) e.preventDefault();
    const text = (overridePrompt ?? input).trim();
    if (!text || !activeAgent || sending) return;
    setSending(true);
    if (!overridePrompt) setInput("");
    await chatAgent(activeAgent.id, text);
    setSending(false);
  }

  async function handleCreateAgent(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = await createAgent({
      name: newName.trim(),
      role: newRole.trim() || "Specialist",
      department: newDept,
      model: newModel,
      autonomy: newAutonomy,
      systemPrompt:
        newPrompt.trim() ||
        `You are ${newName.trim()}, ${newRole.trim() || "Specialist"} for Agentcy.`,
    });
    setShowNewModal(false);
    setNewName("");
    setNewRole("");
    setNewPrompt("");
    if (created) setSearchParams({ agent: created.id });
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!activeAgent) return;
    await updateAgent(activeAgent.id, {
      autonomy: editAutonomy,
      model: editModel,
      systemPrompt: editPrompt,
    });
    setShowConfig(false);
  }

  const starterChips = [
    "Give me today's priority brief",
    "Draft a follow-up email for KZN Compliance",
    "Write a LinkedIn post about approval-gated AI",
    "Check cash and outstanding invoices",
  ];

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "260px minmax(0, 1fr)",
        gap: 16,
        height: "calc(100vh - 104px)",
        minHeight: 500,
      }}
    >
      {/* Agent Roster */}
      <div
        className="card"
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 10,
          overflowY: "auto",
        }}
      >
        <div className="card-header" style={{ marginBottom: 4 }}>
          <span className="card-title">Agents ({workspace.agents.length})</span>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => setShowNewModal(true)}
          >
            <Plus size={13} /> New
          </button>
        </div>

        {workspace.agents.map((ag) => {
          const isSelected = ag.id === activeAgent?.id;
          return (
            <button
              key={ag.id}
              onClick={() => setSearchParams({ agent: ag.id })}
              style={{
                width: "100%",
                textAlign: "left",
                padding: "10px 11px",
                borderRadius: 8,
                border: `1px solid ${
                  isSelected ? "rgba(212,180,131,0.4)" : "var(--border)"
                }`,
                background: isSelected
                  ? "var(--accent-soft)"
                  : "var(--bg-elevated)",
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <span style={{ fontWeight: 600, fontSize: 13.5 }}>
                  <span style={{ color: "var(--accent)", marginRight: 6 }}>
                    {ag.avatar}
                  </span>
                  {ag.name}
                </span>
                <span
                  className={`pill ${
                    ag.status === "waiting_approval" ? "pill-warn" : "pill-ok"
                  }`}
                >
                  {ag.status === "waiting_approval" ? "Approval" : "Ready"}
                </span>
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {ag.role} · {ag.department}
              </div>
            </button>
          );
        })}

        <div
          style={{
            marginTop: "auto",
            padding: 10,
            borderRadius: 8,
            background: "var(--bg-elevated)",
            border: "1px solid var(--border)",
            fontSize: 11.5,
            color: "var(--text-muted)",
          }}
        >
          <div style={{ fontWeight: 600, color: "var(--text)", marginBottom: 3 }}>
            Engine Mode
          </div>
          {hasLiveLlm ? (
            <span style={{ color: "var(--success)" }}>
              Live LLM connected via Connections
            </span>
          ) : (
            <span>
              Local Workspace Engine (add an LLM API key in Connections for external models)
            </span>
          )}
        </div>
      </div>

      {/* Chat Pane */}
      {activeAgent ? (
        <div
          className="card"
          style={{
            display: "flex",
            flexDirection: "column",
            padding: 0,
            overflow: "hidden",
          }}
        >
          {/* Agent Header */}
          <div
            style={{
              padding: "14px 18px",
              borderBottom: "1px solid var(--border)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div className="os-logo" style={{ width: 34, height: 34, fontSize: 17 }}>
                {activeAgent.avatar || <Bot size={16} />}
              </div>
              <div>
                <div style={{ fontWeight: 650, fontSize: 15 }}>
                  {activeAgent.name}{" "}
                  <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>
                    — {activeAgent.role}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-dim)" }}>
                  Model: {activeAgent.model} · Autonomy:{" "}
                  {activeAgent.autonomy === "approval"
                    ? "Human Approval Required"
                    : activeAgent.autonomy}
                </div>
              </div>
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <button
                className="btn btn-sm"
                onClick={() => setShowConfig((v) => !v)}
              >
                <Settings2 size={14} /> Configure
              </button>
              <button
                className="btn btn-sm"
                onClick={() => clearAgentMessages(activeAgent.id)}
              >
                <Eraser size={14} /> Clear
              </button>
            </div>
          </div>

          {showConfig && (
            <form
              onSubmit={handleSaveConfig}
              style={{
                padding: 16,
                borderBottom: "1px solid var(--border)",
                background: "var(--bg-elevated)",
                display: "grid",
                gap: 10,
              }}
            >
              <div className="grid-2">
                <div>
                  <label className="label">Preferred Model</label>
                  <select
                    className="select"
                    value={editModel}
                    onChange={(e) => setEditModel(e.target.value)}
                  >
                    <option value="claude-sonnet-4-5">claude-sonnet-4-5 (Anthropic)</option>
                    <option value="gpt-4o">gpt-4o (OpenAI)</option>
                    <option value="llama-3.3-70b-versatile">llama-3.3-70b-versatile (Groq)</option>
                    <option value="llama3.2">llama3.2 (Ollama Local)</option>
                  </select>
                </div>
                <div>
                  <label className="label">Autonomy Gate</label>
                  <select
                    className="select"
                    value={editAutonomy}
                    onChange={(e) => setEditAutonomy(e.target.value as AutonomyMode)}
                  >
                    <option value="approval">Ask Approval (Recommended)</option>
                    <option value="draft">Draft Only</option>
                    <option value="auto">Auto (Internal actions)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label">System Instructions</label>
                <textarea
                  className="textarea"
                  rows={2}
                  value={editPrompt}
                  onChange={(e) => setEditPrompt(e.target.value)}
                />
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="submit" className="btn btn-primary btn-sm">
                  Save Config
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setShowConfig(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Messages */}
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: 18,
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            {activeAgent.messages.length === 0 ? (
              <div style={{ margin: "auto", textAlign: "center", maxWidth: 420 }}>
                <Sparkles size={24} color="var(--accent)" style={{ marginBottom: 8 }} />
                <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>
                  Start a conversation with {activeAgent.name}
                </h3>
                <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 14 }}>
                  {activeAgent.name} reads your live Prospects, Tasks, Cash, and Knowledge Brain to draft work for your approval.
                </p>
              </div>
            ) : (
              activeAgent.messages.map((m) => (
                <div
                  key={m.id}
                  style={{
                    alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                    maxWidth: "82%",
                    background:
                      m.role === "user"
                        ? "var(--accent-soft)"
                        : "var(--bg-elevated)",
                    border: `1px solid ${
                      m.role === "user"
                        ? "rgba(212,180,131,0.3)"
                        : "var(--border)"
                    }`,
                    borderRadius: 10,
                    padding: "10px 14px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 12,
                      fontSize: 11,
                      color: "var(--text-dim)",
                      marginBottom: 4,
                    }}
                  >
                    <span>
                      {m.role === "user"
                        ? workspace.settings.operatorName
                        : activeAgent.name}
                    </span>
                    <span>{formatRelativeTime(m.createdAt)}</span>
                  </div>
                  <div style={{ whiteSpace: "pre-wrap", fontSize: 13.5 }}>
                    {m.content}
                  </div>
                  {m.citations && m.citations.length > 0 && (
                    <div
                      style={{
                        display: "flex",
                        gap: 6,
                        flexWrap: "wrap",
                        marginTop: 8,
                      }}
                    >
                      {m.citations.map((c) => (
                        <span key={c} className="pill">
                          Brain: {c}
                        </span>
                      ))}
                    </div>
                  )}
                  {m.approvalId && (
                    <div style={{ marginTop: 8 }}>
                      <button
                        className="btn btn-sm pill-warn"
                        onClick={onOpenApprovals}
                      >
                        <ShieldAlert size={13} /> Open Approval Queue
                      </button>
                    </div>
                  )}
                  {m.tokensUsed ? (
                    <div
                      style={{
                        fontSize: 11,
                        color: "var(--text-dim)",
                        marginTop: 6,
                      }}
                    >
                      {m.tokensUsed} tokens
                      {m.costUsd ? ` · $${m.costUsd.toFixed(4)}` : " · local"}
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </div>

          {/* Starter Prompts + Input */}
          <div
            style={{
              padding: "10px 16px 14px",
              borderTop: "1px solid var(--border)",
              background: "var(--bg-elevated)",
            }}
          >
            <div
              style={{
                display: "flex",
                gap: 6,
                flexWrap: "wrap",
                marginBottom: 10,
              }}
            >
              {starterChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className="btn btn-sm"
                  style={{ fontSize: 11.5 }}
                  onClick={() => handleSend(undefined, chip)}
                  disabled={sending}
                >
                  {chip}
                </button>
              ))}
            </div>
            <form onSubmit={(e) => handleSend(e)} style={{ display: "flex", gap: 8 }}>
              <input
                className="input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Message ${activeAgent.name}…`}
                disabled={sending}
              />
              <button
                type="submit"
                className="btn btn-primary"
                disabled={sending || !input.trim()}
              >
                <Send size={14} />
                {sending ? "Thinking…" : "Send"}
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {/* New Agent Modal */}
      {showNewModal && (
        <div className="modal-backdrop" onClick={() => setShowNewModal(false)}>
          <form
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateAgent}
            style={{ display: "grid", gap: 12 }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600 }}>Create Department Agent</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowNewModal(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="grid-2">
              <div>
                <label className="label">Agent Name</label>
                <input
                  required
                  className="input"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Sentinel"
                />
              </div>
              <div>
                <label className="label">Role</label>
                <input
                  className="input"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  placeholder="e.g. Compliance Reviewer"
                />
              </div>
            </div>
            <div className="grid-3">
              <div>
                <label className="label">Department</label>
                <select
                  className="select"
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value as Department)}
                >
                  <option value="ops">Ops</option>
                  <option value="prospects">Prospects</option>
                  <option value="content">Content</option>
                  <option value="knowledge">Knowledge</option>
                  <option value="cash">Cash</option>
                </select>
              </div>
              <div>
                <label className="label">Model</label>
                <select
                  className="select"
                  value={newModel}
                  onChange={(e) => setNewModel(e.target.value)}
                >
                  <option value="claude-sonnet-4-5">claude-sonnet-4-5</option>
                  <option value="gpt-4o">gpt-4o</option>
                  <option value="llama-3.3-70b-versatile">llama-3.3-70b-versatile</option>
                  <option value="llama3.2">llama3.2 (Local)</option>
                </select>
              </div>
              <div>
                <label className="label">Autonomy</label>
                <select
                  className="select"
                  value={newAutonomy}
                  onChange={(e) => setNewAutonomy(e.target.value as AutonomyMode)}
                >
                  <option value="approval">Ask Approval</option>
                  <option value="draft">Draft Only</option>
                  <option value="auto">Auto</option>
                </select>
              </div>
            </div>
            <div>
              <label className="label">System Instructions</label>
              <textarea
                className="textarea"
                rows={3}
                value={newPrompt}
                onChange={(e) => setNewPrompt(e.target.value)}
                placeholder="Describe responsibilities, tone, and constraints…"
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setShowNewModal(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Create Agent
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
