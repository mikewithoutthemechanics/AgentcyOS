package store

type ApprovalPolicy struct {
	OutboundEmail        bool `json:"outboundEmail"`
	PublishContent       bool `json:"publishContent"`
	PipelineStageWonLost bool `json:"pipelineStageWonLost"`
	BillingInvoiceSend   bool `json:"billingInvoiceSend"`
	KnowledgeDelete      bool `json:"knowledgeDelete"`
}

type Settings struct {
	WorkspaceName  string         `json:"workspaceName"`
	OperatorName   string         `json:"operatorName"`
	OperatorRole   string         `json:"operatorRole"`
	Currency       string         `json:"currency"`
	ApprovalPolicy ApprovalPolicy `json:"approvalPolicy"`
	LockEnabled    bool           `json:"lockEnabled"`
}

type AuthState struct {
	PasscodeHash string `json:"passcodeHash"`
}

type Task struct {
	ID         string `json:"id"`
	Title      string `json:"title"`
	Department string `json:"department"`
	Priority   string `json:"priority"`
	Status     string `json:"status"`
	DueDate    string `json:"dueDate"`
	Notes      string `json:"notes"`
	CreatedAt  string `json:"createdAt"`
	UpdatedAt  string `json:"updatedAt"`
}

type Prospect struct {
	ID              string   `json:"id"`
	Company         string   `json:"company"`
	ContactName     string   `json:"contactName"`
	ContactEmail    string   `json:"contactEmail"`
	Role            string   `json:"role"`
	Stage           string   `json:"stage"`
	DealValue       float64  `json:"dealValue"`
	Currency        string   `json:"currency"`
	Source          string   `json:"source"`
	NextAction      string   `json:"nextAction"`
	NextActionDate  string   `json:"nextActionDate"`
	Notes           string   `json:"notes"`
	Tags            []string `json:"tags"`
	LastContactedAt *string  `json:"lastContactedAt"`
	CreatedAt       string   `json:"createdAt"`
	UpdatedAt       string   `json:"updatedAt"`
}

type ContentPiece struct {
	ID            string   `json:"id"`
	Title         string   `json:"title"`
	Channel       string   `json:"channel"`
	Stage         string   `json:"stage"`
	Body          string   `json:"body"`
	TargetDate    string   `json:"targetDate"`
	Tags          []string `json:"tags"`
	AuthorAgentID *string  `json:"authorAgentId"`
	CreatedAt     string   `json:"createdAt"`
	UpdatedAt     string   `json:"updatedAt"`
}

type KnowledgeDoc struct {
	ID        string   `json:"id"`
	Title     string   `json:"title"`
	Category  string   `json:"category"`
	Content   string   `json:"content"`
	Tags      []string `json:"tags"`
	Pinned    bool     `json:"pinned"`
	CreatedAt string   `json:"createdAt"`
	UpdatedAt string   `json:"updatedAt"`
}

type ChatMessage struct {
	ID         string   `json:"id"`
	AgentID    string   `json:"agentId"`
	Role       string   `json:"role"`
	Content    string   `json:"content"`
	Citations  []string `json:"citations,omitempty"`
	ApprovalID string   `json:"approvalId,omitempty"`
	TokensUsed int      `json:"tokensUsed,omitempty"`
	CostUSD    float64  `json:"costUsd,omitempty"`
	CreatedAt  string   `json:"createdAt"`
}

type Agent struct {
	ID           string        `json:"id"`
	Name         string        `json:"name"`
	Role         string        `json:"role"`
	Department   string        `json:"department"`
	Avatar       string        `json:"avatar"`
	Autonomy     string        `json:"autonomy"`
	Model        string        `json:"model"`
	SystemPrompt string        `json:"systemPrompt"`
	Status       string        `json:"status"`
	LastActiveAt string        `json:"lastActiveAt"`
	Messages     []ChatMessage `json:"messages"`
}

type Approval struct {
	ID          string         `json:"id"`
	Title       string         `json:"title"`
	Description string         `json:"description"`
	AgentID     string         `json:"agentId"`
	AgentName   string         `json:"agentName"`
	ActionType  string         `json:"actionType"`
	Payload     map[string]any `json:"payload"`
	Status      string         `json:"status"`
	CreatedAt   string         `json:"createdAt"`
	DecidedAt   *string        `json:"decidedAt"`
}

type Connection struct {
	ID            string  `json:"id"`
	Name          string  `json:"name"`
	Category      string  `json:"category"`
	Provider      string  `json:"provider"`
	Status        string  `json:"status"`
	Endpoint      string  `json:"endpoint"`
	APIKeyMasked  string  `json:"apiKeyMasked"`
	HasKey        bool    `json:"hasKey"`
	Model         string  `json:"model"`
	LastCheckedAt *string `json:"lastCheckedAt"`
	LastMessage   string  `json:"lastMessage"`
}

type Transaction struct {
	ID             string  `json:"id"`
	Type           string  `json:"type"`
	ClientOrVendor string  `json:"clientOrVendor"`
	Description    string  `json:"description"`
	Amount         float64 `json:"amount"`
	Currency       string  `json:"currency"`
	Status         string  `json:"status"`
	Date           string  `json:"date"`
	CreatedAt      string  `json:"createdAt"`
}

type AIUsage struct {
	ID           string  `json:"id"`
	AgentID      string  `json:"agentId"`
	AgentName    string  `json:"agentName"`
	Provider     string  `json:"provider"`
	Model        string  `json:"model"`
	InputTokens  int     `json:"inputTokens"`
	OutputTokens int     `json:"outputTokens"`
	CostUSD      float64 `json:"costUsd"`
	CreatedAt    string  `json:"createdAt"`
}

type ActivityEvent struct {
	ID        string `json:"id"`
	Kind      string `json:"kind"`
	Title     string `json:"title"`
	Detail    string `json:"detail"`
	Actor     string `json:"actor"`
	CreatedAt string `json:"createdAt"`
}

type WorkspaceState struct {
	Version      int               `json:"version"`
	Settings     Settings          `json:"settings"`
	Auth         AuthState         `json:"auth,omitempty"`
	Tasks        []Task            `json:"tasks"`
	Prospects    []Prospect        `json:"prospects"`
	Content      []ContentPiece    `json:"content"`
	Knowledge    []KnowledgeDoc    `json:"knowledge"`
	Agents       []Agent           `json:"agents"`
	Approvals    []Approval        `json:"approvals"`
	Connections  []Connection      `json:"connections"`
	Secrets      map[string]string `json:"secrets,omitempty"`
	Transactions []Transaction     `json:"transactions"`
	AIUsage      []AIUsage         `json:"aiUsage"`
	Activity     []ActivityEvent   `json:"activity"`
}

type PublicWorkspace struct {
	Version      int             `json:"version"`
	Settings     Settings        `json:"settings"`
	Tasks        []Task          `json:"tasks"`
	Prospects    []Prospect      `json:"prospects"`
	Content      []ContentPiece  `json:"content"`
	Knowledge    []KnowledgeDoc  `json:"knowledge"`
	Agents       []Agent         `json:"agents"`
	Approvals    []Approval      `json:"approvals"`
	Connections  []Connection    `json:"connections"`
	Transactions []Transaction   `json:"transactions"`
	AIUsage      []AIUsage       `json:"aiUsage"`
	Activity     []ActivityEvent `json:"activity"`
}
