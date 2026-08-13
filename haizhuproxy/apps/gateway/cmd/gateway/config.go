package main

import (
	"fmt"
	"os"
	"strconv"
)

// Config holds all gateway runtime configuration, sourced from env vars.
type Config struct {
	HTTPPort        int
	SOCKS5Port      int
	MetricsPort     int
	APIBaseURL      string
	SharedSecret    string
	RedisURL        string
	RedisPrefix     string
	MaxConnsPerUser int
	FlushIntervalMS int
}

// LoadConfig parses env vars, applying sensible defaults.
func LoadConfig() (*Config, error) {
	cfg := &Config{
		HTTPPort:        envInt("GATEWAY_HTTP_PORT", 8080),
		SOCKS5Port:      envInt("GATEWAY_SOCKS5_PORT", 1080),
		MetricsPort:     envInt("GATEWAY_METRICS_PORT", 9090),
		APIBaseURL:      envStr("GATEWAY_API_BASE_URL", "http://localhost:4000"),
		SharedSecret:    envStr("GATEWAY_SHARED_SECRET", ""),
		RedisURL:        envStr("REDIS_URL", "redis://localhost:6379/0"),
		RedisPrefix:     envStr("REDIS_PREFIX", "haizhu:"),
		MaxConnsPerUser: envInt("GATEWAY_MAX_CONNS_PER_USER", 100),
		FlushIntervalMS: envInt("GATEWAY_FLUSH_INTERVAL_MS", 5000),
	}
	if cfg.SharedSecret == "" {
		return nil, fmt.Errorf("GATEWAY_SHARED_SECRET is required")
	}
	return cfg, nil
}

func envStr(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

func envInt(key string, def int) int {
	if v := os.Getenv(key); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			return n
		}
	}
	return def
}
