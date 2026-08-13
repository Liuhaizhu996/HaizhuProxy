package main

import (
	"context"
	"encoding/base64"
	"fmt"
	"io"
	"net"
	"net/http"
	"strings"
	"time"

	"go.uber.org/zap"
)

// HTTPProxyServer accepts HTTP/HTTPS proxy connections on cfg.HTTPPort.
// Authentication is via Proxy-Authorization: Basic (user:pass).
// HTTPS tunnels use the CONNECT method.
type HTTPProxyServer struct {
	log     *zap.SugaredLogger
	control *ControlPlaneClient
	meter   *Meter
	quota   *QuotaEnforcer
	cfg     *Config
	srv     *http.Server
}

func NewHTTPProxyServer(log *zap.SugaredLogger, control *ControlPlaneClient, meter *Meter, quota *QuotaEnforcer, cfg *Config) *HTTPProxyServer {
	h := &HTTPProxyServer{log: log, control: control, meter: meter, quota: quota, cfg: cfg}
	srv := &http.Server{
		Addr:         fmt.Sprintf(":%d", cfg.HTTPPort),
		Handler:      http.HandlerFunc(h.handle),
		ReadTimeout:  60 * time.Second,
		WriteTimeout: 0, // tunnels can be long-lived
		IdleTimeout:  120 * time.Second,
	}
	h.srv = srv
	return h
}

func (h *HTTPProxyServer) ListenAndServe() error {
	h.log.Infow("HTTP proxy listening", "addr", h.srv.Addr)
	ln, err := net.Listen("tcp", h.srv.Addr)
	if err != nil {
		return err
	}
	return h.srv.Serve(ln)
}

func (h *HTTPProxyServer) Shutdown() {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = h.srv.Shutdown(ctx)
}

// handle is the entry point for every HTTP request received by the proxy.
// It branches on the method:
//   - CONNECT  → HTTPS tunnel
//   - other    → plain HTTP forward
func (h *HTTPProxyServer) handle(w http.ResponseWriter, r *http.Request) {
	started := time.Now()
	defer func() {
		httpRequestsTotal.WithLabelValues(r.Method).Inc()
		httpRequestDuration.WithLabelValues(r.Method).Observe(time.Since(started).Seconds())
	}()

	verify, ok := h.authenticate(w, r)
	if !ok {
		return // 407 already written
	}

	userID := verify.UserID
	endpointID := verify.EndpointID

	// Quota / connection-limit gate.
	allowed, reason, err := h.quota.CheckPermission(r.Context(), verify, userID, h.cfg.MaxConnsPerUser)
	if err != nil {
		h.log.Warnw("quota check error", "user", userID, "err", err)
		writeStatus(w, http.StatusServiceUnavailable, "quota check failed")
		return
	}
	if !allowed {
		h.log.Infow("connection rejected", "user", userID, "reason", reason)
		writeStatus(w, http.StatusPaymentRequired, reason)
		return
	}

	if _, err := h.meter.IncConnection(r.Context(), userID); err == nil {
		defer h.meter.DecConnection(context.Background(), userID)
	}
	_ = h.meter.IncRequest(r.Context(), userID, endpointID)

	if r.Method == http.MethodConnect {
		h.handleTunnel(w, r, verify)
		return
	}
	h.handleForward(w, r, verify)
}

// authenticate extracts the Proxy-Authorization header and verifies the
// credential with the Control Plane. On failure it writes 407 with the
// Proxy-Authenticate challenge.
func (h *HTTPProxyServer) authenticate(w http.ResponseWriter, r *http.Request) (*VerifyResponse, bool) {
	authHeader := r.Header.Get("Proxy-Authorization")
	if authHeader == "" {
		w.Header().Set("Proxy-Authenticate", `Basic realm="haizhuproxy"`)
		writeStatus(w, http.StatusProxyAuthRequired, "proxy authentication required")
		return nil, false
	}
	const prefix = "Basic "
	if !strings.HasPrefix(authHeader, prefix) {
		writeStatus(w, http.StatusProxyAuthRequired, "unsupported auth scheme")
		return nil, false
	}
	decoded, err := base64.StdEncoding.DecodeString(strings.TrimPrefix(authHeader, prefix))
	if err != nil {
		writeStatus(w, http.StatusProxyAuthRequired, "invalid base64")
		return nil, false
	}
	parts := strings.SplitN(string(decoded), ":", 2)
	if len(parts) != 2 {
		writeStatus(w, http.StatusProxyAuthRequired, "invalid credential format")
		return nil, false
	}
	username, password := parts[0], parts[1]

	verify, err := h.control.VerifyCredential(r.Context(), username, password)
	if err != nil || verify == nil {
		h.log.Infow("auth failed", "username", username, "err", err)
		w.Header().Set("Proxy-Authenticate", `Basic realm="haizhuproxy"`)
		writeStatus(w, http.StatusProxyAuthRequired, "invalid credentials")
		return nil, false
	}
	return verify, true
}

// handleTunnel implements the CONNECT method (HTTPS tunneling). It hijacks
// the underlying TCP connection, dials the upstream, and pipes bytes both
// ways while metering.
func (h *HTTPProxyServer) handleTunnel(w http.ResponseWriter, r *http.Request, verify *VerifyResponse) {
	hj, ok := w.(http.Hijacker)
	if !ok {
		writeStatus(w, http.StatusInternalServerError, "hijack unsupported")
		return
	}
	clientConn, clientBuf, err := hj.Hijack()
	if err != nil {
		h.log.Warnw("hijack failed", "err", err)
		return
	}
	defer clientConn.Close()

	// Parse target host:port.
	host := r.URL.Host
	if host == "" {
		host = r.Host
	}
	if !strings.Contains(host, ":") {
		host += ":443"
	}

	upstream, err := net.DialTimeout("tcp", host, 15*time.Second)
	if err != nil {
		fmt.Fprintf(clientBuf, "HTTP/1.1 502 Bad Gateway\r\n\r\n")
		clientBuf.Flush()
		h.log.Infow("upstream dial failed", "host", host, "err", err)
		return
	}
	defer upstream.Close()

	// Tell the client the tunnel is established.
	fmt.Fprintf(clientBuf, "HTTP/1.1 200 Connection Established\r\n\r\n")
	if err := clientBuf.Flush(); err != nil {
		return
	}

	h.log.Debugw("tunnel established", "user", verify.UserID, "host", host)
	pipeAndMeter(r.Context(), clientConn, upstream, h.meter, verify, h.quota, h.cfg.FlushIntervalMS)
}

// handleForward proxies a plain HTTP request. We construct a new request to
// the upstream, copy headers (minus hop-by-hop), forward, and copy the
// response back while metering the body.
func (h *HTTPProxyServer) handleForward(w http.ResponseWriter, r *http.Request, verify *VerifyResponse) {
	if !r.URL.IsAbs() {
		writeStatus(w, http.StatusBadRequest, "absolute URL required for proxy")
		return
	}

	outReq := r.Clone(r.Context())
	outReq.RequestURI = ""
	removeHopByHop(outReq.Header)

	transport := &http.Transport{
		DialContext: (&net.Dialer{Timeout: 15 * time.Second}).DialContext,
	}
	resp, err := transport.RoundTrip(outReq)
	if err != nil {
		h.log.Infow("roundtrip failed", "url", r.URL.String(), "err", err)
		writeStatus(w, http.StatusBadGateway, "upstream error")
		return
	}
	defer resp.Body.Close()

	// Copy headers.
	for k, vs := range resp.Header {
		for _, v := range vs {
			w.Header().Add(k, v)
		}
	}
	w.WriteHeader(resp.StatusCode)

	// Wrap the response body to meter bytes as they stream out.
	mw := &meteringWriter{ctx: r.Context(), meter: h.meter, userID: verify.UserID, endpointID: verify.EndpointID, w: w}
	io.Copy(mw, resp.Body)
}

// pipeAndMeter is the bidirectional byte pump used by CONNECT tunnels and
// SOCKS5 connections. It returns when either side closes or the quota is
// exhausted.
func pipeAndMeter(ctx context.Context, a, b net.Conn, meter *Meter, verify *VerifyResponse, quota *QuotaEnforcer, flushIntervalMS int) {
	done := make(chan struct{}, 2)
	ticker := time.NewTicker(time.Duration(flushIntervalMS) * time.Millisecond)
	defer ticker.Stop()

	// copyAtoB reads from a (client), writes to b (upstream), counts as upload.
	copyAtoB := func() {
		defer func() { done <- struct{}{} }()
		buf := make([]byte, 32*1024)
		for {
			n, err := a.Read(buf)
			if n > 0 {
				if _, werr := b.Write(buf[:n]); werr != nil {
					return
				}
				_ = meter.AddBytes(ctx, verify.UserID, verify.EndpointID, int64(n), 0)
			}
			if err != nil {
				return
			}
		}
	}
	// copyBtoA reads from b (upstream), writes to a (client), counts as download.
	copyBtoA := func() {
		defer func() { done <- struct{}{} }()
		buf := make([]byte, 32*1024)
		for {
			n, err := b.Read(buf)
			if n > 0 {
				if _, werr := a.Write(buf[:n]); werr != nil {
					return
				}
				_ = meter.AddBytes(ctx, verify.UserID, verify.EndpointID, 0, int64(n))
			}
			if err != nil {
				return
			}
		}
	}

	go copyAtoB()
	go copyBtoA()

	// Watchdog: if quota exhausted mid-stream, kill both sides.
	go func() {
		for {
			select {
			case <-done:
				return
			case <-ticker.C:
				if quota.ShouldKill(ctx, verify, verify.UserID) {
					a.Close()
					b.Close()
					return
				}
			case <-ctx.Done():
				a.Close()
				b.Close()
				return
			}
		}
	}()

	<-done
	<-done
}

// meteringWriter wraps an http.ResponseWriter to count bytes written.
type meteringWriter struct {
	ctx        context.Context
	meter      *Meter
	userID     string
	endpointID string
	w          http.ResponseWriter
}

func (m *meteringWriter) Write(p []byte) (int, error) {
	n, err := m.w.Write(p)
	if n > 0 {
		_ = m.meter.AddBytes(m.ctx, m.userID, m.endpointID, 0, int64(n))
	}
	return n, err
}

// removeHopByHop strips per-connection headers per RFC 7230 §6.1.
func removeHopByHop(h http.Header) {
	for _, k := range []string{
		"Connection", "Proxy-Connection", "Keep-Alive",
		"Proxy-Authenticate", "Proxy-Authorization",
		"Te", "Trailer", "Transfer-Encoding", "Upgrade",
	} {
		h.Del(k)
	}
}

func writeStatus(w http.ResponseWriter, code int, msg string) {
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.WriteHeader(code)
	_, _ = io.WriteString(w, msg+"\n")
}
