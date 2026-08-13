package main

import (
	"context"
	"fmt"
	"sync"
	"time"
)

// QuotaEnforcer decides whether a user may open a new proxy connection.
// It maintains a short-TTL in-process cache of wallet balances to avoid
// hammering the Control Plane on every TCP accept. The gateway reads
// traffic_used live from Redis (updated by Meter) and combines that with
// the cached total to compute remaining bytes.
//
// Contract (per ARCHITECTURE.md §6):
//   - When userRemainingBytes <= 0  → reject new connections (return false)
//   - When userRemainingBytes < 1MB → log a "near quota" warning
//   - During a connection, Meter.AddBytes() updates Redis; the next accept
//     will read the fresh value. Long-lived connections are also subject
//     to mid-stream quota checks via ShouldKill().
type QuotaEnforcer struct {
	control *ControlPlaneClient
	redis   RedisClient
	prefix  string
	ttl     time.Duration

	mu    sync.RWMutex
	cache map[string]*quotaCacheEntry
}

type quotaCacheEntry struct {
	total     int64
	used      int64 // snapshot at cache time
	fetchedAt time.Time
}

func NewQuotaEnforcer(control *ControlPlaneClient, r RedisClient, prefix string, ttl time.Duration) *QuotaEnforcer {
	return &QuotaEnforcer{
		control: control,
		redis:   r,
		prefix:  prefix,
		ttl:     ttl,
		cache:   make(map[string]*quotaCacheEntry),
	}
}

// QuotaSnapshot is a point-in-time view of a user's traffic budget.
type QuotaSnapshot struct {
	UserID    string
	Total     int64
	Used      int64 // from Redis live counter
	Remaining int64
}

// CheckPermission is called before opening a new upstream connection.
// Returns false (with a reason) if the user is out of quota, disabled, or
// over the connection limit.
func (q *QuotaEnforcer) CheckPermission(ctx context.Context, verify *VerifyResponse, userID string, maxConns int) (bool, string, error) {
	if verify.Status != "active" {
		return false, fmt.Sprintf("endpoint status is %s", verify.Status), nil
	}

	// Live connection limit.
	conns, err := q.redis.Get(ctx, q.prefix+"meter:conns:"+userID)
	if err == nil {
		n := parseInt64(conns)
		if n >= int64(maxConns) {
			return false, fmt.Sprintf("connection limit reached (%d/%d)", n, maxConns), nil
		}
	} else if err != ErrRedisNil {
		// Real error — fail closed on connection limit check.
		return false, "connection counter unavailable", err
	}

	// Wallet quota.
	snap, err := q.Snapshot(ctx, userID, verify)
	if err != nil {
		return false, "quota check failed", err
	}
	if snap.Remaining <= 0 {
		quotaRejectionsTotal.Inc()
		return false, "traffic quota exhausted", nil
	}
	return true, "", nil
}

// Snapshot reads the user's wallet total (cached) and live used bytes
// (from Redis). The used bytes are kept fresh on every accept.
func (q *QuotaEnforcer) Snapshot(ctx context.Context, userID string, verify *VerifyResponse) (QuotaSnapshot, error) {
	q.mu.RLock()
	entry, ok := q.cache[userID]
	q.mu.RUnlock()

	now := time.Now()
	if !ok || now.Sub(entry.fetchedAt) > q.ttl {
		if verify == nil {
			return QuotaSnapshot{UserID: userID}, fmt.Errorf("no verify response to seed quota cache")
		}
		entry = &quotaCacheEntry{
			total:     verify.UserTotalBytes,
			fetchedAt: now,
		}
		entry.used = verify.UserTotalBytes - verify.UserRemainingBytes

		q.mu.Lock()
		q.cache[userID] = entry
		q.mu.Unlock()
	}

	// Live used bytes from the Meter. liveSnap is a delta from the last
	// drain; add to the cached baseline.
	liveUsed := int64(0)
	meter := &Meter{redis: q.redis, prefix: q.prefix}
	if snap, err := meter.SnapshotUser(ctx, userID); err == nil {
		liveUsed = snap.UploadBytes + snap.DownloadBytes
	}

	used := entry.used + liveUsed
	remaining := entry.total - used
	if remaining < 0 {
		remaining = 0
	}

	return QuotaSnapshot{
		UserID:    userID,
		Total:     entry.total,
		Used:      used,
		Remaining: remaining,
	}, nil
}

// ShouldKill is called periodically on live connections to decide whether
// they should be terminated because the user has run out of quota.
func (q *QuotaEnforcer) ShouldKill(ctx context.Context, verify *VerifyResponse, userID string) bool {
	snap, err := q.Snapshot(ctx, userID, verify)
	if err != nil {
		return false // fail open: don't kill on transient errors
	}
	return snap.Remaining <= 0
}

// Invalidate drops the cached wallet so the next check forces a refresh.
func (q *QuotaEnforcer) Invalidate(userID string) {
	q.mu.Lock()
	delete(q.cache, userID)
	q.mu.Unlock()
}
