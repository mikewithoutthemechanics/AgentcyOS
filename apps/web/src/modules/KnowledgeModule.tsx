import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  FileText,
  Link2,
  Network,
  Pin,
  Plus,
  Search,
  SplitSquareVertical,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { formatRelativeTime } from "../lib/format";
import { BrainGraph } from "../components/BrainGraph";

const CATEGORIES = [
  "Offer & Pricing",
  "SOP",
  "Playbook",
  "Case Study",
  "Prompt",
  "Client Intel",
];

type BrainViewMode = "split" | "graph" | "list";

export function KnowledgeModule() {
  const { workspace, createKnowledge, updateKnowledge, deleteKnowledge } =
    useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [viewMode, setViewMode] = useState<BrainViewMode>("split");
  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [showNew, setShowNew] = useState(false);

  // New doc state
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState("SOP");
  const [newTags, setNewTags] = useState("");
  const [newContent, setNewContent] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...workspace.knowledge]
      .filter((d) => (catFilter === "all" ? true : d.category === catFilter))
      .filter((d) => {
        if (!q) return true;
        return (
          d.title.toLowerCase().includes(q) ||
          d.content.toLowerCase().includes(q) ||
          d.category.toLowerCase().includes(q) ||
          d.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [workspace.knowledge, query, catFilter]);

  const selectedId = searchParams.get("id") || filtered[0]?.id || "";
  const active =
    workspace.knowledge.find((k) => k.id === selectedId) || filtered[0] || null;

  const [edTitle, setEdTitle] = useState("");
  const [edCategory, setEdCategory] = useState("SOP");
  const [edTags, setEdTags] = useState("");
  const [edContent, setEdContent] = useState("");

  useEffect(() => {
    if (active) {
      setEdTitle(active.title);
      setEdCategory(active.category);
      setEdTags(active.tags.join(", "));
      setEdContent(active.content);
    }
  }, [active?.id, active?.updatedAt]);

  // Compute backlinks & outbound wikilinks for the active document
  const linkConnections = useMemo(() => {
    if (!active) return { outgoing: [], incoming: [] };
    const titleLower = active.title.toLowerCase();
    const outgoing = workspace.knowledge.filter(
      (other) =>
        other.id !== active.id &&
        edContent.toLowerCase().includes(`[[${other.title.toLowerCase()}]]`)
    );
    const incoming = workspace.knowledge.filter(
      (other) =>
        other.id !== active.id &&
        other.content.toLowerCase().includes(`[[${titleLower}]]`)
    );
    return { outgoing, incoming };
  }, [active, edContent, workspace.knowledge]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await createKnowledge({
      title: newTitle.trim(),
      category: newCategory,
      tags: newTags
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      content: newContent,
      pinned: false,
    });
    setShowNew(false);
    setNewTitle("");
    setNewTags("");
    setNewContent("");
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const title = file.name.replace(/\.(md|txt)$/i, "");
    await createKnowledge({
      title,
      category: "SOP",
      tags: ["imported"],
      content: text,
      pinned: false,
    });
    e.target.value = "";
  }

  function insertWikilink(targetTitle: string) {
    const snippet = `[[${targetTitle}]]`;
    if (edContent.includes(snippet)) return;
    setEdContent((prev) =>
      prev.trim() ? `${prev.trimEnd()}\n\nRelated: ${snippet}` : `Related: ${snippet}`
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Top Bar */}
      <div
        className="card"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <div style={{ position: "relative", width: 240 }}>
            <Search
              size={14}
              style={{
                position: "absolute",
                left: 10,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--text-dim)",
              }}
            />
            <input
              className="input"
              style={{ paddingLeft: 30 }}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search & highlight Brain…"
            />
          </div>
          <select
            className="select"
            style={{ width: 155 }}
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
          >
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div
            style={{
              display: "inline-flex",
              borderRadius: 8,
              border: "1px solid var(--border)",
              overflow: "hidden",
            }}
          >
            <button
              type="button"
              className={`btn btn-sm ${viewMode === "split" ? "btn-primary" : ""}`}
              style={{ border: "none", borderRadius: 0 }}
              onClick={() => setViewMode("split")}
              title="Visual Brain + Editor"
            >
              <SplitSquareVertical size={13} /> Brain + Notes
            </button>
            <button
              type="button"
              className={`btn btn-sm ${viewMode === "graph" ? "btn-primary" : ""}`}
              style={{ border: "none", borderRadius: 0 }}
              onClick={() => setViewMode("graph")}
              title="Fullscreen Interactive Brain Graph"
            >
              <Network size={13} /> Full Graph
            </button>
            <button
              type="button"
              className={`btn btn-sm ${viewMode === "list" ? "btn-primary" : ""}`}
              style={{ border: "none", borderRadius: 0 }}
              onClick={() => setViewMode("list")}
              title="Document Editor Only"
            >
              <FileText size={13} /> Notes
            </button>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <input
            ref={fileRef}
            type="file"
            accept=".md,.txt"
            style={{ display: "none" }}
            onChange={handleImportFile}
          />
          <button
            className="btn btn-sm"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={14} /> Import .md/.txt
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => setShowNew(true)}
          >
            <Plus size={14} /> New Document
          </button>
        </div>
      </div>

      {/* Interactive Digital Brain Graph */}
      {viewMode !== "list" && (
        <BrainGraph
          workspace={workspace}
          selectedDocId={active?.id}
          searchQuery={query}
          expanded={viewMode === "graph"}
          onToggleExpand={() =>
            setViewMode((m) => (m === "graph" ? "split" : "graph"))
          }
          onSelectDoc={(docId) => setSearchParams({ id: docId })}
        />
      )}

      {/* Split Document List & Markdown Editor */}
      {viewMode !== "graph" && (
        <div className="split-pane">
          <div
            className="card"
            style={{ display: "flex", flexDirection: "column", gap: 8 }}
          >
            <div className="card-title">
              Knowledge Brain ({filtered.length})
            </div>
            {filtered.length === 0 ? (
              <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
                No documents match that search.
              </p>
            ) : (
              filtered.map((doc) => {
                const selected = doc.id === active?.id;
                return (
                  <button
                    key={doc.id}
                    onClick={() => setSearchParams({ id: doc.id })}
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
                      <span className="pill">{doc.category}</span>
                      {doc.pinned && (
                        <span className="pill pill-gold">
                          <Pin size={10} /> Pinned
                        </span>
                      )}
                    </div>
                    <div
                      style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 4 }}
                    >
                      {doc.title}
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--text-dim)" }}>
                      Updated {formatRelativeTime(doc.updatedAt)}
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
                <span className="card-title">Document Editor</span>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    className={`btn btn-sm ${active.pinned ? "btn-primary" : ""}`}
                    onClick={() =>
                      updateKnowledge(active.id, { pinned: !active.pinned })
                    }
                  >
                    <Pin size={13} /> {active.pinned ? "Pinned" : "Pin"}
                  </button>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      updateKnowledge(active.id, {
                        title: edTitle,
                        category: edCategory,
                        tags: edTags
                          .split(",")
                          .map((t) => t.trim())
                          .filter(Boolean),
                        content: edContent,
                      })
                    }
                  >
                    Save Changes
                  </button>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => {
                      deleteKnowledge(active.id);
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

              <div className="grid-2">
                <div>
                  <label className="label">Category</label>
                  <select
                    className="select"
                    value={edCategory}
                    onChange={(e) => setEdCategory(e.target.value)}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Tags (comma-separated)</label>
                  <input
                    className="input"
                    value={edTags}
                    onChange={(e) => setEdTags(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 6,
                    flexWrap: "wrap",
                  }}
                >
                  <label className="label" style={{ marginBottom: 0 }}>
                    Markdown / Knowledge Content (auto-indexed for Agents & Graph)
                  </label>
                  {workspace.knowledge.length > 1 && (
                    <select
                      className="select"
                      style={{ width: 210, fontSize: 12, padding: "4px 8px" }}
                      value=""
                      onChange={(e) => {
                        if (e.target.value) insertWikilink(e.target.value);
                      }}
                    >
                      <option value="">+ Link [[Document]] in graph…</option>
                      {workspace.knowledge
                        .filter((other) => other.id !== active.id)
                        .map((other) => (
                          <option key={other.id} value={other.title}>
                            [[{other.title}]]
                          </option>
                        ))}
                    </select>
                  )}
                </div>
                <textarea
                  className="textarea mono"
                  style={{ fontSize: 13 }}
                  rows={13}
                  value={edContent}
                  onChange={(e) => setEdContent(e.target.value)}
                />
              </div>

              {(linkConnections.outgoing.length > 0 ||
                linkConnections.incoming.length > 0) && (
                <div
                  style={{
                    borderTop: "1px solid var(--border)",
                    paddingTop: 10,
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 8,
                    alignItems: "center",
                  }}
                >
                  <span
                    style={{
                      fontSize: 11.5,
                      color: "var(--text-dim)",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <Link2 size={12} /> Neural Synapses:
                  </span>
                  {linkConnections.outgoing.map((doc) => (
                    <button
                      key={`out-${doc.id}`}
                      type="button"
                      className="pill pill-gold"
                      onClick={() => setSearchParams({ id: doc.id })}
                    >
                      → {doc.title}
                    </button>
                  ))}
                  {linkConnections.incoming.map((doc) => (
                    <button
                      key={`in-${doc.id}`}
                      type="button"
                      className="pill"
                      onClick={() => setSearchParams({ id: doc.id })}
                    >
                      ← {doc.title}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="card" style={{ padding: 36, textAlign: "center" }}>
              <p style={{ color: "var(--text-muted)" }}>
                Create or import a Knowledge document to ground your agents.
              </p>
            </div>
          )}
        </div>
      )}

      {showNew && (
        <div className="modal-backdrop" onClick={() => setShowNew(false)}>
          <form
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreate}
            style={{ display: "grid", gap: 12 }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600 }}>New Brain Document</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowNew(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div>
              <label className="label">Title</label>
              <input
                required
                className="input"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Client Onboarding Checklist"
              />
            </div>
            <div className="grid-2">
              <div>
                <label className="label">Category</label>
                <select
                  className="select"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Tags</label>
                <input
                  className="input"
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  placeholder="sop, onboarding"
                />
              </div>
            </div>
            <div>
              <label className="label">Content</label>
              <textarea
                className="textarea mono"
                rows={7}
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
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
                Save to Brain
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
