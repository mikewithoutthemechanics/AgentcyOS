import http from "node:http";
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, ".agentcyos");
const DATA_FILE = path.join(DATA_DIR, "state.json");
const SECRET_FILE = path.join(DATA_DIR, "secret.key");

const PORT = Number(process.env.API_PORT || 8801);
const HOST = process.env.API_HOST || "127.0.0.1";
const DATABASE_URL =
  process.env.DATABASE_URL ||
  "postgres://agentcy:agentcy_dev_password@127.0.0.1:5432/agentcyos?sslmode=disable";
const REDIS_URL = process.env.REDIS_URL || "redis://127.0.0.1:6379/0";

const startTime = Date.now();

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function getSecretKey() {
  if (process.env.SECRET_KEY) return process.env.SECRET_KEY;
  ensureDir(DATA_DIR);
  if (fs.existsSync(SECRET_FILE)) {
    return fs.readFileSync(SECRET_FILE, "utf8").trim();
  }
  const key = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(SECRET_FILE, key, { mode: 0o600 });
  return key;
}

const SECRET_KEY = getSecretKey();

function formatUptime(ms) {
  const totalSec = ms / 1000;
  if (totalSec < 60) return `${totalSec.toFixed(1)}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  if (mins < 60) return `${mins}m${secs}s`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h${mins % 60}m${secs}s`;
}

function uid(prefix) {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

function maskKey(key) {
  if (!key) return "";
  if (key.length <= 8) return "••••••••";
  return `${key.slice(0, 6)}••••${key.slice(-4)}`;
}

function hashPasscode(passcode) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(passcode, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPasscode(passcode, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, hash] = stored.split(":");
  const computed = crypto.scryptSync(passcode, salt, 32);
  const expected = Buffer.from(hash, "hex");
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SECRET_KEY)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  const expectedSig = crypto
    .createHmac("sha256", SECRET_KEY)
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (data.exp && Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function createInitialState() {
  const now = new Date();
  const iso = (offsetHours = 0) =>
    new Date(now.getTime() + offsetHours * 3600_000).toISOString();
  const day = (offsetDays = 0) =>
    new Date(now.getTime() + offsetDays * 86400_000).toISOString().slice(0, 10);

  return {
    version: 1,
    settings: {
      workspaceName: "Agentcy",
      operatorName: "Michael",
      operatorRole: "Managing Partner",
      currency: "ZAR",
      approvalPolicy: {
        outboundEmail: true,
        publishContent: true,
        pipelineStageWonLost: false,
        billingInvoiceSend: true,
        knowledgeDelete: true,
      },
      lockEnabled: false,
    },
    auth: {
      passcodeHash: "",
    },
    tasks: [
      {
        id: "tsk_1",
        title: "Review 2 pending agent approvals before noon",
        department: "ops",
        priority: "high",
        status: "todo",
        dueDate: day(0),
        notes: "Scout drafted follow-up for KZN Compliance Group; Quill queued LinkedIn post.",
        createdAt: iso(-5),
        updatedAt: iso(-5),
      },
      {
        id: "tsk_2",
        title: "Finalize POPIA audit automation scope for Cape MedTech",
        department: "prospects",
        priority: "high",
        status: "in_progress",
        dueDate: day(1),
        notes: "Discovery call went well — send 3-tier retainer proposal.",
        createdAt: iso(-20),
        updatedAt: iso(-2),
      },
      {
        id: "tsk_3",
        title: "Record 3-minute walkthrough of compliance triage workflow",
        department: "content",
        priority: "medium",
        status: "todo",
        dueDate: day(2),
        notes: "Attach to Thursday LinkedIn case study post.",
        createdAt: iso(-30),
        updatedAt: iso(-30),
      },
      {
        id: "tsk_4",
        title: "Follow up on Meridian Wealth March retainer invoice",
        department: "cash",
        priority: "medium",
        status: "todo",
        dueDate: day(1),
        notes: "Invoice sent 7 days ago.",
        createdAt: iso(-48),
        updatedAt: iso(-12),
      },
      {
        id: "tsk_5",
        title: "Update Brain SOP with new onboarding checklist",
        department: "knowledge",
        priority: "low",
        status: "done",
        dueDate: day(-1),
        notes: "Standardized Day-1 access & approval setup.",
        createdAt: iso(-72),
        updatedAt: iso(-10),
      },
    ],
    prospects: [
      {
        id: "prs_1",
        company: "KZN Compliance Group",
        contactName: "Nadia Pillay",
        contactEmail: "nadia@kzncompliance.co.za",
        role: "Head of Operations",
        stage: "proposal",
        dealValue: 48000,
        currency: "ZAR",
        source: "LinkedIn Inbound",
        nextAction: "Send revised SLA & rollout timeline",
        nextActionDate: day(0),
        notes: "Needs automated FIC & POPIA document triage for 18 advisors.",
        tags: ["compliance", "retainer", "regulated-smb"],
        lastContactedAt: iso(-72),
        createdAt: iso(-240),
        updatedAt: iso(-12),
      },
      {
        id: "prs_2",
        company: "Cape MedTech Partners",
        contactName: "Dr. Johan van der Merwe",
        contactEmail: "johan@capemedtech.co.za",
        role: "Managing Director",
        stage: "discovery",
        dealValue: 65000,
        currency: "ZAR",
        source: "Referral",
        nextAction: "Deliver discovery recap & pilot proposal",
        nextActionDate: day(1),
        notes: "High urgency on clinical supplier compliance & SOP indexing.",
        tags: ["healthcare", "knowledge-ops"],
        lastContactedAt: iso(-24),
        createdAt: iso(-180),
        updatedAt: iso(-24),
      },
      {
        id: "prs_3",
        company: "Durban Freight & Customs",
        contactName: "Thabo Mkhize",
        contactEmail: "t.mkhize@durbanfreight.co.za",
        role: "Operations Director",
        stage: "qualified",
        dealValue: 38000,
        currency: "ZAR",
        source: "Cold Outbound",
        nextAction: "Book 20-min workflow diagnostic",
        nextActionDate: day(2),
        notes: "Manual customs manifest reconciliation taking 14 hrs/week.",
        tags: ["logistics", "automation"],
        lastContactedAt: iso(-96),
        createdAt: iso(-120),
        updatedAt: iso(-48),
      },
      {
        id: "prs_4",
        company: "Meridian Wealth Advisors",
        contactName: "Claire Botha",
        contactEmail: "claire@meridianwealth.co.za",
        role: "Partner",
        stage: "won",
        dealValue: 42000,
        currency: "ZAR",
        source: "Partner Network",
        nextAction: "Monthly KPI check-in",
        nextActionDate: day(5),
        notes: "Active compliance ops retainer — Phase 1 live.",
        tags: ["fsp", "active-client"],
        lastContactedAt: iso(-16),
        createdAt: iso(-720),
        updatedAt: iso(-16),
      },
      {
        id: "prs_5",
        company: "Apex Precision Manufacturing",
        contactName: "Rohan Naidoo",
        contactEmail: "rohan@apexprecision.co.za",
        role: "GM",
        stage: "lead",
        dealValue: 32000,
        currency: "ZAR",
        source: "Newsletter",
        nextAction: "Qualify ISO-9001 audit pain points",
        nextActionDate: day(3),
        notes: "Downloaded compliance ops checklist.",
        tags: ["iso", "lead"],
        lastContactedAt: null,
        createdAt: iso(-36),
        updatedAt: iso(-36),
      },
    ],
    content: [
      {
        id: "cnt_1",
        title: "Why Regulated SMBs Waste 15 Hours/Week on Manual Evidence Packs",
        channel: "LinkedIn",
        stage: "review",
        body: "Every regulated SMB we audit has the same hidden bottleneck:\n\nNot the regulation itself — the manual chasing of evidence across email, PDFs, and spreadsheets.\n\nWhen we replaced manual evidence collection with an approval-gated AI workflow for a 12-person financial advisory firm:\n• Prep time dropped from 14 hrs/month to 45 mins\n• Every outbound client request still required 1-click partner sign-off\n• Zero missed audit trails\n\nLocal-first, auditable, human-approved. That is how compliance automation actually ships.",
        targetDate: day(1),
        tags: ["compliance", "case-study", "linkedin"],
        authorAgentId: "agt_quill",
        createdAt: iso(-18),
        updatedAt: iso(-3),
      },
      {
        id: "cnt_2",
        title: "The Approval Gate Pattern: Letting Agents Draft Without Risk",
        channel: "Newsletter",
        stage: "drafting",
        body: "Solo operators don't want autonomous chaos — they want leverage without waking up to an email sent to a VIP client.\n\nIn AgentcyOS, every irreversible action (outreach, publishing, invoices) lands in an Approval Queue first...",
        targetDate: day(4),
        tags: ["agents", "architecture"],
        authorAgentId: "agt_quill",
        createdAt: iso(-40),
        updatedAt: iso(-10),
      },
      {
        id: "cnt_3",
        title: "5 Compliance Workflows Worth Automating First (VAT-Inclusive Scope)",
        channel: "Case Study",
        stage: "published",
        body: "Published summary of our top 5 high-ROI compliance automation modules for South African SMBs.",
        targetDate: day(-5),
        tags: ["offers", "smb"],
        authorAgentId: "agt_quill",
        createdAt: iso(-140),
        updatedAt: iso(-120),
      },
      {
        id: "cnt_4",
        title: "Breakdown: Building a Local-First Agency Command Center",
        channel: "X",
        stage: "idea",
        body: "Thread outline comparing fragmented SaaS tabs vs a single-operator OS.",
        targetDate: day(6),
        tags: ["founder", "os"],
        authorAgentId: "agt_quill",
        createdAt: iso(-12),
        updatedAt: iso(-12),
      },
    ],
    knowledge: [
      {
        id: "knw_1",
        title: "Agentcy Core Offer: Automated Compliance Ops for Regulated SMBs",
        category: "Offer & Pricing",
        content:
          "# Core Offer Architecture\n\nTarget: Regulated SMBs (FSPs, medical practices, logistics/customs, legal/accounting firms, 10–100 staff).\n\n## Tiers (VAT-Inclusive ZAR)\n1. **Workflow Diagnostic & Audit** — R18,500 once-off (10 business days)\n2. **Compliance Ops Sprint** — R42,000 setup + R19,500/mo retainer\n3. **Managed Department OS** — R65,000 setup + R32,000/mo retainer\n\n## Guarantee\nIf the deployed workflow does not save at least 10 verified operator hours in the first 30 days, we work free until it does.\n\nRelated: [[Discovery Call Qualification SOP]] · [[14-Day Pilot Rollout & Onboarding Playbook]]",
        tags: ["offer", "pricing", "compliance"],
        pinned: true,
        createdAt: iso(-400),
        updatedAt: iso(-20),
      },
      {
        id: "knw_2",
        title: "Discovery Call Qualification SOP",
        category: "SOP",
        content:
          "# 20-Minute Discovery Call Checklist\n\n1. Quantify current weekly hours spent on evidence gathering, onboarding, or reconciliation.\n2. Identify regulatory driver (FSCA, POPIA, SARS, ISO, HPCSA).\n3. Confirm decision maker and approval workflow owner.\n4. Map existing systems (SharePoint, Google Workspace, Xero, email).\n5. Propose 14-day pilot scope with measurable time-saved metric.\n\nRelated: [[Agentcy Core Offer: Automated Compliance Ops for Regulated SMBs]] · [[POPIA & FSCA Evidence Pack Architecture]]",
        tags: ["sales", "sop", "discovery", "popia"],
        pinned: true,
        createdAt: iso(-350),
        updatedAt: iso(-48),
      },
      {
        id: "knw_3",
        title: "Human-in-the-Loop Approval Policy",
        category: "Playbook",
        content:
          "# Agent Governance Rules\n\n- **Never auto-send** external emails, LinkedIn DMs, or client invoices.\n- **Always cite** internal Knowledge Brain sources when quoting pricing or SLAs.\n- **Log** every AI run's token usage and cost to the Usage Ledger.\n\nRelated: [[Outbound Messaging Angles (Regulated SMBs)]] · [[14-Day Pilot Rollout & Onboarding Playbook]]",
        tags: ["governance", "approvals", "agents"],
        pinned: false,
        createdAt: iso(-200),
        updatedAt: iso(-72),
      },
      {
        id: "knw_4",
        title: "Outbound Messaging Angles (Regulated SMBs)",
        category: "Prompt",
        content:
          "# High-Converting Angles\n\n- **Angle A (Audit Dread):** Replace last-minute audit scrambles with continuous evidence capture.\n- **Angle B (Advisor Capacity):** Give senior staff back 10+ hrs/week without adding headcount.\n- **Angle C (Approval Safety):** AI prepares every pack; your compliance officer approves with one click.\n\nRelated: [[Agentcy Core Offer: Automated Compliance Ops for Regulated SMBs]] · [[Human-in-the-Loop Approval Policy]]",
        tags: ["outbound", "copywriting", "prompts", "compliance"],
        pinned: false,
        createdAt: iso(-150),
        updatedAt: iso(-24),
      },
      {
        id: "knw_5",
        title: "14-Day Pilot Rollout & Onboarding Playbook",
        category: "Playbook",
        content:
          "# 14-Day Delivery Blueprint\n\n- **Days 1–3:** Intake access, baseline time tracking, and compliance folder audit.\n- **Days 4–9:** Deploy triage pipeline + approval queue inside client workspace.\n- **Days 10–14:** Shadow run with partner sign-off and verified hours-saved report.\n\nRelated: [[POPIA & FSCA Evidence Pack Architecture]] · [[Human-in-the-Loop Approval Policy]]",
        tags: ["onboarding", "sop", "compliance", "approvals"],
        pinned: false,
        createdAt: iso(-110),
        updatedAt: iso(-18),
      },
      {
        id: "knw_6",
        title: "POPIA & FSCA Evidence Pack Architecture",
        category: "Client Intel",
        content:
          "# Compliance Workflow Spec\n\nAutomated evidence collection for Financial Services Providers (FSCA) and healthcare/legal SMBs (POPIA):\n- Weekly inbox + SharePoint document classification\n- Missing FICA / consent gap alerts\n- Audit-ready ZIP & PDF pack prepared for 1-click compliance officer sign-off.\n\nRelated: [[14-Day Pilot Rollout & Onboarding Playbook]]",
        tags: ["popia", "fsca", "compliance", "agents"],
        pinned: false,
        createdAt: iso(-90),
        updatedAt: iso(-14),
      },
    ],
    agents: [
      {
        id: "agt_atlas",
        name: "Atlas",
        role: "Chief of Staff",
        department: "ops",
        avatar: "◈",
        autonomy: "approval",
        model: "claude-sonnet-4-5",
        systemPrompt:
          "You are Atlas, Chief of Staff for Agentcy. Synthesize daily priorities across pipeline, cash, content, and tasks. Be crisp, executive, and actionable.",
        status: "idle",
        lastActiveAt: iso(-2),
        messages: [
          {
            id: "msg_1",
            agentId: "agt_atlas",
            role: "assistant",
            content:
              "Good morning Michael. Today's operating picture:\n• 2 items are waiting in your Approval Queue (KZN Compliance follow-up & LinkedIn case study).\n• Active pipeline sits at R183,000 across 4 open opportunities.\n• Meridian Wealth retainer (R42,000) is awaiting payment confirmation.\n\nAsk me to prioritize your day, prep for a call, or audit bottlenecks.",
            citations: ["Agentcy Core Offer: Automated Compliance Ops for Regulated SMBs"],
            createdAt: iso(-2),
          },
        ],
      },
      {
        id: "agt_scout",
        name: "Scout",
        role: "Outbound & Pipeline",
        department: "prospects",
        avatar: "◎",
        autonomy: "approval",
        model: "claude-sonnet-4-5",
        systemPrompt:
          "You are Scout, Outbound & Pipeline specialist for Agentcy. Draft high-signal, concise outreach grounded in Brain offers and prospect notes. Queue external emails for operator approval.",
        status: "waiting_approval",
        lastActiveAt: iso(-3),
        messages: [
          {
            id: "msg_2",
            agentId: "agt_scout",
            role: "assistant",
            content:
              "I reviewed KZN Compliance Group (Nadia Pillay). Since she needs automated FIC & POPIA document triage for 18 advisors, I drafted a concise SLA follow-up and placed it in your Approval Queue.",
            citations: [
              "Agentcy Core Offer: Automated Compliance Ops for Regulated SMBs",
              "Outbound Messaging Angles (Regulated SMBs)",
            ],
            approvalId: "apr_1",
            createdAt: iso(-3),
          },
        ],
      },
      {
        id: "agt_quill",
        name: "Quill",
        role: "Content Engine",
        department: "content",
        avatar: "✦",
        autonomy: "approval",
        model: "gpt-4o",
        systemPrompt:
          "You are Quill, Content Editor for Agentcy. Write crisp, high-trust LinkedIn posts, newsletters, and case studies for regulated SMB founders.",
        status: "waiting_approval",
        lastActiveAt: iso(-3),
        messages: [
          {
            id: "msg_3",
            agentId: "agt_quill",
            role: "assistant",
            content:
              "Drafted \"Why Regulated SMBs Waste 15 Hours/Week on Manual Evidence Packs\" for LinkedIn and queued it for your review & approval before publishing.",
            approvalId: "apr_2",
            createdAt: iso(-3),
          },
        ],
      },
      {
        id: "agt_forge",
        name: "Forge",
        role: "Delivery Architect",
        department: "knowledge",
        avatar: "⬡",
        autonomy: "draft",
        model: "claude-sonnet-4-5",
        systemPrompt:
          "You are Forge, Delivery Architect. Design practical, local-first automation scopes, SOPs, and integration plans grounded in our Knowledge Brain.",
        status: "idle",
        lastActiveAt: iso(-18),
        messages: [
          {
            id: "msg_4",
            agentId: "agt_forge",
            role: "assistant",
            content:
              "Ready to scope client architectures, draft SOPs, or break down technical delivery milestones for Cape MedTech or KZN Compliance.",
            citations: ["Discovery Call Qualification SOP"],
            createdAt: iso(-18),
          },
        ],
      },
      {
        id: "agt_ledger",
        name: "Ledger",
        role: "Cash & Ops",
        department: "cash",
        avatar: "◇",
        autonomy: "approval",
        model: "llama-3.3-70b-versatile",
        systemPrompt:
          "You are Ledger, Finance & Usage analyst for Agentcy. Track cashflow, unpaid invoices, retainers, and AI model spend.",
        status: "idle",
        lastActiveAt: iso(-12),
        messages: [
          {
            id: "msg_5",
            agentId: "agt_ledger",
            role: "assistant",
            content:
              "Cash pulse ready. Ask me for an overdue invoice summary, net margin check, or AI burn breakdown.",
            createdAt: iso(-12),
          },
        ],
      },
    ],
    approvals: [
      {
        id: "apr_1",
        title: "Send SLA follow-up email to Nadia Pillay (KZN Compliance Group)",
        description:
          "Scout prepared a proposal follow-up referencing the 10-hour/month guarantee and rollout timeline.",
        agentId: "agt_scout",
        agentName: "Scout",
        actionType: "send_outreach",
        payload: {
          prospectId: "prs_1",
          to: "nadia@kzncompliance.co.za",
          subject: "KZN Compliance Ops — Rollout Timeline & SLA",
          body: "Hi Nadia,\n\nFollowing up on our POPIA & FIC triage scope for your 18 advisors. Attached is the 14-day pilot rollout plan (R42,000 setup + R19,500/mo retainer, backed by our 10-hour monthly savings guarantee).\n\nHappy to jump on a 15-minute call Thursday to lock in kickoff.\n\nBest,\nMichael · Agentcy",
        },
        status: "pending",
        createdAt: iso(-3),
        decidedAt: null,
      },
      {
        id: "apr_2",
        title: "Schedule LinkedIn Post: Manual Evidence Packs Case Study",
        description:
          "Quill moved this LinkedIn piece to Review and requests sign-off to schedule it.",
        agentId: "agt_quill",
        agentName: "Quill",
        actionType: "publish_content",
        payload: {
          contentId: "cnt_1",
          channel: "LinkedIn",
          targetStage: "scheduled",
          title: "Why Regulated SMBs Waste 15 Hours/Week on Manual Evidence Packs",
        },
        status: "pending",
        createdAt: iso(-3),
        decidedAt: null,
      },
    ],
    connections: [
      {
        id: "con_anthropic",
        name: "Anthropic (Claude)",
        category: "llm",
        provider: "anthropic",
        status: process.env.ANTHROPIC_API_KEY ? "configured" : "not_configured",
        endpoint: "https://api.anthropic.com/v1/messages",
        apiKeyMasked: maskKey(process.env.ANTHROPIC_API_KEY || ""),
        hasKey: Boolean(process.env.ANTHROPIC_API_KEY),
        model: "claude-sonnet-4-5",
        lastCheckedAt: null,
        lastMessage: process.env.ANTHROPIC_API_KEY
          ? "Loaded from environment"
          : "Add API key to run Claude models live",
      },
      {
        id: "con_openai",
        name: "OpenAI",
        category: "llm",
        provider: "openai",
        status: process.env.OPENAI_API_KEY ? "configured" : "not_configured",
        endpoint: "https://api.openai.com/v1/chat/completions",
        apiKeyMasked: maskKey(process.env.OPENAI_API_KEY || ""),
        hasKey: Boolean(process.env.OPENAI_API_KEY),
        model: "gpt-4o",
        lastCheckedAt: null,
        lastMessage: process.env.OPENAI_API_KEY
          ? "Loaded from environment"
          : "Add API key to run GPT models live",
      },
      {
        id: "con_groq",
        name: "Groq",
        category: "llm",
        provider: "groq",
        status: process.env.GROQ_API_KEY ? "configured" : "not_configured",
        endpoint: "https://api.groq.com/openai/v1/chat/completions",
        apiKeyMasked: maskKey(process.env.GROQ_API_KEY || ""),
        hasKey: Boolean(process.env.GROQ_API_KEY),
        model: "llama-3.3-70b-versatile",
        lastCheckedAt: null,
        lastMessage: process.env.GROQ_API_KEY
          ? "Loaded from environment"
          : "Add API key for fast Llama inference",
      },
      {
        id: "con_ollama",
        name: "Ollama (Local LLM)",
        category: "llm",
        provider: "ollama",
        status: "not_configured",
        endpoint: "http://127.0.0.1:11434",
        apiKeyMasked: "",
        hasKey: false,
        model: "llama3.2",
        lastCheckedAt: null,
        lastMessage: "Local inference server (optional)",
      },
      {
        id: "con_postgres",
        name: "PostgreSQL 16 + pgvector",
        category: "infrastructure",
        provider: "postgres",
        status: "not_configured",
        endpoint: DATABASE_URL.replace(/:[^:@]+@/, ":••••@"),
        apiKeyMasked: "",
        hasKey: false,
        model: "pgvector",
        lastCheckedAt: null,
        lastMessage: "Run docker compose up -d for vector DB",
      },
      {
        id: "con_redis",
        name: "Redis 7",
        category: "infrastructure",
        provider: "redis",
        status: "not_configured",
        endpoint: REDIS_URL,
        apiKeyMasked: "",
        hasKey: false,
        model: "redis-7",
        lastCheckedAt: null,
        lastMessage: "Run docker compose up -d for queue/cache",
      },
      {
        id: "con_vercel",
        name: "Vercel Web Deployment",
        category: "deployment",
        provider: "vercel",
        status: "connected",
        endpoint: "https://agentcyos.vercel.app",
        apiKeyMasked: "",
        hasKey: false,
        model: "vite",
        lastCheckedAt: iso(-1),
        lastMessage: "Frontend deployed",
      },
    ],
    secrets: {
      ...(process.env.ANTHROPIC_API_KEY
        ? { con_anthropic: process.env.ANTHROPIC_API_KEY }
        : {}),
      ...(process.env.OPENAI_API_KEY
        ? { con_openai: process.env.OPENAI_API_KEY }
        : {}),
      ...(process.env.GROQ_API_KEY
        ? { con_groq: process.env.GROQ_API_KEY }
        : {}),
    },
    transactions: [
      {
        id: "trx_1",
        type: "retainer",
        clientOrVendor: "Meridian Wealth Advisors",
        description: "Monthly Compliance Ops Retainer (Phase 1)",
        amount: 42000,
        currency: "ZAR",
        status: "sent",
        date: day(-7),
        createdAt: iso(-168),
      },
      {
        id: "trx_2",
        type: "project",
        clientOrVendor: "Cape MedTech Partners",
        description: "Workflow Diagnostic & POPIA Audit",
        amount: 18500,
        currency: "ZAR",
        status: "paid",
        date: day(-14),
        createdAt: iso(-336),
      },
      {
        id: "trx_3",
        type: "retainer",
        clientOrVendor: "Durban Legal Collective",
        description: "Document Triage & Knowledge Brain Retainer",
        amount: 24500,
        currency: "ZAR",
        status: "paid",
        date: day(-3),
        createdAt: iso(-72),
      },
      {
        id: "trx_4",
        type: "expense",
        clientOrVendor: "Cloud & AI Infrastructure",
        description: "LLM APIs, Vercel & Workspace tooling",
        amount: 2850,
        currency: "ZAR",
        status: "paid",
        date: day(-2),
        createdAt: iso(-48),
      },
    ],
    aiUsage: [
      {
        id: "usg_1",
        agentId: "agt_scout",
        agentName: "Scout",
        provider: "local",
        model: "workspace-engine",
        inputTokens: 640,
        outputTokens: 290,
        costUsd: 0,
        createdAt: iso(-3),
      },
      {
        id: "usg_2",
        agentId: "agt_quill",
        agentName: "Quill",
        provider: "local",
        model: "workspace-engine",
        inputTokens: 820,
        outputTokens: 410,
        costUsd: 0,
        createdAt: iso(-3),
      },
    ],
    activity: [
      {
        id: "act_1",
        kind: "approval",
        title: "Scout queued outreach approval",
        detail: "SLA follow-up for KZN Compliance Group",
        actor: "Scout",
        createdAt: iso(-3),
      },
      {
        id: "act_2",
        kind: "content",
        title: "Quill moved post to Review",
        detail: "Why Regulated SMBs Waste 15 Hours/Week on Manual Evidence Packs",
        actor: "Quill",
        createdAt: iso(-3),
      },
      {
        id: "act_3",
        kind: "cash",
        title: "Retainer payment recorded",
        detail: "Durban Legal Collective · R24,500",
        actor: "Michael",
        createdAt: iso(-72),
      },
    ],
  };
}

function loadState() {
  ensureDir(DATA_DIR);
  if (!fs.existsSync(DATA_FILE)) {
    const initial = createInitialState();
    saveState(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") throw new Error("Invalid state");
    return parsed;
  } catch {
    const initial = createInitialState();
    saveState(initial);
    return initial;
  }
}

function saveState(state) {
  ensureDir(DATA_DIR);
  const tmp = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}

let state = loadState();

function publicWorkspace(s) {
  const { secrets, auth, ...rest } = s;
  return {
    ...rest,
    settings: {
      ...s.settings,
      lockEnabled: Boolean(s.settings.lockEnabled && auth?.passcodeHash),
    },
  };
}

function addActivity(kind, title, detail, actor) {
  state.activity.unshift({
    id: uid("act"),
    kind,
    title,
    detail,
    actor,
    createdAt: new Date().toISOString(),
  });
  if (state.activity.length > 50) state.activity.length = 50;
}

function tcpProbe(host, port, timeoutMs = 800) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const done = (ok, err) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({ ok, error: err || null });
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false, "Connection timed out"));
    socket.once("error", (e) => done(false, e.message));
    socket.connect(port, host);
  });
}

function parseHostPort(urlStr, defaultHost, defaultPort) {
  try {
    const u = new URL(urlStr);
    return {
      host: u.hostname || defaultHost,
      port: Number(u.port) || defaultPort,
    };
  } catch {
    return { host: defaultHost, port: defaultPort };
  }
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw.trim()) return {};
  return JSON.parse(raw);
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Accept, Authorization, Content-Type, X-Request-ID",
  });
  res.end(JSON.stringify(payload) + "\n");
}

function isAuthorized(req) {
  if (!state.settings.lockEnabled || !state.auth?.passcodeHash) {
    return true;
  }
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) return false;
  const token = authHeader.slice(7).trim();
  const decoded = verifyToken(token);
  return Boolean(decoded && decoded.sub === "operator");
}

function searchKnowledge(query, limit = 3) {
  const terms = String(query || "")
    .toLowerCase()
    .split(/\W+/)
    .filter((t) => t.length > 2);
  if (terms.length === 0) return state.knowledge.filter((k) => k.pinned).slice(0, limit);
  const scored = state.knowledge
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
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.doc);
}

function buildContextSummary(relevantDocs) {
  const openProspects = state.prospects.filter((p) => p.stage !== "won" && p.stage !== "lost");
  const pipelineValue = openProspects.reduce((acc, p) => acc + (Number(p.dealValue) || 0), 0);
  const pendingApprovals = state.approvals.filter((a) => a.status === "pending");
  const todoTasks = state.tasks.filter((t) => t.status !== "done");
  const paidRevenue = state.transactions
    .filter((t) => t.type !== "expense" && t.status === "paid")
    .reduce((acc, t) => acc + Number(t.amount || 0), 0);
  const unpaidRevenue = state.transactions
    .filter((t) => t.type !== "expense" && (t.status === "sent" || t.status === "overdue"))
    .reduce((acc, t) => acc + Number(t.amount || 0), 0);

  return [
    `Workspace: ${state.settings.workspaceName} (${state.settings.currency})`,
    `Operator: ${state.settings.operatorName} (${state.settings.operatorRole})`,
    `Open tasks (${todoTasks.length}): ${todoTasks.map((t) => `[${t.priority}] ${t.title}`).join("; ")}`,
    `Open pipeline (${openProspects.length} deals, total ${state.settings.currency} ${pipelineValue.toLocaleString()}): ${openProspects
      .map((p) => `${p.company} (${p.contactName}, ${p.stage}, ${p.currency} ${p.dealValue})`)
      .join("; ")}`,
    `Pending approvals (${pendingApprovals.length}): ${pendingApprovals.map((a) => a.title).join("; ")}`,
    `Cash: Paid=${paidRevenue}, Outstanding=${unpaidRevenue}`,
    `Relevant Knowledge Brain docs:\n${relevantDocs
      .map((d) => `--- ${d.title} (${d.category}) ---\n${d.content}`)
      .join("\n\n")}`,
  ].join("\n");
}

async function callLiveLlmIfConfigured(agent, userPrompt, history, relevantDocs) {
  const contextText = buildContextSummary(relevantDocs);
  const sysPrompt = `${agent.systemPrompt}\n\nLive Workspace Context:\n${contextText}\n\nBe concise, grounded in the provided data, and explicitly propose an approval item if external outreach or publishing is requested.`;

  // Select matching configured provider
  const model = agent.model || "";
  const tryOrder = [];
  if (model.includes("claude")) tryOrder.push("con_anthropic");
  if (model.includes("gpt")) tryOrder.push("con_openai");
  if (model.includes("llama-3.3") || model.includes("mixtral")) tryOrder.push("con_groq");
  for (const id of ["con_anthropic", "con_openai", "con_groq", "con_ollama"]) {
    if (!tryOrder.includes(id)) tryOrder.push(id);
  }

  const msgs = history
    .slice(-8)
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({ role: m.role, content: m.content }));
  msgs.push({ role: "user", content: userPrompt });

  for (const conId of tryOrder) {
    const con = state.connections.find((c) => c.id === conId);
    const key = state.secrets?.[conId];
    if (!con) continue;

    if (con.provider === "anthropic" && key) {
      const resp = await fetch(con.endpoint || "https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": key,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: con.model || "claude-sonnet-4-5",
          max_tokens: 800,
          system: sysPrompt,
          messages: msgs,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        const text = (data.content || [])
          .filter((b) => b.type === "text")
          .map((b) => b.text)
          .join("\n");
        const inTok = data.usage?.input_tokens || 300;
        const outTok = data.usage?.output_tokens || 200;
        const cost = Number(((inTok * 3 + outTok * 15) / 1_000_000).toFixed(5));
        return { text, provider: "anthropic", model: con.model, inTok, outTok, cost };
      }
    }

    if ((con.provider === "openai" || con.provider === "groq") && key) {
      const resp = await fetch(
        con.endpoint ||
          (con.provider === "groq"
            ? "https://api.groq.com/openai/v1/chat/completions"
            : "https://api.openai.com/v1/chat/completions"),
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${key}`,
          },
          body: JSON.stringify({
            model: con.model || (con.provider === "groq" ? "llama-3.3-70b-versatile" : "gpt-4o"),
            messages: [{ role: "system", content: sysPrompt }, ...msgs],
            max_tokens: 800,
          }),
        }
      );
      if (resp.ok) {
        const data = await resp.json();
        const text = data.choices?.[0]?.message?.content || "";
        const inTok = data.usage?.prompt_tokens || 300;
        const outTok = data.usage?.completion_tokens || 200;
        const cost =
          con.provider === "groq"
            ? Number(((inTok * 0.59 + outTok * 0.79) / 1_000_000).toFixed(5))
            : Number(((inTok * 2.5 + outTok * 10) / 1_000_000).toFixed(5));
        return { text, provider: con.provider, model: con.model, inTok, outTok, cost };
      }
    }
  }
  return null;
}

function generateLocalGroundedReply(agent, userPrompt, relevantDocs) {
  const lower = userPrompt.toLowerCase();
  const openProspects = state.prospects.filter((p) => p.stage !== "won" && p.stage !== "lost");
  const pipelineVal = openProspects.reduce((s, p) => s + Number(p.dealValue || 0), 0);
  const pendingApprovals = state.approvals.filter((a) => a.status === "pending");
  const openTasks = state.tasks.filter((t) => t.status !== "done");
  const cur = state.settings.currency || "ZAR";

  let approvalCreated = null;

  // Detect action-oriented requests that should go through Approval Queue
  const matchedProspect = state.prospects.find(
    (p) =>
      lower.includes(p.company.toLowerCase().split(" ")[0]) ||
      lower.includes(p.contactName.toLowerCase().split(" ")[0])
  );

  if (
    (lower.includes("draft") || lower.includes("email") || lower.includes("outreach") || lower.includes("follow")) &&
    (matchedProspect || agent.department === "prospects")
  ) {
    const target = matchedProspect || openProspects[0];
    if (target) {
      const apr = {
        id: uid("apr"),
        title: `Send outreach email to ${target.contactName} (${target.company})`,
        description: `${agent.name} prepared a personalized follow-up based on "${target.nextAction || target.stage}" and queued it for your approval.`,
        agentId: agent.id,
        agentName: agent.name,
        actionType: "send_outreach",
        payload: {
          prospectId: target.id,
          to: target.contactEmail || `${target.contactName.toLowerCase().replace(/\s+/g, ".")}@example.com`,
          subject: `${target.company} × ${state.settings.workspaceName} — Next Steps`,
          body: `Hi ${target.contactName.split(" ")[0]},\n\nFollowing up on ${target.nextAction || "our workflow discussion"}. Based on your team's priorities (${target.notes || "compliance & ops automation"}), we can run a focused 14-day pilot backed by our measurable hours-saved guarantee.\n\nWould Thursday morning work for a quick 15-minute alignment?\n\nBest,\n${state.settings.operatorName} · ${state.settings.workspaceName}`,
        },
        status: "pending",
        createdAt: new Date().toISOString(),
        decidedAt: null,
      };
      if (state.settings.approvalPolicy.outboundEmail || agent.autonomy === "approval") {
        state.approvals.unshift(apr);
        agent.status = "waiting_approval";
        approvalCreated = apr;
        addActivity("approval", `${agent.name} queued outreach approval`, apr.title, agent.name);
      }
    }
  } else if (
    (lower.includes("post") || lower.includes("write") || lower.includes("linkedin") || lower.includes("newsletter")) &&
    (agent.department === "content" || lower.includes("content"))
  ) {
    const title = userPrompt.replace(/^(draft|write|create)\s+(a\s+)?/i, "").slice(0, 72) || "Agentcy Operations Insight";
    const body = `Most growing teams don't suffer from a strategy problem — they suffer from manual coordination drag.\n\nInside ${state.settings.workspaceName}, we pair AI department agents with explicit human approval gates:\n• Agents research, structure, and draft from one shared Knowledge Brain\n• The operator signs off on every external action in seconds\n• Zero hallucinated pricing or unapproved emails\n\nResult: single-operator leverage without sacrificing client trust.`;
    const cnt = {
      id: uid("cnt"),
      title,
      channel: lower.includes("newsletter") ? "Newsletter" : lower.includes("x ") || lower.includes("twitter") ? "X" : "LinkedIn",
      stage: "review",
      body,
      targetDate: new Date(Date.now() + 86400_000).toISOString().slice(0, 10),
      tags: ["agent-draft"],
      authorAgentId: agent.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    state.content.unshift(cnt);
    if (state.settings.approvalPolicy.publishContent || agent.autonomy === "approval") {
      const apr = {
        id: uid("apr"),
        title: `Approve & schedule ${cnt.channel} post: ${cnt.title}`,
        description: `${agent.name} created a new draft in Content (Review) and requested publishing approval.`,
        agentId: agent.id,
        agentName: agent.name,
        actionType: "publish_content",
        payload: {
          contentId: cnt.id,
          channel: cnt.channel,
          targetStage: "scheduled",
          title: cnt.title,
        },
        status: "pending",
        createdAt: new Date().toISOString(),
        decidedAt: null,
      };
      state.approvals.unshift(apr);
      agent.status = "waiting_approval";
      approvalCreated = apr;
      addActivity("content", `${agent.name} drafted ${cnt.channel} piece`, cnt.title, agent.name);
    }
  }

  let reply = "";
  if (approvalCreated) {
    reply = `Done — I generated this using your workspace context and placed **${approvalCreated.title}** into your **Approval Queue** so nothing goes out without your sign-off.\n\nPreview:\n${approvalCreated.payload.body || approvalCreated.payload.title}`;
  } else if (lower.includes("priorit") || lower.includes("today") || lower.includes("brief") || lower.includes("status")) {
    const highTasks = openTasks.filter((t) => t.priority === "high");
    reply = `Here is your live **${state.settings.workspaceName}** operating brief:\n\n• **Approvals:** ${pendingApprovals.length} item(s) waiting for sign-off${pendingApprovals[0] ? ` (top: "${pendingApprovals[0].title}")` : ""}.\n• **High-Priority Tasks (${highTasks.length}):** ${highTasks.map((t) => t.title).join(" · ") || "None"}.\n• **Active Pipeline:** ${openProspects.length} open deals totaling **${cur} ${pipelineVal.toLocaleString()}**.\n• **Focus Recommendation:** Clear pending approvals first, then push ${openProspects[0]?.company || "top pipeline deal"} toward close.`;
  } else if (lower.includes("cash") || lower.includes("invoice") || lower.includes("revenue") || lower.includes("burn")) {
    const paid = state.transactions.filter((t) => t.type !== "expense" && t.status === "paid").reduce((a, b) => a + Number(b.amount || 0), 0);
    const outstanding = state.transactions.filter((t) => t.type !== "expense" && (t.status === "sent" || t.status === "overdue")).reduce((a, b) => a + Number(b.amount || 0), 0);
    const expenses = state.transactions.filter((t) => t.type === "expense").reduce((a, b) => a + Number(b.amount || 0), 0);
    reply = `**Cash & Spend Snapshot (${cur})**\n• Collected Revenue: **${cur} ${paid.toLocaleString()}**\n• Outstanding Invoices: **${cur} ${outstanding.toLocaleString()}**\n• Recorded Expenses: **${cur} ${expenses.toLocaleString()}**\n• Net Collected: **${cur} ${(paid - expenses).toLocaleString()}**`;
  } else if (relevantDocs.length > 0) {
    const top = relevantDocs[0];
    reply = `Grounded in **${top.title}** (${top.category}):\n\n${top.content.slice(0, 460)}${top.content.length > 460 ? "…" : ""}\n\n_Tip: Add an Anthropic, OpenAI, or Groq key in **Connections** for full open-ended LLM synthesis, or ask me to draft an outreach email / post for approval._`;
  } else {
    reply = `I'm operating in **Local Workspace Engine** mode (no external LLM API key configured yet in Connections).\n\nRight now your workspace has **${openTasks.length} open tasks**, **${openProspects.length} active prospects (${cur} ${pipelineVal.toLocaleString()})**, and **${pendingApprovals.length} pending approvals**.\n\nTry asking me:\n• "Give me today's priority brief"\n• "Draft a follow-up email for KZN Compliance"\n• "Write a LinkedIn post about approval-gated AI"\n• "Check cash and outstanding invoices"`;
  }

  return {
    text: reply,
    provider: "local",
    model: "workspace-engine",
    inTok: Math.max(80, Math.round(userPrompt.length * 1.4)),
    outTok: Math.max(120, Math.round(reply.length / 3.5)),
    cost: 0,
    approvalCreated,
  };
}

function executeApprovedAction(approval) {
  const now = new Date().toISOString();
  const payload = approval.payload || {};
  if (approval.actionType === "send_outreach" && payload.prospectId) {
    const p = state.prospects.find((x) => x.id === payload.prospectId);
    if (p) {
      p.lastContactedAt = now;
      p.updatedAt = now;
      if (p.stage === "lead") p.stage = "qualified";
    }
    addActivity("outreach", "Approved & logged outreach", `${payload.to}: ${payload.subject}`, state.settings.operatorName);
  } else if (approval.actionType === "publish_content" && payload.contentId) {
    const c = state.content.find((x) => x.id === payload.contentId);
    if (c) {
      c.stage = payload.targetStage || "scheduled";
      c.updatedAt = now;
    }
    addActivity("content", `Content marked ${payload.targetStage || "scheduled"}`, payload.title || approval.title, state.settings.operatorName);
  } else if (approval.actionType === "send_invoice" && payload.transactionId) {
    const t = state.transactions.find((x) => x.id === payload.transactionId);
    if (t) t.status = "sent";
    addActivity("cash", "Invoice approved & marked sent", approval.title, state.settings.operatorName);
  } else {
    addActivity("approval", "Approved agent action", approval.title, state.settings.operatorName);
  }
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Accept, Authorization, Content-Type, X-Request-ID",
    });
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || "/", `http://${HOST}:${PORT}`);
  const pathname = parsedUrl.pathname;
  const now = new Date().toISOString();

  try {
    // Public Health & Status
    if (req.method === "GET" && (pathname === "/health" || pathname === "/api/v1/health")) {
      return sendJson(res, 200, { status: "ok", service: "agentcyos-api", time: now });
    }

    if (req.method === "GET" && pathname === "/api/v1/status") {
      const pgTarget = parseHostPort(DATABASE_URL, "127.0.0.1", 5432);
      const rdTarget = parseHostPort(REDIS_URL, "127.0.0.1", 6379);
      const [pgProbe, rdProbe] = await Promise.all([
        tcpProbe(pgTarget.host, pgTarget.port, 250),
        tcpProbe(rdTarget.host, rdTarget.port, 250),
      ]);
      return sendJson(res, 200, {
        status: "ok",
        service: "agentcyos-api",
        version: "0.2.0",
        uptime: formatUptime(Date.now() - startTime),
        go: `node ${process.version} (local api)`,
        platform: `${process.platform}/${process.arch}`,
        persistence: "file",
        postgres: pgProbe.ok ? "connected" : "offline",
        redis: rdProbe.ok ? "connected" : "offline",
        time: now,
      });
    }

    // Auth
    if (req.method === "GET" && pathname === "/api/v1/me") {
      if (!isAuthorized(req)) {
        return sendJson(res, 401, {
          error: "unauthorized",
          lockEnabled: true,
          message: "Workspace locked. Unlock with your operator passcode.",
        });
      }
      return sendJson(res, 200, {
        operatorName: state.settings.operatorName,
        operatorRole: state.settings.operatorRole,
        workspaceName: state.settings.workspaceName,
        lockEnabled: Boolean(state.settings.lockEnabled && state.auth?.passcodeHash),
      });
    }

    if (req.method === "POST" && pathname === "/api/v1/auth/login") {
      const body = await readBody(req);
      if (!state.settings.lockEnabled || !state.auth?.passcodeHash) {
        const token = signToken({ sub: "operator", exp: Date.now() + 7 * 86400_000 });
        return sendJson(res, 200, { token, operatorName: state.settings.operatorName });
      }
      if (!verifyPasscode(String(body.passcode || ""), state.auth.passcodeHash)) {
        return sendJson(res, 401, { error: "invalid_passcode", message: "Incorrect passcode" });
      }
      const token = signToken({ sub: "operator", exp: Date.now() + 7 * 86400_000 });
      return sendJson(res, 200, { token, operatorName: state.settings.operatorName });
    }

    if (req.method === "POST" && pathname === "/api/v1/auth/logout") {
      return sendJson(res, 200, { ok: true });
    }

    // Protected workspace routes
    if (!isAuthorized(req)) {
      return sendJson(res, 401, { error: "unauthorized", message: "Authentication required" });
    }

    if (req.method === "POST" && pathname === "/api/v1/auth/passcode") {
      const body = await readBody(req);
      if (body.enable === false) {
        state.settings.lockEnabled = false;
        state.auth = { passcodeHash: "" };
        saveState(state);
        addActivity("security", "Disabled operator passcode lock", "Workspace unlocked mode", state.settings.operatorName);
        return sendJson(res, 200, { lockEnabled: false });
      }
      const pass = String(body.passcode || "").trim();
      if (pass.length < 4) {
        return sendJson(res, 400, { error: "Passcode must be at least 4 characters" });
      }
      state.auth = { passcodeHash: hashPasscode(pass) };
      state.settings.lockEnabled = true;
      saveState(state);
      const token = signToken({ sub: "operator", exp: Date.now() + 7 * 86400_000 });
      addActivity("security", "Enabled operator passcode lock", "Session protection active", state.settings.operatorName);
      return sendJson(res, 200, { lockEnabled: true, token });
    }

    // Workspace snapshot & restore
    if (req.method === "GET" && pathname === "/api/v1/workspace") {
      return sendJson(res, 200, publicWorkspace(state));
    }

    if (req.method === "PUT" && pathname === "/api/v1/workspace") {
      const body = await readBody(req);
      if (body.mode === "reset_starter") {
        const preservedSecrets = state.secrets || {};
        const preservedAuth = state.auth || { passcodeHash: "" };
        const preservedLock = state.settings.lockEnabled;
        state = createInitialState();
        state.secrets = preservedSecrets;
        state.auth = preservedAuth;
        state.settings.lockEnabled = preservedLock;
      } else if (body.mode === "reset_empty") {
        const preservedSecrets = state.secrets || {};
        const preservedAuth = state.auth || { passcodeHash: "" };
        state = {
          ...createInitialState(),
          tasks: [],
          prospects: [],
          content: [],
          knowledge: [],
          approvals: [],
          transactions: [],
          aiUsage: [],
          activity: [],
          secrets: preservedSecrets,
          auth: preservedAuth,
        };
      } else if (body.workspace && typeof body.workspace === "object") {
        const w = body.workspace;
        state = {
          ...createInitialState(),
          ...w,
          secrets: state.secrets || {},
          auth: state.auth || { passcodeHash: "" },
        };
      }
      saveState(state);
      return sendJson(res, 200, publicWorkspace(state));
    }

    if (req.method === "PATCH" && pathname === "/api/v1/settings") {
      const body = await readBody(req);
      state.settings = {
        ...state.settings,
        ...body,
        approvalPolicy: {
          ...state.settings.approvalPolicy,
          ...(body.approvalPolicy || {}),
        },
        lockEnabled: state.settings.lockEnabled,
      };
      saveState(state);
      return sendJson(res, 200, state.settings);
    }

    // Tasks
    if (req.method === "POST" && pathname === "/api/v1/tasks") {
      const body = await readBody(req);
      const item = {
        id: uid("tsk"),
        title: String(body.title || "Untitled task"),
        department: body.department || "ops",
        priority: body.priority || "medium",
        status: body.status || "todo",
        dueDate: body.dueDate || new Date().toISOString().slice(0, 10),
        notes: body.notes || "",
        createdAt: now,
        updatedAt: now,
      };
      state.tasks.unshift(item);
      addActivity("task", "Added task", item.title, state.settings.operatorName);
      saveState(state);
      return sendJson(res, 201, item);
    }

    if (pathname.startsWith("/api/v1/tasks/")) {
      const id = pathname.split("/").pop();
      const idx = state.tasks.findIndex((x) => x.id === id);
      if (idx === -1) return sendJson(res, 404, { error: "not_found" });
      if (req.method === "PATCH") {
        const body = await readBody(req);
        state.tasks[idx] = { ...state.tasks[idx], ...body, id, updatedAt: now };
        saveState(state);
        return sendJson(res, 200, state.tasks[idx]);
      }
      if (req.method === "DELETE") {
        state.tasks.splice(idx, 1);
        saveState(state);
        return sendJson(res, 200, { ok: true });
      }
    }

    // Prospects
    if (req.method === "POST" && pathname === "/api/v1/prospects") {
      const body = await readBody(req);
      const item = {
        id: uid("prs"),
        company: String(body.company || "New Company"),
        contactName: String(body.contactName || ""),
        contactEmail: String(body.contactEmail || ""),
        role: String(body.role || ""),
        stage: body.stage || "lead",
        dealValue: Number(body.dealValue || 0),
        currency: body.currency || state.settings.currency,
        source: body.source || "Direct",
        nextAction: body.nextAction || "",
        nextActionDate: body.nextActionDate || "",
        notes: body.notes || "",
        tags: Array.isArray(body.tags) ? body.tags : [],
        lastContactedAt: body.lastContactedAt || null,
        createdAt: now,
        updatedAt: now,
      };
      state.prospects.unshift(item);
      addActivity("prospect", "Added prospect", `${item.company} (${item.currency} ${item.dealValue})`, state.settings.operatorName);
      saveState(state);
      return sendJson(res, 201, item);
    }

    if (pathname.startsWith("/api/v1/prospects/")) {
      const id = pathname.split("/").pop();
      const idx = state.prospects.findIndex((x) => x.id === id);
      if (idx === -1) return sendJson(res, 404, { error: "not_found" });
      if (req.method === "PATCH") {
        const body = await readBody(req);
        const prevStage = state.prospects[idx].stage;
        state.prospects[idx] = { ...state.prospects[idx], ...body, id, updatedAt: now };
        if (body.stage && body.stage !== prevStage) {
          addActivity("prospect", `Moved ${state.prospects[idx].company}`, `${prevStage} → ${body.stage}`, state.settings.operatorName);
        }
        saveState(state);
        return sendJson(res, 200, state.prospects[idx]);
      }
      if (req.method === "DELETE") {
        state.prospects.splice(idx, 1);
        saveState(state);
        return sendJson(res, 200, { ok: true });
      }
    }

    // Content
    if (req.method === "POST" && pathname === "/api/v1/content") {
      const body = await readBody(req);
      const item = {
        id: uid("cnt"),
        title: String(body.title || "Untitled content"),
        channel: body.channel || "LinkedIn",
        stage: body.stage || "idea",
        body: body.body || "",
        targetDate: body.targetDate || new Date().toISOString().slice(0, 10),
        tags: Array.isArray(body.tags) ? body.tags : [],
        authorAgentId: body.authorAgentId || null,
        createdAt: now,
        updatedAt: now,
      };
      state.content.unshift(item);
      addActivity("content", "Created content piece", `${item.channel}: ${item.title}`, state.settings.operatorName);
      saveState(state);
      return sendJson(res, 201, item);
    }

    if (pathname.startsWith("/api/v1/content/")) {
      const id = pathname.split("/").pop();
      const idx = state.content.findIndex((x) => x.id === id);
      if (idx === -1) return sendJson(res, 404, { error: "not_found" });
      if (req.method === "PATCH") {
        const body = await readBody(req);
        state.content[idx] = { ...state.content[idx], ...body, id, updatedAt: now };
        saveState(state);
        return sendJson(res, 200, state.content[idx]);
      }
      if (req.method === "DELETE") {
        state.content.splice(idx, 1);
        saveState(state);
        return sendJson(res, 200, { ok: true });
      }
    }

    // Knowledge
    if (req.method === "GET" && pathname === "/api/v1/knowledge/search") {
      const q = parsedUrl.searchParams.get("q") || "";
      return sendJson(res, 200, { results: searchKnowledge(q, 10) });
    }

    if (req.method === "POST" && pathname === "/api/v1/knowledge") {
      const body = await readBody(req);
      const item = {
        id: uid("knw"),
        title: String(body.title || "Untitled Note"),
        category: body.category || "SOP",
        content: String(body.content || ""),
        tags: Array.isArray(body.tags) ? body.tags : [],
        pinned: Boolean(body.pinned),
        createdAt: now,
        updatedAt: now,
      };
      state.knowledge.unshift(item);
      addActivity("knowledge", "Added Brain document", item.title, state.settings.operatorName);
      saveState(state);
      return sendJson(res, 201, item);
    }

    if (pathname.startsWith("/api/v1/knowledge/")) {
      const id = pathname.split("/").pop();
      const idx = state.knowledge.findIndex((x) => x.id === id);
      if (idx === -1) return sendJson(res, 404, { error: "not_found" });
      if (req.method === "PATCH") {
        const body = await readBody(req);
        state.knowledge[idx] = { ...state.knowledge[idx], ...body, id, updatedAt: now };
        saveState(state);
        return sendJson(res, 200, state.knowledge[idx]);
      }
      if (req.method === "DELETE") {
        state.knowledge.splice(idx, 1);
        saveState(state);
        return sendJson(res, 200, { ok: true });
      }
    }

    // Ledger / Cash
    if (req.method === "POST" && pathname === "/api/v1/ledger") {
      const body = await readBody(req);
      const item = {
        id: uid("trx"),
        type: body.type || "retainer",
        clientOrVendor: String(body.clientOrVendor || ""),
        description: String(body.description || ""),
        amount: Number(body.amount || 0),
        currency: body.currency || state.settings.currency,
        status: body.status || "draft",
        date: body.date || new Date().toISOString().slice(0, 10),
        createdAt: now,
      };
      state.transactions.unshift(item);
      addActivity("cash", "Recorded ledger item", `${item.clientOrVendor} · ${item.currency} ${item.amount}`, state.settings.operatorName);
      saveState(state);
      return sendJson(res, 201, item);
    }

    if (pathname.startsWith("/api/v1/ledger/")) {
      const id = pathname.split("/").pop();
      const idx = state.transactions.findIndex((x) => x.id === id);
      if (idx === -1) return sendJson(res, 404, { error: "not_found" });
      if (req.method === "PATCH") {
        const body = await readBody(req);
        state.transactions[idx] = { ...state.transactions[idx], ...body, id };
        saveState(state);
        return sendJson(res, 200, state.transactions[idx]);
      }
      if (req.method === "DELETE") {
        state.transactions.splice(idx, 1);
        saveState(state);
        return sendJson(res, 200, { ok: true });
      }
    }

    // Agents
    if (req.method === "POST" && pathname === "/api/v1/agents") {
      const body = await readBody(req);
      const item = {
        id: uid("agt"),
        name: String(body.name || "New Agent"),
        role: String(body.role || "Specialist"),
        department: body.department || "ops",
        avatar: body.avatar || "◆",
        autonomy: body.autonomy || "approval",
        model: body.model || "claude-sonnet-4-5",
        systemPrompt: body.systemPrompt || "You are an Agentcy specialist agent.",
        status: "idle",
        lastActiveAt: now,
        messages: [],
      };
      state.agents.push(item);
      addActivity("agent", "Created agent", `${item.name} (${item.role})`, state.settings.operatorName);
      saveState(state);
      return sendJson(res, 201, item);
    }

    if (pathname.startsWith("/api/v1/agents/")) {
      const parts = pathname.split("/");
      const id = parts[4];
      const sub = parts[5] || "";
      const agent = state.agents.find((x) => x.id === id);
      if (!agent) return sendJson(res, 404, { error: "not_found" });

      if (req.method === "PATCH" && !sub) {
        const body = await readBody(req);
        Object.assign(agent, body, { id });
        saveState(state);
        return sendJson(res, 200, agent);
      }

      if (req.method === "DELETE" && sub === "messages") {
        agent.messages = [];
        agent.status = "idle";
        saveState(state);
        return sendJson(res, 200, { ok: true });
      }

      if (req.method === "POST" && sub === "chat") {
        const body = await readBody(req);
        const message = String(body.message || "").trim();
        if (!message) return sendJson(res, 400, { error: "message required" });

        const userMsg = {
          id: uid("msg"),
          agentId: agent.id,
          role: "user",
          content: message,
          createdAt: now,
        };
        agent.messages.push(userMsg);
        agent.lastActiveAt = now;

        const relevantDocs = searchKnowledge(message, 3);
        let result = null;
        try {
          result = await callLiveLlmIfConfigured(agent, message, agent.messages.slice(0, -1), relevantDocs);
        } catch (err) {
          console.error("Live LLM error, falling back:", err);
        }
        if (!result) {
          result = generateLocalGroundedReply(agent, message, relevantDocs);
        } else {
          agent.status = "idle";
        }

        const assistantMsg = {
          id: uid("msg"),
          agentId: agent.id,
          role: "assistant",
          content: result.text,
          citations: relevantDocs.map((d) => d.title),
          approvalId: result.approvalCreated?.id || undefined,
          tokensUsed: result.inTok + result.outTok,
          costUsd: result.cost,
          createdAt: new Date().toISOString(),
        };
        agent.messages.push(assistantMsg);

        state.aiUsage.unshift({
          id: uid("usg"),
          agentId: agent.id,
          agentName: agent.name,
          provider: result.provider,
          model: result.model,
          inputTokens: result.inTok,
          outputTokens: result.outTok,
          costUsd: result.cost,
          createdAt: new Date().toISOString(),
        });
        if (state.aiUsage.length > 200) state.aiUsage.length = 200;

        saveState(state);
        return sendJson(res, 200, {
          agent,
          message: assistantMsg,
          approval: result.approvalCreated || null,
          usage: state.aiUsage[0],
        });
      }
    }

    // Approvals
    if (req.method === "POST" && pathname === "/api/v1/approvals") {
      const body = await readBody(req);
      const apr = {
        id: uid("apr"),
        title: String(body.title || "Operator approval request"),
        description: String(body.description || ""),
        agentId: body.agentId || "agt_atlas",
        agentName: body.agentName || "Atlas",
        actionType: body.actionType || "send_outreach",
        payload: body.payload || {},
        status: "pending",
        createdAt: now,
        decidedAt: null,
      };
      state.approvals.unshift(apr);
      addActivity("approval", "Queued approval", apr.title, apr.agentName);
      saveState(state);
      return sendJson(res, 201, apr);
    }

    if (pathname.startsWith("/api/v1/approvals/") && pathname.endsWith("/decide") && req.method === "POST") {
      const id = pathname.split("/")[4];
      const apr = state.approvals.find((x) => x.id === id);
      if (!apr) return sendJson(res, 404, { error: "not_found" });
      const body = await readBody(req);
      if (body.payload && typeof body.payload === "object") {
        apr.payload = { ...apr.payload, ...body.payload };
      }
      apr.status = body.decision === "rejected" ? "rejected" : "approved";
      apr.decidedAt = new Date().toISOString();

      const agt = state.agents.find((a) => a.id === apr.agentId);
      if (agt) {
        const stillWaiting = state.approvals.some((a) => a.agentId === agt.id && a.status === "pending");
        agt.status = stillWaiting ? "waiting_approval" : "idle";
      }

      if (apr.status === "approved") {
        executeApprovedAction(apr);
      } else {
        addActivity("approval", "Rejected agent action", apr.title, state.settings.operatorName);
      }
      saveState(state);
      return sendJson(res, 200, { approval: apr, workspace: publicWorkspace(state) });
    }

    // Connections
    if (pathname.startsWith("/api/v1/connections/")) {
      const parts = pathname.split("/");
      const id = parts[4];
      const sub = parts[5] || "";
      const con = state.connections.find((x) => x.id === id);
      if (!con) return sendJson(res, 404, { error: "not_found" });

      if (req.method === "POST" && !sub) {
        const body = await readBody(req);
        if (typeof body.endpoint === "string") con.endpoint = body.endpoint;
        if (typeof body.model === "string") con.model = body.model;
        if (typeof body.apiKey === "string" && body.apiKey.trim()) {
          const clean = body.apiKey.trim();
          state.secrets = state.secrets || {};
          state.secrets[id] = clean;
          con.apiKeyMasked = maskKey(clean);
          con.hasKey = true;
          con.status = "configured";
          con.lastMessage = "API key saved locally";
        } else if (body.clearKey) {
          if (state.secrets) delete state.secrets[id];
          con.apiKeyMasked = "";
          con.hasKey = false;
          con.status = "not_configured";
          con.lastMessage = "Key cleared";
        }
        saveState(state);
        return sendJson(res, 200, con);
      }

      if (req.method === "POST" && sub === "test") {
        con.lastCheckedAt = now;
        const key = state.secrets?.[id];
        if (con.provider === "postgres") {
          const t = parseHostPort(DATABASE_URL, "127.0.0.1", 5432);
          const probe = await tcpProbe(t.host, t.port, 800);
          con.status = probe.ok ? "connected" : "error";
          con.lastMessage = probe.ok ? `Reachable at ${t.host}:${t.port}` : `Unreachable (${probe.error})`;
        } else if (con.provider === "redis") {
          const t = parseHostPort(REDIS_URL, "127.0.0.1", 6379);
          const probe = await tcpProbe(t.host, t.port, 800);
          con.status = probe.ok ? "connected" : "error";
          con.lastMessage = probe.ok ? `Reachable at ${t.host}:${t.port}` : `Unreachable (${probe.error})`;
        } else if (con.provider === "ollama") {
          try {
            const resp = await fetch(`${con.endpoint.replace(/\/$/, "")}/api/tags`);
            con.status = resp.ok ? "connected" : "error";
            con.lastMessage = resp.ok ? "Ollama responding" : `HTTP ${resp.status}`;
          } catch (e) {
            con.status = "error";
            con.lastMessage = e instanceof Error ? e.message : "Ollama unreachable";
          }
        } else if (con.provider === "vercel") {
          try {
            const resp = await fetch(con.endpoint || "https://agentcyos.vercel.app");
            con.status = resp.ok ? "connected" : "error";
            con.lastMessage = resp.ok ? `HTTP ${resp.status} live` : `HTTP ${resp.status}`;
          } catch (e) {
            con.status = "error";
            con.lastMessage = e instanceof Error ? e.message : "Check failed";
          }
        } else if (con.provider === "anthropic") {
          if (!key) {
            con.status = "not_configured";
            con.lastMessage = "No API key saved";
          } else {
            try {
              const resp = await fetch("https://api.anthropic.com/v1/models", {
                headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
              });
              con.status = resp.ok ? "connected" : "error";
              con.lastMessage = resp.ok ? "Authenticated with Anthropic" : `HTTP ${resp.status}`;
            } catch (e) {
              con.status = "error";
              con.lastMessage = e instanceof Error ? e.message : "Network error";
            }
          }
        } else if (con.provider === "openai" || con.provider === "groq") {
          if (!key) {
            con.status = "not_configured";
            con.lastMessage = "No API key saved";
          } else {
            try {
              const base =
                con.provider === "groq"
                  ? "https://api.groq.com/openai/v1/models"
                  : "https://api.openai.com/v1/models";
              const resp = await fetch(base, { headers: { authorization: `Bearer ${key}` } });
              con.status = resp.ok ? "connected" : "error";
              con.lastMessage = resp.ok ? `Authenticated with ${con.provider}` : `HTTP ${resp.status}`;
            } catch (e) {
              con.status = "error";
              con.lastMessage = e instanceof Error ? e.message : "Network error";
            }
          }
        }
        saveState(state);
        return sendJson(res, 200, con);
      }
    }

    return sendJson(res, 404, { error: "not_found" });
  } catch (err) {
    console.error("API error:", err);
    return sendJson(res, 500, {
      error: "internal_error",
      message: err instanceof Error ? err.message : "Server error",
    });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`AgentcyOS API listening on http://${HOST}:${PORT}`);
});
