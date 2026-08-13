package main

import (
	"context"
	"testing"
)

// newQuotaTestHarness spins up a fake Redis + Meter + QuotaEnforcer seeded
// with a verify response representing a 1 GB wallet with 0 bytes used.
func newQuotaTestHarness() (*fakeRedis, *Meter, *QuotaEnforcer, *VerifyResponse) {
	r := newFakeRedis()
	m := NewMeter(r, "haizhu:")
	q := NewQuotaEnforcer(nil, r, "haizhu:", 0) // ttl=0 forces re-seed each call
	verify := &VerifyResponse{
		EndpointID:         "e1",
		UserID:             "u1",
		Status:             "active",
		UserTotalBytes:     1_000_000_000, // 1 GB
		UserRemainingBytes: 1_000_000_000,
	}
	return r, m, q, verify
}

// TestQuota_CheckPermission_AllowsActive verifies that an active endpoint
// with full quota is allowed.
func TestQuota_CheckPermission_AllowsActive(t *testing.T) {
	_, _, q, verify := newQuotaTestHarness()
	ctx := context.Background()

	allowed, reason, err := q.CheckPermission(ctx, verify, "u1", 100)
	if err != nil {
		t.Fatalf("CheckPermission: %v", err)
	}
	if !allowed {
		t.Errorf("expected allowed, got rejected: %s", reason)
	}
}

// TestQuota_CheckPermission_RejectsExhausted verifies that when the user's
// wallet remaining bytes hit 0, new connections are rejected.
func TestQuota_CheckPermission_RejectsExhausted(t *testing.T) {
	_, m, q, verify := newQuotaTestHarness()
	ctx := context.Background()

	// Burn through the entire wallet via the meter (live counter).
	_ = m.AddBytes(ctx, "u1", "e1", 1_000_000_000, 0)

	allowed, reason, err := q.CheckPermission(ctx, verify, "u1", 100)
	if err != nil {
		t.Fatalf("CheckPermission: %v", err)
	}
	if allowed {
		t.Fatal("expected rejection when quota exhausted, got allowed")
	}
	if reason != "traffic quota exhausted" {
		t.Errorf("reason = %q, want \"traffic quota exhausted\"", reason)
	}
}

// TestQuota_CheckPermission_RejectsInactiveEndpoint verifies that a
// non-active endpoint status blocks the connection.
func TestQuota_CheckPermission_RejectsInactiveEndpoint(t *testing.T) {
	_, _, q, verify := newQuotaTestHarness()
	verify.Status = "disabled"
	ctx := context.Background()

	allowed, reason, err := q.CheckPermission(ctx, verify, "u1", 100)
	if err != nil {
		t.Fatalf("CheckPermission: %v", err)
	}
	if allowed {
		t.Fatal("expected rejection for inactive endpoint, got allowed")
	}
	if reason == "" {
		t.Error("expected non-empty reason for inactive endpoint")
	}
}

// TestQuota_CheckPermission_EnforcesConnectionLimit verifies that exceeding
// the per-user connection limit blocks new connections.
func TestQuota_CheckPermission_EnforcesConnectionLimit(t *testing.T) {
	_, m, q, verify := newQuotaTestHarness()
	ctx := context.Background()

	// Bump the live connection counter to the limit (5).
	for i := 0; i < 5; i++ {
		_, _ = m.IncConnection(ctx, "u1")
	}

	allowed, reason, err := q.CheckPermission(ctx, verify, "u1", 5)
	if err != nil {
		t.Fatalf("CheckPermission: %v", err)
	}
	if allowed {
		t.Fatal("expected rejection at connection limit, got allowed")
	}
	if reason == "" {
		t.Error("expected non-empty reason at connection limit")
	}
}

// TestQuota_Snapshot_LiveUsedAddsToBaseline verifies that the snapshot's
// "used" field = cached baseline + live Redis delta.
func TestQuota_Snapshot_LiveUsedAddsToBaseline(t *testing.T) {
	_, m, q, verify := newQuotaTestHarness()
	ctx := context.Background()

	// Baseline used = 0 (full wallet). Add 500 MB live.
	_ = m.AddBytes(ctx, "u1", "e1", 500_000_000, 0)

	snap, err := q.Snapshot(ctx, "u1", verify)
	if err != nil {
		t.Fatalf("Snapshot: %v", err)
	}
	if snap.Used != 500_000_000 {
		t.Errorf("used = %d, want 500000000", snap.Used)
	}
	if snap.Remaining != 500_000_000 {
		t.Errorf("remaining = %d, want 500000000", snap.Remaining)
	}
}

// TestQuota_Snapshot_ClampsRemainingAtZero verifies remaining never goes
// negative even if used exceeds total.
func TestQuota_Snapshot_ClampsRemainingAtZero(t *testing.T) {
	_, m, q, verify := newQuotaTestHarness()
	ctx := context.Background()

	_ = m.AddBytes(ctx, "u1", "e1", 2_000_000_000, 0) // 2 GB used, 1 GB total

	snap, err := q.Snapshot(ctx, "u1", verify)
	if err != nil {
		t.Fatalf("Snapshot: %v", err)
	}
	if snap.Remaining != 0 {
		t.Errorf("remaining = %d, want 0 (clamped)", snap.Remaining)
	}
	if snap.Used != 2_000_000_000 {
		t.Errorf("used = %d, want 2000000000", snap.Used)
	}
}

// TestQuota_ShouldKill_TriggersWhenExhausted verifies that ShouldKill
// returns true once the user runs out of quota mid-stream.
func TestQuota_ShouldKill_TriggersWhenExhausted(t *testing.T) {
	_, m, q, verify := newQuotaTestHarness()
	ctx := context.Background()

	if q.ShouldKill(ctx, verify, "u1") {
		t.Error("ShouldKill = true before any usage, want false")
	}

	_ = m.AddBytes(ctx, "u1", "e1", 1_000_000_000, 0)
	if !q.ShouldKill(ctx, verify, "u1") {
		t.Error("ShouldKill = false after quota exhausted, want true")
	}
}

// TestQuota_ShouldKill_FailOpenOnNilVerify verifies that when no verify
// response is available (transient error), ShouldKill returns false so we
// don't kill live connections on a transient blip.
func TestQuota_ShouldKill_FailOpenOnNilVerify(t *testing.T) {
	_, _, q, _ := newQuotaTestHarness()
	ctx := context.Background()

	if q.ShouldKill(ctx, nil, "u1") {
		t.Error("ShouldKill = true with nil verify, want false (fail-open)")
	}
}

// TestQuota_Invalidate verifies that Invalidate drops the cache so the next
// Snapshot re-seeds from a fresh verify response.
func TestQuota_Invalidate(t *testing.T) {
	_, _, q, verify := newQuotaTestHarness()
	ctx := context.Background()

	// Seed the cache.
	_, _ = q.Snapshot(ctx, "u1", verify)

	// Invalidate and re-seed with a smaller wallet.
	q.Invalidate("u1")
	verify.UserTotalBytes = 100_000_000
	verify.UserRemainingBytes = 100_000_000
	snap, err := q.Snapshot(ctx, "u1", verify)
	if err != nil {
		t.Fatalf("Snapshot after invalidate: %v", err)
	}
	if snap.Total != 100_000_000 {
		t.Errorf("total after invalidate = %d, want 100000000", snap.Total)
	}
}

// TestQuota_Snapshot_NoVerifyReturnsError verifies that Snapshot returns an
// error (rather than panicking) when no cached entry exists and no verify
// response is provided.
func TestQuota_Snapshot_NoVerifyReturnsError(t *testing.T) {
	_, _, q, _ := newQuotaTestHarness()
	ctx := context.Background()

	_, err := q.Snapshot(ctx, "u1", nil)
	if err == nil {
		t.Fatal("expected error when no cache and no verify, got nil")
	}
}
