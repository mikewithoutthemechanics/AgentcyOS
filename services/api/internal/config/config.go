package config

import (
	"os"
	"strings"
)

type Config struct {
	Port           string
	DatabaseURL    string
	RedisURL       string
	SecretKey      string
	AllowedOrigins []string
}

func Load() *Config {
	port := getEnv("API_PORT", "8801")
	origins := getEnv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,tauri://localhost,http://tauri.localhost")

	return &Config{
		Port:           port,
		DatabaseURL:    getEnv("DATABASE_URL", "postgres://agentcy:agentcy_dev_password@127.0.0.1:5432/agentcyos?sslmode=disable"),
		RedisURL:       getEnv("REDIS_URL", "redis://127.0.0.1:6379/0"),
		SecretKey:      getEnv("SECRET_KEY", "dev-secret-change-me"),
		AllowedOrigins: splitAndTrim(origins),
	}
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func splitAndTrim(s string) []string {
	parts := strings.Split(s, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		p = strings.TrimSpace(p)
		if p != "" {
			out = append(out, p)
		}
	}
	return out
}
