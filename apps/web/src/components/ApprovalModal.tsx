import { useEffect, useState } from "react";
import { Check, ShieldCheck, X, XCircle } from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { formatRelativeTime } from "../lib/format";
import { Approval } from "../types";

export function ApprovalDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { workspace, decideApproval } = useWorkspace();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftSubject, setDraftSubject] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [tab, setTab] = useState<"pending" | "history">("pending");

  const pending = workspace.approvals.filter((a) => a.status === "pending");
  const history = workspace.approvals.filter((a) => a.status !== "pending");

  useEffect(() => {
    if (!open) setEditingId(null);
  }, [open]);

  if (!open) return null;

  function beginEdit(a: Approval) {
    setEditingId(a.id);
    setDraftSubject(a.payload.subject || "");
    setDraftBody(a.payload.body || "");
  }

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="card-header" style={{ marginBottom: 4 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ShieldCheck size={18} color="var(--accent)" />
            <h2 style={{ fontSize: 16, fontWeight: 600 }}>Approval Queue</h2>
            {pending.length > 0 && (
              <span className="pill pill-warn">{pending.length} pending</span>
            )}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <p style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
          Agents never send external outreach, publish content, or issue invoices without explicit operator approval.
        </p>

        <div style={{ display: "flex", gap: 6 }}>
          <button
            className={`btn btn-sm ${tab === "pending" ? "btn-primary" : ""}`}
            onClick={() => setTab("pending")}
          >
            Pending ({pending.length})
          </button>
          <button
            className={`btn btn-sm ${tab === "history" ? "btn-primary" : ""}`}
            onClick={() => setTab("history")}
          >
            History ({history.length})
          </button>
        </div>

        {tab === "pending" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {pending.length === 0 ? (
              <div className="card" style={{ textAlign: "center", padding: 28 }}>
                <p style={{ color: "var(--text-muted)" }}>
                  All clear — no actions waiting for approval.
                </p>
              </div>
            ) : (
              pending.map((apr) => {
                const isEditing = editingId === apr.id;
                return (
                  <div key={apr.id} className="card">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 8,
                        marginBottom: 6,
                      }}
                    >
                      <span className="pill pill-gold">{apr.agentName}</span>
                      <span style={{ fontSize: 11.5, color: "var(--text-dim)" }}>
                        {formatRelativeTime(apr.createdAt)}
                      </span>
                    </div>
                    <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
                      {apr.title}
                    </h3>
                    <p
                      style={{
                        fontSize: 12.5,
                        color: "var(--text-muted)",
                        marginBottom: 10,
                      }}
                    >
                      {apr.description}
                    </p>

                    {apr.payload.to && (
                      <div
                        style={{
                          fontSize: 12,
                          color: "var(--text-muted)",
                          marginBottom: 4,
                        }}
                      >
                        <strong>To:</strong> {apr.payload.to}
                      </div>
                    )}

                    {isEditing ? (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 8,
                          marginBottom: 10,
                        }}
                      >
                        {apr.payload.subject !== undefined && (
                          <input
                            className="input"
                            value={draftSubject}
                            onChange={(e) => setDraftSubject(e.target.value)}
                            placeholder="Subject"
                          />
                        )}
                        {apr.payload.body !== undefined && (
                          <textarea
                            className="textarea"
                            rows={5}
                            value={draftBody}
                            onChange={(e) => setDraftBody(e.target.value)}
                          />
                        )}
                      </div>
                    ) : (
                      <>
                        {apr.payload.subject && (
                          <div
                            style={{
                              fontSize: 12,
                              color: "var(--text)",
                              marginBottom: 6,
                            }}
                          >
                            <strong>Subject:</strong> {apr.payload.subject}
                          </div>
                        )}
                        {apr.payload.body && (
                          <pre
                            style={{
                              whiteSpace: "pre-wrap",
                              fontFamily: "var(--font)",
                              fontSize: 12.5,
                              background: "var(--bg-elevated)",
                              border: "1px solid var(--border)",
                              borderRadius: 6,
                              padding: 10,
                              marginBottom: 10,
                              color: "var(--text)",
                            }}
                          >
                            {apr.payload.body}
                          </pre>
                        )}
                      </>
                    )}

                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          decideApproval(
                            apr.id,
                            "approved",
                            isEditing
                              ? { subject: draftSubject, body: draftBody }
                              : undefined
                          );
                          setEditingId(null);
                        }}
                      >
                        <Check size={14} />
                        {isEditing ? "Save & Approve" : "Approve & Execute"}
                      </button>

                      {!isEditing &&
                        (apr.payload.body !== undefined ||
                          apr.payload.subject !== undefined) && (
                          <button
                            className="btn btn-sm"
                            onClick={() => beginEdit(apr)}
                          >
                            Edit Draft
                          </button>
                        )}

                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => {
                          decideApproval(apr.id, "rejected");
                          setEditingId(null);
                        }}
                      >
                        <XCircle size={14} />
                        Reject
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === "history" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {history.length === 0 ? (
              <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
                No decided approvals yet.
              </p>
            ) : (
              history.map((apr) => (
                <div key={apr.id} className="card">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: 4,
                    }}
                  >
                    <span
                      className={`pill ${
                        apr.status === "approved" ? "pill-ok" : "pill-err"
                      }`}
                    >
                      {apr.status}
                    </span>
                    <span style={{ fontSize: 11.5, color: "var(--text-dim)" }}>
                      {formatRelativeTime(apr.decidedAt || apr.createdAt)}
                    </span>
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 500 }}>{apr.title}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    Proposed by {apr.agentName}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
