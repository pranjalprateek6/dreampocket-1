import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';

export type Row = Record<string, unknown>;

/** A connection inside an open transaction. Every service function takes one. */
export interface Tx {
  query<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  one<T = Row>(sql: string, params?: unknown[]): Promise<T | undefined>;
}

export interface Actor {
  userId: string;
  role: 'user' | 'admin';
}

export interface Database {
  kind: 'pglite' | 'postgres';
  /** Runs a multi-statement script (migrations, seeds). */
  exec(sql: string): Promise<void>;
  /** Runs `fn` in one transaction as the database owner. For sign-in and system jobs only. */
  asSystem<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
  /** Runs `fn` in one transaction as the restricted role, with row-level security for `actor`. */
  asActor<T>(actor: Actor, fn: (tx: Tx) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

const INT8 = 20;
const DATE = 1082;

function wrap(run: (sql: string, params: unknown[]) => Promise<Row[]>): Tx {
  const query = async <T>(sql: string, params: unknown[] = []) => (await run(sql, params)) as T[];
  return { query, one: async <T>(sql: string, params?: unknown[]) => (await query<T>(sql, params))[0] };
}

function withActor(transaction: <T>(fn: (tx: Tx) => Promise<T>) => Promise<T>): Database['asActor'] {
  return (actor, fn) =>
    transaction(async (tx) => {
      await tx.query(`SELECT set_config('app.user_id', $1, true), set_config('app.role', $2, true)`, [actor.userId, actor.role]);
      await tx.query('SET LOCAL ROLE dreampocket_app');
      return fn(tx);
    });
}

/** Embedded PostgreSQL. Pass no directory for a throwaway in-memory database. */
export async function openPglite(dir?: string): Promise<Database> {
  if (dir) fs.mkdirSync(dir, { recursive: true });
  const db = await PGlite.create({
    dataDir: dir,
    parsers: { [INT8]: Number, [DATE]: (v: string) => v },
  });
  const transaction = <T>(fn: (tx: Tx) => Promise<T>) =>
    db.transaction((t) => fn(wrap(async (sql, params) => (await t.query<Row>(sql, params)).rows))) as Promise<T>;
  return {
    kind: 'pglite',
    exec: async (sql) => void (await db.exec(sql)),
    asSystem: transaction,
    asActor: withActor(transaction),
    close: () => db.close(),
  };
}

/** `ssl` always checks the server's certificate. Give `ca` when the host signs its own. */
export async function openPostgres(connectionString: string, ssl: false | { ca?: string }): Promise<Database> {
  pg.types.setTypeParser(INT8, Number); // paise fit safely below 2^53
  pg.types.setTypeParser(DATE, (v) => v);
  if (ssl) {
    // An sslmode in the address would replace the settings below, and with them the certificate.
    const url = new URL(connectionString);
    for (const name of ['sslmode', 'sslrootcert', 'uselibpqcompat']) url.searchParams.delete(name);
    connectionString = url.href;
  }
  // Few connections: hosted free plans allow little, and a new release runs beside the old one for a moment.
  const pool = new pg.Pool({ connectionString, ssl: ssl ? { rejectUnauthorized: true, ca: ssl.ca } : undefined, max: 5 });
  pool.on('error', (error) => console.error('Idle database connection failed:', error.message));

  const transaction = async <T>(fn: (tx: Tx) => Promise<T>): Promise<T> => {
    const client = await pool.connect();
    let broken: Error | undefined;
    try {
      await client.query('BEGIN');
      const result = await fn(wrap(async (sql, params) => (await client.query(sql, params)).rows as Row[]));
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK').catch((e: Error) => (broken = e));
      throw error;
    } finally {
      client.release(broken);
    }
  };
  return {
    kind: 'postgres',
    exec: async (sql) => void (await pool.query(sql)),
    asSystem: transaction,
    asActor: withActor(transaction),
    close: () => pool.end(),
  };
}
