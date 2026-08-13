package main

import (
	"context"
	"fmt"
	"time"
)

// Meter is the traffic accounting layer. Per-connection byte counters are
// accumulated in Redis so the Control Plane can reconcile them into the
// TrafficLedger periodically (see apps/worker/src/traffic-agg.ts).
//
// Redis key layout (prefix=haizhu:):
//
//	haizhu:meter:user:{userId}:current          HASH { upload, download, conns, requests }
//	haizhu:meter:endpoint:{endpointId}:current  HASH { upload, download, conns, requests }
//	haizhu:meter:bucket:{YYYYMMDDHH}            HASH { user:{userId}=bytes, ... }
//	haizhu:meter:usage:live:{userId}            STRING (ttl 60s) — most recent activity
//	haizhu:meter:conns:{userId}                 STRING — live connection counter
type Meter struct {
	redis  RedisClient
	prefix string
}

// MeterSnapshot is a point-in-time read of a counter set.
type MeterSnapshot struct {
	UploadBytes   int64
	DownloadBytes int64
	Connections   int64
	Requests      int64
}

func NewMeter(r RedisClient, prefix string) *Meter {
	return &Meter{redis: r, prefix: prefix}
}

// AddBytes records upload/download bytes for a user+endpoint. Called from
// the proxy io.Copy loop on every chunk read.
func (m *Meter) AddBytes(ctx context.Context, userID, endpointID string, upload, download int64) error {
	if upload == 0 && download == 0 {
		return nil
	}
	pipe := m.redis.Pipeline()
	userKey := m.prefix + "meter:user:" + userID + ":current"
	endpointKey := m.prefix + "meter:endpoint:" + endpointID + ":current"
	bucketKey := m.prefix + "meter:bucket:" + time.Now().UTC().Format("2006010215")

	if upload > 0 {
		pipe.HIncrBy(ctx, userKey, "upload", upload)
		pipe.HIncrBy(ctx, endpointKey, "upload", upload)
		pipe.HIncrBy(ctx, bucketKey, "user:"+userID, upload)
	}
	if download > 0 {
		pipe.HIncrBy(ctx, userKey, "download", download)
		pipe.HIncrBy(ctx, endpointKey, "download", download)
		pipe.HIncrBy(ctx, bucketKey, "user:"+userID, download)
	}
	pipe.Set(ctx, m.prefix+"meter:usage:live:"+userID, time.Now().Unix(), 60*time.Second)
	return pipe.Exec(ctx)
}

// IncConnection atomically bumps the active connection count for a user.
// Returns the new count so callers can enforce limits.
func (m *Meter) IncConnection(ctx context.Context, userID string) (int64, error) {
	key := m.prefix + "meter:conns:" + userID
	return m.redis.Inc(ctx, key)
}

// DecConnection decrements the active connection counter. Never drops below 0.
func (m *Meter) DecConnection(ctx context.Context, userID string) error {
	key := m.prefix + "meter:conns:" + userID
	n, err := m.redis.Dec(ctx, key)
	if err != nil {
		return err
	}
	if n < 0 {
		// Reset to 0 — race between inc/dec should self-heal.
		_ = m.redis.Set(ctx, key, 0, 0)
	}
	return nil
}

// IncRequest bumps the per-user request counter (proxied HTTP transactions).
func (m *Meter) IncRequest(ctx context.Context, userID, endpointID string) error {
	userKey := m.prefix + "meter:user:" + userID + ":current"
	endpointKey := m.prefix + "meter:endpoint:" + endpointID + ":current"
	pipe := m.redis.Pipeline()
	pipe.HIncrBy(ctx, userKey, "requests", 1)
	pipe.HIncrBy(ctx, endpointKey, "requests", 1)
	return pipe.Exec(ctx)
}

// SnapshotUser reads the user's current-window counters. Missing fields
// return 0 (HGetAll on missing keys returns an empty map).
func (m *Meter) SnapshotUser(ctx context.Context, userID string) (MeterSnapshot, error) {
	key := m.prefix + "meter:user:" + userID + ":current"
	return m.readSnapshot(ctx, key)
}

// SnapshotEndpoint reads the endpoint's current-window counters.
func (m *Meter) SnapshotEndpoint(ctx context.Context, endpointID string) (MeterSnapshot, error) {
	key := m.prefix + "meter:endpoint:" + endpointID + ":current"
	return m.readSnapshot(ctx, key)
}

func (m *Meter) readSnapshot(ctx context.Context, key string) (MeterSnapshot, error) {
	fields, err := m.redis.HGetAll(ctx, key)
	if err != nil {
		return MeterSnapshot{}, err
	}
	s := MeterSnapshot{}
	s.UploadBytes = parseInt64(fields["upload"])
	s.DownloadBytes = parseInt64(fields["download"])
	s.Connections = parseInt64(fields["conns"])
	s.Requests = parseInt64(fields["requests"])
	return s, nil
}

// ActiveConnections returns the current live connection count for a user.
func (m *Meter) ActiveConnections(ctx context.Context, userID string) (int64, error) {
	v, err := m.redis.Get(ctx, m.prefix+"meter:conns:"+userID)
	if err == ErrRedisNil {
		return 0, nil
	}
	if err != nil {
		return 0, err
	}
	return parseInt64(v), nil
}

// DrainAndReport flushes the user/endpoint counters to the Control Plane and
// zeroes the local hash. Called by the worker every FLUSH_INTERVAL.
func (m *Meter) DrainAndReport(ctx context.Context, userID, endpointID string, recordFn func(UsageRecordRequest) error) error {
	userKey := m.prefix + "meter:user:" + userID + ":current"
	endpointKey := m.prefix + "meter:endpoint:" + endpointID + ":current"

	// Read-then-zero is not atomic across two keys; we accept a small
	// double-count risk on the losing side. The Control Plane dedupes by
	// (endpointId, bucketStart) so at most one drain per minute wins.
	userSnap, err := m.readSnapshot(ctx, userKey)
	if err != nil {
		return err
	}
	endpointSnap, err := m.readSnapshot(ctx, endpointKey)
	if err != nil {
		return err
	}

	total := userSnap
	if total.UploadBytes == 0 && total.DownloadBytes == 0 && total.Requests == 0 {
		return nil
	}

	if err := recordFn(UsageRecordRequest{
		EndpointID:    endpointID,
		UserID:        userID,
		UploadBytes:   endpointSnap.UploadBytes,
		DownloadBytes: endpointSnap.DownloadBytes,
		Connections:   int(endpointSnap.Connections),
		Requests:      int(endpointSnap.Requests),
	}); err != nil {
		return fmt.Errorf("record usage: %w", err)
	}

	pipe := m.redis.Pipeline()
	pipe.Del(ctx, userKey)
	pipe.Del(ctx, endpointKey)
	return pipe.Exec(ctx)
}

func parseInt64(s string) int64 {
	var n int64
	for i := 0; i < len(s); i++ {
		if s[i] < '0' || s[i] > '9' {
			return 0
		}
		n = n*10 + int64(s[i]-'0')
	}
	return n
}
