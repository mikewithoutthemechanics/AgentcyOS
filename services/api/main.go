package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/joho/godotenv"

	"github.com/mikewithoutthemechanics/AgentcyOS/services/api/internal/config"
	"github.com/mikewithoutthemechanics/AgentcyOS/services/api/internal/handlers"
	"github.com/mikewithoutthemechanics/AgentcyOS/services/api/internal/store"
)

func main() {
	// Load .env from several possible locations (Windows-friendly)
	_ = godotenv.Load()
	_ = godotenv.Load("../../.env")
	_ = godotenv.Load(".env")

	cfg := config.Load()

	dataDir := os.Getenv("AGENTCY_DATA_DIR")
	if dataDir == "" {
		dataDir = filepath.Join(".", "data")
	}
	st, err := store.New(dataDir, cfg.SecretKey, cfg.DatabaseURL, cfg.RedisURL)
	if err != nil {
		log.Fatalf("failed to initialize store: %v", err)
	}

	api := &handlers.API{Store: st}

	r := chi.NewRouter()

	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(middleware.Timeout(60 * time.Second))

	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   cfg.AllowedOrigins,
		AllowedMethods:   []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-Request-ID"},
		ExposedHeaders:   []string{"Link"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	// Public routes
	r.Get("/health", handlers.Health)
	r.Get("/api/v1/health", handlers.Health)
	r.Get("/api/v1/status", handlers.StatusWithStore(st))

	r.Route("/api/v1", func(r chi.Router) {
		r.Get("/me", api.Me)
		r.Post("/auth/login", api.Login)
		r.Post("/auth/logout", api.Logout)

		r.Group(func(r chi.Router) {
			r.Use(api.RequireAuth)

			r.Post("/auth/passcode", api.SetPasscode)

			r.Get("/workspace", api.GetWorkspace)
			r.Put("/workspace", api.PutWorkspace)
			r.Patch("/settings", api.PatchSettings)

			r.Post("/tasks", api.CreateTask)
			r.Patch("/tasks/{id}", api.UpdateTask)
			r.Delete("/tasks/{id}", api.DeleteTask)

			r.Post("/prospects", api.CreateProspect)
			r.Patch("/prospects/{id}", api.UpdateProspect)
			r.Delete("/prospects/{id}", api.DeleteProspect)

			r.Post("/content", api.CreateContent)
			r.Patch("/content/{id}", api.UpdateContent)
			r.Delete("/content/{id}", api.DeleteContent)

			r.Get("/knowledge/search", api.SearchKnowledge)
			r.Post("/knowledge", api.CreateKnowledge)
			r.Patch("/knowledge/{id}", api.UpdateKnowledge)
			r.Delete("/knowledge/{id}", api.DeleteKnowledge)

			r.Post("/ledger", api.CreateTransaction)
			r.Patch("/ledger/{id}", api.UpdateTransaction)
			r.Delete("/ledger/{id}", api.DeleteTransaction)

			r.Post("/agents", api.CreateAgent)
			r.Patch("/agents/{id}", api.UpdateAgent)
			r.Post("/agents/{id}/chat", api.ChatAgent)
			r.Delete("/agents/{id}/messages", api.ClearAgentMessages)

			r.Post("/approvals", api.CreateApproval)
			r.Post("/approvals/{id}/decide", api.DecideApproval)

			r.Post("/connections/{id}", api.UpdateConnection)
			r.Post("/connections/{id}/test", api.TestConnection)
		})
	})

	addr := fmt.Sprintf(":%s", cfg.Port)
	srv := &http.Server{
		Addr:         addr,
		Handler:      r,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 35 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	go func() {
		log.Printf("AgentcyOS API listening on http://127.0.0.1%s", addr)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("server error: %v", err)
		}
	}()

	// Graceful shutdown
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	log.Println("Shutting down API...")

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(ctx); err != nil {
		log.Fatalf("shutdown error: %v", err)
	}
	log.Println("API stopped")
}
