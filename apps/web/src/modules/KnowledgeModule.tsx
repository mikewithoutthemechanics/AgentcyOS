import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  FileText,
  GitBranch,
  Orbit,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { formatRelativeTime } from "../lib/format";
import { BrainGraph } from "../components/BrainGraph";
import { RadialBrainWheel } from "../components/RadialBrainWheel";

const CATEGORIES = ["Offer", "SOP", "Prompts", "Policy", "Playbook", "Note"];
type ViewMode = "radial" | "neural" | "editor";

export function KnowledgeModule() {
  const {
    workspace,
    createKnowledge,
    updateKnowledge,
    deleteKnowledge,
    chatAgent,
    notify,
  } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();

  const selectedId =
    searchParams.get("id") || workspace.knowledge[0]?.id || "";
  const active =
    workspace.knowledge.find((k) => k.id === selectedId) || null;

  const [viewMode, setViewMode] = useState<ViewMode>(() =>
    searchParams.get("view") === "editor"
      ? "editor"
      : searchParams.get("view") === "neural"
        ? "neural"
        : "radial"
  );
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [showNew, setShowNew] = useState(false);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("SOP");
  const [tags, setTags] = useState("");
  const [content, setContent] = useState("");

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.knowledge.filter((doc) => {
      if (catFilter !== "all" && doc.category !== catFilter) return false;
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.content.toLowerCase().includes(q) ||
        doc.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [workspace.knowledge, search, catFilter]);

  const docLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of workspace.knowledge) {
      map.set(d.title.toLowerCase(), d.id);
    }
    return map;
  }, [workspace.knowledge]);

  const backlinks = useMemo(() => {
    if (!active) return [];
    const target = active.title.toLowerCase();
    return workspace.knowledge.filter(
      (doc) =>
        doc.id !== active.id &&
        (doc.content.toLowerCase().includes(`[[${target}]]`) ||
          doc.content.toLowerCase().includes(target))
    );
  }, [workspace.knowledge, active]);

  const outgoingLinks = useMemo(() => {
    if (!active) return [];
    const matches = [...active.content.matchAll(/\[\[([^\]]+)\]\]/g)];
    const out: { title: string; id: string | null }[] = [];
    for (const m of matches) {
      const label = m[1].trim();
      const targetId = docLookup.get(label.toLowerCase()) || null;
      if (!out.some((o) => o.title.toLowerCase() === label.toLowerCase())) {
        out.push({ title: label, id: targetId });
      }
    }
    return out;
  }, [active, docLookup]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await createKnowledge({
      title: title.trim(),
      category,
      tags: tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      content,
    });
    setShowNew(false);
    setTitle("");
    setTags("");
    setContent("");
    setViewMode("editor");
  }

  async function handleForgeExtract() {
    const forge =
      workspace.agents.find((a) => a.department === "knowledge") ||
      workspace.agents[0];
    if (!forge) return;
    await chatAgent(
      forge.id,
      `Extract structured SOP tags and cross-links for Brain doc: "${edTitle || "Workspace Ops"}"`
    );
    notify("Forge generated structured Brain tags in agent chat");
  }

  function renderLinkedPreview(text: string) {
    return text.split("\n").map((line, i) => {
      const parts = line.split(/(\[\[[^\]]+\]\])/g);
      return (
        <div
          key={i}
          style={{
            minHeight: line.trim() ? undefined : 10,
            marginBottom: 4,
            fontSize: line.startsWith("# ")
              ? 16
              : line.startsWith("## ")
                ? 14
                : 13,
            fontWeight: line.startsWith("#") ? 600 : 400,
            color: line.startsWith("#") ? "var(--g-ink)" : "var(--g-muted)",
          }}
        >
          {parts.map((part, pi) => {
            const m = part.match(/^\[\[([^\]]+)\]\]$/);
            if (!m) return <span key={pi}>{part}</span>;
            const targetName = m[1].trim();
            const targetId = docLookup.get(targetName.toLowerCase());
            return (
              <button
                key={pi}
                type="button"
                onClick={() => {
                  if (targetId) {
                    setSearchParams({ id: targetId });
                    setViewMode("editor");
                  }
                }}
                style={{
                  display: "inline",
                  padding: "1px 6px",
                  margin: "0 2px",
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: 550,
                  background: targetId
                    ? "var(--g-accent-soft)"
                    : "rgba(255,255,255,0.06)",
                  color: targetId ? "var(--g-accent)" : "var(--g-dim)",
                  border: "1px solid var(--g-line)",
                }}
              >
                [[{targetName}]]
              </button>
            );
          })}
        </div>
      );
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Clean Header Bar matching FounderOS */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <h1
            style={{
              fontSize: 22,
              fontWeight: 600,
              letterSpacing: "-0.025em",
            }}
          >
            Brain
          </h1>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              className={`btn btn-sm ${
                viewMode === "radial" ? "btn-accent" : ""
              }`}
              onClick={() => setViewMode("radial")}
            >
              <Orbit size={13} /> Radial Wheel
            </button>
            <button
              className={`btn btn-sm ${
                viewMode === "neural" ? "btn-accent" : ""
              }`}
              onClick={() => setViewMode("neural")}
            >
              <GitBranch size={13} /> Neural Graph
            </button>
            <button
              className={`btn btn-sm ${
                viewMode === "editor" ? "btn-accent" : ""
              }`}
              onClick={() => setViewMode("editor")}
            >
              <FileText size={13} /> Files & Notes ({workspace.knowledge.length})
            </button>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ position: "relative", width: 210 }}>
            <Search
              size={13}
              style={{
                position: "absolute",
                left: 11,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--g-dim)",
              }}
            />
            <input
              className="input"
              style={{
                paddingLeft: 30,
                paddingTop: 6,
                paddingBottom: 6,
                borderRadius: 999,
                fontSize: 12.5,
              }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter Brain nodes..."
            />
          </div>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => setShowNew(true)}
          >
            <Plus size={14} /> New File
          </button>
        </div>
      </div>

      {/* VIEW 1: FOUNDEROS RADIAL WHEEL */}
      {viewMode === "radial" && (
        <RadialBrainWheel
          workspace={workspace}
          selectedDocId={active?.id}
          searchQuery={search}
          onSelectDoc={(docId) => setSearchParams({ id: docId })}
          onOpenEditor={(docId) => {
            if (docId) setSearchParams({ id: docId });
            setViewMode("editor");
          }}
        />
      )}

      {/* VIEW 2: FORCE NEURAL GRAPH */}
      {viewMode === "neural" && (
        <div className="split-pane">
          <BrainGraph
            workspace={workspace}
            selectedDocId={active?.id}
            searchQuery={search}
            onSelectDoc={(docId) => setSearchParams({ id: docId })}
          />
          <div
            className="card"
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <span className="card-title">
                {active ? active.title : "Selected Node"}
              </span>
              {active && (
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => setViewMode("editor")}
                >
                  Open in Editor
                </button>
              )}
            </div>
            {active ? (
              <>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <span className="pill pill-gold">{active.category}</span>
                  {active.tags.map((t) => (
                    <span key={t} className="pill">
                      #{t}
                    </span>
                  ))}
                </div>
                <div className="well" style={{ maxHeight: 300, overflowY: "auto" }}>
                  {renderLinkedPreview(active.content)}
                </div>
              </>
            ) : (
              <p style={{ color: "var(--g-muted)", fontSize: 13 }}>
                Click any glowing node in the constellation to inspect it.
              </p>
            )}
          </div>
        </div>
      )}

      {/* VIEW 3: FILES & MARKDOWN EDITOR */}
      {viewMode === "editor" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button
              className={`btn btn-sm ${
                catFilter === "all" ? "btn-accent" : ""
              }`}
              onClick={() => setCatFilter("all")}
            >
              All ({workspace.knowledge.length})
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c}
                className={`btn btn-sm ${
                  catFilter === c ? "btn-accent" : ""
                }`}
                onClick={() => setCatFilter(c)}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="split-pane">
            <div
              className="card"
              style={{ display: "flex", flexDirection: "column", gap: 8 }}
            >
              <div className="card-title">
                Brain Notes ({filtered.length})
              </div>
              {filtered.map((doc) => {
                const selected = doc.id === active?.id;
                return (
                  <button
                    key={doc.id}
                    onClick={() => setSearchParams({ id: doc.id })}
                    className="item-card"
                    style={{
                      textAlign: "left",
                      borderColor: selected
                        ? "rgba(var(--g-accent-rgb), 0.45)"
                        : undefined,
                      background: selected ? "var(--g-accent-soft)" : undefined,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: 4,
                      }}
                    >
                      <span className="pill pill-gold">{doc.category}</span>
                      <span style={{ fontSize: 11, color: "var(--g-dim)" }}>
                        {formatRelativeTime(doc.updatedAt)}
                      </span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                      {doc.title}
                    </div>
                  </button>
                );
              })}
            </div>

            {active ? (
              <div
                className="card"
                style={{ display: "flex", flexDirection: "column", gap: 12 }}
              >
                <div className="card-header" style={{ marginBottom: 0 }}>
                  <span className="card-title">Markdown Editor</span>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      className="btn btn-sm"
                      onClick={handleForgeExtract}
                    >
                      <Sparkles size={13} /> Ask Forge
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
                      Save File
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
                    <label className="label">Tags</label>
                    <input
                      className="input"
                      value={edTags}
                      onChange={(e) => setEdTags(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid-2" style={{ gap: 12 }}>
                  <div>
                    <label className="label">Markdown & [[Wikilinks]]</label>
                    <textarea
                      className="textarea mono"
                      style={{ fontSize: 12.5 }}
                      rows={12}
                      value={edContent}
                      onChange={(e) => setEdContent(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label">Interactive Preview</label>
                    <div
                      className="well"
                      style={{ minHeight: 230, maxHeight: 280, overflowY: "auto" }}
                    >
                      {renderLinkedPreview(edContent)}
                    </div>
                  </div>
                </div>

                {(outgoingLinks.length > 0 || backlinks.length > 0) && (
                  <div
                    className="well"
                    style={{ display: "flex", gap: 16, flexWrap: "wrap" }}
                  >
                    {outgoingLinks.length > 0 && (
                      <div>
                        <span className="label">Links Out</span>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {outgoingLinks.map((l) => (
                            <button
                              key={l.title}
                              type="button"
                              className="pill"
                              onClick={() =>
                                l.id && setSearchParams({ id: l.id })
                              }
                            >
                              {l.title}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {backlinks.length > 0 && (
                      <div>
                        <span className="label">Referenced By</span>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {backlinks.map((b) => (
                            <button
                              key={b.id}
                              type="button"
                              className="pill pill-ok"
                              onClick={() => setSearchParams({ id: b.id })}
                            >
                              {b.title}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Modal: New File */}
      {showNew && (
        <div className="modal-backdrop" onClick={() => setShowNew(false)}>
          <form
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreate}
            style={{ display: "grid", gap: 12 }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600 }}>New Brain File</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowNew(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div>
              <label className="label">Document Title</label>
              <input
                required
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="grid-2">
              <div>
                <label className="label">Category</label>
                <select
                  className="select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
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
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="sop, offer"
                />
              </div>
            </div>
            <div>
              <label className="label">Markdown Content</label>
              <textarea
                className="textarea mono"
                rows={7}
                value={content}
                onChange={(e) => setContent(e.target.value)}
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
