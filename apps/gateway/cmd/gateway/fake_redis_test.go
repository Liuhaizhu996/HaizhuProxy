package main

import (
	"context"
	"strconv"
	"sync"
	"time"
)

// fakeRedis is an in-memory RedisClient for unit tests. It implements
// just enough of the interface to exercise the meter and quota logic.
type fakeRedis struct {
	mu       sync.Mutex
	strings  map[string]string
	hashes   map[string]map[string]string
	incCalls map[string]int64
}

func newFakeRedis() *fakeRedis {
	return &fakeRedis{
		strings:  make(map[string]string),
		hashes:   make(map[string]map[string]string),
		incCalls: make(map[string]int64),
	}
}

func (f *fakeRedis) HIncrBy(_ context.Context, key, field string, incr int64) (int64, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	h, ok := f.hashes[key]
	if !ok {
		h = make(map[string]string)
		f.hashes[key] = h
	}
	cur := parseInt64(h[field])
	cur += incr
	h[field] = strconv.FormatInt(cur, 10)
	return cur, nil
}

func (f *fakeRedis) HGet(_ context.Context, key, field string) (string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	h, ok := f.hashes[key]
	if !ok {
		return "", ErrRedisNil
	}
	v, ok := h[field]
	if !ok {
		return "", ErrRedisNil
	}
	return v, nil
}

func (f *fakeRedis) HGetAll(_ context.Context, key string) (map[string]string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	h, ok := f.hashes[key]
	if !ok {
		return map[string]string{}, nil
	}
	out := make(map[string]string, len(h))
	for k, v := range h {
		out[k] = v
	}
	return out, nil
}

func (f *fakeRedis) HSet(_ context.Context, key string, values ...interface{}) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	h, ok := f.hashes[key]
	if !ok {
		h = make(map[string]string)
		f.hashes[key] = h
	}
	for i := 0; i+1 < len(values); i += 2 {
		k, _ := values[i].(string)
		switch v := values[i+1].(type) {
		case string:
			h[k] = v
		case int64:
			h[k] = strconv.FormatInt(v, 10)
		case int:
			h[k] = strconv.Itoa(v)
		}
	}
	return nil
}

func (f *fakeRedis) Inc(_ context.Context, key string) (int64, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.incCalls[key]++
	f.strings[key] = strconv.FormatInt(f.incCalls[key], 10)
	return f.incCalls[key], nil
}

func (f *fakeRedis) Dec(_ context.Context, key string) (int64, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.incCalls[key]--
	f.strings[key] = strconv.FormatInt(f.incCalls[key], 10)
	return f.incCalls[key], nil
}

func (f *fakeRedis) Get(_ context.Context, key string) (string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	v, ok := f.strings[key]
	if !ok {
		return "", ErrRedisNil
	}
	return v, nil
}

func (f *fakeRedis) Set(_ context.Context, key string, value interface{}, _ time.Duration) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	switch v := value.(type) {
	case string:
		f.strings[key] = v
	case int64:
		f.strings[key] = strconv.FormatInt(v, 10)
	case int:
		f.strings[key] = strconv.Itoa(v)
	default:
		f.strings[key] = ""
	}
	return nil
}

func (f *fakeRedis) Del(_ context.Context, keys ...string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, k := range keys {
		delete(f.strings, k)
		delete(f.hashes, k)
	}
	return nil
}

func (f *fakeRedis) Ping(_ context.Context) error { return nil }

func (f *fakeRedis) Pipeline() RedisPipeline {
	return &fakePipeline{redis: f}
}

func (f *fakeRedis) Close() error { return nil }

// fakePipeline records commands and runs them against the fake on Exec.
type fakePipeline struct {
	redis *fakeRedis
	ops   []pipeOp
}

type pipeOp struct {
	kind   string // "hincrby" | "set" | "del"
	key    string
	field  string
	incr   int64
	value  interface{}
	keys   []string
	expiry time.Duration
}

func (p *fakePipeline) HIncrBy(_ context.Context, key, field string, incr int64) {
	p.ops = append(p.ops, pipeOp{kind: "hincrby", key: key, field: field, incr: incr})
}

func (p *fakePipeline) Set(_ context.Context, key string, value interface{}, expiration time.Duration) {
	p.ops = append(p.ops, pipeOp{kind: "set", key: key, value: value, expiry: expiration})
}

func (p *fakePipeline) Del(_ context.Context, keys ...string) {
	p.ops = append(p.ops, pipeOp{kind: "del", keys: keys})
}

func (p *fakePipeline) Exec(ctx context.Context) error {
	for _, op := range p.ops {
		switch op.kind {
		case "hincrby":
			_, _ = p.redis.HIncrBy(ctx, op.key, op.field, op.incr)
		case "set":
			_ = p.redis.Set(ctx, op.key, op.value, op.expiry)
		case "del":
			_ = p.redis.Del(ctx, op.keys...)
		}
	}
	p.ops = nil
	return nil
}

// --- Tests ---

func (f *fakeRedis) hashValue(key, field string) int64 {
	f.mu.Lock()
	defer f.mu.Unlock()
	if h, ok := f.hashes[key]; ok {
		return parseInt64(h[field])
	}
	return 0
}

func (f *fakeRedis) stringValue(key string) string {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.strings[key]
}
