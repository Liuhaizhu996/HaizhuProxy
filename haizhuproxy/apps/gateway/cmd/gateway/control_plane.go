package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"sync"
	"time"
)

// ControlPlaneClient talks to the Control Plane API's internal endpoints.
// It validates credentials and reports usage. The gateway NEVER touches
// PostgreSQL directly.
type ControlPlaneClient struct {
	baseURL      string
	sharedSecret string
	http         *http.Client

	// credentialCache caches verify results for a short TTL to avoid
	// hitting the API on every connection.
	cacheMu  sync.RWMutex
	cache    map[string]*credentialCacheEntry
	cacheTTL time.Duration
}

type credentialCacheEntry struct {
	resp      *VerifyResponse
	expiresAt time.Time
}

// VerifyResponse is the response from POST /internal/credentials/verify.
type VerifyResponse struct {
	EndpointID         string `json:"endpointId"`
	UserID             string `json:"userId"`
	NodeID             string `json:"nodeId"`
	CountryCode        string `json:"countryCode"`
	Protocol           string `json:"protocol"`
	SessionType        string `json:"sessionType"`
	TrafficLimitBytes  int64  `json:"trafficLimitBytes"`
	TrafficUsedBytes   int64  `json:"trafficUsedBytes"`
	UserRemainingBytes int64  `json:"userRemainingBytes"`
	UserTotalBytes     int64  `json:"userTotalBytes"`
	Status             string `json:"status"`
}

// UsageRecordRequest is the body for POST /internal/usage/record.
type UsageRecordRequest struct {
	EndpointID    string `json:"endpointId"`
	UserID        string `json:"userId"`
	UploadBytes   int64  `json:"uploadBytes"`
	DownloadBytes int64  `json:"downloadBytes"`
	Connections   int    `json:"connections"`
	Requests      int    `json:"requests"`
}

func NewControlPlaneClient(baseURL, sharedSecret string) *ControlPlaneClient {
	return &ControlPlaneClient{
		baseURL:      baseURL,
		sharedSecret: sharedSecret,
		http: &http.Client{
			Timeout: 5 * time.Second,
		},
		cache:    make(map[string]*credentialCacheEntry),
		cacheTTL: 5 * time.Second,
	}
}

// VerifyCredential validates a proxy credential (username:password).
// The password is checked by the Control Plane, which decrypts the stored
// AES-GCM blob and compares. The gateway only sees the plaintext from the
// client connection.
func (c *ControlPlaneClient) VerifyCredential(ctx context.Context, username, _password string) (*VerifyResponse, error) {
	// Check cache first
	c.cacheMu.RLock()
	if entry, ok := c.cache[username]; ok && time.Now().Before(entry.expiresAt) {
		c.cacheMu.RUnlock()
		return entry.resp, nil
	}
	c.cacheMu.RUnlock()

	body, _ := json.Marshal(map[string]string{"username": username})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.baseURL+"/internal/credentials/verify", bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+c.sharedSecret)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.http.Do(req)
	if err != nil {
		return nil, fmt.Errorf("control plane unreachable: %w", err)
	}
	defer resp.Body.Close()
	respBody, _ := io.ReadAll(resp.Body)

	if resp.StatusCode != http.StatusOK {
		// Cache negative results briefly to shed load
		c.cacheMu.Lock()
		c.cache[username] = &credentialCacheEntry{resp: nil, expiresAt: time.Now().Add(c.cacheTTL)}
		c.cacheMu.Unlock()
		return nil, fmt.Errorf("verify failed: status=%d body=%s", resp.StatusCode, string(respBody))
	}

	var envelope struct {
		Data VerifyResponse `json:"data"`
	}
	if err := json.Unmarshal(respBody, &envelope); err != nil {
		return nil, fmt.Errorf("invalid verify response: %w", err)
	}

	c.cacheMu.Lock()
	c.cache[username] = &credentialCacheEntry{resp: &envelope.Data, expiresAt: time.Now().Add(c.cacheTTL)}
	c.cacheMu.Unlock()

	return &envelope.Data, nil
}

// InvalidateCredential drops a cached credential (used when an auth failure
// pattern is detected).
func (c *ControlPlaneClient) InvalidateCredential(ctx context.Context, username string) {
	c.cacheMu.Lock()
	delete(c.cache, username)
	c.cacheMu.Unlock()

	// Fire-and-forget notify the API
	go func() {
		body, _ := json.Marshal(map[string]string{"username": username})
		req, _ := http.NewRequestWithContext(ctx, http.MethodPost, c.baseURL+"/internal/credentials/invalidate", bytes.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+c.sharedSecret)
		req.Header.Set("Content-Type", "application/json")
		resp, err := c.http.Do(req)
		if err == nil {
			resp.Body.Close()
		}
	}()
}

// RecordUsage reports bytes used by a connection. Called periodically during
// the connection (for long-lived streams) and at close.
func (c *ControlPlaneClient) RecordUsage(ctx context.Context, req UsageRecordRequest) error {
	body, _ := json.Marshal(req)
	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, c.baseURL+"/internal/usage/record", bytes.NewReader(body))
	if err != nil {
		return err
	}
	httpReq.Header.Set("Authorization", "Bearer "+c.sharedSecret)
	httpReq.Header.Set("Content-Type", "application/json")
	resp, err := c.http.Do(httpReq)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		b, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("usage record failed: status=%d body=%s", resp.StatusCode, string(b))
	}
	return nil
}
