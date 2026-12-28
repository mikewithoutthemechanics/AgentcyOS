import {
  ActivityEvent,
  Agent,
  ApiStatus,
  Approval,
  ChatMessage,
  Connection,
  ContentPiece,
  KnowledgeDoc,
  Prospect,
  Settings,
  Task,
  Transaction,
  WorkspaceState,
} from "../types";
import { createEmptyWorkspace, createStarterWorkspace } from "../data/seed";
import { maskApiKey, uid } from "./format";
import {
  buildContextPrompt,
  runLocalWorkspaceAgent,
  searchKnowledgeLocal,
} from "./localEngine";

const isTauri =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export const API_URL =
  import.meta.env.VITE_API_URL || (isTauri ? "http://127.0.0.1:8801" : "");

const STORAGE_KEY = "agentcyos.workspace.v1";
const SECRETS_KEY = "agentcyos.secrets.v1";
const TOKEN_KEY = "agentcyos.token.v1";
const LOCAL_HASH_KEY = "agentcyos.localpass.v1";

export type BackendMode = "connecting" | "local-api" | "vercel-local" | "offline-local";

export function readLocalWorkspace(): WorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && Array.isArray(parsed.agents)) {
        return parsed as WorkspaceState;
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  const starter = createStarterWorkspace();
  writeLocalWorkspace(starter);
  return starter;
}

export function writeLocalWorkspace(ws: WorkspaceState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ws));
  } catch {
    // ignore quota errors
  }
}

export function readLocalSecrets(): Record<string, string> {
  try {
    const raw = localStorage.getItem(SECRETS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function writeLocalSecrets(secrets: Record<string, string>): void {
  try {
    localStorage.setItem(SECRETS_KEY, JSON.stringify(secrets));
  } catch {
    // ignore
  }
}

export function getAuthToken(): string {
  return localStorage.getItem(TOKEN_KEY) || "";
}

export function setAuthToken(token: string): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const buf = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Fallback simple hash if WebCrypto is unavailable in insecure context
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

export function getLocalPasscodeHash(): string {
  return localStorage.getItem(LOCAL_HASH_KEY) || "";
}

export function setLocalPasscodeHash(hash: string): void {
  if (hash) localStorage.setItem(LOCAL_HASH_KEY, hash);
  else localStorage.removeItem(LOCAL_HASH_KEY);
}

export async function apiFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(`${API_URL}${path}`, { ...init, headers });
}

export async function fetchApiStatus(): Promise<{
  status: ApiStatus | null;
  mode: BackendMode;
}> {
  try {
    const res = await fetch(`${API_URL}/api/v1/status`);
    if (!res.ok) return { status: null, mode: "offline-local" };
    const data = (await res.json()) as ApiStatus;
    if (data.persistence === "file" || data.persistence === "go-file") {
      return { status: data, mode: "local-api" };
    }
    return { status: data, mode: "vercel-local" };
  } catch {
    return { status: null, mode: "offline-local" };
  }
}

export function appendActivity(
  ws: WorkspaceState,
  kind: string,
  title: string,
  detail: string,
  actor?: string
): ActivityEvent[] {
  const evt: ActivityEvent = {
    id: uid("act"),
    kind,
    title,
    detail,
    actor: actor || ws.settings.operatorName,
    createdAt: new Date().toISOString(),
  };
  return [evt, ...ws.activity].slice(0, 50);
}

export function applyApprovalSideEffects(
  ws: WorkspaceState,
  approval: Approval
): WorkspaceState {
  const now = new Date().toISOString();
  let prospects = ws.prospects;
  let content = ws.content;
  let transactions = ws.transactions;
  let activity = ws.activity;

  if (approval.actionType === "send_outreach" && approval.payload.prospectId) {
    prospects = prospects.map((p) =>
      p.id === approval.payload.prospectId
        ? {
            ...p,
            lastContactedAt: now,
            updatedAt: now,
            stage: p.stage === "lead" ? "qualified" : p.stage,
          }
        : p
    );
    activity = appendActivity(
      ws,
      "outreach",
      "Approved & logged outreach",
      `${approval.payload.to || ""}: ${approval.payload.subject || approval.title}`,
      ws.settings.operatorName
    );
  } else if (
    approval.actionType === "publish_content" &&
    approval.payload.contentId
  ) {
    const targetStage =
      (approval.payload.targetStage as ContentPiece["stage"]) || "scheduled";
    content = content.map((c) =>
      c.id === approval.payload.contentId
        ? { ...c, stage: targetStage, updatedAt: now }
        : c
    );
    activity = appendActivity(
      ws,
      "content",
      `Content marked ${targetStage}`,
      approval.payload.title || approval.title,
      ws.settings.operatorName
    );
  } else if (
    approval.actionType === "send_invoice" &&
    approval.payload.transactionId
  ) {
    transactions = transactions.map((t) =>
      t.id === approval.payload.transactionId ? { ...t, status: "sent" } : t
    );
    activity = appendActivity(
      ws,
      "cash",
      "Invoice approved & marked sent",
      approval.title,
      ws.settings.operatorName
    );
  } else {
    activity = appendActivity(
      ws,
      "approval",
      "Approved agent action",
      approval.title,
      ws.settings.operatorName
    );
  }

  return { ...ws, prospects, content, transactions, activity };
}

export async function runChatLocallyOrServerless(
  ws: WorkspaceState,
  agent: Agent,
  prompt: string,
  mode: BackendMode
): Promise<{
  workspace: WorkspaceState;
  approval: Approval | null;
}> {
  const now = new Date().toISOString();
  const userMsg: ChatMessage = {
    id: uid("msg"),
    agentId: agent.id,
    role: "user",
    content: prompt,
    createdAt: now,
  };

  const docs = searchKnowledgeLocal(ws.knowledge, prompt, 3);
  const secrets = readLocalSecrets();

  let llmText = "";
  let provider = "local";
  let model = "workspace-engine";
  let inputTokens = 0;
  let outputTokens = 0;
  let costUsd = 0;

  if (mode === "vercel-local") {
    const order = ["con_anthropic", "con_openai", "con_groq"];
    if (agent.model.includes("gpt")) {
      order.unshift("con_openai");
    } else if (agent.model.includes("llama")) {
      order.unshift("con_groq");
    }
    const uniqueOrder = Array.from(new Set(order));
    const sysPrompt = `${agent.systemPrompt}\n\nLive Workspace Context:\n${buildContextPrompt(ws, docs)}\n\nBe concise and grounded in the workspace data.`;

    for (const conId of uniqueOrder) {
      const apiKey = secrets[conId];
      const con = ws.connections.find((c) => c.id === conId);
      if (!apiKey || !con) continue;
      try {
        const res = await fetch(`${API_URL}/api/v1/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: con.provider,
            apiKey,
            endpoint: con.endpoint,
            model: con.model,
            systemPrompt: sysPrompt,
            messages: [
              ...agent.messages
                .slice(-8)
                .filter((m) => m.role === "user" || m.role === "assistant")
                .map((m) => ({ role: m.role, content: m.content })),
              { role: "user", content: prompt },
            ],
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.text) {
            llmText = data.text;
            provider = data.provider || con.provider;
            model = data.model || con.model;
            inputTokens = data.inputTokens || 250;
            outputTokens = data.outputTokens || 180;
            costUsd = data.costUsd || 0;
            break;
          }
        }
      } catch {
        // fall through to local engine
      }
    }
  }

  let approvalCreated: Approval | null = null;
  let contentCreated: ContentPiece | null = null;

  if (!llmText) {
    const local = runLocalWorkspaceAgent(ws, agent, prompt);
    llmText = local.reply;
    approvalCreated = local.approvalCreated;
    contentCreated = local.contentCreated;
    inputTokens = local.inputTokens;
    outputTokens = local.outputTokens;
  }

  const assistantMsg: ChatMessage = {
    id: uid("msg"),
    agentId: agent.id,
    role: "assistant",
    content: llmText,
    citations: docs.map((d) => d.title),
    approvalId: approvalCreated?.id,
    tokensUsed: inputTokens + outputTokens,
    costUsd,
    createdAt: new Date().toISOString(),
  };

  let nextWs: WorkspaceState = {
    ...ws,
    agents: ws.agents.map((a) =>
      a.id === agent.id
        ? {
            ...a,
            status: approvalCreated ? "waiting_approval" : "idle",
            lastActiveAt: now,
            messages: [...a.messages, userMsg, assistantMsg],
          }
        : a
    ),
    approvals: approvalCreated ? [approvalCreated, ...ws.approvals] : ws.approvals,
    content: contentCreated ? [contentCreated, ...ws.content] : ws.content,
    aiUsage: [
      {
        id: uid("usg"),
        agentId: agent.id,
        agentName: agent.name,
        provider,
        model,
        inputTokens,
        outputTokens,
        costUsd,
        createdAt: new Date().toISOString(),
      },
      ...ws.aiUsage,
    ].slice(0, 200),
  };

  if (approvalCreated) {
    nextWs = {
      ...nextWs,
      activity: appendActivity(
        nextWs,
        "approval",
        `${agent.name} queued approval`,
        approvalCreated.title,
        agent.name
      ),
    };
  }

  return { workspace: nextWs, approval: approvalCreated };
}

export function mergeResetWorkspace(
  current: WorkspaceState,
  mode: "reset_starter" | "reset_empty"
): WorkspaceState {
  const base =
    mode === "reset_empty" ? createEmptyWorkspace() : createStarterWorkspace();
  return {
    ...base,
    settings: {
      ...base.settings,
      lockEnabled: current.settings.lockEnabled,
    },
  };
}

export function normalizeSettingsPatch(
  current: Settings,
  patch: Partial<Settings>
): Settings {
  return {
    ...current,
    ...patch,
    approvalPolicy: {
      ...current.approvalPolicy,
      ...(patch.approvalPolicy || {}),
    },
  };
}

export function sanitizeConnectionLocal(
  con: Connection,
  apiKey?: string,
  clearKey?: boolean
): Connection {
  const secrets = readLocalSecrets();
  let next = { ...con };
  if (apiKey && apiKey.trim()) {
    const clean = apiKey.trim();
    secrets[con.id] = clean;
    writeLocalSecrets(secrets);
    next = {
      ...next,
      apiKeyMasked: maskApiKey(clean),
      hasKey: true,
      status: "configured",
      lastMessage: "API key saved in browser local store",
    };
  } else if (clearKey) {
    delete secrets[con.id];
    writeLocalSecrets(secrets);
    next = {
      ...next,
      apiKeyMasked: "",
      hasKey: false,
      status: "not_configured",
      lastMessage: "Key cleared",
    };
  }
  return next;
}

export { createStarterWorkspace, createEmptyWorkspace };
export type {
  Task,
  Prospect,
  ContentPiece,
  KnowledgeDoc,
  Agent,
  Approval,
  Connection,
  Transaction,
};
