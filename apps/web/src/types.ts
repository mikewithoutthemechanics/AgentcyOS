export type Department = "prospects" | "content" | "agents" | "knowledge" | "cash" | "ops";
export type Priority = "high" | "medium" | "low";
export type TaskStatus = "todo" | "in_progress" | "done";
export type ProspectStage = "lead" | "qualified" | "discovery" | "proposal" | "won" | "lost";
export type ContentStage = "idea" | "drafting" | "review" | "scheduled" | "published";
export type ContentChannel = "LinkedIn" | "X" | "Newsletter" | "Case Study" | "Blog";
export type AutonomyMode = "approval" | "draft" | "auto";
export type ApprovalStatus = "pending" | "approved" | "rejected";

export interface ApprovalPolicy {
  outboundEmail: boolean;
  publishContent: boolean;
  pipelineStageWonLost: boolean;
  billingInvoiceSend: boolean;
  knowledgeDelete: boolean;
}

export interface Settings {
  workspaceName: string;
  operatorName: string;
  operatorRole: string;
  currency: string;
  approvalPolicy: ApprovalPolicy;
  lockEnabled: boolean;
}

export interface Task {
  id: string;
  title: string;
  department: Department;
  priority: Priority;
  status: TaskStatus;
  dueDate: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Prospect {
  id: string;
  company: string;
  contactName: string;
  contactEmail: string;
  role: string;
  stage: ProspectStage;
  dealValue: number;
  currency: string;
  source: string;
  nextAction: string;
  nextActionDate: string;
  notes: string;
  tags: string[];
  lastContactedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContentPiece {
  id: string;
  title: string;
  channel: ContentChannel;
  stage: ContentStage;
  body: string;
  targetDate: string;
  tags: string[];
  authorAgentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeDoc {
  id: string;
  title: string;
  category: string;
  content: string;
  tags: string[];
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  agentId: string;
  role: "user" | "assistant" | "system";
  content: string;
  citations?: string[];
  approvalId?: string;
  tokensUsed?: number;
  costUsd?: number;
  createdAt: string;
}

export interface Agent {
  id: string;
  name: string;
  role: string;
  department: Department;
  avatar: string;
  autonomy: AutonomyMode;
  model: string;
  systemPrompt: string;
  status: "idle" | "running" | "waiting_approval";
  lastActiveAt: string;
  messages: ChatMessage[];
}

export interface Approval {
  id: string;
  title: string;
  description: string;
  agentId: string;
  agentName: string;
  actionType: "send_outreach" | "publish_content" | "send_invoice" | "update_pipeline" | "archive_doc";
  payload: Record<string, string>;
  status: ApprovalStatus;
  createdAt: string;
  decidedAt: string | null;
}

export interface Connection {
  id: string;
  name: string;
  category: "llm" | "infrastructure" | "channel" | "deployment";
  provider: string;
  status: "connected" | "configured" | "not_configured" | "error";
  endpoint: string;
  apiKeyMasked: string;
  hasKey: boolean;
  model: string;
  lastCheckedAt: string | null;
  lastMessage: string;
}

export interface Transaction {
  id: string;
  type: "retainer" | "project" | "expense";
  clientOrVendor: string;
  description: string;
  amount: number;
  currency: string;
  status: "paid" | "sent" | "draft" | "overdue";
  date: string;
  createdAt: string;
}

export interface AIUsage {
  id: string;
  agentId: string;
  agentName: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  createdAt: string;
}

export interface ActivityEvent {
  id: string;
  kind: string;
  title: string;
  detail: string;
  actor: string;
  createdAt: string;
}

export interface WorkspaceState {
  version: number;
  settings: Settings;
  tasks: Task[];
  prospects: Prospect[];
  content: ContentPiece[];
  knowledge: KnowledgeDoc[];
  agents: Agent[];
  approvals: Approval[];
  connections: Connection[];
  transactions: Transaction[];
  aiUsage: AIUsage[];
  activity: ActivityEvent[];
}

export interface ApiStatus {
  status: string;
  service: string;
  version: string;
  uptime: string;
  go: string;
  platform: string;
  persistence?: string;
  postgres?: string;
  redis?: string;
  time: string;
}
