import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Pin, Plus, Search, Trash2, Upload, X } from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { formatRelativeTime } from "../lib/format";

const CATEGORIES = [
  "Offer & Pricing",
  "SOP",
  "Playbook",
  "Case Study",
  "Prompt",
  "Client Intel",
];

export function KnowledgeModule() {
  const { workspace, createKnowledge, updateKnowledge, deleteKnowledge } =
    useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();
  const fileRef = useRef<HTMLInputElement | null>(null);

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
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ position: "relative", width: 250 }}>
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
              placeholder="Search Brain SOPs, offers, prompts…"
            />
          </div>
          <select
            className="select"
            style={{ width: 165 }}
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

      {/* Split View */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "320px minmax(0, 1fr)",
          gap: 16,
          alignItems: "start",
        }}
      >
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div className="card-title">Knowledge Brain ({filtered.length})</div>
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
                  <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 4 }}>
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
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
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
              <label className="label">
                Markdown / Knowledge Content (automatically indexed for Agents)
              </label>
              <textarea
                className="textarea mono"
                style={{ fontSize: 13 }}
                rows={15}
                value={edContent}
                onChange={(e) => setEdContent(e.target.value)}
              />
            </div>
          </div>
        ) : (
          <div className="card" style={{ padding: 36, textAlign: "center" }}>
            <p style={{ color: "var(--text-muted)" }}>
              Create or import a Knowledge document to ground your agents.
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
