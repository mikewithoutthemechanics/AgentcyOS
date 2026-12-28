import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Send, Sparkles, Trash2, X } from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { formatRelativeTime } from "../lib/format";
import { ContentChannel, ContentStage } from "../types";

const CONTENT_STAGES: ContentStage[] = [
  "idea",
  "drafting",
  "review",
  "scheduled",
  "published",
];

const CHANNELS: ContentChannel[] = [
  "LinkedIn",
  "Newsletter",
  "Case Study",
  "X",
  "Blog",
];

export function ContentModule({
  onOpenApprovals,
}: {
  onOpenApprovals: () => void;
}) {
  const {
    workspace,
    createContent,
    updateContent,
    deleteContent,
    createApproval,
    chatAgent,
  } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [showNew, setShowNew] = useState(false);

  const selectedId =
    searchParams.get("id") || workspace.content[0]?.id || "";
  const active = workspace.content.find((c) => c.id === selectedId) || null;

  const [title, setTitle] = useState("");
  const [channel, setChannel] = useState<ContentChannel>("LinkedIn");
  const [body, setBody] = useState("");
  const [stage, setStage] = useState<ContentStage>("idea");
  const [targetDate, setTargetDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [generating, setGenerating] = useState(false);

  // Sync editor when active changes
  const [edTitle, setEdTitle] = useState("");
  const [edBody, setEdBody] = useState("");
  const [edChannel, setEdChannel] = useState<ContentChannel>("LinkedIn");
  const [edStage, setEdStage] = useState<ContentStage>("idea");
  const [edDate, setEdDate] = useState("");

  useEffect(() => {
    if (active) {
      setEdTitle(active.title);
      setEdBody(active.body);
      setEdChannel(active.channel);
      setEdStage(active.stage);
      setEdDate(active.targetDate);
    }
  }, [active?.id, active?.updatedAt]);

  const filtered =
    stageFilter === "all"
      ? workspace.content
      : workspace.content.filter((c) => c.stage === stageFilter);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await createContent({
      title: title.trim(),
      channel,
      stage,
      body,
      targetDate,
    });
    setShowNew(false);
    setTitle("");
    setBody("");
  }

  async function handleAskQuill() {
    const quill =
      workspace.agents.find((a) => a.department === "content") ||
      workspace.agents[0];
    if (!quill || generating) return;
    setGenerating(true);
    await chatAgent(
      quill.id,
      `Write a LinkedIn post based on our Knowledge Brain offers and compliance workflow wins`
    );
    setGenerating(false);
  }

  async function handleRequestPublish() {
    if (!active) return;
    await updateContent(active.id, {
      title: edTitle,
      body: edBody,
      channel: edChannel,
      stage: "review",
      targetDate: edDate,
    });
    await createApproval({
      title: `Publish ${edChannel} piece: ${edTitle}`,
      description: "Content editor requested approval to move this piece to Scheduled.",
      agentId: active.authorAgentId || "agt_quill",
      agentName: "Quill",
      actionType: "publish_content",
      payload: {
        contentId: active.id,
        channel: edChannel,
        targetStage: "scheduled",
        title: edTitle,
        body: edBody,
      },
    });
    onOpenApprovals();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Stage filter bar */}
      <div
        className="card"
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
        }}
      >
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button
            className={`btn btn-sm ${stageFilter === "all" ? "btn-primary" : ""}`}
            onClick={() => setStageFilter("all")}
          >
            All ({workspace.content.length})
          </button>
          {CONTENT_STAGES.map((st) => (
            <button
              key={st}
              className={`btn btn-sm ${stageFilter === st ? "btn-primary" : ""}`}
              onClick={() => setStageFilter(st)}
            >
              {st} ({workspace.content.filter((c) => c.stage === st).length})
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button
            className="btn btn-sm"
            onClick={handleAskQuill}
            disabled={generating}
          >
            <Sparkles size={14} />
            {generating ? "Drafting…" : "Generate via Quill"}
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => setShowNew(true)}
          >
            <Plus size={14} /> New Piece
          </button>
        </div>
      </div>

      {/* Two-pane workspace */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "320px minmax(0, 1fr)",
          gap: 16,
          alignItems: "start",
        }}
      >
        <div
          className="card"
          style={{ display: "flex", flexDirection: "column", gap: 8 }}
        >
          <div className="card-title">Pipeline ({filtered.length})</div>
          {filtered.length === 0 ? (
            <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
              No pieces in this stage.
            </p>
          ) : (
            filtered.map((item) => {
              const selected = item.id === active?.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setSearchParams({ id: item.id })}
                  style={{
                    textAlign: "left",
                    padding: 11,
                    borderRadius: 8,
                    border: `1px solid ${
                      selected ? "rgba(212,180,131,0.4)" : "var(--border)"
                    }`,
                    background: selected
                      ? "var(--accent-soft)"
                      : "var(--bg-elevated)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: 4,
                    }}
                  >
                    <span className="pill pill-gold">{item.channel}</span>
                    <span className="pill">{item.stage}</span>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 4 }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: 11.5, color: "var(--text-dim)" }}>
                    Target {item.targetDate} · Updated{" "}
                    {formatRelativeTime(item.updatedAt)}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {active ? (
          <div
            className="card"
            style={{ display: "flex", flexDirection: "column", gap: 12 }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <span className="card-title">Content Editor</span>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  className="btn btn-sm"
                  onClick={() =>
                    updateContent(active.id, {
                      title: edTitle,
                      body: edBody,
                      channel: edChannel,
                      stage: edStage,
                      targetDate: edDate,
                    })
                  }
                >
                  Save Draft
                </button>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={handleRequestPublish}
                >
                  <Send size={13} /> Request Publish Approval
                </button>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={() => {
                    deleteContent(active.id);
                    setSearchParams({});
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>

            <div>
              <label className="label">Title</label>
              <input
                className="input"
                value={edTitle}
                onChange={(e) => setEdTitle(e.target.value)}
              />
            </div>

            <div className="grid-3">
              <div>
                <label className="label">Channel</label>
                <select
                  className="select"
                  value={edChannel}
                  onChange={(e) =>
                    setEdChannel(e.target.value as ContentChannel)
                  }
                >
                  {CHANNELS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Stage</label>
                <select
                  className="select"
                  value={edStage}
                  onChange={(e) => setEdStage(e.target.value as ContentStage)}
                >
                  {CONTENT_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Target Date</label>
                <input
                  type="date"
                  className="input"
                  value={edDate}
                  onChange={(e) => setEdDate(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="label">Body / Copy</label>
              <textarea
                className="textarea"
                rows={13}
                value={edBody}
                onChange={(e) => setEdBody(e.target.value)}
              />
            </div>
          </div>
        ) : (
          <div className="card" style={{ padding: 36, textAlign: "center" }}>
            <p style={{ color: "var(--text-muted)" }}>
              Select a content piece or create a new one.
            </p>
          </div>
        )}
      </div>

      {showNew && (
        <div className="modal-backdrop" onClick={() => setShowNew(false)}>
          <form
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreate}
            style={{ display: "grid", gap: 12 }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600 }}>New Content Piece</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowNew(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div>
              <label className="label">Headline / Title</label>
              <input
                required
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="grid-3">
              <div>
                <label className="label">Channel</label>
                <select
                  className="select"
                  value={channel}
                  onChange={(e) =>
                    setChannel(e.target.value as ContentChannel)
                  }
                >
                  {CHANNELS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Stage</label>
                <select
                  className="select"
                  value={stage}
                  onChange={(e) => setStage(e.target.value as ContentStage)}
                >
                  {CONTENT_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Target Date</label>
                <input
                  type="date"
                  className="input"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="label">Initial Draft / Notes</label>
              <textarea
                className="textarea"
                rows={5}
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setShowNew(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Create Piece
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
