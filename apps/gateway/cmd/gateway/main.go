// Package main — HaizhuProxy Gateway (Proxy Data Plane).
//
// Responsibilities (per ARCHITECTURE.md §4):
//   - Authenticate proxy connections via user:pass (consults Control Plane)
//   - Forward HTTP / HTTPS / SOCKS5 to upstream nodes
//   - Meter bytes per connection (in-memory → Redis HINCRBY)
//   - Enforce quota (reject when user wallet remaining ≤ 0)
//   - Connection limits, session affinity, failover
//
// The Gateway NEVER touches PostgreSQL directly. All correctness-critical state
// (credentials, wallet balance, ledger) lives in the Control Plane.
package main

import (
	"context"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"go.uber.org/zap"
)

func main() {
	logger, _ := zap.NewProduction()
	defer logger.Sync()
	log := logger.Sugar()

	cfg, err := LoadConfig()
	if err != nil {
		log.Fatalf("config load failed: %v", err)
	}

	log.Infow("HaizhuProxy gateway starting",
		"http_port", cfg.HTTPPort,
		"socks5_port", cfg.SOCKS5Port,
		"metrics_port", cfg.MetricsPort,
		"api_base_url", cfg.APIBaseURL,
	)

	// Wire up services
	redis := NewRedisClient(cfg.RedisURL)
	control := NewControlPlaneClient(cfg.APIBaseURL, cfg.SharedSecret)
	meter := NewMeter(redis, cfg.RedisPrefix)
	quota := NewQuotaEnforcer(control, redis, cfg.RedisPrefix, time.Second*5)

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	// Startup health checks (non-fatal — the gateway can still serve
	// cached credentials if Redis is briefly unavailable).
	if err := redis.Ping(ctx); err != nil {
		log.Warnw("redis ping failed at startup (will retry on demand)", "err", err)
	} else {
		log.Info("redis connection established")
	}

	// Start the HTTP proxy listener
	httpServer := NewHTTPProxyServer(log, control, meter, quota, cfg)
	go func() {
		if err := httpServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("http proxy server: %v", err)
		}
		log.Info("http proxy server stopped")
	}()

	// Start the SOCKS5 listener
	socksServer := NewSOCKS5Server(log, control, meter, quota, cfg)
	go func() {
		if err := socksServer.ListenAndServe(); err != nil {
			// Listener closed during shutdown returns a net error; only
			// fatal if we're not already shutting down.
			select {
			case <-ctx.Done():
				log.Info("socks5 server stopped")
			default:
				log.Fatalf("socks5 server: %v", err)
			}
		}
	}()

	// Start the metrics server (Prometheus)
	metricsServer := NewMetricsServer(cfg.MetricsPort)
	go func() {
		if err := metricsServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Errorf("metrics server: %v", err)
		}
	}()

	// Wait for shutdown signal
	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, syscall.SIGTERM, syscall.SIGINT)
	sig := <-sigCh
	log.Infow("shutting down", "signal", sig.String())
	cancel()
	httpServer.Shutdown()
	socksServer.Shutdown()
	_ = metricsServer.Shutdown()
	_ = redis.Close()
	time.Sleep(200 * time.Millisecond)
}
