// api_keys.ts — API key repository (only hash + prefix stored).
import { query } from "../client.js";
import { hashSecret } from "@haizhu/config";

export interface ApiKeyRow {
  id: string;
  user_id: string;
  name: string;
  key_hash: string;
  key_prefix: string;
  scopes: string[];
  last_used_at: string | null;
  active: boolean;
  created_at: string;
  revoked_at: string | null;
}

export async function createApiKey(input: {
  id: string;
  userId: string;
  name: string;
  plaintext: string;
  scopes: string[];
}): Promise<ApiKeyRow> {
  const hash = hashSecret(input.plaintext);
  const prefix = input.plaintext.slice(0, 12);
  const res = await query<any>(
    `INSERT INTO api_keys (id, user_id, name, key_hash, key_prefix, scopes)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [input.id, input.userId, input.name, hash, prefix, input.scopes]
  );
  return res.rows[0];
}

export async function findApiKeyByPlaintext(plaintext: string): Promise<ApiKeyRow | null> {
  const hash = hashSecret(plaintext);
  const res = await query<any>(
    "SELECT * FROM api_keys WHERE key_hash = $1 AND active = TRUE AND revoked_at IS NULL",
    [hash]
  );
  return res.rows[0] || null;
}

export async function listApiKeysByUser(userId: string): Promise<ApiKeyRow[]> {
  const res = await query<any>(
    "SELECT * FROM api_keys WHERE user_id = $1 AND revoked_at IS NULL ORDER BY created_at DESC",
    [userId]
  );
  return res.rows;
}

export async function findApiKeyByIdAndUser(id: string, userId: string): Promise<ApiKeyRow | null> {
  const res = await query<any>(
    "SELECT * FROM api_keys WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL",
    [id, userId]
  );
  return res.rows[0] || null;
}

export async function disableApiKey(id: string, userId: string): Promise<void> {
  await query(
    "UPDATE api_keys SET active = FALSE WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL",
    [id, userId]
  );
}

export async function rotateApiKey(id: string, userId: string, newPlaintext: string): Promise<ApiKeyRow | null> {
  const hash = hashSecret(newPlaintext);
  const prefix = newPlaintext.slice(0, 12);
  const res = await query<any>(
    `UPDATE api_keys
        SET key_hash = $3, key_prefix = $4, active = TRUE, last_used_at = NULL
      WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL
      RETURNING *`,
    [id, userId, hash, prefix]
  );
  return res.rows[0] || null;
}

export async function revokeApiKey(id: string, userId: string): Promise<void> {
  await query(
    "UPDATE api_keys SET revoked_at = NOW(), active = FALSE WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL",
    [id, userId]
  );
}

export async function touchApiKeyLastUsed(id: string): Promise<void> {
  await query("UPDATE api_keys SET last_used_at = NOW() WHERE id = $1", [id]);
}
