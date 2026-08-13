-- Migration: 0001_init.sql
-- HaizhuProxy initial schema (Stage 4).
-- Forward-only. All timestamps are TIMESTAMPTZ (UTC).

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "citext";

-- ───────────────────────────────────────────────────────────────────────────
-- Users, roles, sessions
-- ───────────────────────────────────────────────────────────────────────────

CREATE TABLE users (
  id              TEXT PRIMARY KEY,
  email           CITEXT UNIQUE NOT NULL,
  password_hash   TEXT NOT NULL,
  display_name    TEXT NOT NULL DEFAULT '',
  role            TEXT NOT NULL DEFAULT 'USER'
                  CHECK (role IN ('SUPER_ADMIN','ADMIN','SUPPORT','USER','FINANCE','NODE_MANAGER','READ_ONLY')),
  status          TEXT NOT NULL DEFAULT 'active'
                  CHECK (status IN ('active','suspended','banned')),
  plan            TEXT NOT NULL DEFAULT 'free',
  email_verified  BOOLEAN NOT NULL DEFAULT FALSE,
  email_verified_at TIMESTAMPTZ,
  referral_code   TEXT UNIQUE NOT NULL,
  referred_by     TEXT REFERENCES users(id) ON DELETE SET NULL,
  failed_login_count INTEGER NOT NULL DEFAULT 0,
  locked_until    TIMESTAMPTZ,
  last_active_at  TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX users_status_idx ON users(status);
CREATE INDEX users_role_idx ON users(role);
CREATE INDEX users_referred_by_idx ON users(referred_by);

CREATE TABLE sessions (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL,
  user_agent      TEXT NOT NULL DEFAULT '',
  ip              INET,
  location        TEXT NOT NULL DEFAULT '',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_used_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ NOT NULL,
  revoked_at      TIMESTAMPTZ
);

CREATE INDEX sessions_user_idx ON sessions(user_id);
CREATE INDEX sessions_expires_idx ON sessions(expires_at) WHERE revoked_at IS NULL;

CREATE TABLE login_history (
  id              BIGSERIAL PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ip              INET,
  user_agent      TEXT NOT NULL DEFAULT '',
  success         BOOLEAN NOT NULL,
  failure_reason  TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX login_history_user_idx ON login_history(user_id, created_at DESC);

-- ───────────────────────────────────────────────────────────────────────────
-- Traffic wallet + ledger (append-only)
-- ───────────────────────────────────────────────────────────────────────────

CREATE TABLE traffic_wallets (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  grant_type      TEXT NOT NULL,
  total_bytes     BIGINT NOT NULL DEFAULT 0,
  used_bytes      BIGINT NOT NULL DEFAULT 0,
  remaining_bytes BIGINT NOT NULL DEFAULT 0,
  expires_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT wallet_nonneg CHECK (total_bytes >= 0 AND used_bytes >= 0 AND remaining_bytes >= 0),
  CONSTRAINT wallet_arithmetic CHECK (total_bytes = used_bytes + remaining_bytes)
);

CREATE UNIQUE INDEX wallet_user_grant_uniq ON traffic_wallets(user_id, grant_type);

CREATE TABLE traffic_ledger (
  id              BIGSERIAL PRIMARY KEY,
  wallet_id       TEXT NOT NULL REFERENCES traffic_wallets(id) ON DELETE RESTRICT,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delta_bytes     BIGINT NOT NULL, -- positive = credit, negative = debit
  balance_after   BIGINT NOT NULL,
  reason          TEXT NOT NULL
                  CHECK (reason IN ('cdk','referral','admin_adjust','proxy_usage','refund','expiry')),
  ref_id          TEXT,
  note            TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ledger_wallet_idx ON traffic_ledger(wallet_id, created_at DESC);
CREATE INDEX ledger_user_idx ON traffic_ledger(user_id, created_at DESC);
CREATE INDEX ledger_reason_idx ON traffic_ledger(reason);

CREATE TABLE traffic_usage (
  id              BIGSERIAL PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bucket_hour     TIMESTAMPTZ NOT NULL,
  upload_bytes    BIGINT NOT NULL DEFAULT 0,
  download_bytes  BIGINT NOT NULL DEFAULT 0,
  total_bytes     BIGINT NOT NULL DEFAULT 0,
  connections     INTEGER NOT NULL DEFAULT 0,
  requests        INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, bucket_hour)
);

CREATE INDEX usage_user_hour_idx ON traffic_usage(user_id, bucket_hour DESC);

CREATE TABLE traffic_snapshots (
  id              BIGSERIAL PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  remaining_bytes BIGINT NOT NULL,
  used_bytes      BIGINT NOT NULL,
  captured_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX snapshots_user_idx ON traffic_snapshots(user_id, captured_at DESC);

-- ───────────────────────────────────────────────────────────────────────────
-- Geography reference
-- ───────────────────────────────────────────────────────────────────────────

CREATE TABLE countries (
  code            CHAR(2) PRIMARY KEY,
  name            TEXT NOT NULL,
  flag            TEXT NOT NULL DEFAULT '',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE regions (
  id              BIGSERIAL PRIMARY KEY,
  country_code    CHAR(2) NOT NULL REFERENCES countries(code) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  UNIQUE (country_code, name)
);

-- ───────────────────────────────────────────────────────────────────────────
-- Proxy providers, nodes, endpoints, credentials
-- ───────────────────────────────────────────────────────────────────────────

CREATE TABLE proxy_providers (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  slug            TEXT UNIQUE NOT NULL,
  type            TEXT NOT NULL,
  base_url        TEXT NOT NULL,
  credentials_enc JSONB NOT NULL DEFAULT '{}',
  config          JSONB NOT NULL DEFAULT '{}',
  enabled         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE proxy_nodes (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  country_code    CHAR(2) NOT NULL REFERENCES countries(code),
  region          TEXT,
  city            TEXT,
  host            TEXT NOT NULL,
  port            INTEGER NOT NULL CHECK (port BETWEEN 1 AND 65535),
  protocols       TEXT[] NOT NULL DEFAULT '{}',
  type            TEXT NOT NULL CHECK (type IN ('residential','isp','datacenter','mobile')),
  provider_id     TEXT REFERENCES proxy_providers(id) ON DELETE SET NULL,
  metering_mode   TEXT NOT NULL DEFAULT 'managed_gateway'
                  CHECK (metering_mode IN ('managed_gateway','provider_metering','unsupported')),
  upstream_username TEXT,
  upstream_password_enc JSONB, -- AES-GCM blob {v,t,i}
  traffic_limit_bytes BIGINT,
  status          TEXT NOT NULL DEFAULT 'healthy'
                  CHECK (status IN ('healthy','degraded','offline','disabled')),
  latency_ms      INTEGER,
  last_check_at   TIMESTAMPTZ,
  success_rate    NUMERIC(5,4) NOT NULL DEFAULT 1.0,
  failure_count   INTEGER NOT NULL DEFAULT 0,
  tags            TEXT[] NOT NULL DEFAULT '{}',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX nodes_country_idx ON proxy_nodes(country_code);
CREATE INDEX nodes_status_idx ON proxy_nodes(status);
CREATE INDEX nodes_provider_idx ON proxy_nodes(provider_id);
CREATE UNIQUE INDEX nodes_host_port_uniq ON proxy_nodes(host, port);

CREATE TABLE proxy_endpoints (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  node_id         TEXT NOT NULL REFERENCES proxy_nodes(id) ON DELETE RESTRICT,
  country_code    CHAR(2) NOT NULL,
  region          TEXT,
  host            TEXT NOT NULL, -- gateway host (gw.haizhu.net)
  port            INTEGER NOT NULL CHECK (port BETWEEN 1 AND 65535),
  protocol        TEXT NOT NULL CHECK (protocol IN ('HTTP','HTTPS','SOCKS5','SOCKS4')),
  type            TEXT NOT NULL CHECK (type IN ('residential','isp','datacenter','mobile')),
  session_type    TEXT NOT NULL CHECK (session_type IN ('rotating','sticky','static')),
  username        TEXT NOT NULL,
  password_enc    JSONB NOT NULL, -- AES-GCM blob {v,t,i}
  traffic_used_bytes   BIGINT NOT NULL DEFAULT 0,
  traffic_limit_bytes  BIGINT NOT NULL,
  expires_at      TIMESTAMPTZ,
  status          TEXT NOT NULL DEFAULT 'active'
                  CHECK (status IN ('active','expired','suspended','revoked')),
  last_active_at  TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX endpoints_user_idx ON proxy_endpoints(user_id, created_at DESC);
CREATE INDEX endpoints_status_idx ON proxy_endpoints(status);
CREATE UNIQUE INDEX endpoints_username_uniq ON proxy_endpoints(username);

-- ───────────────────────────────────────────────────────────────────────────
-- CDK system
-- ───────────────────────────────────────────────────────────────────────────

CREATE TABLE products (
  id              TEXT PRIMARY KEY,
  slug            TEXT UNIQUE NOT NULL,
  name            TEXT NOT NULL,
  type            TEXT NOT NULL,
  description     TEXT,
  traffic_bytes   BIGINT,
  duration_days   INTEGER,
  protocol_scope  TEXT[] NOT NULL DEFAULT '{}',
  country_scope   TEXT[] NOT NULL DEFAULT '{}',
  max_concurrency INTEGER,
  price_cents     INTEGER NOT NULL DEFAULT 0,
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE cdk_batches (
  id              TEXT PRIMARY KEY,
  product_id      TEXT REFERENCES products(id) ON DELETE SET NULL,
  product         TEXT NOT NULL,
  traffic_bytes   BIGINT,
  country_scope   TEXT[] NOT NULL DEFAULT '{}',
  proxy_type      TEXT,
  protocol_scope  TEXT[] NOT NULL DEFAULT '{}',
  validity_days   INTEGER NOT NULL,
  max_redeem      INTEGER NOT NULL DEFAULT 1,
  count           INTEGER NOT NULL,
  note            TEXT,
  created_by      TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX cdk_batches_created_idx ON cdk_batches(created_at DESC);

CREATE TABLE cdks (
  id              TEXT PRIMARY KEY,
  code            TEXT UNIQUE NOT NULL,
  batch_id        TEXT NOT NULL REFERENCES cdk_batches(id) ON DELETE RESTRICT,
  product         TEXT NOT NULL,
  grant_value     BIGINT NOT NULL,
  grant_label     TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'unused'
                  CHECK (status IN ('unused','redeemed','expired','disabled')),
  country_scope   TEXT[] NOT NULL DEFAULT '{}',
  protocol_scope  TEXT[] NOT NULL DEFAULT '{}',
  proxy_type      TEXT,
  validity_days   INTEGER NOT NULL,
  max_redeem      INTEGER NOT NULL DEFAULT 1,
  redeem_count    INTEGER NOT NULL DEFAULT 0,
  expires_at      TIMESTAMPTZ NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  used_by         TEXT REFERENCES users(id) ON DELETE SET NULL,
  used_at         TIMESTAMPTZ
);

CREATE INDEX cdks_batch_idx ON cdks(batch_id);
CREATE INDEX cdks_status_idx ON cdks(status);
CREATE INDEX cdks_expires_idx ON cdks(expires_at) WHERE status IN ('unused','redeemed');

CREATE TABLE cdk_redemptions (
  id              TEXT PRIMARY KEY,
  cdk_id          TEXT NOT NULL UNIQUE REFERENCES cdks(id) ON DELETE RESTRICT,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  traffic_added   BIGINT NOT NULL DEFAULT 0,
  redeemed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ip              INET,
  user_agent      TEXT
);

CREATE INDEX redemptions_user_idx ON cdk_redemptions(user_id, redeemed_at DESC);

-- ───────────────────────────────────────────────────────────────────────────
-- Referrals
-- ───────────────────────────────────────────────────────────────────────────

CREATE TABLE referrals (
  id              BIGSERIAL PRIMARY KEY,
  referrer_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referee_id      TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  reward_traffic_bytes BIGINT NOT NULL DEFAULT 0,
  reward_credit_cents  INTEGER NOT NULL DEFAULT 0,
  status          TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','qualified','paid','rejected')),
  qualified_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX referrals_referrer_idx ON referrals(referrer_id, created_at DESC);

CREATE TABLE referral_ledger (
  id              BIGSERIAL PRIMARY KEY,
  referrer_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referee_id      TEXT REFERENCES users(id) ON DELETE SET NULL,
  delta_traffic_bytes BIGINT NOT NULL,
  delta_credit_cents   INTEGER NOT NULL DEFAULT 0,
  reason          TEXT NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX referral_ledger_referrer_idx ON referral_ledger(referrer_id, created_at DESC);

-- ───────────────────────────────────────────────────────────────────────────
-- API keys (only sha256 + prefix stored)
-- ───────────────────────────────────────────────────────────────────────────

CREATE TABLE api_keys (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  key_hash        TEXT NOT NULL,         -- sha256(plaintext)
  key_prefix      TEXT NOT NULL,         -- first 8 chars (hpk_abcd...)
  scopes          TEXT[] NOT NULL DEFAULT '{}',
  last_used_at    TIMESTAMPTZ,
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at      TIMESTAMPTZ
);

CREATE INDEX api_keys_user_idx ON api_keys(user_id, created_at DESC);
CREATE UNIQUE INDEX api_keys_hash_uniq ON api_keys(key_hash);

-- ───────────────────────────────────────────────────────────────────────────
-- System settings + announcements + audit log
-- ───────────────────────────────────────────────────────────────────────────

CREATE TABLE system_settings (
  key             TEXT PRIMARY KEY,
  value           JSONB NOT NULL,
  updated_by      TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE announcements (
  id              TEXT PRIMARY KEY,
  title           TEXT NOT NULL,
  body            TEXT NOT NULL,
  severity        TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info','warning','critical')),
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  starts_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_log (
  id              BIGSERIAL PRIMARY KEY,
  actor_id        TEXT REFERENCES users(id) ON DELETE SET NULL,
  actor_email     TEXT,
  action          TEXT NOT NULL,
  target_type     TEXT NOT NULL,
  target_id       TEXT,
  diff            JSONB,
  ip              INET,
  user_agent      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX audit_actor_idx ON audit_log(actor_id, created_at DESC);
CREATE INDEX audit_action_idx ON audit_log(action, created_at DESC);
CREATE INDEX audit_target_idx ON audit_log(target_type, target_id, created_at DESC);

-- ───────────────────────────────────────────────────────────────────────────
-- Telegram support (conversations, messages)
-- ───────────────────────────────────────────────────────────────────────────

CREATE TABLE telegram_config (
  id                       INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  enabled                  BOOLEAN NOT NULL DEFAULT FALSE,
  bot_username             TEXT NOT NULL DEFAULT '',
  bot_token_enc            JSONB, -- AES-GCM blob
  webhook_secret_enc       JSONB, -- AES-GCM blob
  support_chat_id          TEXT,
  support_group_id         TEXT,
  welcome_message          TEXT NOT NULL DEFAULT '',
  offline_message          TEXT NOT NULL DEFAULT '',
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO telegram_config (id, enabled) VALUES (1, FALSE) ON CONFLICT DO NOTHING;

CREATE TABLE conversations (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status          TEXT NOT NULL DEFAULT 'open'
                  CHECK (status IN ('open','closed','waiting_agent')),
  subject         TEXT,
  telegram_thread_id BIGINT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX conversations_user_idx ON conversations(user_id, updated_at DESC);

CREATE TABLE messages (
  id              TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  from_kind       TEXT NOT NULL CHECK (from_kind IN ('user','bot','agent')),
  text            TEXT NOT NULL,
  telegram_message_id BIGINT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX messages_conversation_idx ON messages(conversation_id, created_at ASC);

-- ───────────────────────────────────────────────────────────────────────────
-- updated_at trigger
-- ───────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE t TEXT;
BEGIN
  FOR t IN SELECT unnest(ARRAY[
    'users','sessions','traffic_wallets','proxy_providers','proxy_nodes',
    'proxy_endpoints','telegram_config','conversations'
  ])
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS trg_%I_updated ON %I; CREATE TRIGGER trg_%I_updated BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at();',
      t, t, t, t
    );
  END LOOP;
END $$;
