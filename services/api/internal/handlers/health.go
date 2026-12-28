package handlers

import (
	"encoding/json"
	"net/http"
	"runtime"
	"time"

	"github.com/mikewithoutthemechanics/AgentcyOS/services/api/internal/store"
)

var startTime = time.Now()

func Health(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{
		"status":  "ok",
		"service": "agentcyos-api",
		"time":    time.Now().UTC().Format(time.RFC3339),
	})
}

func StatusWithStore(st *store.Store) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		pg, rd := st.ProbeInfra()
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"status":      "ok",
			"service":     "agentcyos-api",
			"version":     "0.2.0",
			"uptime":      time.Since(startTime).Round(time.Second).String(),
			"go":          runtime.Version(),
			"platform":    runtime.GOOS + "/" + runtime.GOARCH,
			"persistence": "go-file",
			"postgres":    pg,
			"redis":       rd,
			"time":        time.Now().UTC().Format(time.RFC3339),
		})
	}
}
