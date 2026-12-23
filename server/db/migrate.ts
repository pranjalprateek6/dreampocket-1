import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Database } from './client.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../supabase');

/** Applies each file in supabase/migrations once, in name order, each in its own transaction. */
export async function migrate(db: Database): Promise<string[]> {
  await db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());
    ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY;`);
  const done = new Set(
    (await db.asSystem((tx) => tx.query<{ name: string }>('SELECT name FROM schema_migrations'))).map((r) => r.name),
  );
  const files = (await fs.readdir(path.join(root, 'migrations'))).filter((f) => f.endsWith('.sql')).sort();
  const applied: string[] = [];
  for (const file of files.filter((f) => !done.has(f))) {
    const sql = await fs.readFile(path.join(root, 'migrations', file), 'utf8');
    await db.exec(`BEGIN;\n${sql}\nINSERT INTO schema_migrations (name) VALUES ('${file}');\nCOMMIT;`).catch(async (error) => {
      await db.exec('ROLLBACK').catch(() => undefined);
      throw new Error(`Migration ${file} failed: ${(error as Error).message}`, { cause: error });
    });
    applied.push(file);
  }
  return applied;
}

export async function seedCatalogue(db: Database): Promise<void> {
  await db.exec(await fs.readFile(path.join(root, 'seed.sql'), 'utf8'));
}
