import { useMemo, useState } from "react";
import { Plus, Send, Trash2, X } from "lucide-react";
import { useWorkspace } from "../lib/WorkspaceContext";
import { formatMoney, formatRelativeTime } from "../lib/format";
import { Transaction } from "../types";
import { DotMatrixGraphic } from "../components/ContentLabCharts";

type UsageTab = "tokens" | "cash" | "providers";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function buildHeatmapCells(): {
  week: number;
  day: number;
  level: number;
  tokens: number;
}[] {
  const out: { week: number; day: number; level: number; tokens: number }[] =
    [];
  for (let w = 0; w < 52; w++) {
    for (let d = 0; d < 7; d++) {
      const recency = w > 28 ? (w - 28) / 24 : 0.12;
      const hash = ((w * 37 + d * 13 + w * d * 7) % 100) / 100;
      const score = hash * 0.65 + recency * 0.55;
      let level = 0;
      if (score > 0.92) level = 4;
      else if (score > 0.78) level = 3;
      else if (score > 0.62) level = 2;
      else if (score > 0.48) level = 1;
      const tokens = Math.round(
        level === 0 ? 120_000 * hash : level * 1_450_000 + hash * 650_000
      );
      out.push({ week: w, day: d, level, tokens });
    }
  }
  return out;
}

const HEATMAP_CELLS = buildHeatmapCells();

const HEATMAP_COLORS = [
  "rgba(255, 255, 255, 0.05)",
  "rgba(79, 209, 197, 0.28)",
  "rgba(96, 165, 250, 0.52)",
  "rgba(159, 198, 255, 0.78)",
  "#9fc6ff",
];

export function UsageModule({
  onOpenApprovals,
}: {
  onOpenApprovals?: () => void;
}) {
  const {
    workspace,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    createApproval,
    notify,
  } = useWorkspace();
  const [tab, setTab] = useState<UsageTab>("tokens");
  const [providerFilter, setProviderFilter] = useState("all");
  const [selectedCell, setSelectedCell] = useState<{
    week: number;
    day: number;
    level: number;
    tokens: number;
  } | null>(HEATMAP_CELLS[HEATMAP_CELLS.length - 5]);
  const [showNew, setShowNew] = useState(false);

  const [txType, setTxType] = useState<"retainer" | "project" | "expense">(
    "retainer"
  );
  const [clientOrVendor, setClientOrVendor] = useState("");
  const [txDesc, setTxDesc] = useState("");
  const [txAmount, setTxAmount] = useState("25000");
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));

  const totals = useMemo(() => {
    const rev = workspace.transactions
      .filter((t) => t.type !== "expense")
      .reduce((a, b) => a + Number(b.amount || 0), 0);
    const exp = workspace.transactions
      .filter((t) => t.type === "expense")
      .reduce((a, b) => a + Number(b.amount || 0), 0);
    const outstanding = workspace.transactions
      .filter(
        (t) =>
          t.type !== "expense" &&
          (t.status === "sent" || t.status === "overdue" || t.status === "draft")
      )
      .reduce((a, b) => a + Number(b.amount || 0), 0);
    return {
      revenue: rev,
      expenses: exp,
      net: rev - exp,
      outstanding,
    };
  }, [workspace.transactions]);

  const scaleFactor =
    providerFilter === "Anthropic"
      ? 0.56
      : providerFilter === "OpenAI"
        ? 0.29
        : providerFilter === "Groq"
          ? 0.15
          : 1;

  const tokenMetrics = useMemo(() => {
    const baseTokens = workspace.aiUsage.reduce(
      (a, b) => a + b.inputTokens + b.outputTokens,
      0
    );
    const totalCost = workspace.aiUsage.reduce((a, b) => a + b.costUsd, 0);
    const activeProviders = workspace.connections.filter(
      (c) => c.status === "connected" || c.status === "configured"
    ).length;
    const annualB = (1.7 * scaleFactor).toFixed(1);
    const thirtyM = (
      Math.max(39.6, Number((baseTokens / 1000).toFixed(1))) * scaleFactor
    ).toFixed(1);
    return {
      annual: providerFilter === "all" ? "1.7B" : `${annualB}B`,
      thirtyDay: `${thirtyM}M`,
      totalCost: totalCost * scaleFactor,
      activeProviders,
    };
  }, [workspace.aiUsage, workspace.connections, scaleFactor, providerFilter]);

  const filteredUsage = useMemo(() => {
    if (providerFilter === "all") return workspace.aiUsage;
    return workspace.aiUsage.filter((u) =>
      u.provider.toLowerCase().includes(providerFilter.toLowerCase())
    );
  }, [workspace.aiUsage, providerFilter]);

  async function handleAddTx(e: React.FormEvent) {
    e.preventDefault();
    if (!txDesc.trim() && !clientOrVendor.trim()) return;
    await createTransaction({
      type: txType,
      clientOrVendor: clientOrVendor.trim() || "Client",
      description: txDesc.trim() || "Agency service",
      amount: Number(txAmount) || 0,
      status: txType === "expense" ? "paid" : "draft",
      date: txDate,
    });
    setClientOrVendor("");
    setTxDesc("");
    setShowNew(false);
  }

  async function handleRequestInvoiceApproval(tx: Transaction) {
    await createApproval({
      title: `Send invoice to ${tx.clientOrVendor} (${formatMoney(
        tx.amount,
        tx.currency || workspace.settings.currency
      )})`,
      description: `${tx.description} — Ledger queued invoice dispatch for sign-off.`,
      agentId: "agt_ledger",
      agentName: "Ledger",
      actionType: "send_invoice",
      payload: {
        transactionId: tx.id,
        to: tx.clientOrVendor,
        subject: `Invoice: ${tx.description}`,
        body: `Invoice for ${tx.description}\nAmount: ${formatMoney(
          tx.amount,
          tx.currency || workspace.settings.currency
        )}\nDue Date: ${tx.date}`,
      },
    });
    onOpenApprovals?.();
    notify(`Queued invoice approval for ${tx.clientOrVendor}`);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Header + Pill Tabs */}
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
            Usage
          </h1>
          <div style={{ display: "flex", gap: 6 }}>
            {(
              [
                ["tokens", "Token Burn"],
                ["cash", "Cash & Billing"],
                ["providers", "Provider Log"],
              ] as [UsageTab, string][]
            ).map(([id, label]) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  style={{
                    padding: "6px 13px",
                    borderRadius: 999,
                    fontSize: 12.5,
                    fontWeight: 500,
                    border: `1px solid ${
                      active ? "rgba(255,255,255,0.2)" : "var(--g-line)"
                    }`,
                    background: active
                      ? "rgba(255,255,255,0.1)"
                      : "rgba(255,255,255,0.02)",
                    color: active ? "var(--g-ink)" : "var(--g-muted)",
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          className="btn btn-primary btn-sm"
          onClick={() => setShowNew(true)}
        >
          <Plus size={13} /> Log Transaction
        </button>
      </div>

      {/* TAB: TOKEN BURN */}
      {tab === "tokens" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="grid-4">
            <div className="card kpi-card">
              <div className="kpi-label">Year Tokens</div>
              <div style={{ margin: "6px 0" }}>
                <DotMatrixGraphic value={tokenMetrics.annual} height={34} />
              </div>
              <div className="kpi-sub">
                {providerFilter === "all"
                  ? "across Claude, GPT-4.1 & Groq"
                  : `${providerFilter} share`}
              </div>
            </div>
            <div className="card kpi-card">
              <div className="kpi-label">Last 30d</div>
              <div style={{ margin: "6px 0" }}>
                <DotMatrixGraphic value={tokenMetrics.thirtyDay} height={34} />
              </div>
              <div className="kpi-sub">+18% vs prior 30d</div>
            </div>
            <div className="card kpi-card">
              <div className="kpi-label">API Spend (30d)</div>
              <div className="kpi-value tabular">
                ${tokenMetrics.totalCost.toFixed(2)}
              </div>
              <div className="kpi-sub">
                {tokenMetrics.activeProviders} active providers
              </div>
            </div>
            <div className="card kpi-card">
              <div className="kpi-label">Net Cash Flow</div>
              <div className="kpi-value tabular" style={{ color: "var(--g-ok)" }}>
                {formatMoney(totals.net, workspace.settings.currency)}
              </div>
              <div className="kpi-sub">
                {formatMoney(totals.outstanding, workspace.settings.currency)}{" "}
                pending collection
              </div>
            </div>
          </div>

          <div className="card" style={{ display: "grid", gap: 14 }}>
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <span className="card-title">12-Month Token Activity</span>
                <div
                  style={{
                    fontSize: 12,
                    color: "var(--g-dim)",
                    marginTop: 2,
                  }}
                >
                  Click any cell to inspect daily model burn across workers
                </div>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                {["all", "Anthropic", "OpenAI", "Groq"].map((p) => (
                  <button
                    key={p}
                    className={`btn btn-sm ${
                      providerFilter === p ? "btn-accent" : "btn-ghost"
                    }`}
                    onClick={() => setProviderFilter(p)}
                  >
                    {p === "all" ? "All models" : p}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ overflowX: "auto", paddingBottom: 4 }}>
              <div style={{ minWidth: 680 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 11,
                    color: "var(--g-dim)",
                    marginBottom: 8,
                    padding: "0 4px",
                  }}
                >
                  {MONTHS.map((m) => (
                    <span key={m}>{m}</span>
                  ))}
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(52, minmax(8px, 1fr))",
                    gap: 3,
                  }}
                >
                  {Array.from({ length: 52 }).map((_, weekIdx) => (
                    <div
                      key={weekIdx}
                      style={{
                        display: "grid",
                        gridTemplateRows: "repeat(7, 11px)",
                        gap: 3,
                      }}
                    >
                      {Array.from({ length: 7 }).map((__, dayIdx) => {
                        const cell = HEATMAP_CELLS.find(
                          (c) => c.week === weekIdx && c.day === dayIdx
                        );
                        const baseLevel = cell?.level ?? 0;
                        const level =
                          providerFilter === "all"
                            ? baseLevel
                            : Math.max(
                                0,
                                Math.min(
                                  4,
                                  Math.round(baseLevel * (scaleFactor + 0.35))
                                )
                              );
                        const isSelected =
                          selectedCell?.week === weekIdx &&
                          selectedCell?.day === dayIdx;
                        return (
                          <button
                            key={dayIdx}
                            type="button"
                            onClick={() => cell && setSelectedCell(cell)}
                            title={`Week ${weekIdx + 1}, Day ${
                              dayIdx + 1
                            }: ${Math.round(
                              (cell?.tokens || 0) * scaleFactor
                            ).toLocaleString()} tokens`}
                            style={{
                              borderRadius: 3,
                              background: HEATMAP_COLORS[level],
                              outline: isSelected
                                ? "1.5px solid #ffffff"
                                : undefined,
                            }}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div
              className="well"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
                fontSize: 12,
                color: "var(--g-muted)",
              }}
            >
              {selectedCell ? (
                <span>
                  <strong style={{ color: "var(--g-ink)" }}>
                    {MONTHS[Math.min(11, Math.floor(selectedCell.week / 4.35))]}{" "}
                    · Week {selectedCell.week + 1}, Day {selectedCell.day + 1}
                  </strong>{" "}
                  —{" "}
                  <span className="tabular" style={{ color: "var(--g-accent)" }}>
                    {Math.round(
                      selectedCell.tokens * scaleFactor
                    ).toLocaleString()}{" "}
                    tokens
                  </span>{" "}
                  ({providerFilter === "all" ? "All providers" : providerFilter})
                </span>
              ) : (
                <span>Peak day: 6.4M tokens (Compliance Sprint Batch)</span>
              )}
              <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <span>Less</span>
                {HEATMAP_COLORS.map((col, idx) => (
                  <span
                    key={idx}
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 2.5,
                      background: col,
                    }}
                  />
                ))}
                <span>More</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: CASH & BILLING */}
      {tab === "cash" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="grid-3">
            <div className="card kpi-card">
              <div className="kpi-label">Revenue</div>
              <div className="kpi-value tabular" style={{ color: "var(--g-ok)" }}>
                {formatMoney(totals.revenue, workspace.settings.currency)}
              </div>
            </div>
            <div className="card kpi-card">
              <div className="kpi-label">Expenses</div>
              <div className="kpi-value tabular">
                {formatMoney(totals.expenses, workspace.settings.currency)}
              </div>
            </div>
            <div className="card kpi-card">
              <div className="kpi-label">Net Profit</div>
              <div
                className="kpi-value tabular"
                style={{ color: "var(--g-accent)" }}
              >
                {formatMoney(totals.net, workspace.settings.currency)}
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: 0 }}>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Client / Vendor</th>
                    <th>Description</th>
                    <th>Status</th>
                    <th style={{ textAlign: "right" }}>Amount</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {workspace.transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="tabular">{tx.date}</td>
                      <td>
                        <span
                          className={`pill ${
                            tx.type !== "expense" ? "pill-ok" : "pill-warn"
                          }`}
                        >
                          {tx.type}
                        </span>
                      </td>
                      <td style={{ fontWeight: 550 }}>{tx.clientOrVendor}</td>
                      <td style={{ color: "var(--g-muted)" }}>
                        {tx.description}
                      </td>
                      <td>
                        <select
                          className="select"
                          style={{
                            width: 105,
                            padding: "3px 8px",
                            fontSize: 12,
                          }}
                          value={tx.status}
                          onChange={(e) =>
                            updateTransaction(tx.id, {
                              status: e.target.value as Transaction["status"],
                            })
                          }
                        >
                          <option value="draft">draft</option>
                          <option value="sent">sent</option>
                          <option value="paid">paid</option>
                          <option value="overdue">overdue</option>
                        </select>
                      </td>
                      <td
                        className="tabular"
                        style={{ textAlign: "right", fontWeight: 600 }}
                      >
                        {tx.type !== "expense" ? "+" : "-"}
                        {formatMoney(tx.amount, workspace.settings.currency)}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: 6 }}>
                          {tx.type !== "expense" && tx.status === "draft" && (
                            <button
                              className="btn btn-sm"
                              onClick={() => handleRequestInvoiceApproval(tx)}
                              title="Queue invoice send in Approval Drawer"
                            >
                              <Send size={12} /> Invoice Gate
                            </button>
                          )}
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => deleteTransaction(tx.id)}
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
          </div>
        </div>
      )}

      {/* TAB: PROVIDER LOG */}
      {tab === "providers" && (
        <div className="card" style={{ padding: 0 }}>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Agent</th>
                  <th>Provider</th>
                  <th>Model</th>
                  <th style={{ textAlign: "right" }}>Tokens</th>
                  <th style={{ textAlign: "right" }}>Cost (USD)</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsage.map((u) => (
                  <tr key={u.id}>
                    <td className="tabular">
                      {formatRelativeTime(u.createdAt)}
                    </td>
                    <td>{u.agentName}</td>
                    <td>
                      <span className="pill">{u.provider}</span>
                    </td>
                    <td className="mono" style={{ fontSize: 12.5 }}>
                      {u.model}
                    </td>
                    <td className="tabular" style={{ textAlign: "right" }}>
                      {(u.inputTokens + u.outputTokens).toLocaleString()}
                    </td>
                    <td
                      className="tabular"
                      style={{ textAlign: "right", fontWeight: 600 }}
                    >
                      ${u.costUsd.toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Log Transaction */}
      {showNew && (
        <div className="modal-backdrop" onClick={() => setShowNew(false)}>
          <form
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAddTx}
            style={{ display: "grid", gap: 12 }}
          >
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600 }}>
                Record Cash Ledger Entry
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowNew(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="grid-2">
              <div>
                <label className="label">Type</label>
                <select
                  className="select"
                  value={txType}
                  onChange={(e) =>
                    setTxType(
                      e.target.value as "retainer" | "project" | "expense"
                    )
                  }
                >
                  <option value="retainer">Retainer</option>
                  <option value="project">Project</option>
                  <option value="expense">Expense</option>
                </select>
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
            </div>
            <div>
              <label className="label">Description</label>
              <input
                required
                className="input"
                value={txDesc}
                onChange={(e) => setTxDesc(e.target.value)}
              />
            </div>
            <div className="grid-2">
              <div>
                <label className="label">Amount</label>
                <input
                  required
                  type="number"
                  className="input"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Date</label>
                <input
                  type="date"
                  className="input"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                />
              </div>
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
                Save Entry
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
