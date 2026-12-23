import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { Agent, type Server } from 'node:http';
import type { Express } from 'express';
import pg from 'pg';
import request from 'supertest';
import { expect } from 'vitest';
import type { CurrentUser, Goal, Overview } from '../../shared/types.ts';
import { createApp } from '../../server/app.ts';
import { openPglite, openPostgres, type Database } from '../../server/db/client.ts';
import { migrate } from '../../server/db/migrate.ts';
import { seed } from '../../server/db/seed.ts';

/** Serves an app until the test process ends. */
export async function listen(app: Express): Promise<Server> {
  const server = app.listen(0).unref();
  server.keepAliveTimeout = 0;
  await once(server, 'listening');
  return server;
}

/**
 * Opening many TCP connections quickly crashes Node 24.15 on Windows (fixed in 24.16), so the
 * tests keep one server per database and reuse their connections, as browsers do.
 */
export const reuse = new Agent({ keepAlive: true });
const servers = new WeakMap<Database, Server>();

/** Creates an empty database on the server at TEST_DATABASE_URL, whose user must be allowed to. */
async function openFresh(server: string): Promise<Database> {
  const url = new URL(server);
  const client = new pg.Client({ connectionString: server });
  await client.connect();
  const name = `dreampocket_test_${randomUUID().slice(0, 8)}`;
  // Roles belong to the whole server, so test files that start together take turns to migrate.
  await client.query('SELECT pg_advisory_lock(20261223)');
  await client.query(`CREATE DATABASE ${name}`);
  url.pathname = name;
  const db = openPostgres(url.href, false);
  await migrate(await db);
  await client.end();
  return db;
}

/**
 * A real PostgreSQL with every migration applied: nothing in these tests is mocked. It runs in
 * memory, or on your own server when TEST_DATABASE_URL is set.
 */
export async function testDatabase(dir?: string): Promise<Database> {
  const server = process.env.TEST_DATABASE_URL;
  const db = server && !dir ? await openFresh(server) : await openPglite(dir);
  await migrate(db);
  await seed(db, { samples: false });
  servers.set(db, await listen(createApp(db, { rateLimit: false })));
  return db;
}

type Body = Record<string, unknown>;

export class Client {
  user!: CurrentUser;
  private agent;
  constructor(readonly db: Database) {
    this.agent = request.agent(servers.get(db)!);
  }
  send(method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string, body?: Body, key: string = randomUUID()) {
    const req = this.agent[method](`/api${path}`).agent(reuse).set('X-Requested-With', 'dreampocket').set('Idempotency-Key', key);
    return body ? req.send(body) : req;
  }
  async ok<T>(method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string, body?: Body): Promise<T> {
    const res = await this.send(method, path, body);
    expect(res.status, `${method} ${path}: ${JSON.stringify(res.body)}`).toBe(200);
    return res.body as T;
  }
  async fails(status: number, code: string, method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string, body?: Body) {
    const res = await this.send(method, path, body);
    expect({ status: res.status, code: res.body.error?.code }).toEqual({ status, code });
    return res.body.error.message as string;
  }
  async signup(name = 'Test Person') {
    this.user = await this.ok('post', '/auth/signup', { fullName: name, email: `${randomUUID()}@example.test`, password: 'Passw0rdOk' });
    return this;
  }
  async login(email: string, password: string) {
    this.user = await this.ok('post', '/auth/login', { email, password });
    return this;
  }
  async demo() {
    this.user = await this.ok('post', '/auth/demo');
    return this;
  }
  overview = () => this.ok<Overview>('get', '/overview');
  deposit = (rupees: number) => this.ok('post', '/wallet/deposit', { amountPaise: rupees * 100 });
  goal = (name: string, targetRupees: number) => this.ok<Goal>('post', '/goals', goalBody(name, targetRupees));
}

export const goalBody = (name: string, targetRupees: number) => ({
  name, description: '', category: 'other', icon: 'target', tone: 'lilac', targetPaise: targetRupees * 100, targetDate: null,
});

/** Re-derives every balance from the ledgers and checks that the stored ones agree. */
export async function expectBooksBalance(db: Database, userId: string) {
  const row = await db.asSystem((tx) =>
    tx.one<Record<string, number>>(
      `SELECT w.balance_paise AS balance, w.unallocated_paise AS unallocated,
         (SELECT COALESCE(SUM(saved_paise), 0)::bigint FROM savings_goals WHERE user_id = $1) AS pockets,
         (SELECT COALESCE(SUM(wallet_delta_paise), 0)::bigint FROM transactions WHERE user_id = $1) AS ledger,
         (SELECT count(*)::int FROM savings_goals g WHERE user_id = $1
            AND saved_paise <> (SELECT COALESCE(SUM(delta_paise), 0) FROM savings_allocations a WHERE a.goal_id = g.id)) AS mismatched,
         (SELECT COALESCE(SUM(delta), 0)::int FROM dreamcoins_ledger WHERE user_id = $1) AS coins,
         COALESCE((SELECT balance_after FROM dreamcoins_ledger WHERE user_id = $1 ORDER BY id DESC LIMIT 1), 0) AS "coinBalance"
       FROM wallets w WHERE user_id = $1`,
      [userId],
    ),
  );
  expect(row!.balance).toBe(row!.pockets + row!.unallocated);
  expect(row!.balance).toBe(row!.ledger);
  expect(row!.mismatched).toBe(0);
  expect(row!.coins).toBe(row!.coinBalance);
  expect(Math.min(row!.balance, row!.unallocated, row!.coins)).toBeGreaterThanOrEqual(0);
}
