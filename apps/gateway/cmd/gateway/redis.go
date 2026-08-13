package main

import (
	"context"
	"errors"
	"net"
	"strings"
	"time"

	"github.com/redis/go-redis/v9"
)

// ErrRedisNil is returned by Get/HGet when the key or field does not exist.
// It wraps go-redis's redis.Nil so callers can compare with ==.
var ErrRedisNil = errors.New("redis: nil")

// RedisClient is the abstract interface the gateway depends on. We avoid
// leaking go-redis concrete Cmd types so the meter/quota/proxy code stays
// testable with a fake client.
type RedisClient interface {
	HIncrBy(ctx context.Context, key, field string, incr int64) (int64, error)
	HGet(ctx context.Context, key, field string) (string, error)
	HGetAll(ctx context.Context, key string) (map[string]string, error)
	HSet(ctx context.Context, key string, values ...interface{}) error
	Inc(ctx context.Context, key string) (int64, error)
	Dec(ctx context.Context, key string) (int64, error)
	Get(ctx context.Context, key string) (string, error)
	Set(ctx context.Context, key string, value interface{}, expiration time.Duration) error
	Del(ctx context.Context, keys ...string) error
	Ping(ctx context.Context) error
	Pipeline() RedisPipeline
	Close() error
}

// RedisPipeline is a minimal transactional pipeline interface.
type RedisPipeline interface {
	HIncrBy(ctx context.Context, key, field string, incr int64)
	Set(ctx context.Context, key string, value interface{}, expiration time.Duration)
	Del(ctx context.Context, keys ...string)
	Exec(ctx context.Context) error
}

// NewRedisClient parses a redis:// URL and returns a configured client.
func NewRedisClient(redisURL string) RedisClient {
	opts, err := redis.ParseURL(redisURL)
	if err != nil {
		addr := strings.TrimSpace(redisURL)
		if addr == "" {
			addr = "localhost:6379"
		}
		if !strings.Contains(addr, "://") {
			addr = "redis://" + addr
		}
		opts, err = redis.ParseURL(addr)
		if err != nil {
			host, port, _ := net.SplitHostPort(redisURL)
			if host == "" {
				host = "localhost"
			}
			if port == "" {
				port = "6379"
			}
			opts = &redis.Options{Addr: net.JoinHostPort(host, port)}
		}
	}
	cli := redis.NewClient(opts)
	return &redisClientImpl{client: cli}
}

type redisClientImpl struct {
	client *redis.Client
}

func (r *redisClientImpl) Ping(ctx context.Context) error {
	return r.client.Ping(ctx).Err()
}

func (r *redisClientImpl) HIncrBy(ctx context.Context, key, field string, incr int64) (int64, error) {
	return r.client.HIncrBy(ctx, key, field, incr).Result()
}

func (r *redisClientImpl) HGet(ctx context.Context, key, field string) (string, error) {
	v, err := r.client.HGet(ctx, key, field).Result()
	if err == redis.Nil {
		return "", ErrRedisNil
	}
	return v, err
}

func (r *redisClientImpl) HGetAll(ctx context.Context, key string) (map[string]string, error) {
	return r.client.HGetAll(ctx, key).Result()
}

func (r *redisClientImpl) HSet(ctx context.Context, key string, values ...interface{}) error {
	return r.client.HSet(ctx, key, values...).Err()
}

func (r *redisClientImpl) Inc(ctx context.Context, key string) (int64, error) {
	return r.client.Incr(ctx, key).Result()
}

func (r *redisClientImpl) Dec(ctx context.Context, key string) (int64, error) {
	return r.client.Decr(ctx, key).Result()
}

func (r *redisClientImpl) Get(ctx context.Context, key string) (string, error) {
	v, err := r.client.Get(ctx, key).Result()
	if err == redis.Nil {
		return "", ErrRedisNil
	}
	return v, err
}

func (r *redisClientImpl) Set(ctx context.Context, key string, value interface{}, expiration time.Duration) error {
	return r.client.Set(ctx, key, value, expiration).Err()
}

func (r *redisClientImpl) Del(ctx context.Context, keys ...string) error {
	return r.client.Del(ctx, keys...).Err()
}

func (r *redisClientImpl) Pipeline() RedisPipeline {
	return &redisPipelineImpl{pipe: r.client.TxPipeline()}
}

func (r *redisClientImpl) Close() error {
	return r.client.Close()
}

type redisPipelineImpl struct {
	pipe redis.Pipeliner
}

func (p *redisPipelineImpl) HIncrBy(ctx context.Context, key, field string, incr int64) {
	p.pipe.HIncrBy(ctx, key, field, incr)
}

func (p *redisPipelineImpl) Set(ctx context.Context, key string, value interface{}, expiration time.Duration) {
	p.pipe.Set(ctx, key, value, expiration)
}

func (p *redisPipelineImpl) Del(ctx context.Context, keys ...string) {
	p.pipe.Del(ctx, keys...)
}

func (p *redisPipelineImpl) Exec(ctx context.Context) error {
	_, err := p.pipe.Exec(ctx)
	return err
}
