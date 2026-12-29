import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  Agent,
  ApiStatus,
  Approval,
  Connection,
  ContentPiece,
  KnowledgeDoc,
  Prospect,
  Settings,
  Task,
  Transaction,
  WorkspaceState,
} from "../types";
import { uid } from "./format";
import {
  API_URL,
  BackendMode,
  apiFetch,
  appendActivity,
  applyApprovalSideEffects,
  fetchApiStatus,
  getAuthToken,
  getLocalPasscodeHash,
  mergeResetWorkspace,
  normalizeSettingsPatch,
  readLocalSecrets,
  readLocalWorkspace,
  runChatLocallyOrServerless,
  sanitizeConnectionLocal,
  setAuthToken,
  setLocalPasscodeHash,
  sha256Hex,
  writeLocalWorkspace,
} from "./store";

export interface ToastItem {
  id: string;
  message: string;
  tone: "ok" | "warn" | "err";
}

interface WorkspaceContextValue {
  workspace: WorkspaceState;
  apiStatus: ApiStatus | null;
  mode: BackendMode;
  locked: boolean;
  toasts: ToastItem[];
  notify: (message: string, tone?: "ok" | "warn" | "err") => void;
  unlock: (passcode: string) => Promise<boolean>;
  lockNow: () => void;
  configurePasscode: (enable: boolean, passcode?: string) => Promise<boolean>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  replaceWorkspace: (
    action:
      | { mode: "reset_starter" }
      | { mode: "reset_empty" }
      | { workspace: WorkspaceState }
  ) => Promise<void>;
  createTask: (input: Partial<Task>) => Promise<void>;
  updateTask: (id: string, patch: Partial<Task>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  createProspect: (input: Partial<Prospect>) => Promise<void>;
  updateProspect: (id: string, patch: Partial<Prospect>) => Promise<void>;
  deleteProspect: (id: string) => Promise<void>;
  createContent: (input: Partial<ContentPiece>) => Promise<void>;
  updateContent: (id: string, patch: Partial<ContentPiece>) => Promise<void>;
  deleteContent: (id: string) => Promise<void>;
  createKnowledge: (input: Partial<KnowledgeDoc>) => Promise<void>;
  updateKnowledge: (id: string, patch: Partial<KnowledgeDoc>) => Promise<void>;
  deleteKnowledge: (id: string) => Promise<void>;
  createTransaction: (input: Partial<Transaction>) => Promise<void>;
  updateTransaction: (id: string, patch: Partial<Transaction>) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  createAgent: (input: Partial<Agent>) => Promise<Agent | null>;
  updateAgent: (id: string, patch: Partial<Agent>) => Promise<void>;
  chatAgent: (id: string, message: string) => Promise<string>;
  clearAgentMessages: (id: string) => Promise<void>;
  refresh: () => Promise<void>;
  createApproval: (input: Partial<Approval>) => Promise<void>;
  decideApproval: (
    id: string,
    decision: "approved" | "rejected",
    editedPayload?: Record<string, string>
  ) => Promise<void>;
  updateConnection: (
    id: string,
    patch: { endpoint?: string; model?: string; apiKey?: string; clearKey?: boolean }
  ) => Promise<void>;
  testConnection: (id: string) => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [workspace, setWorkspace] = useState<WorkspaceState>(() =>
    readLocalWorkspace()
  );
  const [apiStatus, setApiStatus] = useState<ApiStatus | null>(null);
  const [mode, setMode] = useState<BackendMode>("connecting");
  const [locked, setLocked] = useState<boolean>(() => {
    const ws = readLocalWorkspace();
    return Boolean(ws.settings.lockEnabled && getLocalPasscodeHash() && !getAuthToken());
  });
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback(
    (message: string, tone: "ok" | "warn" | "err" = "ok") => {
      const id = uid("tst");
      setToasts((prev) => [...prev, { id, message, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const commitLocal = useCallback((updater: (prev: WorkspaceState) => WorkspaceState) => {
    setWorkspace((prev) => {
      const next = updater(prev);
      writeLocalWorkspace(next);
      return next;
    });
  }, []);

  const syncFromServer = useCallback(async () => {
    const { status, mode: nextMode } = await fetchApiStatus();
    setApiStatus(status);
    setMode(nextMode);

    if (nextMode === "local-api") {
      try {
        const res = await apiFetch("/api/v1/workspace");
        if (res.status === 401) {
          setLocked(true);
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as WorkspaceState;
          setWorkspace(data);
          writeLocalWorkspace(data);
          setLocked(false);
        }
      } catch {
        // remain on local cache
      }
    }
  }, []);

  useEffect(() => {
    syncFromServer();
    const id = setInterval(async () => {
      const { status, mode: nextMode } = await fetchApiStatus();
      setApiStatus(status);
      setMode(nextMode);
    }, 8000);
    return () => clearInterval(id);
  }, [syncFromServer]);

  const unlock = useCallback(
    async (passcode: string): Promise<boolean> => {
      if (mode === "local-api") {
        try {
          const res = await fetch(`${API_URL}/api/v1/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ passcode }),
          });
          if (!res.ok) {
            notify("Incorrect passcode", "err");
            return false;
          }
          const data = await res.json();
          setAuthToken(data.token || "");
          setLocked(false);
          await syncFromServer();
          notify("Workspace unlocked");
          return true;
        } catch {
          notify("Failed to reach API", "err");
          return false;
        }
      }
      const savedHash = getLocalPasscodeHash();
      const attempt = await sha256Hex(passcode);
      if (!savedHash || attempt === savedHash) {
        setAuthToken("local-unlocked");
        setLocked(false);
        notify("Workspace unlocked");
        return true;
      }
      notify("Incorrect passcode", "err");
      return false;
    },
    [mode, notify, syncFromServer]
  );

  const lockNow = useCallback(() => {
    if (!workspace.settings.lockEnabled) {
      notify("Enable a passcode in Settings first", "warn");
      return;
    }
    setAuthToken("");
    setLocked(true);
  }, [workspace.settings.lockEnabled, notify]);

  const configurePasscode = useCallback(
    async (enable: boolean, passcode = ""): Promise<boolean> => {
      if (enable && passcode.trim().length < 4) {
        notify("Passcode must be at least 4 characters", "err");
        return false;
      }
      if (mode === "local-api") {
        const res = await apiFetch("/api/v1/auth/passcode", {
          method: "POST",
          body: JSON.stringify({ enable, passcode }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          notify(err.error || "Failed to update passcode", "err");
          return false;
        }
        const data = await res.json();
        if (data.token) setAuthToken(data.token);
        if (!enable) setAuthToken("");
        await syncFromServer();
        notify(enable ? "Passcode lock enabled" : "Passcode lock disabled");
        return true;
      }

      if (enable) {
        const h = await sha256Hex(passcode.trim());
        setLocalPasscodeHash(h);
        setAuthToken("local-unlocked");
      } else {
        setLocalPasscodeHash("");
        setAuthToken("");
      }
      commitLocal((prev) => ({
        ...prev,
        settings: { ...prev.settings, lockEnabled: enable },
        activity: appendActivity(
          prev,
          "security",
          enable ? "Enabled operator passcode lock" : "Disabled passcode lock",
          "Browser security setting updated"
        ),
      }));
      notify(enable ? "Passcode lock enabled" : "Passcode lock disabled");
      return true;
    },
    [mode, notify, syncFromServer, commitLocal]
  );

  const updateSettings = useCallback(
    async (patch: Partial<Settings>) => {
      if (mode === "local-api") {
        const res = await apiFetch("/api/v1/settings", {
          method: "PATCH",
          body: JSON.stringify(patch),
        });
        if (res.ok) {
          const nextSettings = (await res.json()) as Settings;
          commitLocal((prev) => ({ ...prev, settings: nextSettings }));
          notify("Settings saved");
          return;
        }
      }
      commitLocal((prev) => ({
        ...prev,
        settings: normalizeSettingsPatch(prev.settings, patch),
      }));
      notify("Settings saved");
    },
    [mode, commitLocal, notify]
  );

  const replaceWorkspace = useCallback(
    async (
      action:
        | { mode: "reset_starter" }
        | { mode: "reset_empty" }
        | { workspace: WorkspaceState }
    ) => {
      if (mode === "local-api") {
        const res = await apiFetch("/api/v1/workspace", {
          method: "PUT",
          body: JSON.stringify(action),
        });
        if (res.ok) {
          const next = (await res.json()) as WorkspaceState;
          setWorkspace(next);
          writeLocalWorkspace(next);
          notify("Workspace updated");
          return;
        }
      }
      if ("workspace" in action) {
        setWorkspace(action.workspace);
        writeLocalWorkspace(action.workspace);
      } else {
        commitLocal((prev) => mergeResetWorkspace(prev, action.mode));
      }
      notify("Workspace updated");
    },
    [mode, commitLocal, notify]
  );

  const createTask = useCallback(
    async (input: Partial<Task>) => {
      if (mode === "local-api") {
        const res = await apiFetch("/api/v1/tasks", {
          method: "POST",
          body: JSON.stringify(input),
        });
        if (res.ok) {
          await syncFromServer();
          notify("Task added");
          return;
        }
      }
      const now = new Date().toISOString();
      const item: Task = {
        id: uid("tsk"),
        title: input.title || "Untitled task",
        department: input.department || "ops",
        priority: input.priority || "medium",
        status: input.status || "todo",
        dueDate: input.dueDate || now.slice(0, 10),
        notes: input.notes || "",
        createdAt: now,
        updatedAt: now,
      };
      commitLocal((prev) => ({
        ...prev,
        tasks: [item, ...prev.tasks],
        activity: appendActivity(prev, "task", "Added task", item.title),
      }));
      notify("Task added");
    },
    [mode, syncFromServer, commitLocal, notify]
  );

  const updateTask = useCallback(
    async (id: string, patch: Partial<Task>) => {
      if (mode === "local-api") {
        const res = await apiFetch(`/api/v1/tasks/${id}`, {
          method: "PATCH",
          body: JSON.stringify(patch),
        });
        if (res.ok) {
          const updated = (await res.json()) as Task;
          commitLocal((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) => (t.id === id ? updated : t)),
          }));
          return;
        }
      }
      const now = new Date().toISOString();
      commitLocal((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id ? { ...t, ...patch, updatedAt: now } : t
        ),
      }));
    },
    [mode, commitLocal]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      if (mode === "local-api") {
        await apiFetch(`/api/v1/tasks/${id}`, { method: "DELETE" });
      }
      commitLocal((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
      }));
      notify("Task deleted");
    },
    [mode, commitLocal, notify]
  );

  const createProspect = useCallback(
    async (input: Partial<Prospect>) => {
      if (mode === "local-api") {
        const res = await apiFetch("/api/v1/prospects", {
          method: "POST",
          body: JSON.stringify(input),
        });
        if (res.ok) {
          await syncFromServer();
          notify("Prospect added");
          return;
        }
      }
      const now = new Date().toISOString();
      const item: Prospect = {
        id: uid("prs"),
        company: input.company || "New Company",
        contactName: input.contactName || "",
        contactEmail: input.contactEmail || "",
        role: input.role || "",
        stage: input.stage || "lead",
        dealValue: Number(input.dealValue || 0),
        currency: input.currency || workspace.settings.currency,
        source: input.source || "Direct",
        nextAction: input.nextAction || "",
        nextActionDate: input.nextActionDate || "",
        notes: input.notes || "",
        tags: input.tags || [],
        lastContactedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      commitLocal((prev) => ({
        ...prev,
        prospects: [item, ...prev.prospects],
        activity: appendActivity(
          prev,
          "prospect",
          "Added prospect",
          `${item.company} (${item.currency} ${item.dealValue})`
        ),
      }));
      notify("Prospect added");
    },
    [mode, workspace.settings.currency, syncFromServer, commitLocal, notify]
  );

  const updateProspect = useCallback(
    async (id: string, patch: Partial<Prospect>) => {
      if (mode === "local-api") {
        const res = await apiFetch(`/api/v1/prospects/${id}`, {
          method: "PATCH",
          body: JSON.stringify(patch),
        });
        if (res.ok) {
          await syncFromServer();
          return;
        }
      }
      const now = new Date().toISOString();
      commitLocal((prev) => {
        const target = prev.prospects.find((p) => p.id === id);
        let activity = prev.activity;
        if (target && patch.stage && patch.stage !== target.stage) {
          activity = appendActivity(
            prev,
            "prospect",
            `Moved ${target.company}`,
            `${target.stage} → ${patch.stage}`
          );
        }
        return {
          ...prev,
          prospects: prev.prospects.map((p) =>
            p.id === id ? { ...p, ...patch, updatedAt: now } : p
          ),
          activity,
        };
      });
    },
    [mode, syncFromServer, commitLocal]
  );

  const deleteProspect = useCallback(
    async (id: string) => {
      if (mode === "local-api") {
        await apiFetch(`/api/v1/prospects/${id}`, { method: "DELETE" });
      }
      commitLocal((prev) => ({
        ...prev,
        prospects: prev.prospects.filter((p) => p.id !== id),
      }));
      notify("Prospect removed");
    },
    [mode, commitLocal, notify]
  );

  const createContent = useCallback(
    async (input: Partial<ContentPiece>) => {
      if (mode === "local-api") {
        const res = await apiFetch("/api/v1/content", {
          method: "POST",
          body: JSON.stringify(input),
        });
        if (res.ok) {
          await syncFromServer();
          notify("Content piece created");
          return;
        }
      }
      const now = new Date().toISOString();
      const item: ContentPiece = {
        id: uid("cnt"),
        title: input.title || "Untitled content",
        channel: input.channel || "LinkedIn",
        stage: input.stage || "idea",
        body: input.body || "",
        targetDate: input.targetDate || now.slice(0, 10),
        tags: input.tags || [],
        authorAgentId: input.authorAgentId || null,
        createdAt: now,
        updatedAt: now,
      };
      commitLocal((prev) => ({
        ...prev,
        content: [item, ...prev.content],
        activity: appendActivity(
          prev,
          "content",
          "Created content piece",
          `${item.channel}: ${item.title}`
        ),
      }));
      notify("Content piece created");
    },
    [mode, syncFromServer, commitLocal, notify]
  );

  const updateContent = useCallback(
    async (id: string, patch: Partial<ContentPiece>) => {
      if (mode === "local-api") {
        const res = await apiFetch(`/api/v1/content/${id}`, {
          method: "PATCH",
          body: JSON.stringify(patch),
        });
        if (res.ok) {
          const updated = (await res.json()) as ContentPiece;
          commitLocal((prev) => ({
            ...prev,
            content: prev.content.map((c) => (c.id === id ? updated : c)),
          }));
          return;
        }
      }
      const now = new Date().toISOString();
      commitLocal((prev) => ({
        ...prev,
        content: prev.content.map((c) =>
          c.id === id ? { ...c, ...patch, updatedAt: now } : c
        ),
      }));
    },
    [mode, commitLocal]
  );

  const deleteContent = useCallback(
    async (id: string) => {
      if (mode === "local-api") {
        await apiFetch(`/api/v1/content/${id}`, { method: "DELETE" });
      }
      commitLocal((prev) => ({
        ...prev,
        content: prev.content.filter((c) => c.id !== id),
      }));
      notify("Content deleted");
    },
    [mode, commitLocal, notify]
  );

  const createKnowledge = useCallback(
    async (input: Partial<KnowledgeDoc>) => {
      if (mode === "local-api") {
        const res = await apiFetch("/api/v1/knowledge", {
          method: "POST",
          body: JSON.stringify(input),
        });
        if (res.ok) {
          await syncFromServer();
          notify("Saved to Brain");
          return;
        }
      }
      const now = new Date().toISOString();
      const item: KnowledgeDoc = {
        id: uid("knw"),
        title: input.title || "Untitled Note",
        category: input.category || "SOP",
        content: input.content || "",
        tags: input.tags || [],
        pinned: Boolean(input.pinned),
        createdAt: now,
        updatedAt: now,
      };
      commitLocal((prev) => ({
        ...prev,
        knowledge: [item, ...prev.knowledge],
        activity: appendActivity(prev, "knowledge", "Added Brain document", item.title),
      }));
      notify("Saved to Brain");
    },
    [mode, syncFromServer, commitLocal, notify]
  );

  const updateKnowledge = useCallback(
    async (id: string, patch: Partial<KnowledgeDoc>) => {
      if (mode === "local-api") {
        const res = await apiFetch(`/api/v1/knowledge/${id}`, {
          method: "PATCH",
          body: JSON.stringify(patch),
        });
        if (res.ok) {
          const updated = (await res.json()) as KnowledgeDoc;
          commitLocal((prev) => ({
            ...prev,
            knowledge: prev.knowledge.map((k) => (k.id === id ? updated : k)),
          }));
          notify("Brain updated");
          return;
        }
      }
      const now = new Date().toISOString();
      commitLocal((prev) => ({
        ...prev,
        knowledge: prev.knowledge.map((k) =>
          k.id === id ? { ...k, ...patch, updatedAt: now } : k
        ),
      }));
      notify("Brain updated");
    },
    [mode, commitLocal, notify]
  );

  const deleteKnowledge = useCallback(
    async (id: string) => {
      if (mode === "local-api") {
        await apiFetch(`/api/v1/knowledge/${id}`, { method: "DELETE" });
      }
      commitLocal((prev) => ({
        ...prev,
        knowledge: prev.knowledge.filter((k) => k.id !== id),
      }));
      notify("Document removed");
    },
    [mode, commitLocal, notify]
  );

  const createTransaction = useCallback(
    async (input: Partial<Transaction>) => {
      if (mode === "local-api") {
        const res = await apiFetch("/api/v1/ledger", {
          method: "POST",
          body: JSON.stringify(input),
        });
        if (res.ok) {
          await syncFromServer();
          notify("Ledger entry added");
          return;
        }
      }
      const now = new Date().toISOString();
      const item: Transaction = {
        id: uid("trx"),
        type: input.type || "retainer",
        clientOrVendor: input.clientOrVendor || "",
        description: input.description || "",
        amount: Number(input.amount || 0),
        currency: input.currency || workspace.settings.currency,
        status: input.status || "draft",
        date: input.date || now.slice(0, 10),
        createdAt: now,
      };
      commitLocal((prev) => ({
        ...prev,
        transactions: [item, ...prev.transactions],
        activity: appendActivity(
          prev,
          "cash",
          "Recorded ledger item",
          `${item.clientOrVendor} · ${item.currency} ${item.amount}`
        ),
      }));
      notify("Ledger entry added");
    },
    [mode, workspace.settings.currency, syncFromServer, commitLocal, notify]
  );

  const updateTransaction = useCallback(
    async (id: string, patch: Partial<Transaction>) => {
      if (mode === "local-api") {
        const res = await apiFetch(`/api/v1/ledger/${id}`, {
          method: "PATCH",
          body: JSON.stringify(patch),
        });
        if (res.ok) {
          const updated = (await res.json()) as Transaction;
          commitLocal((prev) => ({
            ...prev,
            transactions: prev.transactions.map((t) => (t.id === id ? updated : t)),
          }));
          return;
        }
      }
      commitLocal((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) =>
          t.id === id ? { ...t, ...patch } : t
        ),
      }));
    },
    [mode, commitLocal]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      if (mode === "local-api") {
        await apiFetch(`/api/v1/ledger/${id}`, { method: "DELETE" });
      }
      commitLocal((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
      notify("Ledger entry deleted");
    },
    [mode, commitLocal, notify]
  );

  const createAgent = useCallback(
    async (input: Partial<Agent>): Promise<Agent | null> => {
      if (mode === "local-api") {
        const res = await apiFetch("/api/v1/agents", {
          method: "POST",
          body: JSON.stringify(input),
        });
        if (res.ok) {
          const created = (await res.json()) as Agent;
          await syncFromServer();
          notify(`Agent ${created.name} created`);
          return created;
        }
      }
      const now = new Date().toISOString();
      const item: Agent = {
        id: uid("agt"),
        name: input.name || "Specialist",
        role: input.role || "Agent",
        department: input.department || "ops",
        avatar: input.avatar || "◆",
        autonomy: input.autonomy || "approval",
        model: input.model || "claude-sonnet-4-5",
        systemPrompt: input.systemPrompt || "You are an Agentcy specialist agent.",
        status: "idle",
        lastActiveAt: now,
        messages: [],
      };
      commitLocal((prev) => ({
        ...prev,
        agents: [...prev.agents, item],
        activity: appendActivity(
          prev,
          "agent",
          "Created agent",
          `${item.name} (${item.role})`
        ),
      }));
      notify(`Agent ${item.name} created`);
      return item;
    },
    [mode, syncFromServer, commitLocal, notify]
  );

  const updateAgent = useCallback(
    async (id: string, patch: Partial<Agent>) => {
      if (mode === "local-api") {
        const res = await apiFetch(`/api/v1/agents/${id}`, {
          method: "PATCH",
          body: JSON.stringify(patch),
        });
        if (res.ok) {
          const updated = (await res.json()) as Agent;
          commitLocal((prev) => ({
            ...prev,
            agents: prev.agents.map((a) => (a.id === id ? updated : a)),
          }));
          notify("Agent updated");
          return;
        }
      }
      commitLocal((prev) => ({
        ...prev,
        agents: prev.agents.map((a) => (a.id === id ? { ...a, ...patch } : a)),
      }));
      notify("Agent updated");
    },
    [mode, commitLocal, notify]
  );

  const chatAgent = useCallback(
    async (id: string, message: string): Promise<string> => {
      if (mode === "local-api") {
        const res = await apiFetch(`/api/v1/agents/${id}/chat`, {
          method: "POST",
          body: JSON.stringify({ message }),
        });
        if (res.ok) {
          const data = await res.json();
          await syncFromServer();
          if (data.approval) {
            notify("Approval request queued", "warn");
          }
          return data.reply?.content || data.assistantMessage?.content || "Done.";
        }
      }
      const agent = workspace.agents.find((a) => a.id === id);
      if (!agent) return "";
      const { workspace: nextWs, approval } = await runChatLocallyOrServerless(
        workspace,
        agent,
        message,
        mode
      );
      setWorkspace(nextWs);
      writeLocalWorkspace(nextWs);
      if (approval) notify("Approval request queued", "warn");
      const updated = nextWs.agents.find((a) => a.id === id);
      return updated?.messages.slice(-1)[0]?.content || "";
    },
    [mode, workspace, syncFromServer, notify]
  );

  const clearAgentMessages = useCallback(
    async (id: string) => {
      if (mode === "local-api") {
        await apiFetch(`/api/v1/agents/${id}/messages`, { method: "DELETE" });
      }
      commitLocal((prev) => ({
        ...prev,
        agents: prev.agents.map((a) =>
          a.id === id ? { ...a, messages: [], status: "idle" } : a
        ),
      }));
      notify("Thread cleared");
    },
    [mode, commitLocal, notify]
  );

  const createApproval = useCallback(
    async (input: Partial<Approval>) => {
      if (mode === "local-api") {
        const res = await apiFetch("/api/v1/approvals", {
          method: "POST",
          body: JSON.stringify(input),
        });
        if (res.ok) {
          await syncFromServer();
          notify("Queued for approval", "warn");
          return;
        }
      }
      const now = new Date().toISOString();
      const item: Approval = {
        id: uid("apr"),
        title: input.title || "Operator approval request",
        description: input.description || "",
        agentId: input.agentId || "agt_atlas",
        agentName: input.agentName || "Atlas",
        actionType: input.actionType || "send_outreach",
        payload: input.payload || {},
        status: "pending",
        createdAt: now,
        decidedAt: null,
      };
      commitLocal((prev) => ({
        ...prev,
        approvals: [item, ...prev.approvals],
        activity: appendActivity(prev, "approval", "Queued approval", item.title, item.agentName),
      }));
      notify("Queued for approval", "warn");
    },
    [mode, syncFromServer, commitLocal, notify]
  );

  const decideApproval = useCallback(
    async (
      id: string,
      decision: "approved" | "rejected",
      editedPayload?: Record<string, string>
    ) => {
      if (mode === "local-api") {
        const res = await apiFetch(`/api/v1/approvals/${id}/decide`, {
          method: "POST",
          body: JSON.stringify({ decision, payload: editedPayload }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.workspace) {
            setWorkspace(data.workspace);
            writeLocalWorkspace(data.workspace);
          } else {
            await syncFromServer();
          }
          notify(
            decision === "approved" ? "Approved & executed" : "Approval rejected",
            decision === "approved" ? "ok" : "warn"
          );
          return;
        }
      }

      const now = new Date().toISOString();
      commitLocal((prev) => {
        let decidedItem: Approval | null = null;
        const approvals = prev.approvals.map((a) => {
          if (a.id !== id) return a;
          decidedItem = {
            ...a,
            payload: editedPayload ? { ...a.payload, ...editedPayload } : a.payload,
            status: decision,
            decidedAt: now,
          };
          return decidedItem;
        });

        let nextWs: WorkspaceState = {
          ...prev,
          approvals,
          agents: prev.agents.map((ag) => {
            if (!decidedItem || ag.id !== decidedItem.agentId) return ag;
            const stillPending = approvals.some(
              (a) => a.agentId === ag.id && a.status === "pending"
            );
            return { ...ag, status: stillPending ? "waiting_approval" : "idle" };
          }),
        };

        if (decidedItem && decision === "approved") {
          nextWs = applyApprovalSideEffects(nextWs, decidedItem);
        } else if (decidedItem) {
          nextWs = {
            ...nextWs,
            activity: appendActivity(
              nextWs,
              "approval",
              "Rejected agent action",
              (decidedItem as Approval).title
            ),
          };
        }
        return nextWs;
      });
      notify(
        decision === "approved" ? "Approved & executed" : "Approval rejected",
        decision === "approved" ? "ok" : "warn"
      );
    },
    [mode, syncFromServer, commitLocal, notify]
  );

  const updateConnection = useCallback(
    async (
      id: string,
      patch: { endpoint?: string; model?: string; apiKey?: string; clearKey?: boolean }
    ) => {
      if (mode === "local-api") {
        const res = await apiFetch(`/api/v1/connections/${id}`, {
          method: "POST",
          body: JSON.stringify(patch),
        });
        if (res.ok) {
          const updated = (await res.json()) as Connection;
          commitLocal((prev) => ({
            ...prev,
            connections: prev.connections.map((c) => (c.id === id ? updated : c)),
          }));
          notify("Connection updated");
          return;
        }
      }
      commitLocal((prev) => ({
        ...prev,
        connections: prev.connections.map((c) => {
          if (c.id !== id) return c;
          const nextBase = {
            ...c,
            endpoint: patch.endpoint ?? c.endpoint,
            model: patch.model ?? c.model,
          };
          return sanitizeConnectionLocal(nextBase, patch.apiKey, patch.clearKey);
        }),
      }));
      notify("Connection updated");
    },
    [mode, commitLocal, notify]
  );

  const testConnection = useCallback(
    async (id: string) => {
      if (mode === "local-api") {
        const res = await apiFetch(`/api/v1/connections/${id}/test`, {
          method: "POST",
        });
        if (res.ok) {
          const updated = (await res.json()) as Connection;
          commitLocal((prev) => ({
            ...prev,
            connections: prev.connections.map((c) => (c.id === id ? updated : c)),
          }));
          notify(
            `${updated.name}: ${updated.lastMessage}`,
            updated.status === "connected" ? "ok" : "warn"
          );
          return;
        }
      }

      const con = workspace.connections.find((c) => c.id === id);
      if (!con) return;
      const secrets = readLocalSecrets();
      const now = new Date().toISOString();
      let status: Connection["status"] = con.status;
      let message = con.lastMessage;

      if (mode === "vercel-local") {
        try {
          const res = await fetch(`${API_URL}/api/v1/test-connection`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              provider: con.provider,
              apiKey: secrets[id] || "",
              endpoint: con.endpoint,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            status = data.status;
            message = data.message;
          }
        } catch {
          status = "error";
          message = "Unable to test connection";
        }
      } else {
        status = secrets[id] ? "configured" : "not_configured";
        message = secrets[id]
          ? "Saved locally (API offline)"
          : "No API key saved";
      }

      commitLocal((prev) => ({
        ...prev,
        connections: prev.connections.map((c) =>
          c.id === id
            ? { ...c, status, lastMessage: message, lastCheckedAt: now }
            : c
        ),
      }));
      notify(`${con.name}: ${message}`, status === "connected" ? "ok" : "warn");
    },
    [mode, workspace.connections, commitLocal, notify]
  );

  return (
    <WorkspaceContext.Provider
      value={{
        workspace,
        apiStatus,
        mode,
        locked,
        toasts,
        notify,
        unlock,
        lockNow,
        configurePasscode,
        updateSettings,
        replaceWorkspace,
        createTask,
        updateTask,
        deleteTask,
        createProspect,
        updateProspect,
        deleteProspect,
        createContent,
        updateContent,
        deleteContent,
        createKnowledge,
        updateKnowledge,
        deleteKnowledge,
        createTransaction,
        updateTransaction,
        deleteTransaction,
        createAgent,
        updateAgent,
        chatAgent,
        clearAgentMessages,
        refresh: syncFromServer,
        createApproval,
        decideApproval,
        updateConnection,
        testConnection,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}
