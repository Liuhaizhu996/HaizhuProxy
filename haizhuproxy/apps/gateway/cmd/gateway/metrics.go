package main

import (
	"net/http"

	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/promhttp"
)

// Prometheus metrics. The metrics server exposes /metrics for scraping.
var (
	httpRequestsTotal = prometheus.NewCounterVec(
		prometheus.CounterOpts{
			Name: "haizhu_gateway_http_requests_total",
			Help: "Total HTTP proxy requests by method.",
		},
		[]string{"method"},
	)
	httpRequestDuration = prometheus.NewHistogramVec(
		prometheus.HistogramOpts{
			Name:    "haizhu_gateway_http_request_duration_seconds",
			Help:    "HTTP proxy request duration in seconds.",
			Buckets: prometheus.DefBuckets,
		},
		[]string{"method"},
	)
	socksRequestsTotal = prometheus.NewCounter(
		prometheus.CounterOpts{
			Name: "haizhu_gateway_socks5_requests_total",
			Help: "Total SOCKS5 CONNECT requests handled.",
		},
	)
	activeConnections = prometheus.NewGauge(
		prometheus.GaugeOpts{
			Name: "haizhu_gateway_active_connections",
			Help: "Currently active proxy connections.",
		},
	)
	quotaRejectionsTotal = prometheus.NewCounter(
		prometheus.CounterOpts{
			Name: "haizhu_gateway_quota_rejections_total",
			Help: "Connections rejected due to quota exhaustion.",
		},
	)
)

func init() {
	prometheus.MustRegister(
		httpRequestsTotal,
		httpRequestDuration,
		socksRequestsTotal,
		activeConnections,
		quotaRejectionsTotal,
	)
}

// MetricsServer is a tiny HTTP server that exposes /metrics.
type MetricsServer struct {
	port int
	srv  *http.Server
}

func NewMetricsServer(port int) *MetricsServer {
	mux := http.NewServeMux()
	mux.Handle("/metrics", promhttp.Handler())
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})
	srv := &http.Server{
		Addr:    addrString(port),
		Handler: mux,
	}
	return &MetricsServer{port: port, srv: srv}
}

func (m *MetricsServer) ListenAndServe() error {
	return m.srv.ListenAndServe()
}

func (m *MetricsServer) Shutdown() error {
	return m.srv.Close()
}

func addrString(port int) string {
	if port <= 0 {
		port = 9090
	}
	return ":" + itoa(port)
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	neg := false
	if n < 0 {
		neg = true
		n = -n
	}
	buf := [16]byte{}
	i := len(buf)
	for n > 0 {
		i--
		buf[i] = byte('0' + n%10)
		n /= 10
	}
	if neg {
		i--
		buf[i] = '-'
	}
	return string(buf[i:])
}
