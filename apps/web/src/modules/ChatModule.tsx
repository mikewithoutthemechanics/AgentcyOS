import { useEffect, useRef, useState } from "react";
import { ArrowUp, Hash, Plus, ShieldAlert, Sparkles } from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { formatRelativeTime, uid } from "../lib/format";
import { AgentAvatar } from "../components/AgentAvatar";

interface TeamMessage {
  id: string;
  channelId: string;
  authorId: string;
  authorName: string;
  department?: string;
  text: string;
  createdAt: string;
  approvalId?: string;
}

const CHANNELS = [
  { id: "general", name: "general", topic: "Workspace headquarters & Atlas sync" },
  {
    id: "sales-radar",
    name: "sales-radar",
    topic: "Scout pipeline & outreach approvals",
  },
  {
    id: "content-lab",
    name: "content-lab",
    topic: "Quill breakouts, briefs & drafts",
  },
  {
    id: "ops-approvals",
    name: "ops-approvals",
    topic: "Governance, SLA & cash burn",
  },
];

const INITIAL_MESSAGES: TeamMessage[] = [
  {
    id: "tm_1",
    channelId: "general",
    authorId: "agt_atlas",
    authorName: "Atlas",
    department: "ops",
    text: "Morning team. All agents are synced with the Knowledge Brain. Mention @scout, @quill, @forge, or @ledger anytime — or type /dispatch <task> to queue work.",
    createdAt: new Date(Date.now() - 3600_000 * 3).toISOString(),
  },
  {
    id: "tm_2",
    channelId: "general",
    authorId: "agt_scout",
    authorName: "Scout",
    department: "prospects",
    text: "Kestrel Capital & Bluefin Advisory replied positively to the R42,000 Compliance Sprint benchmark. Follow-up drafts are ready for sign-off.",
    createdAt: new Date(Date.now() - 3600_000 * 2).toISOString(),
  },
  {
    id: "tm_3",
    channelId: "content-lab",
    authorId: "agt_quill",
    authorName: "Quill",
    department: "content",
    text: "Content Lab detected a 13-day breakout window on Claude Code skills + Gemini 4 compliance triage. Ready to turn top angles into LinkedIn drafts.",
    createdAt: new Date(Date.now() - 3600_000).toISOString(),
  },
];

export function ChatModule({
  onOpenApprovals,
}: {
  onOpenApprovals: () => void;
}) {
  const { workspace, chatAgent, createTask, notify } = useWorkspace();
  const [channelId, setChannelId] = useState("general");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  const pendingReplyRef = useRef<{
    agentId: string;
    channelId: string;
    prevCount: number;
  } | null>(null);

  const [messages, setMessages] = useState<TeamMessage[]>(() => {
    try {
      const raw = localStorage.getItem("agentcyos_team_chat_v1");
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return INITIAL_MESSAGES;
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        "agentcyos_team_chat_v1",
        JSON.stringify(messages)
      );
    } catch {
      // ignore
    }
  }, [messages]);

  // Mirror newly generated agent assistant messages back into the channel
  useEffect(() => {
    const pending = pendingReplyRef.current;
    if (!pending) return;
    const ag = workspace.agents.find((a) => a.id === pending.agentId);
    if (!ag) return;
    if (ag.messages.length > pending.prevCount) {
      const latestAssistant = [...ag.messages]
        .reverse()
        .find((m) => m.role === "assistant");
      if (latestAssistant) {
        pendingReplyRef.current = null;
        setMessages((prev) => [
          ...prev,
          {
            id: uid("tm"),
            channelId: pending.channelId,
            authorId: ag.id,
            authorName: ag.name,
            department: ag.department,
            text: latestAssistant.content,
            createdAt: latestAssistant.createdAt,
            approvalId: latestAssistant.approvalId,
          },
        ]);
      }
    }
  }, [workspace.agents]);

  const activeChannel =
    CHANNELS.find((c) => c.id === channelId) || CHANNELS[0];
  const channelMsgs = messages.filter((m) => m.channelId === channelId);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setInput("");

    const userMsg: TeamMessage = {
      id: uid("tm"),
      channelId,
      authorId: "operator",
      authorName: workspace.settings.operatorName || "Operator",
      text,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);

    if (text.toLowerCase().startsWith("/dispatch ")) {
      const title = text.slice(10).trim();
      if (title) {
        await createTask({
          title,
          department: "ops",
          status: "todo",
          priority: "high",
        });
        setMessages((prev) => [
          ...prev,
          {
            id: uid("tm"),
            channelId,
            authorId: "agt_atlas",
            authorName: "Atlas",
            department: "ops",
            text: `Dispatched task "${title}" to the execution queue and logged to Activity.`,
            createdAt: new Date().toISOString(),
          },
        ]);
        return;
      }
    }

    setSending(true);
    const mention = text.match(/@([a-zA-Z]+)/);
    let targetAgent = mention
      ? workspace.agents.find(
          (a) => a.name.toLowerCase() === mention[1].toLowerCase()
        )
      : undefined;

    if (!targetAgent) {
      if (channelId === "sales-radar") {
        targetAgent = workspace.agents.find(
          (a) => a.department === "prospects"
        );
      } else if (channelId === "content-lab") {
        targetAgent = workspace.agents.find((a) => a.department === "content");
      } else if (channelId === "ops-approvals") {
        targetAgent = workspace.agents.find((a) => a.department === "cash");
      }
    }
    targetAgent = targetAgent || workspace.agents[0];

    if (targetAgent) {
      pendingReplyRef.current = {
        agentId: targetAgent.id,
        channelId,
        prevCount: targetAgent.messages.length,
      };
      await chatAgent(targetAgent.id, text);
    }
    setSending(false);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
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
            Team Chat
          </h1>
          <p style={{ fontSize: 12.5, color: "var(--g-muted)" }}>
            Multi-agent channels with @mentions and /dispatch task routing
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            className="btn btn-sm"
            onClick={() => {
              setInput(
                "@quill draft a LinkedIn breakdown on our Compliance Sprint"
              );
              notify("Pre-filled @quill mention");
            }}
          >
            <Sparkles size={13} /> Prompt @quill
          </button>
          <button
            className="btn btn-sm"
            onClick={() =>
              setInput("/dispatch Prepare weekly client KPI pack")
            }
          >
            <Plus size={13} /> /dispatch template
          </button>
        </div>
      </div>

      <div className="split-pane">
        <div
          className="card"
          style={{ display: "flex", flexDirection: "column", gap: 14 }}
        >
          <div>
            <div className="label" style={{ marginBottom: 6 }}>
              Channels
            </div>
            <div style={{ display: "grid", gap: 4 }}>
              {CHANNELS.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setChannelId(ch.id)}
                  className={`nav-link ${channelId === ch.id ? "active" : ""}`}
                >
                  <Hash size={14} />
                  <span>{ch.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="label" style={{ marginBottom: 6 }}>
              Mention Agents
            </div>
            <div style={{ display: "grid", gap: 6 }}>
              {workspace.agents.map((ag) => (
                <button
                  key={ag.id}
                  type="button"
                  className="item-card"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "8px 10px",
                    textAlign: "left",
                  }}
                  onClick={() =>
                    setInput((cur) =>
                      cur
                        ? `${cur} @${ag.name.toLowerCase()} `
                        : `@${ag.name.toLowerCase()} `
                    )
                  }
                >
                  <AgentAvatar
                    id={ag.id}
                    department={ag.department}
                    size={26}
                  />
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                      {ag.name}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--g-dim)" }}>
                      {ag.role}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div
          className="card"
          style={{
            display: "flex",
            flexDirection: "column",
            minHeight: 500,
            padding: 0,
          }}
        >
          <div
            style={{
              padding: "14px 18px",
              borderBottom: "1px solid var(--g-line)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>
                #{activeChannel.name}
              </div>
              <div style={{ fontSize: 12, color: "var(--g-dim)" }}>
                {activeChannel.topic}
              </div>
            </div>
            <span className="pill pill-ok">
              {workspace.agents.length} online
            </span>
          </div>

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
            {channelMsgs.map((m) => {
              const isUser = m.authorId === "operator";
              return (
                <div
                  key={m.id}
                  style={{
                    display: "flex",
                    gap: 10,
                    alignItems: "flex-start",
                  }}
                >
                  {isUser ? (
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: "50%",
                        background: "var(--g-accent-soft)",
                        color: "var(--g-accent)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 12,
                        fontWeight: 600,
                        flexShrink: 0,
                      }}
                    >
                      {m.authorName.slice(0, 2).toUpperCase()}
                    </div>
                  ) : (
                    <AgentAvatar
                      id={m.authorId}
                      department={m.department}
                      size={32}
                    />
                  )}
                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "baseline",
                        gap: 8,
                        marginBottom: 3,
                      }}
                    >
                      <span style={{ fontWeight: 600, fontSize: 13 }}>
                        {m.authorName}
                      </span>
                      <span style={{ fontSize: 11, color: "var(--g-dim)" }}>
                        {formatRelativeTime(m.createdAt)}
                      </span>
                    </div>
                    <div
                      className="well"
                      style={{
                        fontSize: 13,
                        lineHeight: 1.5,
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {m.text}
                      {m.approvalId && (
                        <div style={{ marginTop: 8 }}>
                          <button
                            type="button"
                            className="btn btn-accent btn-sm"
                            onClick={onOpenApprovals}
                          >
                            <ShieldAlert size={13} /> Review in Approvals
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleSend}
            style={{
              padding: 14,
              borderTop: "1px solid var(--g-line)",
              display: "flex",
              gap: 8,
            }}
          >
            <input
              className="input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Message #${activeChannel.name} (use @atlas, @scout, @quill, @forge or /dispatch)...`}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={sending || !input.trim()}
            >
              <ArrowUp size={15} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
