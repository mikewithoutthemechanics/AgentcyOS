package store

import (
	"bytes"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

type Store struct {
	mu          sync.RWMutex
	filePath    string
	secretKey   string
	databaseURL string
	redisURL    string
	state       WorkspaceState
}

func New(dataDir, secretKey, databaseURL, redisURL string) (*Store, error) {
	if err := os.MkdirAll(dataDir, 0o755); err != nil {
		return nil, err
	}
	if secretKey == "" || secretKey == "dev-secret-change-me" {
		keyPath := filepath.Join(dataDir, "secret.key")
		if raw, err := os.ReadFile(keyPath); err == nil && len(strings.TrimSpace(string(raw))) > 0 {
			secretKey = strings.TrimSpace(string(raw))
		} else {
			buf := make([]byte, 32)
			_, _ = rand.Read(buf)
			secretKey = hex.EncodeToString(buf)
			_ = os.WriteFile(keyPath, []byte(secretKey), 0o600)
		}
	}

	s := &Store{
		filePath:    filepath.Join(dataDir, "state.json"),
		secretKey:   secretKey,
		databaseURL: databaseURL,
		redisURL:    redisURL,
	}

	if err := s.load(); err != nil {
		s.state = initialState(databaseURL, redisURL)
		if saveErr := s.saveLocked(); saveErr != nil {
			return nil, saveErr
		}
	}

	return s, nil
}

func (s *Store) load() error {
	raw, err := os.ReadFile(s.filePath)
	if err != nil {
		return err
	}
	var st WorkspaceState
	if err := json.Unmarshal(raw, &st); err != nil {
		return err
	}
	if st.Secrets == nil {
		st.Secrets = map[string]string{}
	}
	s.state = st
	return nil
}

func (s *Store) saveLocked() error {
	raw, err := json.MarshalIndent(s.state, "", "  ")
	if err != nil {
		return err
	}
	tmp := s.filePath + ".tmp"
	if err := os.WriteFile(tmp, raw, 0o600); err != nil {
		return err
	}
	return os.Rename(tmp, s.filePath)
}

func uid(prefix string) string {
	b := make([]byte, 6)
	_, _ = rand.Read(b)
	return prefix + "_" + hex.EncodeToString(b)
}

func maskKey(key string) string {
	if key == "" {
		return ""
	}
	if len(key) <= 8 {
		return "••••••••"
	}
	return key[:6] + "••••" + key[len(key)-4:]
}

func hashPasscode(passcode string) string {
	salt := make([]byte, 16)
	_, _ = rand.Read(salt)
	saltHex := hex.EncodeToString(salt)
	sum := sha256.Sum256([]byte(saltHex + ":" + passcode))
	return saltHex + ":" + hex.EncodeToString(sum[:])
}

func verifyPasscode(passcode, stored string) bool {
	parts := strings.SplitN(stored, ":", 2)
	if len(parts) != 2 {
		return false
	}
	sum := sha256.Sum256([]byte(parts[0] + ":" + passcode))
	expected := hex.EncodeToString(sum[:])
	return subtle.ConstantTimeCompare([]byte(expected), []byte(parts[1])) == 1
}

type tokenPayload struct {
	Sub string `json:"sub"`
	Exp int64  `json:"exp"`
}

func (s *Store) SignToken() string {
	p := tokenPayload{
		Sub: "operator",
		Exp: time.Now().Add(7 * 24 * time.Hour).UnixMilli(),
	}
	raw, _ := json.Marshal(p)
	enc := base64.RawURLEncoding.EncodeToString(raw)
	mac := hmac.New(sha256.New, []byte(s.secretKey))
	_, _ = mac.Write([]byte(enc))
	sig := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
	return enc + "." + sig
}

func (s *Store) VerifyToken(token string) bool {
	parts := strings.SplitN(token, ".", 2)
	if len(parts) != 2 {
		return false
	}
	mac := hmac.New(sha256.New, []byte(s.secretKey))
	_, _ = mac.Write([]byte(parts[0]))
	expectedSig := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
	if subtle.ConstantTimeCompare([]byte(parts[1]), []byte(expectedSig)) != 1 {
		return false
	}
	raw, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return false
	}
	var p tokenPayload
	if err := json.Unmarshal(raw, &p); err != nil {
		return false
	}
	return p.Sub == "operator" && time.Now().UnixMilli() < p.Exp
}

func (s *Store) IsLockEnabled() bool {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.state.Settings.LockEnabled && s.state.Auth.PasscodeHash != ""
}

func (s *Store) CheckAuthHeader(header string) bool {
	if !s.IsLockEnabled() {
		return true
	}
	if !strings.HasPrefix(header, "Bearer ") {
		return false
	}
	return s.VerifyToken(strings.TrimSpace(strings.TrimPrefix(header, "Bearer ")))
}

func (s *Store) Login(passcode string) (string, string, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	if !s.state.Settings.LockEnabled || s.state.Auth.PasscodeHash == "" {
		return s.SignToken(), s.state.Settings.OperatorName, true
	}
	if !verifyPasscode(passcode, s.state.Auth.PasscodeHash) {
		return "", "", false
	}
	return s.SignToken(), s.state.Settings.OperatorName, true
}

func (s *Store) SetPasscode(enable bool, passcode string) (bool, string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if !enable {
		s.state.Settings.LockEnabled = false
		s.state.Auth.PasscodeHash = ""
		s.addActivityLocked("security", "Disabled operator passcode lock", "Workspace unlocked mode", s.state.Settings.OperatorName)
		return false, "", s.saveLocked()
	}
	if len(strings.TrimSpace(passcode)) < 4 {
		return false, "", fmt.Errorf("passcode must be at least 4 characters")
	}
	s.state.Auth.PasscodeHash = hashPasscode(strings.TrimSpace(passcode))
	s.state.Settings.LockEnabled = true
	s.addActivityLocked("security", "Enabled operator passcode lock", "Session protection active", s.state.Settings.OperatorName)
	if err := s.saveLocked(); err != nil {
		return false, "", err
	}
	return true, s.SignToken(), nil
}

func (s *Store) Public() PublicWorkspace {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.publicLocked()
}

func (s *Store) publicLocked() PublicWorkspace {
	settings := s.state.Settings
	settings.LockEnabled = settings.LockEnabled && s.state.Auth.PasscodeHash != ""
	return PublicWorkspace{
		Version:      s.state.Version,
		Settings:     settings,
		Tasks:        nonNil(s.state.Tasks),
		Prospects:    nonNil(s.state.Prospects),
		Content:      nonNil(s.state.Content),
		Knowledge:    nonNil(s.state.Knowledge),
		Agents:       nonNil(s.state.Agents),
		Approvals:    nonNil(s.state.Approvals),
		Connections:  nonNil(s.state.Connections),
		Transactions: nonNil(s.state.Transactions),
		AIUsage:      nonNil(s.state.AIUsage),
		Activity:     nonNil(s.state.Activity),
	}
}

func nonNil[T any](items []T) []T {
	if items == nil {
		return []T{}
	}
	return items
}

func (s *Store) addActivityLocked(kind, title, detail, actor string) {
	evt := ActivityEvent{
		ID:        uid("act"),
		Kind:      kind,
		Title:     title,
		Detail:    detail,
		Actor:     actor,
		CreatedAt: time.Now().UTC().Format(time.RFC3339),
	}
	s.state.Activity = append([]ActivityEvent{evt}, s.state.Activity...)
	if len(s.state.Activity) > 50 {
		s.state.Activity = s.state.Activity[:50]
	}
}

func (s *Store) Me() map[string]any {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return map[string]any{
		"operatorName":  s.state.Settings.OperatorName,
		"operatorRole":  s.state.Settings.OperatorRole,
		"workspaceName": s.state.Settings.WorkspaceName,
		"lockEnabled":   s.state.Settings.LockEnabled && s.state.Auth.PasscodeHash != "",
	}
}

func (s *Store) ReplaceWorkspace(mode string, imported *PublicWorkspace) (PublicWorkspace, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	secrets := s.state.Secrets
	auth := s.state.Auth
	lock := s.state.Settings.LockEnabled

	switch mode {
	case "reset_starter":
		s.state = initialState(s.databaseURL, s.redisURL)
		s.state.Secrets = secrets
		s.state.Auth = auth
		s.state.Settings.LockEnabled = lock
	case "reset_empty":
		s.state = initialState(s.databaseURL, s.redisURL)
		s.state.Tasks = []Task{}
		s.state.Prospects = []Prospect{}
		s.state.Content = []ContentPiece{}
		s.state.Knowledge = []KnowledgeDoc{}
		s.state.Approvals = []Approval{}
		s.state.Transactions = []Transaction{}
		s.state.AIUsage = []AIUsage{}
		s.state.Activity = []ActivityEvent{}
		s.state.Secrets = secrets
		s.state.Auth = auth
		s.state.Settings.LockEnabled = lock
	default:
		if imported != nil {
			s.state.Settings = imported.Settings
			s.state.Settings.LockEnabled = lock
			s.state.Tasks = nonNil(imported.Tasks)
			s.state.Prospects = nonNil(imported.Prospects)
			s.state.Content = nonNil(imported.Content)
			s.state.Knowledge = nonNil(imported.Knowledge)
			s.state.Agents = nonNil(imported.Agents)
			s.state.Approvals = nonNil(imported.Approvals)
			if len(imported.Connections) > 0 {
				s.state.Connections = imported.Connections
			}
			s.state.Transactions = nonNil(imported.Transactions)
			s.state.AIUsage = nonNil(imported.AIUsage)
			s.state.Activity = nonNil(imported.Activity)
		}
	}
	if err := s.saveLocked(); err != nil {
		return PublicWorkspace{}, err
	}
	return s.publicLocked(), nil
}

func (s *Store) UpdateSettings(patch map[string]any) (Settings, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if v, ok := patch["workspaceName"].(string); ok {
		s.state.Settings.WorkspaceName = v
	}
	if v, ok := patch["operatorName"].(string); ok {
		s.state.Settings.OperatorName = v
	}
	if v, ok := patch["operatorRole"].(string); ok {
		s.state.Settings.OperatorRole = v
	}
	if v, ok := patch["currency"].(string); ok {
		s.state.Settings.Currency = v
	}
	if ap, ok := patch["approvalPolicy"].(map[string]any); ok {
		if v, ok := ap["outboundEmail"].(bool); ok {
			s.state.Settings.ApprovalPolicy.OutboundEmail = v
		}
		if v, ok := ap["publishContent"].(bool); ok {
			s.state.Settings.ApprovalPolicy.PublishContent = v
		}
		if v, ok := ap["pipelineStageWonLost"].(bool); ok {
			s.state.Settings.ApprovalPolicy.PipelineStageWonLost = v
		}
		if v, ok := ap["billingInvoiceSend"].(bool); ok {
			s.state.Settings.ApprovalPolicy.BillingInvoiceSend = v
		}
		if v, ok := ap["knowledgeDelete"].(bool); ok {
			s.state.Settings.ApprovalPolicy.KnowledgeDelete = v
		}
	}
	if err := s.saveLocked(); err != nil {
		return Settings{}, err
	}
	out := s.state.Settings
	out.LockEnabled = out.LockEnabled && s.state.Auth.PasscodeHash != ""
	return out, nil
}

// Tasks
func (s *Store) CreateTask(in Task) (Task, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := time.Now().UTC().Format(time.RFC3339)
	if in.Title == "" {
		in.Title = "Untitled task"
	}
	if in.Department == "" {
		in.Department = "ops"
	}
	if in.Priority == "" {
		in.Priority = "medium"
	}
	if in.Status == "" {
		in.Status = "todo"
	}
	if in.DueDate == "" {
		in.DueDate = time.Now().UTC().Format("2006-01-02")
	}
	in.ID = uid("tsk")
	in.CreatedAt = now
	in.UpdatedAt = now
	s.state.Tasks = append([]Task{in}, s.state.Tasks...)
	s.addActivityLocked("task", "Added task", in.Title, s.state.Settings.OperatorName)
	return in, s.saveLocked()
}

func (s *Store) UpdateTask(id string, patch map[string]any) (Task, bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.state.Tasks {
		if s.state.Tasks[i].ID == id {
			applyPatch(&s.state.Tasks[i], patch)
			s.state.Tasks[i].ID = id
			s.state.Tasks[i].UpdatedAt = time.Now().UTC().Format(time.RFC3339)
			return s.state.Tasks[i], true, s.saveLocked()
		}
	}
	return Task{}, false, nil
}

func (s *Store) DeleteTask(id string) (bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.state.Tasks {
		if s.state.Tasks[i].ID == id {
			s.state.Tasks = append(s.state.Tasks[:i], s.state.Tasks[i+1:]...)
			return true, s.saveLocked()
		}
	}
	return false, nil
}

// Prospects
func (s *Store) CreateProspect(in Prospect) (Prospect, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := time.Now().UTC().Format(time.RFC3339)
	if in.Company == "" {
		in.Company = "New Company"
	}
	if in.Stage == "" {
		in.Stage = "lead"
	}
	if in.Currency == "" {
		in.Currency = s.state.Settings.Currency
	}
	if in.Source == "" {
		in.Source = "Direct"
	}
	if in.Tags == nil {
		in.Tags = []string{}
	}
	in.ID = uid("prs")
	in.CreatedAt = now
	in.UpdatedAt = now
	s.state.Prospects = append([]Prospect{in}, s.state.Prospects...)
	s.addActivityLocked("prospect", "Added prospect", fmt.Sprintf("%s (%s %.0f)", in.Company, in.Currency, in.DealValue), s.state.Settings.OperatorName)
	return in, s.saveLocked()
}

func (s *Store) UpdateProspect(id string, patch map[string]any) (Prospect, bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.state.Prospects {
		if s.state.Prospects[i].ID == id {
			prevStage := s.state.Prospects[i].Stage
			applyPatch(&s.state.Prospects[i], patch)
			s.state.Prospects[i].ID = id
			s.state.Prospects[i].UpdatedAt = time.Now().UTC().Format(time.RFC3339)
			if s.state.Prospects[i].Stage != prevStage {
				s.addActivityLocked("prospect", "Moved "+s.state.Prospects[i].Company, prevStage+" → "+s.state.Prospects[i].Stage, s.state.Settings.OperatorName)
			}
			return s.state.Prospects[i], true, s.saveLocked()
		}
	}
	return Prospect{}, false, nil
}

func (s *Store) DeleteProspect(id string) (bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.state.Prospects {
		if s.state.Prospects[i].ID == id {
			s.state.Prospects = append(s.state.Prospects[:i], s.state.Prospects[i+1:]...)
			return true, s.saveLocked()
		}
	}
	return false, nil
}

// Content
func (s *Store) CreateContent(in ContentPiece) (ContentPiece, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := time.Now().UTC().Format(time.RFC3339)
	if in.Title == "" {
		in.Title = "Untitled content"
	}
	if in.Channel == "" {
		in.Channel = "LinkedIn"
	}
	if in.Stage == "" {
		in.Stage = "idea"
	}
	if in.TargetDate == "" {
		in.TargetDate = time.Now().UTC().Format("2006-01-02")
	}
	if in.Tags == nil {
		in.Tags = []string{}
	}
	in.ID = uid("cnt")
	in.CreatedAt = now
	in.UpdatedAt = now
	s.state.Content = append([]ContentPiece{in}, s.state.Content...)
	s.addActivityLocked("content", "Created content piece", in.Channel+": "+in.Title, s.state.Settings.OperatorName)
	return in, s.saveLocked()
}

func (s *Store) UpdateContent(id string, patch map[string]any) (ContentPiece, bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.state.Content {
		if s.state.Content[i].ID == id {
			applyPatch(&s.state.Content[i], patch)
			s.state.Content[i].ID = id
			s.state.Content[i].UpdatedAt = time.Now().UTC().Format(time.RFC3339)
			return s.state.Content[i], true, s.saveLocked()
		}
	}
	return ContentPiece{}, false, nil
}

func (s *Store) DeleteContent(id string) (bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.state.Content {
		if s.state.Content[i].ID == id {
			s.state.Content = append(s.state.Content[:i], s.state.Content[i+1:]...)
			return true, s.saveLocked()
		}
	}
	return false, nil
}

// Knowledge
func (s *Store) SearchKnowledge(query string, limit int) []KnowledgeDoc {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.searchKnowledgeLocked(query, limit)
}

func (s *Store) searchKnowledgeLocked(query string, limit int) []KnowledgeDoc {
	words := strings.Fields(strings.ToLower(query))
	var terms []string
	for _, w := range words {
		w = strings.Trim(w, ".,!?;:\"'()[]{}")
		if len(w) > 2 {
			terms = append(terms, w)
		}
	}
	if len(terms) == 0 {
		var out []KnowledgeDoc
		for _, doc := range s.state.Knowledge {
			if doc.Pinned {
				out = append(out, doc)
				if len(out) >= limit {
					break
				}
			}
		}
		if len(out) == 0 && len(s.state.Knowledge) > 0 {
			max := limit
			if len(s.state.Knowledge) < max {
				max = len(s.state.Knowledge)
			}
			return s.state.Knowledge[:max]
		}
		return out
	}

	type scored struct {
		doc   KnowledgeDoc
		score float64
	}
	var results []scored
	for _, doc := range s.state.Knowledge {
		hay := strings.ToLower(doc.Title + " " + doc.Category + " " + strings.Join(doc.Tags, " ") + " " + doc.Content)
		score := 0.0
		if doc.Pinned {
			score += 0.5
		}
		for _, t := range terms {
			if strings.Contains(hay, t) {
				score += 1.0
			}
			if strings.Contains(strings.ToLower(doc.Title), t) {
				score += 1.5
			}
		}
		if score > 0.5 {
			results = append(results, scored{doc: doc, score: score})
		}
	}
	sort.Slice(results, func(i, j int) bool {
		return results[i].score > results[j].score
	})
	var out []KnowledgeDoc
	for i := 0; i < len(results) && i < limit; i++ {
		out = append(out, results[i].doc)
	}
	return nonNil(out)
}

func (s *Store) CreateKnowledge(in KnowledgeDoc) (KnowledgeDoc, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := time.Now().UTC().Format(time.RFC3339)
	if in.Title == "" {
		in.Title = "Untitled Note"
	}
	if in.Category == "" {
		in.Category = "SOP"
	}
	if in.Tags == nil {
		in.Tags = []string{}
	}
	in.ID = uid("knw")
	in.CreatedAt = now
	in.UpdatedAt = now
	s.state.Knowledge = append([]KnowledgeDoc{in}, s.state.Knowledge...)
	s.addActivityLocked("knowledge", "Added Brain document", in.Title, s.state.Settings.OperatorName)
	return in, s.saveLocked()
}

func (s *Store) UpdateKnowledge(id string, patch map[string]any) (KnowledgeDoc, bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.state.Knowledge {
		if s.state.Knowledge[i].ID == id {
			applyPatch(&s.state.Knowledge[i], patch)
			s.state.Knowledge[i].ID = id
			s.state.Knowledge[i].UpdatedAt = time.Now().UTC().Format(time.RFC3339)
			return s.state.Knowledge[i], true, s.saveLocked()
		}
	}
	return KnowledgeDoc{}, false, nil
}

func (s *Store) DeleteKnowledge(id string) (bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.state.Knowledge {
		if s.state.Knowledge[i].ID == id {
			s.state.Knowledge = append(s.state.Knowledge[:i], s.state.Knowledge[i+1:]...)
			return true, s.saveLocked()
		}
	}
	return false, nil
}

// Ledger
func (s *Store) CreateTransaction(in Transaction) (Transaction, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := time.Now().UTC().Format(time.RFC3339)
	if in.Type == "" {
		in.Type = "retainer"
	}
	if in.Currency == "" {
		in.Currency = s.state.Settings.Currency
	}
	if in.Status == "" {
		in.Status = "draft"
	}
	if in.Date == "" {
		in.Date = time.Now().UTC().Format("2006-01-02")
	}
	in.ID = uid("trx")
	in.CreatedAt = now
	s.state.Transactions = append([]Transaction{in}, s.state.Transactions...)
	s.addActivityLocked("cash", "Recorded ledger item", fmt.Sprintf("%s · %s %.0f", in.ClientOrVendor, in.Currency, in.Amount), s.state.Settings.OperatorName)
	return in, s.saveLocked()
}

func (s *Store) UpdateTransaction(id string, patch map[string]any) (Transaction, bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.state.Transactions {
		if s.state.Transactions[i].ID == id {
			applyPatch(&s.state.Transactions[i], patch)
			s.state.Transactions[i].ID = id
			return s.state.Transactions[i], true, s.saveLocked()
		}
	}
	return Transaction{}, false, nil
}

func (s *Store) DeleteTransaction(id string) (bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.state.Transactions {
		if s.state.Transactions[i].ID == id {
			s.state.Transactions = append(s.state.Transactions[:i], s.state.Transactions[i+1:]...)
			return true, s.saveLocked()
		}
	}
	return false, nil
}

// Agents
func (s *Store) CreateAgent(in Agent) (Agent, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := time.Now().UTC().Format(time.RFC3339)
	if in.Name == "" {
		in.Name = "New Agent"
	}
	if in.Role == "" {
		in.Role = "Specialist"
	}
	if in.Department == "" {
		in.Department = "ops"
	}
	if in.Avatar == "" {
		in.Avatar = "◆"
	}
	if in.Autonomy == "" {
		in.Autonomy = "approval"
	}
	if in.Model == "" {
		in.Model = "claude-sonnet-4-5"
	}
	if in.SystemPrompt == "" {
		in.SystemPrompt = "You are an Agentcy specialist agent."
	}
	in.ID = uid("agt")
	in.Status = "idle"
	in.LastActiveAt = now
	in.Messages = []ChatMessage{}
	s.state.Agents = append(s.state.Agents, in)
	s.addActivityLocked("agent", "Created agent", in.Name+" ("+in.Role+")", s.state.Settings.OperatorName)
	return in, s.saveLocked()
}

func (s *Store) UpdateAgent(id string, patch map[string]any) (Agent, bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.state.Agents {
		if s.state.Agents[i].ID == id {
			applyPatch(&s.state.Agents[i], patch)
			s.state.Agents[i].ID = id
			return s.state.Agents[i], true, s.saveLocked()
		}
	}
	return Agent{}, false, nil
}

func (s *Store) ClearAgentMessages(id string) (bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.state.Agents {
		if s.state.Agents[i].ID == id {
			s.state.Agents[i].Messages = []ChatMessage{}
			s.state.Agents[i].Status = "idle"
			return true, s.saveLocked()
		}
	}
	return false, nil
}

func (s *Store) ChatAgent(id, prompt string) (map[string]any, bool, error) {
	s.mu.Lock()
	agentIdx := -1
	for i := range s.state.Agents {
		if s.state.Agents[i].ID == id {
			agentIdx = i
			break
		}
	}
	if agentIdx == -1 {
		s.mu.Unlock()
		return nil, false, nil
	}

	now := time.Now().UTC().Format(time.RFC3339)
	userMsg := ChatMessage{
		ID:        uid("msg"),
		AgentID:   id,
		Role:      "user",
		Content:   prompt,
		CreatedAt: now,
	}
	s.state.Agents[agentIdx].Messages = append(s.state.Agents[agentIdx].Messages, userMsg)
	s.state.Agents[agentIdx].LastActiveAt = now

	agentSnap := s.state.Agents[agentIdx]
	docs := s.searchKnowledgeLocked(prompt, 3)
	contextText := s.buildContextSummaryLocked(docs)
	conns := append([]Connection{}, s.state.Connections...)
	secrets := map[string]string{}
	for k, v := range s.state.Secrets {
		secrets[k] = v
	}
	s.mu.Unlock()

	// Try external LLM outside lock
	text, provider, model, inTok, outTok, cost := tryLiveLLM(agentSnap, prompt, contextText, conns, secrets)

	s.mu.Lock()
	defer s.mu.Unlock()
	// Re-find agent in case slice shifted
	agentIdx = -1
	for i := range s.state.Agents {
		if s.state.Agents[i].ID == id {
			agentIdx = i
			break
		}
	}
	if agentIdx == -1 {
		return nil, false, nil
	}

	var approvalCreated *Approval
	if text == "" {
		text, approvalCreated = s.localGroundedReplyLocked(&s.state.Agents[agentIdx], prompt, docs)
		provider = "local"
		model = "workspace-engine"
		inTok = maxInt(80, len(prompt))
		outTok = maxInt(120, len(text)/4)
		cost = 0
	} else {
		s.state.Agents[agentIdx].Status = "idle"
	}

	var citations []string
	for _, d := range docs {
		citations = append(citations, d.Title)
	}
	assistantMsg := ChatMessage{
		ID:         uid("msg"),
		AgentID:    id,
		Role:       "assistant",
		Content:    text,
		Citations:  citations,
		TokensUsed: inTok + outTok,
		CostUSD:    cost,
		CreatedAt:  time.Now().UTC().Format(time.RFC3339),
	}
	if approvalCreated != nil {
		assistantMsg.ApprovalID = approvalCreated.ID
	}
	s.state.Agents[agentIdx].Messages = append(s.state.Agents[agentIdx].Messages, assistantMsg)

	usage := AIUsage{
		ID:           uid("usg"),
		AgentID:      id,
		AgentName:    s.state.Agents[agentIdx].Name,
		Provider:     provider,
		Model:        model,
		InputTokens:  inTok,
		OutputTokens: outTok,
		CostUSD:      cost,
		CreatedAt:    time.Now().UTC().Format(time.RFC3339),
	}
	s.state.AIUsage = append([]AIUsage{usage}, s.state.AIUsage...)
	if len(s.state.AIUsage) > 200 {
		s.state.AIUsage = s.state.AIUsage[:200]
	}

	if err := s.saveLocked(); err != nil {
		return nil, true, err
	}

	return map[string]any{
		"agent":    s.state.Agents[agentIdx],
		"message":  assistantMsg,
		"approval": approvalCreated,
		"usage":    usage,
	}, true, nil
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}

func (s *Store) buildContextSummaryLocked(docs []KnowledgeDoc) string {
	var openProspects []string
	var pipelineVal float64
	for _, p := range s.state.Prospects {
		if p.Stage != "won" && p.Stage != "lost" {
			pipelineVal += p.DealValue
			openProspects = append(openProspects, fmt.Sprintf("%s (%s, %s, %s %.0f)", p.Company, p.ContactName, p.Stage, p.Currency, p.DealValue))
		}
	}
	var openTasks []string
	for _, t := range s.state.Tasks {
		if t.Status != "done" {
			openTasks = append(openTasks, fmt.Sprintf("[%s] %s", t.Priority, t.Title))
		}
	}
	var docParts []string
	for _, d := range docs {
		docParts = append(docParts, fmt.Sprintf("--- %s (%s) ---\n%s", d.Title, d.Category, d.Content))
	}
	return fmt.Sprintf("Workspace: %s (%s)\nOperator: %s\nOpen tasks: %s\nOpen pipeline (%.0f): %s\nRelevant Knowledge:\n%s",
		s.state.Settings.WorkspaceName, s.state.Settings.Currency, s.state.Settings.OperatorName,
		strings.Join(openTasks, "; "), pipelineVal, strings.Join(openProspects, "; "), strings.Join(docParts, "\n\n"))
}

func tryLiveLLM(agent Agent, prompt, contextText string, conns []Connection, secrets map[string]string) (string, string, string, int, int, float64) {
	sys := agent.SystemPrompt + "\n\nLive Workspace Context:\n" + contextText
	client := &http.Client{Timeout: 25 * time.Second}

	order := []string{"con_anthropic", "con_openai", "con_groq"}
	if strings.Contains(agent.Model, "gpt") {
		order = []string{"con_openai", "con_anthropic", "con_groq"}
	} else if strings.Contains(agent.Model, "llama") {
		order = []string{"con_groq", "con_anthropic", "con_openai"}
	}

	var msgs []map[string]string
	start := 0
	if len(agent.Messages) > 8 {
		start = len(agent.Messages) - 8
	}
	for _, m := range agent.Messages[start : len(agent.Messages)-1] {
		if m.Role == "user" || m.Role == "assistant" {
			msgs = append(msgs, map[string]string{"role": m.Role, "content": m.Content})
		}
	}
	msgs = append(msgs, map[string]string{"role": "user", "content": prompt})

	for _, id := range order {
		key := secrets[id]
		if key == "" {
			continue
		}
		var con Connection
		for _, c := range conns {
			if c.ID == id {
				con = c
				break
			}
		}
		if con.Provider == "anthropic" {
			endpoint := con.Endpoint
			if endpoint == "" {
				endpoint = "https://api.anthropic.com/v1/messages"
			}
			model := con.Model
			if model == "" {
				model = "claude-sonnet-4-5"
			}
			payload, _ := json.Marshal(map[string]any{
				"model":      model,
				"max_tokens": 800,
				"system":     sys,
				"messages":   msgs,
			})
			req, _ := http.NewRequest("POST", endpoint, bytes.NewReader(payload))
			req.Header.Set("content-type", "application/json")
			req.Header.Set("x-api-key", key)
			req.Header.Set("anthropic-version", "2023-06-01")
			resp, err := client.Do(req)
			if err == nil && resp.StatusCode >= 200 && resp.StatusCode < 300 {
				var res struct {
					Content []struct {
						Type string `json:"type"`
						Text string `json:"text"`
					} `json:"content"`
					Usage struct {
						InputTokens  int `json:"input_tokens"`
						OutputTokens int `json:"output_tokens"`
					} `json:"usage"`
				}
				_ = json.NewDecoder(resp.Body).Decode(&res)
				_ = resp.Body.Close()
				var parts []string
				for _, b := range res.Content {
					if b.Type == "text" {
						parts = append(parts, b.Text)
					}
				}
				if len(parts) > 0 {
					cost := float64(res.Usage.InputTokens*3+res.Usage.OutputTokens*15) / 1_000_000.0
					return strings.Join(parts, "\n"), "anthropic", model, res.Usage.InputTokens, res.Usage.OutputTokens, cost
				}
			} else if resp != nil {
				_ = resp.Body.Close()
			}
		}

		if con.Provider == "openai" || con.Provider == "groq" {
			endpoint := con.Endpoint
			if endpoint == "" {
				if con.Provider == "groq" {
					endpoint = "https://api.groq.com/openai/v1/chat/completions"
				} else {
					endpoint = "https://api.openai.com/v1/chat/completions"
				}
			}
			model := con.Model
			if model == "" {
				if con.Provider == "groq" {
					model = "llama-3.3-70b-versatile"
				} else {
					model = "gpt-4o"
				}
			}
			fullMsgs := append([]map[string]string{{"role": "system", "content": sys}}, msgs...)
			payload, _ := json.Marshal(map[string]any{
				"model":      model,
				"max_tokens": 800,
				"messages":   fullMsgs,
			})
			req, _ := http.NewRequest("POST", endpoint, bytes.NewReader(payload))
			req.Header.Set("content-type", "application/json")
			req.Header.Set("authorization", "Bearer "+key)
			resp, err := client.Do(req)
			if err == nil && resp.StatusCode >= 200 && resp.StatusCode < 300 {
				var res struct {
					Choices []struct {
						Message struct {
							Content string `json:"content"`
						} `json:"message"`
					} `json:"choices"`
					Usage struct {
						PromptTokens     int `json:"prompt_tokens"`
						CompletionTokens int `json:"completion_tokens"`
					} `json:"usage"`
				}
				_ = json.NewDecoder(resp.Body).Decode(&res)
				_ = resp.Body.Close()
				if len(res.Choices) > 0 && res.Choices[0].Message.Content != "" {
					cost := float64(res.Usage.PromptTokens*25+res.Usage.CompletionTokens*100) / 10_000_000.0
					return res.Choices[0].Message.Content, con.Provider, model, res.Usage.PromptTokens, res.Usage.CompletionTokens, cost
				}
			} else if resp != nil {
				_ = resp.Body.Close()
			}
		}
	}
	return "", "", "", 0, 0, 0
}

func (s *Store) localGroundedReplyLocked(agent *Agent, prompt string, docs []KnowledgeDoc) (string, *Approval) {
	lower := strings.ToLower(prompt)
	var openProspects []Prospect
	var pipelineVal float64
	for _, p := range s.state.Prospects {
		if p.Stage != "won" && p.Stage != "lost" {
			openProspects = append(openProspects, p)
			pipelineVal += p.DealValue
		}
	}
	pending := 0
	for _, a := range s.state.Approvals {
		if a.Status == "pending" {
			pending++
		}
	}
	openTasks := 0
	for _, t := range s.state.Tasks {
		if t.Status != "done" {
			openTasks++
		}
	}
	cur := s.state.Settings.Currency

	if (strings.Contains(lower, "draft") || strings.Contains(lower, "email") || strings.Contains(lower, "outreach") || strings.Contains(lower, "follow")) && len(openProspects) > 0 {
		target := openProspects[0]
		for _, p := range openProspects {
			firstWord := strings.ToLower(strings.Fields(p.Company)[0])
			if strings.Contains(lower, firstWord) {
				target = p
				break
			}
		}
		apr := Approval{
			ID:          uid("apr"),
			Title:       fmt.Sprintf("Send outreach email to %s (%s)", target.ContactName, target.Company),
			Description: fmt.Sprintf("%s prepared a follow-up for %s.", agent.Name, target.Company),
			AgentID:     agent.ID,
			AgentName:   agent.Name,
			ActionType:  "send_outreach",
			Payload: map[string]any{
				"prospectId": target.ID,
				"to":         target.ContactEmail,
				"subject":    fmt.Sprintf("%s × %s — Next Steps", target.Company, s.state.Settings.WorkspaceName),
				"body":       fmt.Sprintf("Hi %s,\n\nFollowing up on %s. Happy to align on rollout timeline this week.\n\nBest,\n%s · %s", target.ContactName, target.NextAction, s.state.Settings.OperatorName, s.state.Settings.WorkspaceName),
			},
			Status:    "pending",
			CreatedAt: time.Now().UTC().Format(time.RFC3339),
		}
		s.state.Approvals = append([]Approval{apr}, s.state.Approvals...)
		agent.Status = "waiting_approval"
		s.addActivityLocked("approval", agent.Name+" queued outreach approval", apr.Title, agent.Name)
		return fmt.Sprintf("Done — I prepared **%s** and added it to your **Approval Queue**.", apr.Title), &apr
	}

	if strings.Contains(lower, "priorit") || strings.Contains(lower, "today") || strings.Contains(lower, "brief") || strings.Contains(lower, "status") {
		return fmt.Sprintf("Live **%s** brief:\n• **Approvals waiting:** %d\n• **Open tasks:** %d\n• **Active pipeline:** %d deals (%s %.0f)", s.state.Settings.WorkspaceName, pending, openTasks, len(openProspects), cur, pipelineVal), nil
	}

	if len(docs) > 0 {
		body := docs[0].Content
		if len(body) > 420 {
			body = body[:420] + "…"
		}
		return fmt.Sprintf("Grounded in **%s** (%s):\n\n%s", docs[0].Title, docs[0].Category, body), nil
	}

	return fmt.Sprintf("Running in **Local Workspace Engine** mode (%d open tasks, %d active prospects, %d pending approvals). Connect an LLM key in Connections for open-ended generation.", openTasks, len(openProspects), pending), nil
}

// Approvals
func (s *Store) CreateApproval(in Approval) (Approval, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	in.ID = uid("apr")
	in.Status = "pending"
	in.CreatedAt = time.Now().UTC().Format(time.RFC3339)
	if in.Payload == nil {
		in.Payload = map[string]any{}
	}
	s.state.Approvals = append([]Approval{in}, s.state.Approvals...)
	s.addActivityLocked("approval", "Queued approval", in.Title, in.AgentName)
	return in, s.saveLocked()
}

func (s *Store) DecideApproval(id, decision string, editedPayload map[string]any) (Approval, PublicWorkspace, bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.state.Approvals {
		if s.state.Approvals[i].ID == id {
			if editedPayload != nil {
				if s.state.Approvals[i].Payload == nil {
					s.state.Approvals[i].Payload = map[string]any{}
				}
				for k, v := range editedPayload {
					s.state.Approvals[i].Payload[k] = v
				}
			}
			now := time.Now().UTC().Format(time.RFC3339)
			if decision == "rejected" {
				s.state.Approvals[i].Status = "rejected"
			} else {
				s.state.Approvals[i].Status = "approved"
			}
			s.state.Approvals[i].DecidedAt = &now

			// Update agent status
			for ai := range s.state.Agents {
				if s.state.Agents[ai].ID == s.state.Approvals[i].AgentID {
					waiting := false
					for _, a := range s.state.Approvals {
						if a.AgentID == s.state.Agents[ai].ID && a.Status == "pending" {
							waiting = true
							break
						}
					}
					if waiting {
						s.state.Agents[ai].Status = "waiting_approval"
					} else {
						s.state.Agents[ai].Status = "idle"
					}
				}
			}

			if s.state.Approvals[i].Status == "approved" {
				s.executeApprovedLocked(s.state.Approvals[i], now)
			} else {
				s.addActivityLocked("approval", "Rejected agent action", s.state.Approvals[i].Title, s.state.Settings.OperatorName)
			}

			err := s.saveLocked()
			return s.state.Approvals[i], s.publicLocked(), true, err
		}
	}
	return Approval{}, PublicWorkspace{}, false, nil
}

func (s *Store) executeApprovedLocked(apr Approval, now string) {
	switch apr.ActionType {
	case "send_outreach":
		if pid, ok := apr.Payload["prospectId"].(string); ok {
			for i := range s.state.Prospects {
				if s.state.Prospects[i].ID == pid {
					s.state.Prospects[i].LastContactedAt = &now
					s.state.Prospects[i].UpdatedAt = now
					if s.state.Prospects[i].Stage == "lead" {
						s.state.Prospects[i].Stage = "qualified"
					}
				}
			}
		}
		s.addActivityLocked("outreach", "Approved & logged outreach", apr.Title, s.state.Settings.OperatorName)
	case "publish_content":
		if cid, ok := apr.Payload["contentId"].(string); ok {
			targetStage, _ := apr.Payload["targetStage"].(string)
			if targetStage == "" {
				targetStage = "scheduled"
			}
			for i := range s.state.Content {
				if s.state.Content[i].ID == cid {
					s.state.Content[i].Stage = targetStage
					s.state.Content[i].UpdatedAt = now
				}
			}
		}
		s.addActivityLocked("content", "Approved content stage change", apr.Title, s.state.Settings.OperatorName)
	case "send_invoice":
		if tid, ok := apr.Payload["transactionId"].(string); ok {
			for i := range s.state.Transactions {
				if s.state.Transactions[i].ID == tid {
					s.state.Transactions[i].Status = "sent"
				}
			}
		}
		s.addActivityLocked("cash", "Invoice approved & marked sent", apr.Title, s.state.Settings.OperatorName)
	default:
		s.addActivityLocked("approval", "Approved agent action", apr.Title, s.state.Settings.OperatorName)
	}
}

// Connections
func (s *Store) UpdateConnection(id string, endpoint, model, apiKey string, clearKey bool) (Connection, bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.state.Connections {
		if s.state.Connections[i].ID == id {
			if endpoint != "" {
				s.state.Connections[i].Endpoint = endpoint
			}
			if model != "" {
				s.state.Connections[i].Model = model
			}
			if strings.TrimSpace(apiKey) != "" {
				clean := strings.TrimSpace(apiKey)
				if s.state.Secrets == nil {
					s.state.Secrets = map[string]string{}
				}
				s.state.Secrets[id] = clean
				s.state.Connections[i].APIKeyMasked = maskKey(clean)
				s.state.Connections[i].HasKey = true
				s.state.Connections[i].Status = "configured"
				s.state.Connections[i].LastMessage = "API key saved locally"
			} else if clearKey {
				delete(s.state.Secrets, id)
				s.state.Connections[i].APIKeyMasked = ""
				s.state.Connections[i].HasKey = false
				s.state.Connections[i].Status = "not_configured"
				s.state.Connections[i].LastMessage = "Key cleared"
			}
			return s.state.Connections[i], true, s.saveLocked()
		}
	}
	return Connection{}, false, nil
}

func (s *Store) TestConnection(id string) (Connection, bool, error) {
	s.mu.RLock()
	var con Connection
	found := false
	for _, c := range s.state.Connections {
		if c.ID == id {
			con = c
			found = true
			break
		}
	}
	key := s.state.Secrets[id]
	dbURL := s.databaseURL
	rdURL := s.redisURL
	s.mu.RUnlock()

	if !found {
		return Connection{}, false, nil
	}

	now := time.Now().UTC().Format(time.RFC3339)
	status := con.Status
	msg := con.LastMessage
	client := &http.Client{Timeout: 5 * time.Second}

	switch con.Provider {
	case "postgres":
		host, port := parseURLHostPort(dbURL, "127.0.0.1", "5432")
		if TCPProbe(host, port, 800*time.Millisecond) {
			status, msg = "connected", "Reachable at "+host+":"+port
		} else {
			status, msg = "error", "Unreachable at "+host+":"+port
		}
	case "redis":
		host, port := parseURLHostPort(rdURL, "127.0.0.1", "6379")
		if TCPProbe(host, port, 800*time.Millisecond) {
			status, msg = "connected", "Reachable at "+host+":"+port
		} else {
			status, msg = "error", "Unreachable at "+host+":"+port
		}
	case "ollama":
		resp, err := client.Get(strings.TrimRight(con.Endpoint, "/") + "/api/tags")
		if err == nil && resp.StatusCode >= 200 && resp.StatusCode < 300 {
			status, msg = "connected", "Ollama responding"
		} else {
			status, msg = "error", "Ollama unreachable"
		}
		if resp != nil {
			_ = resp.Body.Close()
		}
	case "vercel":
		target := con.Endpoint
		if target == "" {
			target = "https://agentcyos.vercel.app"
		}
		resp, err := client.Get(target)
		if err == nil && resp.StatusCode >= 200 && resp.StatusCode < 400 {
			status, msg = "connected", fmt.Sprintf("HTTP %d live", resp.StatusCode)
		} else {
			status, msg = "error", "Check failed"
		}
		if resp != nil {
			_ = resp.Body.Close()
		}
	case "anthropic":
		if key == "" {
			status, msg = "not_configured", "No API key saved"
		} else {
			req, _ := http.NewRequest("GET", "https://api.anthropic.com/v1/models", nil)
			req.Header.Set("x-api-key", key)
			req.Header.Set("anthropic-version", "2023-06-01")
			resp, err := client.Do(req)
			if err == nil && resp.StatusCode >= 200 && resp.StatusCode < 300 {
				status, msg = "connected", "Authenticated with Anthropic"
			} else if resp != nil {
				status, msg = "error", fmt.Sprintf("HTTP %d", resp.StatusCode)
			} else {
				status, msg = "error", err.Error()
			}
			if resp != nil {
				_ = resp.Body.Close()
			}
		}
	case "openai", "groq":
		if key == "" {
			status, msg = "not_configured", "No API key saved"
		} else {
			target := "https://api.openai.com/v1/models"
			if con.Provider == "groq" {
				target = "https://api.groq.com/openai/v1/models"
			}
			req, _ := http.NewRequest("GET", target, nil)
			req.Header.Set("authorization", "Bearer "+key)
			resp, err := client.Do(req)
			if err == nil && resp.StatusCode >= 200 && resp.StatusCode < 300 {
				status, msg = "connected", "Authenticated with "+con.Provider
			} else if resp != nil {
				status, msg = "error", fmt.Sprintf("HTTP %d", resp.StatusCode)
			} else {
				status, msg = "error", err.Error()
			}
			if resp != nil {
				_ = resp.Body.Close()
			}
		}
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.state.Connections {
		if s.state.Connections[i].ID == id {
			s.state.Connections[i].Status = status
			s.state.Connections[i].LastMessage = msg
			s.state.Connections[i].LastCheckedAt = &now
			return s.state.Connections[i], true, s.saveLocked()
		}
	}
	return Connection{}, false, nil
}

func (s *Store) ProbeInfra() (string, string) {
	pgHost, pgPort := parseURLHostPort(s.databaseURL, "127.0.0.1", "5432")
	rdHost, rdPort := parseURLHostPort(s.redisURL, "127.0.0.1", "6379")
	pg := "offline"
	if TCPProbe(pgHost, pgPort, 250*time.Millisecond) {
		pg = "connected"
	}
	rd := "offline"
	if TCPProbe(rdHost, rdPort, 250*time.Millisecond) {
		rd = "connected"
	}
	return pg, rd
}

func TCPProbe(host, port string, timeout time.Duration) bool {
	conn, err := net.DialTimeout("tcp", net.JoinHostPort(host, port), timeout)
	if err != nil {
		return false
	}
	_ = conn.Close()
	return true
}

func parseURLHostPort(raw, defaultHost, defaultPort string) (string, string) {
	u, err := url.Parse(raw)
	if err != nil || u.Hostname() == "" {
		return defaultHost, defaultPort
	}
	port := u.Port()
	if port == "" {
		port = defaultPort
	}
	return u.Hostname(), port
}

func applyPatch(target any, patch map[string]any) {
	curBytes, err := json.Marshal(target)
	if err != nil {
		return
	}
	var merged map[string]any
	if err := json.Unmarshal(curBytes, &merged); err != nil {
		return
	}
	for k, v := range patch {
		merged[k] = v
	}
	newBytes, err := json.Marshal(merged)
	if err != nil {
		return
	}
	_ = json.Unmarshal(newBytes, target)
}

func DecodeJSON(r io.Reader, dst any) error {
	raw, err := io.ReadAll(r)
	if err != nil {
		return err
	}
	if len(bytes.TrimSpace(raw)) == 0 {
		return nil
	}
	return json.Unmarshal(raw, dst)
}

func initialState(databaseURL, redisURL string) WorkspaceState {
	now := time.Now().UTC()
	iso := func(offsetH int) string {
		return now.Add(time.Duration(offsetH) * time.Hour).Format(time.RFC3339)
	}
	day := func(offsetD int) string {
		return now.Add(time.Duration(offsetD) * 24 * time.Hour).Format("2006-01-02")
	}
	strPtr := func(v string) *string { return &v }

	anthKey := os.Getenv("ANTHROPIC_API_KEY")
	oaiKey := os.Getenv("OPENAI_API_KEY")
	groqKey := os.Getenv("GROQ_API_KEY")
	secrets := map[string]string{}
	if anthKey != "" {
		secrets["con_anthropic"] = anthKey
	}
	if oaiKey != "" {
		secrets["con_openai"] = oaiKey
	}
	if groqKey != "" {
		secrets["con_groq"] = groqKey
	}

	keyStatus := func(k string) (string, string) {
		if k != "" {
			return "configured", "Loaded from environment"
		}
		return "not_configured", "Add API key to run live models"
	}
	anthStatus, anthMsg := keyStatus(anthKey)
	oaiStatus, oaiMsg := keyStatus(oaiKey)
	groqStatus, groqMsg := keyStatus(groqKey)

	return WorkspaceState{
		Version: 1,
		Settings: Settings{
			WorkspaceName: "Agentcy",
			OperatorName:  "Michael",
			OperatorRole:  "Managing Partner",
			Currency:      "ZAR",
			ApprovalPolicy: ApprovalPolicy{
				OutboundEmail:        true,
				PublishContent:       true,
				PipelineStageWonLost: false,
				BillingInvoiceSend:   true,
				KnowledgeDelete:      true,
			},
			LockEnabled: false,
		},
		Tasks: []Task{
			{ID: "tsk_1", Title: "Review 2 pending agent approvals before noon", Department: "ops", Priority: "high", Status: "todo", DueDate: day(0), Notes: "Scout drafted follow-up for KZN Compliance Group; Quill queued LinkedIn post.", CreatedAt: iso(-5), UpdatedAt: iso(-5)},
			{ID: "tsk_2", Title: "Finalize POPIA audit automation scope for Cape MedTech", Department: "prospects", Priority: "high", Status: "in_progress", DueDate: day(1), Notes: "Discovery call went well — send 3-tier retainer proposal.", CreatedAt: iso(-20), UpdatedAt: iso(-2)},
			{ID: "tsk_3", Title: "Record 3-minute walkthrough of compliance triage workflow", Department: "content", Priority: "medium", Status: "todo", DueDate: day(2), Notes: "Attach to Thursday LinkedIn case study post.", CreatedAt: iso(-30), UpdatedAt: iso(-30)},
			{ID: "tsk_4", Title: "Follow up on Meridian Wealth March retainer invoice", Department: "cash", Priority: "medium", Status: "todo", DueDate: day(1), Notes: "Invoice sent 7 days ago.", CreatedAt: iso(-48), UpdatedAt: iso(-12)},
			{ID: "tsk_5", Title: "Update Brain SOP with new onboarding checklist", Department: "knowledge", Priority: "low", Status: "done", DueDate: day(-1), Notes: "Standardized Day-1 access & approval setup.", CreatedAt: iso(-72), UpdatedAt: iso(-10)},
		},
		Prospects: []Prospect{
			{ID: "prs_1", Company: "KZN Compliance Group", ContactName: "Nadia Pillay", ContactEmail: "nadia@kzncompliance.co.za", Role: "Head of Operations", Stage: "proposal", DealValue: 48000, Currency: "ZAR", Source: "LinkedIn Inbound", NextAction: "Send revised SLA & rollout timeline", NextActionDate: day(0), Notes: "Needs automated FIC & POPIA document triage for 18 advisors.", Tags: []string{"compliance", "retainer", "regulated-smb"}, LastContactedAt: strPtr(iso(-72)), CreatedAt: iso(-240), UpdatedAt: iso(-12)},
			{ID: "prs_2", Company: "Cape MedTech Partners", ContactName: "Dr. Johan van der Merwe", ContactEmail: "johan@capemedtech.co.za", Role: "Managing Director", Stage: "discovery", DealValue: 65000, Currency: "ZAR", Source: "Referral", NextAction: "Deliver discovery recap & pilot proposal", NextActionDate: day(1), Notes: "High urgency on clinical supplier compliance & SOP indexing.", Tags: []string{"healthcare", "knowledge-ops"}, LastContactedAt: strPtr(iso(-24)), CreatedAt: iso(-180), UpdatedAt: iso(-24)},
			{ID: "prs_3", Company: "Durban Freight & Customs", ContactName: "Thabo Mkhize", ContactEmail: "t.mkhize@durbanfreight.co.za", Role: "Operations Director", Stage: "qualified", DealValue: 38000, Currency: "ZAR", Source: "Cold Outbound", NextAction: "Book 20-min workflow diagnostic", NextActionDate: day(2), Notes: "Manual customs manifest reconciliation taking 14 hrs/week.", Tags: []string{"logistics", "automation"}, LastContactedAt: strPtr(iso(-96)), CreatedAt: iso(-120), UpdatedAt: iso(-48)},
			{ID: "prs_4", Company: "Meridian Wealth Advisors", ContactName: "Claire Botha", ContactEmail: "claire@meridianwealth.co.za", Role: "Partner", Stage: "won", DealValue: 42000, Currency: "ZAR", Source: "Partner Network", NextAction: "Monthly KPI check-in", NextActionDate: day(5), Notes: "Active compliance ops retainer — Phase 1 live.", Tags: []string{"fsp", "active-client"}, LastContactedAt: strPtr(iso(-16)), CreatedAt: iso(-720), UpdatedAt: iso(-16)},
			{ID: "prs_5", Company: "Apex Precision Manufacturing", ContactName: "Rohan Naidoo", ContactEmail: "rohan@apexprecision.co.za", Role: "GM", Stage: "lead", DealValue: 32000, Currency: "ZAR", Source: "Newsletter", NextAction: "Qualify ISO-9001 audit pain points", NextActionDate: day(3), Notes: "Downloaded compliance ops checklist.", Tags: []string{"iso", "lead"}, LastContactedAt: nil, CreatedAt: iso(-36), UpdatedAt: iso(-36)},
		},
		Content: []ContentPiece{
			{ID: "cnt_1", Title: "Why Regulated SMBs Waste 15 Hours/Week on Manual Evidence Packs", Channel: "LinkedIn", Stage: "review", Body: "Every regulated SMB we audit has the same hidden bottleneck:\n\nNot the regulation itself — the manual chasing of evidence across email, PDFs, and spreadsheets.", TargetDate: day(1), Tags: []string{"compliance", "case-study", "linkedin"}, AuthorAgentID: strPtr("agt_quill"), CreatedAt: iso(-18), UpdatedAt: iso(-3)},
			{ID: "cnt_2", Title: "The Approval Gate Pattern: Letting Agents Draft Without Risk", Channel: "Newsletter", Stage: "drafting", Body: "Solo operators don't want autonomous chaos — they want leverage without waking up to an email sent to a VIP client.", TargetDate: day(4), Tags: []string{"agents", "architecture"}, AuthorAgentID: strPtr("agt_quill"), CreatedAt: iso(-40), UpdatedAt: iso(-10)},
			{ID: "cnt_3", Title: "5 Compliance Workflows Worth Automating First (VAT-Inclusive Scope)", Channel: "Case Study", Stage: "published", Body: "Published summary of our top 5 high-ROI compliance automation modules for South African SMBs.", TargetDate: day(-5), Tags: []string{"offers", "smb"}, AuthorAgentID: strPtr("agt_quill"), CreatedAt: iso(-140), UpdatedAt: iso(-120)},
			{ID: "cnt_4", Title: "Breakdown: Building a Local-First Agency Command Center", Channel: "X", Stage: "idea", Body: "Thread outline comparing fragmented SaaS tabs vs a single-operator OS.", TargetDate: day(6), Tags: []string{"founder", "os"}, AuthorAgentID: strPtr("agt_quill"), CreatedAt: iso(-12), UpdatedAt: iso(-12)},
		},
		Knowledge: []KnowledgeDoc{
			{ID: "knw_1", Title: "Agentcy Core Offer: Automated Compliance Ops for Regulated SMBs", Category: "Offer & Pricing", Content: "# Core Offer Architecture\n\n1. Workflow Diagnostic & Audit — R18,500 once-off\n2. Compliance Ops Sprint — R42,000 setup + R19,500/mo retainer\n3. Managed Department OS — R65,000 setup + R32,000/mo retainer\n\nRelated: [[Discovery Call Qualification SOP]] · [[14-Day Pilot Rollout & Onboarding Playbook]]", Tags: []string{"offer", "pricing", "compliance"}, Pinned: true, CreatedAt: iso(-400), UpdatedAt: iso(-20)},
			{ID: "knw_2", Title: "Discovery Call Qualification SOP", Category: "SOP", Content: "# 20-Minute Discovery Call Checklist\n\n1. Quantify current weekly hours on evidence gathering.\n2. Identify regulatory driver (FSCA, POPIA, SARS, ISO).\n3. Confirm decision maker.\n4. Map existing systems.\n5. Propose 14-day pilot scope.\n\nRelated: [[Agentcy Core Offer: Automated Compliance Ops for Regulated SMBs]] · [[POPIA & FSCA Evidence Pack Architecture]]", Tags: []string{"sales", "sop", "discovery", "popia"}, Pinned: true, CreatedAt: iso(-350), UpdatedAt: iso(-48)},
			{ID: "knw_3", Title: "Human-in-the-Loop Approval Policy", Category: "Playbook", Content: "# Agent Governance Rules\n\n- Never auto-send external emails or invoices.\n- Always cite Knowledge Brain sources when quoting pricing.\n\nRelated: [[Outbound Messaging Angles (Regulated SMBs)]] · [[14-Day Pilot Rollout & Onboarding Playbook]]", Tags: []string{"governance", "approvals", "agents"}, Pinned: false, CreatedAt: iso(-200), UpdatedAt: iso(-72)},
			{ID: "knw_4", Title: "Outbound Messaging Angles (Regulated SMBs)", Category: "Prompt", Content: "# High-Converting Angles\n\n- Angle A: Replace last-minute audit scrambles.\n- Angle B: Give senior staff back 10+ hrs/week.\n- Angle C: AI prepares; compliance officer approves with 1 click.\n\nRelated: [[Agentcy Core Offer: Automated Compliance Ops for Regulated SMBs]] · [[Human-in-the-Loop Approval Policy]]", Tags: []string{"outbound", "copywriting", "prompts", "compliance"}, Pinned: false, CreatedAt: iso(-150), UpdatedAt: iso(-24)},
			{ID: "knw_5", Title: "14-Day Pilot Rollout & Onboarding Playbook", Category: "Playbook", Content: "# 14-Day Delivery Blueprint\n\n- Days 1–3: Intake access and compliance folder audit.\n- Days 4–9: Deploy triage pipeline + approval queue.\n- Days 10–14: Shadow run with partner sign-off.\n\nRelated: [[POPIA & FSCA Evidence Pack Architecture]] · [[Human-in-the-Loop Approval Policy]]", Tags: []string{"onboarding", "sop", "compliance", "approvals"}, Pinned: false, CreatedAt: iso(-110), UpdatedAt: iso(-18)},
			{ID: "knw_6", Title: "POPIA & FSCA Evidence Pack Architecture", Category: "Client Intel", Content: "# Compliance Workflow Spec\n\nAutomated evidence collection for FSCA and POPIA regulated firms with 1-click compliance officer sign-off.\n\nRelated: [[14-Day Pilot Rollout & Onboarding Playbook]]", Tags: []string{"popia", "fsca", "compliance", "agents"}, Pinned: false, CreatedAt: iso(-90), UpdatedAt: iso(-14)},
		},
		Agents: []Agent{
			{ID: "agt_atlas", Name: "Atlas", Role: "Chief of Staff", Department: "ops", Avatar: "◈", Autonomy: "approval", Model: "claude-sonnet-4-5", SystemPrompt: "You are Atlas, Chief of Staff for Agentcy.", Status: "idle", LastActiveAt: iso(-2), Messages: []ChatMessage{{ID: "msg_1", AgentID: "agt_atlas", Role: "assistant", Content: "Good morning Michael. 2 items are waiting in your Approval Queue and active pipeline sits at R183,000.", Citations: []string{"Agentcy Core Offer: Automated Compliance Ops for Regulated SMBs"}, CreatedAt: iso(-2)}}},
			{ID: "agt_scout", Name: "Scout", Role: "Outbound & Pipeline", Department: "prospects", Avatar: "◎", Autonomy: "approval", Model: "claude-sonnet-4-5", SystemPrompt: "You are Scout, Outbound & Pipeline specialist.", Status: "waiting_approval", LastActiveAt: iso(-3), Messages: []ChatMessage{{ID: "msg_2", AgentID: "agt_scout", Role: "assistant", Content: "Drafted SLA follow-up for KZN Compliance Group and placed it in your Approval Queue.", ApprovalID: "apr_1", CreatedAt: iso(-3)}}},
			{ID: "agt_quill", Name: "Quill", Role: "Content Engine", Department: "content", Avatar: "✦", Autonomy: "approval", Model: "gpt-4o", SystemPrompt: "You are Quill, Content Editor for Agentcy.", Status: "waiting_approval", LastActiveAt: iso(-3), Messages: []ChatMessage{{ID: "msg_3", AgentID: "agt_quill", Role: "assistant", Content: "Moved LinkedIn evidence packs case study to Review and requested sign-off.", ApprovalID: "apr_2", CreatedAt: iso(-3)}}},
			{ID: "agt_forge", Name: "Forge", Role: "Delivery Architect", Department: "knowledge", Avatar: "⬡", Autonomy: "draft", Model: "claude-sonnet-4-5", SystemPrompt: "You are Forge, Delivery Architect.", Status: "idle", LastActiveAt: iso(-18), Messages: []ChatMessage{{ID: "msg_4", AgentID: "agt_forge", Role: "assistant", Content: "Ready to scope client architectures and SOPs.", CreatedAt: iso(-18)}}},
			{ID: "agt_ledger", Name: "Ledger", Role: "Cash & Ops", Department: "cash", Avatar: "◇", Autonomy: "approval", Model: "llama-3.3-70b-versatile", SystemPrompt: "You are Ledger, Finance & Usage analyst.", Status: "idle", LastActiveAt: iso(-12), Messages: []ChatMessage{{ID: "msg_5", AgentID: "agt_ledger", Role: "assistant", Content: "Cash pulse ready.", CreatedAt: iso(-12)}}},
		},
		Approvals: []Approval{
			{ID: "apr_1", Title: "Send SLA follow-up email to Nadia Pillay (KZN Compliance Group)", Description: "Scout prepared a proposal follow-up referencing the 10-hour/month guarantee.", AgentID: "agt_scout", AgentName: "Scout", ActionType: "send_outreach", Payload: map[string]any{"prospectId": "prs_1", "to": "nadia@kzncompliance.co.za", "subject": "KZN Compliance Ops — Rollout Timeline & SLA", "body": "Hi Nadia,\n\nFollowing up on our POPIA & FIC triage scope. Attached is the 14-day pilot rollout plan.\n\nBest,\nMichael · Agentcy"}, Status: "pending", CreatedAt: iso(-3)},
			{ID: "apr_2", Title: "Schedule LinkedIn Post: Manual Evidence Packs Case Study", Description: "Quill moved this LinkedIn piece to Review and requests sign-off to schedule it.", AgentID: "agt_quill", AgentName: "Quill", ActionType: "publish_content", Payload: map[string]any{"contentId": "cnt_1", "channel": "LinkedIn", "targetStage": "scheduled", "title": "Why Regulated SMBs Waste 15 Hours/Week on Manual Evidence Packs"}, Status: "pending", CreatedAt: iso(-3)},
		},
		Connections: []Connection{
			{ID: "con_anthropic", Name: "Anthropic (Claude)", Category: "llm", Provider: "anthropic", Status: anthStatus, Endpoint: "https://api.anthropic.com/v1/messages", APIKeyMasked: maskKey(anthKey), HasKey: anthKey != "", Model: "claude-sonnet-4-5", LastMessage: anthMsg},
			{ID: "con_openai", Name: "OpenAI", Category: "llm", Provider: "openai", Status: oaiStatus, Endpoint: "https://api.openai.com/v1/chat/completions", APIKeyMasked: maskKey(oaiKey), HasKey: oaiKey != "", Model: "gpt-4o", LastMessage: oaiMsg},
			{ID: "con_groq", Name: "Groq", Category: "llm", Provider: "groq", Status: groqStatus, Endpoint: "https://api.groq.com/openai/v1/chat/completions", APIKeyMasked: maskKey(groqKey), HasKey: groqKey != "", Model: "llama-3.3-70b-versatile", LastMessage: groqMsg},
			{ID: "con_ollama", Name: "Ollama (Local LLM)", Category: "llm", Provider: "ollama", Status: "not_configured", Endpoint: "http://127.0.0.1:11434", Model: "llama3.2", LastMessage: "Local inference server (optional)"},
			{ID: "con_postgres", Name: "PostgreSQL 16 + pgvector", Category: "infrastructure", Provider: "postgres", Status: "not_configured", Endpoint: databaseURL, Model: "pgvector", LastMessage: "Run docker compose up -d for vector DB"},
			{ID: "con_redis", Name: "Redis 7", Category: "infrastructure", Provider: "redis", Status: "not_configured", Endpoint: redisURL, Model: "redis-7", LastMessage: "Run docker compose up -d for queue/cache"},
			{ID: "con_vercel", Name: "Vercel Web Deployment", Category: "deployment", Provider: "vercel", Status: "connected", Endpoint: "https://agentcyos.vercel.app", Model: "vite", LastCheckedAt: strPtr(iso(-1)), LastMessage: "Frontend deployed"},
		},
		Secrets: secrets,
		Transactions: []Transaction{
			{ID: "trx_1", Type: "retainer", ClientOrVendor: "Meridian Wealth Advisors", Description: "Monthly Compliance Ops Retainer (Phase 1)", Amount: 42000, Currency: "ZAR", Status: "sent", Date: day(-7), CreatedAt: iso(-168)},
			{ID: "trx_2", Type: "project", ClientOrVendor: "Cape MedTech Partners", Description: "Workflow Diagnostic & POPIA Audit", Amount: 18500, Currency: "ZAR", Status: "paid", Date: day(-14), CreatedAt: iso(-336)},
			{ID: "trx_3", Type: "retainer", ClientOrVendor: "Durban Legal Collective", Description: "Document Triage & Knowledge Brain Retainer", Amount: 24500, Currency: "ZAR", Status: "paid", Date: day(-3), CreatedAt: iso(-72)},
			{ID: "trx_4", Type: "expense", ClientOrVendor: "Cloud & AI Infrastructure", Description: "LLM APIs, Vercel & Workspace tooling", Amount: 2850, Currency: "ZAR", Status: "paid", Date: day(-2), CreatedAt: iso(-48)},
		},
		AIUsage: []AIUsage{
			{ID: "usg_1", AgentID: "agt_scout", AgentName: "Scout", Provider: "local", Model: "workspace-engine", InputTokens: 640, OutputTokens: 290, CostUSD: 0, CreatedAt: iso(-3)},
			{ID: "usg_2", AgentID: "agt_quill", AgentName: "Quill", Provider: "local", Model: "workspace-engine", InputTokens: 820, OutputTokens: 410, CostUSD: 0, CreatedAt: iso(-3)},
		},
		Activity: []ActivityEvent{
			{ID: "act_1", Kind: "approval", Title: "Scout queued outreach approval", Detail: "SLA follow-up for KZN Compliance Group", Actor: "Scout", CreatedAt: iso(-3)},
			{ID: "act_2", Kind: "content", Title: "Quill moved post to Review", Detail: "Why Regulated SMBs Waste 15 Hours/Week on Manual Evidence Packs", Actor: "Quill", CreatedAt: iso(-3)},
			{ID: "act_3", Kind: "cash", Title: "Retainer payment recorded", Detail: "Durban Legal Collective · R24,500", Actor: "Michael", CreatedAt: iso(-72)},
		},
	}
}
