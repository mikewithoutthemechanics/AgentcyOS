import { useState } from "react";
import { Check, Plus, Send, Trash2, X } from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { formatMoney, formatRelativeTime } from "../lib/format";
import { Transaction } from "../types";

export function UsageModule({
  onOpenApprovals,
}: {
  onOpenApprovals: () => void;
}) {
  const {
    workspace,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    createApproval,
  } = useWorkspace();

  const [showAdd, setShowAdd] = useState(false);
  const [type, setType] = useState<Transaction["type"]>("retainer");
  const [clientOrVendor, setClientOrVendor] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<Transaction["status"]>("draft");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  const cur = workspace.settings.currency;
  const paidRev = workspace.transactions
    .filter((t) => t.type !== "expense" && t.status === "paid")
    .reduce((a, b) => a + Number(b.amount || 0), 0);
  const outstandingRev = workspace.transactions
    .filter(
      (t) =>
        t.type !== "expense" && (t.status === "sent" || t.status === "overdue")
    )
    .reduce((a, b) => a + Number(b.amount || 0), 0);
  const expenses = workspace.transactions
    .filter((t) => t.type === "expense")
    .reduce((a, b) => a + Number(b.amount || 0), 0);
  const totalTokens = workspace.aiUsage.reduce(
    (a, u) => a + u.inputTokens + u.outputTokens,
    0
  );
  const totalAiCost = workspace.aiUsage.reduce(
    (a, u) => a + Number(u.costUsd || 0),
    0
  );

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!clientOrVendor.trim()) return;
    await createTransaction({
      type,
      clientOrVendor: clientOrVendor.trim(),
      description: description.trim(),
      amount: Number(amount) || 0,
      currency: cur,
      status,
      date,
    });
    setShowAdd(false);
    setClientOrVendor("");
    setDescription("");
    setAmount("");
  }

  async function requestInvoiceSend(trx: Transaction) {
    await createApproval({
      title: `Send invoice to ${trx.clientOrVendor} (${formatMoney(trx.amount, trx.currency)})`,
      description: trx.description || "Approve billing invoice dispatch.",
      agentId: "agt_ledger",
      agentName: "Ledger",
      actionType: "send_invoice",
      payload: {
        transactionId: trx.id,
        client: trx.clientOrVendor,
        amount: formatMoney(trx.amount, trx.currency),
      },
    });
    onOpenApprovals();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {/* KPIs */}
      <div className="grid-kpi">
        <div className="card">
          <div className="card-title">Collected Cash</div>
          <div className="kpi-val tabular" style={{ color: "var(--success)" }}>
            {formatMoney(paidRev, cur)}
          </div>
          <div className="kpi-sub">Paid retainers & projects</div>
        </div>

        <div className="card">
          <div className="card-title">Outstanding</div>
          <div className="kpi-val tabular" style={{ color: "var(--warning)" }}>
            {formatMoney(outstandingRev, cur)}
          </div>
          <div className="kpi-sub">Sent / overdue invoices</div>
        </div>

        <div className="card">
          <div className="card-title">Expenses & Net</div>
          <div className="kpi-val tabular">
            {formatMoney(paidRev - expenses, cur)}
          </div>
          <div className="kpi-sub">
            {formatMoney(expenses, cur)} recorded expenses
          </div>
        </div>

        <div className="card">
          <div className="card-title">AI Token Spend</div>
          <div className="kpi-val tabular" style={{ color: "var(--accent)" }}>
            ${totalAiCost.toFixed(4)}
          </div>
          <div className="kpi-sub">
            {totalTokens.toLocaleString()} tokens across {workspace.aiUsage.length} runs
          </div>
        </div>
      </div>

      {/* Cash Ledger */}
      <div className="card" style={{ padding: 0 }}>
        <div
          className="card-header"
          style={{ padding: "16px 18px 12px", marginBottom: 0 }}
        >
          <span className="card-title">
            Cash & Billing Ledger ({workspace.transactions.length})
          </span>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => setShowAdd(true)}
          >
            <Plus size={14} /> Record Item
          </button>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Client / Vendor</th>
                <th>Type</th>
                <th>Description</th>
                <th>Status</th>
                <th>Amount</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {workspace.transactions.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ color: "var(--text-muted)", textAlign: "center", padding: 24 }}>
                    No ledger items yet.
                  </td>
                </tr>
              ) : (
                workspace.transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="tabular" style={{ fontSize: 12.5 }}>
                      {t.date}
                    </td>
                    <td style={{ fontWeight: 550 }}>{t.clientOrVendor}</td>
                    <td>
                      <span className="pill">{t.type}</span>
                    </td>
                    <td style={{ color: "var(--text-muted)", fontSize: 12.5 }}>
                      {t.description || "—"}
                    </td>
                    <td>
                      <span
                        className={`pill ${
                          t.status === "paid"
                            ? "pill-ok"
                            : t.status === "sent"
                              ? "pill-gold"
                              : t.status === "overdue"
                                ? "pill-err"
                                : ""
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td
                      className="tabular"
                      style={{
                        fontWeight: 600,
                        color:
                          t.type === "expense"
                            ? "var(--danger)"
                            : "var(--text)",
                      }}
                    >
                      {t.type === "expense" ? "-" : ""}
                      {formatMoney(t.amount, t.currency)}
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        {t.type !== "expense" && t.status === "draft" && (
                          <button
                            className="btn btn-sm"
                            title="Queue invoice approval"
                            onClick={() => requestInvoiceSend(t)}
                          >
                            <Send size={12} /> Approve Send
                          </button>
                        )}
                        {t.status !== "paid" && (
                          <button
                            className="btn btn-sm"
                            onClick={() =>
                              updateTransaction(t.id, { status: "paid" })
                            }
                          >
                            <Check size={12} /> Paid
                          </button>
                        )}
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => deleteTransaction(t.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* AI Usage Metering */}
      <div className="card" style={{ padding: 0 }}>
        <div
          className="card-header"
          style={{ padding: "16px 18px 12px", marginBottom: 0 }}
        >
          <span className="card-title">
            AI Execution & Token Ledger ({workspace.aiUsage.length})
          </span>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Agent</th>
                <th>Provider / Model</th>
                <th>Input</th>
                <th>Output</th>
                <th>Cost (USD)</th>
              </tr>
            </thead>
            <tbody>
              {workspace.aiUsage.slice(0, 25).map((u) => (
                <tr key={u.id}>
                  <td style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {formatRelativeTime(u.createdAt)}
                  </td>
                  <td style={{ fontWeight: 550 }}>{u.agentName}</td>
                  <td>
                    <span className="pill">
                      {u.provider} · {u.model}
                    </span>
                  </td>
                  <td className="tabular">{u.inputTokens.toLocaleString()}</td>
                  <td className="tabular">{u.outputTokens.toLocaleString()}</td>
                  <td className="tabular">
                    {u.costUsd ? `$${u.costUsd.toFixed(5)}` : "$0.00 (local)"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <form
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAdd}
            style={{ display: "grid", gap: 12 }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600 }}>Record Cash Item</h2>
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
                <label className="label">Type</label>
                <select
                  className="select"
                  value={type}
                  onChange={(e) =>
                    setType(e.target.value as Transaction["type"])
                  }
                >
                  <option value="retainer">Retainer (Revenue)</option>
                  <option value="project">Project (Revenue)</option>
                  <option value="expense">Expense</option>
                </select>
              </div>
              <div>
                <label className="label">Amount ({cur})</label>
                <input
                  required
                  type="number"
                  className="input"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="label">Client or Vendor</label>
              <input
                required
                className="input"
                value={clientOrVendor}
                onChange={(e) => setClientOrVendor(e.target.value)}
              />
            </div>

            <div>
              <label className="label">Description</label>
              <input
                className="input"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="grid-2">
              <div>
                <label className="label">Status</label>
                <select
                  className="select"
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as Transaction["status"])
                  }
                >
                  <option value="draft">Draft</option>
                  <option value="sent">Sent</option>
                  <option value="paid">Paid</option>
                  <option value="overdue">Overdue</option>
                </select>
              </div>
              <div>
                <label className="label">Date</label>
                <input
                  type="date"
                  className="input"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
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
                Save Entry
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
