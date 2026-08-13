#!/bin/sh
# docker/entrypoint.api.sh — runs before the API server starts.
# 1. Wait for Postgres to accept TCP connections.
# 2. Run database migrations (forward-only).
# 3. Exec the main process (CMD).
set -e

# Default wait timeout in seconds.
WAIT_TIMEOUT="${DB_WAIT_TIMEOUT:-60}"

# ── Wait for Postgres ──────────────────────────────────────────────────
if [ -n "$DATABASE_URL" ]; then
  # Parse host:port from DATABASE_URL.
  # Examples:
  #   postgresql://user:pass@host:5432/db
  #   postgres://host:5432/db
  PG_HOST=$(echo "$DATABASE_URL" | sed -E 's|^.*@([^:/]+).*|\1|')
  PG_PORT=$(echo "$DATABASE_URL" | sed -E 's|^.*:([0-9]+)/.*|\1|')
  if [ -z "$PG_PORT" ]; then PG_PORT=5432; fi

  echo "[entrypoint] waiting for Postgres at ${PG_HOST}:${PG_PORT} (up to ${WAIT_TIMEOUT}s)"
  elapsed=0
  while ! nc -z "$PG_HOST" "$PG_PORT" 2>/dev/null; do
    if [ "$elapsed" -ge "$WAIT_TIMEOUT" ]; then
      echo "[entrypoint] Postgres not reachable after ${WAIT_TIMEOUT}s — giving up" >&2
      exit 1
    fi
    sleep 1
    elapsed=$((elapsed + 1))
  done
  echo "[entrypoint] Postgres is reachable"

  # ── Run migrations ────────────────────────────────────────────────────
  if [ "${SKIP_MIGRATIONS:-0}" != "1" ]; then
    echo "[entrypoint] running database migrations"
    node --experimental-strip-types packages/database/src/migrate.ts up
    echo "[entrypoint] migrations complete"
  fi
else
  echo "[entrypoint] WARNING: DATABASE_URL not set — skipping migrations"
fi

# ── Exec the main process ──────────────────────────────────────────────
echo "[entrypoint] starting: $@"
exec "$@"
