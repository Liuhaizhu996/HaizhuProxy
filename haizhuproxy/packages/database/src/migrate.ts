// @haizhu/database/migrate — minimal forward-only migration runner.
// Usage: node src/migrate.ts <up|down|status>
import { readdir, readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createPool, type Pool } from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = join(__dirname, "..", "migrations");

async function ensureMigrationsTable(client: Pool): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

async function listMigrations(): Promise<{ filename: string; path: string }[]> {
  const files = await readdir(MIGRATIONS_DIR);
  return files
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((filename) => ({ filename, path: join(MIGRATIONS_DIR, filename) }));
}

async function getApplied(pool: Pool): Promise<Set<string>> {
  const res = await pool.query("SELECT filename FROM schema_migrations ORDER BY filename");
  return new Set(res.rows.map((r) => r.filename));
}

async function up(pool: Pool): Promise<void> {
  await ensureMigrationsTable(pool);
  const applied = await getApplied(pool);
  const all = await listMigrations();
  let count = 0;
  for (const m of all) {
    if (applied.has(m.filename)) continue;
    const sql = await readFile(m.path, "utf8");
    console.log(`→ applying ${m.filename}`);
    await pool.query("BEGIN");
    try {
      await pool.query(sql);
      await pool.query("INSERT INTO schema_migrations(filename) VALUES ($1)", [m.filename]);
      await pool.query("COMMIT");
      count++;
    } catch (err) {
      await pool.query("ROLLBACK");
      throw err;
    }
  }
  console.log(`✓ applied ${count} migration(s)`);
}

async function status(pool: Pool): Promise<void> {
  await ensureMigrationsTable(pool);
  const applied = await getApplied(pool);
  const all = await listMigrations();
  for (const m of all) {
    const isApplied = applied.has(m.filename);
    console.log(`${isApplied ? "[x]" : "[ ]"} ${m.filename}`);
  }
}

async function main(): Promise<void> {
  const cmd = process.argv[2] || "up";
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: databaseUrl, max: 1 });
  try {
    if (cmd === "up") {
      await up(pool);
    } else if (cmd === "status") {
      await status(pool);
    } else if (cmd === "down") {
      console.error("Down migrations are not supported (forward-only policy).");
      process.exit(2);
    } else {
      console.error(`Unknown command: ${cmd}`);
      process.exit(2);
    }
  } catch (err) {
    console.error("Migration failed:", err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

void main();
