package handlers

import (
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/mikewithoutthemechanics/AgentcyOS/services/api/internal/store"
)

type API struct {
	Store *store.Store
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func (a *API) RequireAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !a.Store.CheckAuthHeader(r.Header.Get("Authorization")) {
			writeJSON(w, http.StatusUnauthorized, map[string]any{
				"error":   "unauthorized",
				"message": "Authentication required.",
			})
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (a *API) Me(w http.ResponseWriter, r *http.Request) {
	if !a.Store.CheckAuthHeader(r.Header.Get("Authorization")) {
		writeJSON(w, http.StatusUnauthorized, map[string]any{
			"error":       "unauthorized",
			"lockEnabled": true,
			"message":     "Workspace locked. Unlock with your operator passcode.",
		})
		return
	}
	writeJSON(w, http.StatusOK, a.Store.Me())
}

func (a *API) Login(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Passcode string `json:"passcode"`
	}
	_ = store.DecodeJSON(r.Body, &body)
	token, name, ok := a.Store.Login(body.Passcode)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]any{
			"error":   "invalid_passcode",
			"message": "Incorrect passcode",
		})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"token":        token,
		"operatorName": name,
	})
}

func (a *API) Logout(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (a *API) SetPasscode(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Enable   *bool  `json:"enable"`
		Passcode string `json:"passcode"`
	}
	if err := store.DecodeJSON(r.Body, &body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_json"})
		return
	}
	enable := true
	if body.Enable != nil {
		enable = *body.Enable
	}
	locked, token, err := a.Store.SetPasscode(enable, body.Passcode)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"lockEnabled": locked,
		"token":       token,
	})
}

func (a *API) GetWorkspace(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, a.Store.Public())
}

func (a *API) PutWorkspace(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Mode      string                 `json:"mode"`
		Workspace *store.PublicWorkspace `json:"workspace"`
	}
	if err := store.DecodeJSON(r.Body, &body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_json"})
		return
	}
	out, err := a.Store.ReplaceWorkspace(body.Mode, body.Workspace)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, out)
}

func (a *API) PatchSettings(w http.ResponseWriter, r *http.Request) {
	var patch map[string]any
	if err := store.DecodeJSON(r.Body, &patch); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_json"})
		return
	}
	out, err := a.Store.UpdateSettings(patch)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, out)
}

// Tasks
func (a *API) CreateTask(w http.ResponseWriter, r *http.Request) {
	var in store.Task
	if err := store.DecodeJSON(r.Body, &in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_json"})
		return
	}
	out, err := a.Store.CreateTask(in)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, out)
}

func (a *API) UpdateTask(w http.ResponseWriter, r *http.Request) {
	var patch map[string]any
	if err := store.DecodeJSON(r.Body, &patch); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_json"})
		return
	}
	out, ok, err := a.Store.UpdateTask(chi.URLParam(r, "id"), patch)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "not_found"})
		return
	}
	writeJSON(w, http.StatusOK, out)
}

func (a *API) DeleteTask(w http.ResponseWriter, r *http.Request) {
	ok, err := a.Store.DeleteTask(chi.URLParam(r, "id"))
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "not_found"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

// Prospects
func (a *API) CreateProspect(w http.ResponseWriter, r *http.Request) {
	var in store.Prospect
	if err := store.DecodeJSON(r.Body, &in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_json"})
		return
	}
	out, err := a.Store.CreateProspect(in)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, out)
}

func (a *API) UpdateProspect(w http.ResponseWriter, r *http.Request) {
	var patch map[string]any
	if err := store.DecodeJSON(r.Body, &patch); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_json"})
		return
	}
	out, ok, err := a.Store.UpdateProspect(chi.URLParam(r, "id"), patch)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "not_found"})
		return
	}
	writeJSON(w, http.StatusOK, out)
}

func (a *API) DeleteProspect(w http.ResponseWriter, r *http.Request) {
	ok, err := a.Store.DeleteProspect(chi.URLParam(r, "id"))
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "not_found"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

// Content
func (a *API) CreateContent(w http.ResponseWriter, r *http.Request) {
	var in store.ContentPiece
	if err := store.DecodeJSON(r.Body, &in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_json"})
		return
	}
	out, err := a.Store.CreateContent(in)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, out)
}

func (a *API) UpdateContent(w http.ResponseWriter, r *http.Request) {
	var patch map[string]any
	if err := store.DecodeJSON(r.Body, &patch); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_json"})
		return
	}
	out, ok, err := a.Store.UpdateContent(chi.URLParam(r, "id"), patch)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "not_found"})
		return
	}
	writeJSON(w, http.StatusOK, out)
}

func (a *API) DeleteContent(w http.ResponseWriter, r *http.Request) {
	ok, err := a.Store.DeleteContent(chi.URLParam(r, "id"))
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "not_found"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

// Knowledge
func (a *API) SearchKnowledge(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query().Get("q")
	writeJSON(w, http.StatusOK, map[string]any{
		"results": a.Store.SearchKnowledge(q, 10),
	})
}

func (a *API) CreateKnowledge(w http.ResponseWriter, r *http.Request) {
	var in store.KnowledgeDoc
	if err := store.DecodeJSON(r.Body, &in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_json"})
		return
	}
	out, err := a.Store.CreateKnowledge(in)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, out)
}

func (a *API) UpdateKnowledge(w http.ResponseWriter, r *http.Request) {
	var patch map[string]any
	if err := store.DecodeJSON(r.Body, &patch); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_json"})
		return
	}
	out, ok, err := a.Store.UpdateKnowledge(chi.URLParam(r, "id"), patch)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "not_found"})
		return
	}
	writeJSON(w, http.StatusOK, out)
}

func (a *API) DeleteKnowledge(w http.ResponseWriter, r *http.Request) {
	ok, err := a.Store.DeleteKnowledge(chi.URLParam(r, "id"))
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "not_found"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

// Ledger
func (a *API) CreateTransaction(w http.ResponseWriter, r *http.Request) {
	var in store.Transaction
	if err := store.DecodeJSON(r.Body, &in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_json"})
		return
	}
	out, err := a.Store.CreateTransaction(in)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, out)
}

func (a *API) UpdateTransaction(w http.ResponseWriter, r *http.Request) {
	var patch map[string]any
	if err := store.DecodeJSON(r.Body, &patch); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_json"})
		return
	}
	out, ok, err := a.Store.UpdateTransaction(chi.URLParam(r, "id"), patch)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "not_found"})
		return
	}
	writeJSON(w, http.StatusOK, out)
}

func (a *API) DeleteTransaction(w http.ResponseWriter, r *http.Request) {
	ok, err := a.Store.DeleteTransaction(chi.URLParam(r, "id"))
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "not_found"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

// Agents
func (a *API) CreateAgent(w http.ResponseWriter, r *http.Request) {
	var in store.Agent
	if err := store.DecodeJSON(r.Body, &in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_json"})
		return
	}
	out, err := a.Store.CreateAgent(in)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, out)
}

func (a *API) UpdateAgent(w http.ResponseWriter, r *http.Request) {
	var patch map[string]any
	if err := store.DecodeJSON(r.Body, &patch); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_json"})
		return
	}
	out, ok, err := a.Store.UpdateAgent(chi.URLParam(r, "id"), patch)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "not_found"})
		return
	}
	writeJSON(w, http.StatusOK, out)
}

func (a *API) ClearAgentMessages(w http.ResponseWriter, r *http.Request) {
	ok, err := a.Store.ClearAgentMessages(chi.URLParam(r, "id"))
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "not_found"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (a *API) ChatAgent(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Message string `json:"message"`
	}
	if err := store.DecodeJSON(r.Body, &body); err != nil || body.Message == "" {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "message required"})
		return
	}
	out, ok, err := a.Store.ChatAgent(chi.URLParam(r, "id"), body.Message)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "not_found"})
		return
	}
	writeJSON(w, http.StatusOK, out)
}

// Approvals
func (a *API) CreateApproval(w http.ResponseWriter, r *http.Request) {
	var in store.Approval
	if err := store.DecodeJSON(r.Body, &in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_json"})
		return
	}
	out, err := a.Store.CreateApproval(in)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, out)
}

func (a *API) DecideApproval(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Decision string         `json:"decision"`
		Payload  map[string]any `json:"payload"`
	}
	if err := store.DecodeJSON(r.Body, &body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_json"})
		return
	}
	apr, ws, ok, err := a.Store.DecideApproval(chi.URLParam(r, "id"), body.Decision, body.Payload)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "not_found"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"approval":  apr,
		"workspace": ws,
	})
}

// Connections
func (a *API) UpdateConnection(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Endpoint string `json:"endpoint"`
		Model    string `json:"model"`
		APIKey   string `json:"apiKey"`
		ClearKey bool   `json:"clearKey"`
	}
	if err := store.DecodeJSON(r.Body, &body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_json"})
		return
	}
	out, ok, err := a.Store.UpdateConnection(chi.URLParam(r, "id"), body.Endpoint, body.Model, body.APIKey, body.ClearKey)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "not_found"})
		return
	}
	writeJSON(w, http.StatusOK, out)
}

func (a *API) TestConnection(w http.ResponseWriter, r *http.Request) {
	out, ok, err := a.Store.TestConnection(chi.URLParam(r, "id"))
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
		return
	}
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "not_found"})
		return
	}
	writeJSON(w, http.StatusOK, out)
}
