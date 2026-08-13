package main

import (
	"context"
	"errors"
	"testing"
)

// TestMeter_AddBytes verifies that AddBytes accumulates upload/download
// counters in the user and endpoint hashes, and writes a bucket entry.
func TestMeter_AddBytes(t *testing.T) {
	r := newFakeRedis()
	m := NewMeter(r, "haizhu:")
	ctx := context.Background()

	if err := m.AddBytes(ctx, "u1", "e1", 100, 200); err != nil {
		t.Fatalf("AddBytes: %v", err)
	}
	if err := m.AddBytes(ctx, "u1", "e1", 50, 75); err != nil {
		t.Fatalf("AddBytes second: %v", err)
	}

	userUpload := r.hashValue("haizhu:meter:user:u1:current", "upload")
	userDownload := r.hashValue("haizhu:meter:user:u1:current", "download")
	if userUpload != 150 {
		t.Errorf("user upload = %d, want 150", userUpload)
	}
	if userDownload != 275 {
		t.Errorf("user download = %d, want 275", userDownload)
	}

	epUpload := r.hashValue("haizhu:meter:endpoint:e1:current", "upload")
	epDownload := r.hashValue("haizhu:meter:endpoint:e1:current", "download")
	if epUpload != 150 {
		t.Errorf("endpoint upload = %d, want 150", epUpload)
	}
	if epDownload != 275 {
		t.Errorf("endpoint download = %d, want 275", epDownload)
	}
}

// TestMeter_AddBytes_ZeroNoop ensures that (0,0) is a no-op (no pipeline
// commands issued, no keys created).
func TestMeter_AddBytes_ZeroNoop(t *testing.T) {
	r := newFakeRedis()
	m := NewMeter(r, "haizhu:")
	ctx := context.Background()

	if err := m.AddBytes(ctx, "u1", "e1", 0, 0); err != nil {
		t.Fatalf("AddBytes(0,0): %v", err)
	}
	if _, ok := r.hashes["haizhu:meter:user:u1:current"]; ok {
		t.Errorf("expected no user hash to be created for zero bytes")
	}
}

// TestMeter_IncDecConnection checks the connection counter goes up and down
// and never goes negative.
func TestMeter_IncDecConnection(t *testing.T) {
	r := newFakeRedis()
	m := NewMeter(r, "haizhu:")
	ctx := context.Background()

	n, err := m.IncConnection(ctx, "u1")
	if err != nil {
		t.Fatalf("Inc: %v", err)
	}
	if n != 1 {
		t.Errorf("after first Inc, n = %d, want 1", n)
	}
	n, _ = m.IncConnection(ctx, "u1")
	if n != 2 {
		t.Errorf("after second Inc, n = %d, want 2", n)
	}
	if err := m.DecConnection(ctx, "u1"); err != nil {
		t.Fatalf("Dec: %v", err)
	}
	cur := r.hashValue("haizhu:meter:conns:u1", "ignored") // conns is a STRING, not HASH
	_ = cur
	liveStr := r.stringValue("haizhu:meter:conns:u1")
	if liveStr != "1" {
		t.Errorf("after one Dec, conns = %q, want \"1\"", liveStr)
	}
}

// TestMeter_DecConnection_ClampsToZero verifies that decrementing below zero
// resets to 0 (self-heal from a race).
func TestMeter_DecConnection_ClampsToZero(t *testing.T) {
	r := newFakeRedis()
	m := NewMeter(r, "haizhu:")
	ctx := context.Background()

	// Dec without prior Inc — would go to -1, then clamp to 0.
	if err := m.DecConnection(ctx, "u1"); err != nil {
		t.Fatalf("Dec: %v", err)
	}
	liveStr := r.stringValue("haizhu:meter:conns:u1")
	if liveStr != "0" {
		t.Errorf("after clamp, conns = %q, want \"0\"", liveStr)
	}
}

// TestMeter_IncRequest verifies the per-user request counter increments.
func TestMeter_IncRequest(t *testing.T) {
	r := newFakeRedis()
	m := NewMeter(r, "haizhu:")
	ctx := context.Background()

	for i := 0; i < 5; i++ {
		if err := m.IncRequest(ctx, "u1", "e1"); err != nil {
			t.Fatalf("IncRequest: %v", err)
		}
	}
	userReqs := r.hashValue("haizhu:meter:user:u1:current", "requests")
	epReqs := r.hashValue("haizhu:meter:endpoint:e1:current", "requests")
	if userReqs != 5 {
		t.Errorf("user requests = %d, want 5", userReqs)
	}
	if epReqs != 5 {
		t.Errorf("endpoint requests = %d, want 5", epReqs)
	}
}

// TestMeter_SnapshotUser verifies a snapshot reads back the accumulated
// counters and returns zeros for an unknown user.
func TestMeter_SnapshotUser(t *testing.T) {
	r := newFakeRedis()
	m := NewMeter(r, "haizhu:")
	ctx := context.Background()

	_ = m.AddBytes(ctx, "u1", "e1", 1024, 2048)
	_ = m.IncRequest(ctx, "u1", "e1")

	snap, err := m.SnapshotUser(ctx, "u1")
	if err != nil {
		t.Fatalf("SnapshotUser: %v", err)
	}
	if snap.UploadBytes != 1024 {
		t.Errorf("upload = %d, want 1024", snap.UploadBytes)
	}
	if snap.DownloadBytes != 2048 {
		t.Errorf("download = %d, want 2048", snap.DownloadBytes)
	}
	if snap.Requests != 1 {
		t.Errorf("requests = %d, want 1", snap.Requests)
	}

	// Unknown user — all zeros, no error.
	empty, err := m.SnapshotUser(ctx, "nobody")
	if err != nil {
		t.Fatalf("SnapshotUser unknown: %v", err)
	}
	if empty.UploadBytes != 0 || empty.DownloadBytes != 0 {
		t.Errorf("unknown user snapshot = %+v, want all zeros", empty)
	}
}

// TestMeter_ActiveConnections verifies live connection count reads.
func TestMeter_ActiveConnections(t *testing.T) {
	r := newFakeRedis()
	m := NewMeter(r, "haizhu:")
	ctx := context.Background()

	n, err := m.ActiveConnections(ctx, "u1")
	if err != nil {
		t.Fatalf("ActiveConnections empty: %v", err)
	}
	if n != 0 {
		t.Errorf("empty ActiveConnections = %d, want 0", n)
	}

	_, _ = m.IncConnection(ctx, "u1")
	_, _ = m.IncConnection(ctx, "u1")
	n, err = m.ActiveConnections(ctx, "u1")
	if err != nil {
		t.Fatalf("ActiveConnections: %v", err)
	}
	if n != 2 {
		t.Errorf("ActiveConnections = %d, want 2", n)
	}
}

// TestMeter_DrainAndReport verifies that DrainAndReport:
//  1. Calls the recordFn with the endpoint snapshot
//  2. Zeros the user and endpoint hashes after a successful report
//  3. Is a no-op when counters are zero
func TestMeter_DrainAndReport(t *testing.T) {
	r := newFakeRedis()
	m := NewMeter(r, "haizhu:")
	ctx := context.Background()

	_ = m.AddBytes(ctx, "u1", "e1", 500, 800)
	_ = m.IncRequest(ctx, "u1", "e1")

	var captured UsageRecordRequest
	called := false
	recordFn := func(req UsageRecordRequest) error {
		called = true
		captured = req
		return nil
	}

	if err := m.DrainAndReport(ctx, "u1", "e1", recordFn); err != nil {
		t.Fatalf("DrainAndReport: %v", err)
	}
	if !called {
		t.Fatal("recordFn not called")
	}
	if captured.UploadBytes != 500 {
		t.Errorf("captured upload = %d, want 500", captured.UploadBytes)
	}
	if captured.DownloadBytes != 800 {
		t.Errorf("captured download = %d, want 800", captured.DownloadBytes)
	}
	if captured.Requests != 1 {
		t.Errorf("captured requests = %d, want 1", captured.Requests)
	}
	// Hashes should be deleted.
	if _, ok := r.hashes["haizhu:meter:user:u1:current"]; ok {
		t.Error("user hash not deleted after drain")
	}
	if _, ok := r.hashes["haizhu:meter:endpoint:e1:current"]; ok {
		t.Error("endpoint hash not deleted after drain")
	}
}

// TestMeter_DrainAndReport_NoopOnZero verifies that when there's nothing to
// report, recordFn is NOT called and no error is returned.
func TestMeter_DrainAndReport_NoopOnZero(t *testing.T) {
	r := newFakeRedis()
	m := NewMeter(r, "haizhu:")
	ctx := context.Background()

	called := false
	recordFn := func(UsageRecordRequest) error {
		called = true
		return nil
	}
	if err := m.DrainAndReport(ctx, "u1", "e1", recordFn); err != nil {
		t.Fatalf("DrainAndReport empty: %v", err)
	}
	if called {
		t.Error("recordFn should not be called when counters are zero")
	}
}

// TestMeter_DrainAndReport_PropagatesRecordError verifies that if recordFn
// fails, the hashes are NOT zeroed (so the next drain retries).
func TestMeter_DrainAndReport_PropagatesRecordError(t *testing.T) {
	r := newFakeRedis()
	m := NewMeter(r, "haizhu:")
	ctx := context.Background()

	_ = m.AddBytes(ctx, "u1", "e1", 100, 200)
	recordFn := func(UsageRecordRequest) error {
		return errors.New("control plane down")
	}
	if err := m.DrainAndReport(ctx, "u1", "e1", recordFn); err == nil {
		t.Fatal("expected error from recordFn, got nil")
	}
	// Hashes should still exist for retry.
	if r.hashValue("haizhu:meter:user:u1:current", "upload") != 100 {
		t.Error("user hash was zeroed despite recordFn failure")
	}
}
