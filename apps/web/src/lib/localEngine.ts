import {
  Agent,
  Approval,
  ContentPiece,
  KnowledgeDoc,
  WorkspaceState,
} from "../types";
import { formatMoney, uid } from "./format";

export function searchKnowledgeLocal(
  docs: KnowledgeDoc[],
  query: string,
  limit = 3
): KnowledgeDoc[] {
  const terms = query
    .toLowerCase()
    .split(/\W+/)
    .filter((t) => t.length > 2);
  if (terms.length === 0) {
    const pinned = docs.filter((d) => d.pinned);
    return (pinned.length > 0 ? pinned : docs).slice(0, limit);
  }
  return docs
    .map((doc) => {
      const hay = `${doc.title} ${doc.category} ${doc.tags.join(" ")} ${doc.content}`.toLowerCase();
      let score = doc.pinned ? 0.5 : 0;
      for (const term of terms) {
        if (hay.includes(term)) score += 1;
        if (doc.title.toLowerCase().includes(term)) score += 1.5;
      }
      return { doc, score };
    })
    .filter((x) => x.score > 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.doc);
}

export function buildContextPrompt(
  state: WorkspaceState,
  docs: KnowledgeDoc[]
): string {
  const openProspects = state.prospects.filter(
    (p) => p.stage !== "won" && p.stage !== "lost"
  );
  const pipelineValue = openProspects.reduce(
    (acc, p) => acc + (Number(p.dealValue) || 0),
    0
  );
  const pendingApprovals = state.approvals.filter((a) => a.status === "pending");
  const todoTasks = state.tasks.filter((t) => t.status !== "done");
  const paidRevenue = state.transactions
    .filter((t) => t.type !== "expense" && t.status === "paid")
    .reduce((acc, t) => acc + Number(t.amount || 0), 0);
  const unpaidRevenue = state.transactions
    .filter(
      (t) =>
        t.type !== "expense" && (t.status === "sent" || t.status === "overdue")
    )
    .reduce((acc, t) => acc + Number(t.amount || 0), 0);

  return [
    `Workspace: ${state.settings.workspaceName} (${state.settings.currency})`,
    `Operator: ${state.settings.operatorName} (${state.settings.operatorRole})`,
    `Open tasks (${todoTasks.length}): ${todoTasks.map((t) => `[${t.priority}] ${t.title}`).join("; ")}`,
    `Open pipeline (${openProspects.length} deals, total ${formatMoney(pipelineValue, state.settings.currency)}): ${openProspects
      .map(
        (p) =>
          `${p.company} (${p.contactName}, ${p.stage}, ${formatMoney(p.dealValue, p.currency)})`
      )
      .join("; ")}`,
    `Pending approvals (${pendingApprovals.length}): ${pendingApprovals.map((a) => a.title).join("; ")}`,
    `Cash: Paid=${formatMoney(paidRevenue, state.settings.currency)}, Outstanding=${formatMoney(unpaidRevenue, state.settings.currency)}`,
    `Relevant Knowledge Brain docs:\n${docs
      .map((d) => `--- ${d.title} (${d.category}) ---\n${d.content}`)
      .join("\n\n")}`,
  ].join("\n");
}

export function runLocalWorkspaceAgent(
  state: WorkspaceState,
  agent: Agent,
  userPrompt: string
): {
  reply: string;
  citations: string[];
  approvalCreated: Approval | null;
  contentCreated: ContentPiece | null;
  inputTokens: number;
  outputTokens: number;
} {
  const lower = userPrompt.toLowerCase();
  const docs = searchKnowledgeLocal(state.knowledge, userPrompt, 3);
  const openProspects = state.prospects.filter(
    (p) => p.stage !== "won" && p.stage !== "lost"
  );
  const pipelineVal = openProspects.reduce(
    (s, p) => s + Number(p.dealValue || 0),
    0
  );
  const pendingApprovals = state.approvals.filter((a) => a.status === "pending");
  const openTasks = state.tasks.filter((t) => t.status !== "done");
  const cur = state.settings.currency || "ZAR";

  let approvalCreated: Approval | null = null;
  let contentCreated: ContentPiece | null = null;
  const now = new Date().toISOString();

  const matchedProspect = state.prospects.find(
    (p) =>
      lower.includes(p.company.toLowerCase().split(" ")[0]) ||
      (p.contactName &&
        lower.includes(p.contactName.toLowerCase().split(" ")[0]))
  );

  if (
    (lower.includes("draft") ||
      lower.includes("email") ||
      lower.includes("outreach") ||
      lower.includes("follow")) &&
    (matchedProspect || agent.department === "prospects")
  ) {
    const target = matchedProspect || openProspects[0];
    if (target) {
      approvalCreated = {
        id: uid("apr"),
        title: `Send outreach email to ${target.contactName || target.company} (${target.company})`,
        description: `${agent.name} prepared a personalized follow-up grounded in "${target.nextAction || target.stage}" and queued it for your approval.`,
        agentId: agent.id,
        agentName: agent.name,
        actionType: "send_outreach",
        payload: {
          prospectId: target.id,
          to:
            target.contactEmail ||
            `${target.company.toLowerCase().replace(/\W+/g, "")}@example.com`,
          subject: `${target.company} × ${state.settings.workspaceName} — Next Steps`,
          body: `Hi ${(target.contactName || target.company).split(" ")[0]},\n\nFollowing up on ${target.nextAction || "our workflow discussion"}. Based on your team's priorities (${target.notes || "compliance & ops automation"}), we can run a focused 14-day pilot backed by our measurable hours-saved guarantee.\n\nWould Thursday morning work for a quick 15-minute alignment?\n\nBest,\n${state.settings.operatorName} · ${state.settings.workspaceName}`,
        },
        status: "pending",
        createdAt: now,
        decidedAt: null,
      };
    }
  } else if (
    (lower.includes("post") ||
      lower.includes("write") ||
      lower.includes("linkedin") ||
      lower.includes("newsletter")) &&
    (agent.department === "content" || lower.includes("content"))
  ) {
    const cleanTitle =
      userPrompt.replace(/^(draft|write|create)\s+(a\s+)?/i, "").slice(0, 72) ||
      "Agentcy Operations Insight";
    const channel: ContentPiece["channel"] = lower.includes("newsletter")
      ? "Newsletter"
      : lower.includes("x ") || lower.includes("twitter")
        ? "X"
        : "LinkedIn";
    contentCreated = {
      id: uid("cnt"),
      title: cleanTitle,
      channel,
      stage: "review",
      body: `Most growing teams don't suffer from a strategy problem — they suffer from manual coordination drag.\n\nInside ${state.settings.workspaceName}, we pair AI department agents with explicit human approval gates:\n• Agents research, structure, and draft from one shared Knowledge Brain\n• The operator signs off on every external action in seconds\n• Zero hallucinated pricing or unapproved emails\n\nResult: single-operator leverage without sacrificing client trust.`,
      targetDate: new Date(Date.now() + 86400_000).toISOString().slice(0, 10),
      tags: ["agent-draft"],
      authorAgentId: agent.id,
      createdAt: now,
      updatedAt: now,
    };
    approvalCreated = {
      id: uid("apr"),
      title: `Approve & schedule ${channel} post: ${cleanTitle}`,
      description: `${agent.name} created a new draft in Content (Review) and requested publishing approval.`,
      agentId: agent.id,
      agentName: agent.name,
      actionType: "publish_content",
      payload: {
        contentId: contentCreated.id,
        channel,
        targetStage: "scheduled",
        title: cleanTitle,
      },
      status: "pending",
      createdAt: now,
      decidedAt: null,
    };
  }

  let reply = "";
  if (approvalCreated) {
    reply = `Done — I generated this using your workspace context and placed **${approvalCreated.title}** into your **Approval Queue** so nothing goes out without your sign-off.\n\nPreview:\n${approvalCreated.payload.body || approvalCreated.payload.title}`;
  } else if (
    lower.includes("priorit") ||
    lower.includes("today") ||
    lower.includes("brief") ||
    lower.includes("status")
  ) {
    const highTasks = openTasks.filter((t) => t.priority === "high");
    reply = `Live **${state.settings.workspaceName}** operating brief:\n\n• **Approvals:** ${pendingApprovals.length} item(s) waiting for sign-off${pendingApprovals[0] ? ` (top: "${pendingApprovals[0].title}")` : ""}.\n• **High-Priority Tasks (${highTasks.length}):** ${highTasks.map((t) => t.title).join(" · ") || "None"}.\n• **Active Pipeline:** ${openProspects.length} open deals totaling **${formatMoney(pipelineVal, cur)}**.\n• **Focus Recommendation:** Clear pending approvals first, then advance ${openProspects[0]?.company || "your top opportunity"}.`;
  } else if (
    lower.includes("cash") ||
    lower.includes("invoice") ||
    lower.includes("revenue") ||
    lower.includes("burn")
  ) {
    const paid = state.transactions
      .filter((t) => t.type !== "expense" && t.status === "paid")
      .reduce((a, b) => a + Number(b.amount || 0), 0);
    const outstanding = state.transactions
      .filter(
        (t) =>
          t.type !== "expense" && (t.status === "sent" || t.status === "overdue")
      )
      .reduce((a, b) => a + Number(b.amount || 0), 0);
    const expenses = state.transactions
      .filter((t) => t.type === "expense")
      .reduce((a, b) => a + Number(b.amount || 0), 0);
    reply = `**Cash & Spend Snapshot (${cur})**\n• Collected Revenue: **${formatMoney(paid, cur)}**\n• Outstanding Invoices: **${formatMoney(outstanding, cur)}**\n• Recorded Expenses: **${formatMoney(expenses, cur)}**\n• Net Collected: **${formatMoney(paid - expenses, cur)}**`;
  } else if (docs.length > 0) {
    const top = docs[0];
    reply = `Grounded in **${top.title}** (${top.category}):\n\n${top.content.slice(0, 460)}${top.content.length > 460 ? "…" : ""}\n\n_Tip: Add an Anthropic, OpenAI, or Groq key in **Connections** for live LLM synthesis, or ask me to draft an outreach email or LinkedIn post for approval._`;
  } else {
    reply = `I'm running in **Local Workspace Engine** mode (no external LLM key configured in Connections yet).\n\nYour workspace currently has **${openTasks.length} open tasks**, **${openProspects.length} active prospects (${formatMoney(pipelineVal, cur)})**, and **${pendingApprovals.length} pending approvals**.\n\nTry asking:\n• "Give me today's priority brief"\n• "Draft a follow-up email for KZN Compliance"\n• "Write a LinkedIn post about approval-gated AI"\n• "Check cash and outstanding invoices"`;
  }

  return {
    reply,
    citations: docs.map((d) => d.title),
    approvalCreated,
    contentCreated,
    inputTokens: Math.max(80, Math.round(userPrompt.length * 1.4)),
    outputTokens: Math.max(120, Math.round(reply.length / 3.5)),
  };
}
