import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Kanban,
  Mail,
  Plus,
  Search,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { formatMoney, formatRelativeTime } from "../lib/format";
import { Prospect, ProspectStage } from "../types";

const STAGES: { key: ProspectStage; label: string }[] = [
  { key: "lead", label: "Lead" },
  { key: "qualified", label: "Qualified" },
  { key: "discovery", label: "Discovery" },
  { key: "proposal", label: "Proposal" },
  { key: "won", label: "Won" },
  { key: "lost", label: "Lost" },
];

export function ProspectsModule({
  onOpenApprovals,
}: {
  onOpenApprovals: () => void;
}) {
  const {
    workspace,
    createProspect,
    updateProspect,
    deleteProspect,
    createApproval,
  } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();

  const [view, setView] = useState<"kanban" | "table">("kanban");
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const selectedId = searchParams.get("id");
  const selectedProspect = workspace.prospects.find((p) => p.id === selectedId) || null;

  // New prospect state
  const [company, setCompany] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [role, setRole] = useState("");
  const [stage, setStage] = useState<ProspectStage>("lead");
  const [dealValue, setDealValue] = useState("35000");
  const [source, setSource] = useState("Inbound");
  const [nextAction, setNextAction] = useState("");
  const [notes, setNotes] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return workspace.prospects;
    return workspace.prospects.filter(
      (p) =>
        p.company.toLowerCase().includes(q) ||
        p.contactName.toLowerCase().includes(q) ||
        p.notes.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [workspace.prospects, search]);

  const openTotal = filtered
    .filter((p) => p.stage !== "won" && p.stage !== "lost")
    .reduce((s, p) => s + Number(p.dealValue || 0), 0);
  const wonTotal = filtered
    .filter((p) => p.stage === "won")
    .reduce((s, p) => s + Number(p.dealValue || 0), 0);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!company.trim()) return;
    await createProspect({
      company: company.trim(),
      contactName: contactName.trim(),
      contactEmail: contactEmail.trim(),
      role: role.trim(),
      stage,
      dealValue: Number(dealValue) || 0,
      currency: workspace.settings.currency,
      source: source.trim() || "Direct",
      nextAction: nextAction.trim(),
      notes: notes.trim(),
    });
    setShowAdd(false);
    setCompany("");
    setContactName("");
    setContactEmail("");
    setRole("");
    setNextAction("");
    setNotes("");
  }

  async function queueOutreachApproval(p: Prospect) {
    const scout = workspace.agents.find((a) => a.department === "prospects") || workspace.agents[0];
    await createApproval({
      title: `Send outreach email to ${p.contactName || p.company} (${p.company})`,
      description: `Follow-up drafted for ${p.stage} deal (${formatMoney(p.dealValue, p.currency)}).`,
      agentId: scout?.id || "agt_scout",
      agentName: scout?.name || "Scout",
      actionType: "send_outreach",
      payload: {
        prospectId: p.id,
        to: p.contactEmail || "contact@company.co.za",
        subject: `${p.company} × ${workspace.settings.workspaceName} — Next Steps`,
        body: `Hi ${(p.contactName || "there").split(" ")[0]},\n\nFollowing up on ${p.nextAction || "our compliance ops scope"}. Would you be open to a quick 15-minute alignment call this week?\n\nBest,\n${workspace.settings.operatorName} · ${workspace.settings.workspaceName}`,
      },
    });
    onOpenApprovals();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Header Toolbar */}
      <div
        className="card"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
          <div>
            <div className="card-title">Open Pipeline</div>
            <div style={{ fontSize: 20, fontWeight: 650 }} className="tabular">
              {formatMoney(openTotal, workspace.settings.currency)}
            </div>
          </div>
          <div style={{ borderLeft: "1px solid var(--border)", paddingLeft: 16 }}>
            <div className="card-title">Closed Won</div>
            <div
              style={{ fontSize: 20, fontWeight: 650, color: "var(--success)" }}
              className="tabular"
            >
              {formatMoney(wonTotal, workspace.settings.currency)}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ position: "relative", width: 220 }}>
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
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter prospects…"
            />
          </div>

          <button
            className={`btn btn-sm ${view === "kanban" ? "btn-primary" : ""}`}
            onClick={() => setView("kanban")}
          >
            <Kanban size={14} /> Funnel
          </button>
          <button
            className={`btn btn-sm ${view === "table" ? "btn-primary" : ""}`}
            onClick={() => setView("table")}
          >
            <Table2 size={14} /> Table
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => setShowAdd(true)}
          >
            <Plus size={14} /> New Prospect
          </button>
        </div>
      </div>

      {/* Kanban Funnel */}
      {view === "kanban" ? (
        <div className="kanban-board">
          {STAGES.map((st) => {
            const colItems = filtered.filter((p) => p.stage === st.key);
            const colSum = colItems.reduce(
              (acc, p) => acc + Number(p.dealValue || 0),
              0
            );
            return (
              <div key={st.key} className="kanban-col">
                <div className="kanban-col-head">
                  <span>
                    {st.label} ({colItems.length})
                  </span>
                  <span className="tabular">
                    {formatMoney(colSum, workspace.settings.currency)}
                  </span>
                </div>

                {colItems.map((p) => (
                  <div
                    key={p.id}
                    className="kanban-card"
                    style={{ cursor: "pointer" }}
                    onClick={() => setSearchParams({ id: p.id })}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 6,
                        marginBottom: 4,
                      }}
                    >
                      <strong style={{ fontSize: 13.5 }}>{p.company}</strong>
                      <span
                        className="tabular"
                        style={{
                          fontSize: 12.5,
                          color: "var(--accent)",
                          fontWeight: 600,
                        }}
                      >
                        {formatMoney(p.dealValue, p.currency)}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 6 }}>
                      {p.contactName || "No contact"}
                      {p.role ? ` · ${p.role}` : ""}
                    </div>
                    {p.nextAction && (
                      <div
                        style={{
                          fontSize: 11.5,
                          color: "var(--text)",
                          background: "var(--bg-elevated)",
                          padding: "5px 7px",
                          borderRadius: 5,
                          marginBottom: 8,
                        }}
                      >
                        Next: {p.nextAction}
                      </div>
                    )}
                    <div
                      style={{ display: "flex", gap: 6, justifyContent: "space-between" }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        className="select"
                        style={{ padding: "3px 6px", fontSize: 11.5, width: "auto" }}
                        value={p.stage}
                        onChange={(e) =>
                          updateProspect(p.id, {
                            stage: e.target.value as ProspectStage,
                          })
                        }
                      >
                        {STAGES.map((s) => (
                          <option key={s.key} value={s.key}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                      <button
                        className="btn btn-sm"
                        title="Queue outreach draft for approval"
                        onClick={() => queueOutreachApproval(p)}
                      >
                        <Mail size={12} /> Draft
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card table-wrap" style={{ padding: 0 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Company</th>
                <th>Contact</th>
                <th>Stage</th>
                <th>Deal Value</th>
                <th>Next Action</th>
                <th>Last Contact</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td>
                    <button
                      className="btn-ghost"
                      style={{
                        border: "none",
                        background: "transparent",
                        fontWeight: 600,
                        textAlign: "left",
                      }}
                      onClick={() => setSearchParams({ id: p.id })}
                    >
                      {p.company}
                    </button>
                  </td>
                  <td>
                    <div>{p.contactName}</div>
                    <div style={{ fontSize: 11.5, color: "var(--text-dim)" }}>
                      {p.contactEmail}
                    </div>
                  </td>
                  <td>
                    <select
                      className="select"
                      style={{ width: 120, padding: "4px 8px", fontSize: 12 }}
                      value={p.stage}
                      onChange={(e) =>
                        updateProspect(p.id, {
                          stage: e.target.value as ProspectStage,
                        })
                      }
                    >
                      {STAGES.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="tabular" style={{ color: "var(--accent)", fontWeight: 600 }}>
                    {formatMoney(p.dealValue, p.currency)}
                  </td>
                  <td style={{ fontSize: 12.5 }}>{p.nextAction || "—"}</td>
                  <td style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {formatRelativeTime(p.lastContactedAt)}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        className="btn btn-sm"
                        onClick={() => queueOutreachApproval(p)}
                      >
                        <Mail size={13} /> Draft
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => deleteProspect(p.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Selected Prospect Drawer */}
      {selectedProspect && (
        <div
          className="drawer-backdrop"
          onClick={() => setSearchParams({})}
        >
          <div
            className="drawer-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 17, fontWeight: 650 }}>
                {selectedProspect.company}
              </h2>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setSearchParams({})}
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid-2">
              <div>
                <label className="label">Stage</label>
                <select
                  className="select"
                  value={selectedProspect.stage}
                  onChange={(e) =>
                    updateProspect(selectedProspect.id, {
                      stage: e.target.value as ProspectStage,
                    })
                  }
                >
                  {STAGES.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Deal Value ({selectedProspect.currency})</label>
                <input
                  type="number"
                  className="input"
                  value={selectedProspect.dealValue}
                  onChange={(e) =>
                    updateProspect(selectedProspect.id, {
                      dealValue: Number(e.target.value) || 0,
                    })
                  }
                />
              </div>
            </div>

            <div className="grid-2">
              <div>
                <label className="label">Contact Name</label>
                <input
                  className="input"
                  value={selectedProspect.contactName}
                  onChange={(e) =>
                    updateProspect(selectedProspect.id, {
                      contactName: e.target.value,
                    })
                  }
                />
              </div>
              <div>
                <label className="label">Contact Email</label>
                <input
                  className="input"
                  value={selectedProspect.contactEmail}
                  onChange={(e) =>
                    updateProspect(selectedProspect.id, {
                      contactEmail: e.target.value,
                    })
                  }
                />
              </div>
            </div>

            <div>
              <label className="label">Next Action</label>
              <input
                className="input"
                value={selectedProspect.nextAction}
                onChange={(e) =>
                  updateProspect(selectedProspect.id, {
                    nextAction: e.target.value,
                  })
                }
              />
            </div>

            <div>
              <label className="label">Notes</label>
              <textarea
                className="textarea"
                rows={5}
                value={selectedProspect.notes}
                onChange={(e) =>
                  updateProspect(selectedProspect.id, {
                    notes: e.target.value,
                  })
                }
              />
            </div>

            <div style={{ display: "flex", gap: 8, marginTop: "auto" }}>
              <button
                className="btn btn-primary"
                style={{ flex: 1 }}
                onClick={() => queueOutreachApproval(selectedProspect)}
              >
                <Mail size={14} /> Draft Outreach (Approval)
              </button>
              <button
                className="btn btn-danger"
                onClick={() => {
                  deleteProspect(selectedProspect.id);
                  setSearchParams({});
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Prospect Modal */}
      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <form
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAdd}
            style={{ display: "grid", gap: 12 }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600 }}>Add Prospect</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowAdd(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid-2">
              <div>
                <label className="label">Company</label>
                <input
                  required
                  className="input"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="e.g. Ballito Logistics"
                />
              </div>
              <div>
                <label className="label">Deal Value ({workspace.settings.currency})</label>
                <input
                  type="number"
                  className="input"
                  value={dealValue}
                  onChange={(e) => setDealValue(e.target.value)}
                />
              </div>
            </div>

            <div className="grid-3">
              <div>
                <label className="label">Contact Name</label>
                <input
                  className="input"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Email</label>
                <input
                  type="email"
                  className="input"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Role</label>
                <input
                  className="input"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                />
              </div>
            </div>

            <div className="grid-2">
              <div>
                <label className="label">Stage</label>
                <select
                  className="select"
                  value={stage}
                  onChange={(e) => setStage(e.target.value as ProspectStage)}
                >
                  {STAGES.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Source</label>
                <input
                  className="input"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="label">Next Action</label>
              <input
                className="input"
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
                placeholder="e.g. Send 14-day pilot scope"
              />
            </div>

            <div>
              <label className="label">Notes</label>
              <textarea
                className="textarea"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setShowAdd(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Save Prospect
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
