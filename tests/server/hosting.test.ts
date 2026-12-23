import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app.ts';
import { adminPassword, config } from '../../server/config.ts';
import { openPglite } from '../../server/db/client.ts';
import { migrate } from '../../server/db/migrate.ts';
import { explainConnection, readCertificate } from '../../server/db/open.ts';
import { listen, reuse, testDatabase } from './helpers.ts';

const POOLER = 'postgresql://postgres.abc:pw@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres';

describe('on Supabase', () => {
  it('leaves nothing for the public web API to read or change', async () => {
    const db = await openPglite();
    // A new Supabase project: these roles exist, and may use every table created from now on.
    await db.exec(`CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;`);
    await migrate(db);
    const open = await db.asSystem((tx) =>
      tx.query(`SELECT c.relname, r.rolname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        CROSS JOIN (SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role')) r
        WHERE n.nspname = 'public' AND c.relkind IN ('r', 'v', 'm', 'p')
          AND has_table_privilege(r.rolname, c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE')`),
    );
    expect(open).toEqual([]);
    const unprotected = await db.asSystem((tx) =>
      tx.query(`SELECT relname FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND NOT relrowsecurity`),
    );
    expect(unprotected).toEqual([]);
    await expect(db.asSystem(async (tx) => {
      await tx.query('SET LOCAL ROLE anon');
      return tx.query('SELECT app.load_demo_data(gen_random_uuid())');
    })).rejects.toThrow(/permission denied/);
    await db.close();
  });

  it('explains the usual connection faults', () => {
    const explain = (code: string, url = POOLER, message = '') => explainConnection(Object.assign(new Error(message), { code }), url);
    expect(explain('ENETUNREACH', 'postgresql://postgres:pw@db.abcd1234.supabase.co:5432/postgres')).toMatch(/Session pooler/);
    expect(explain('SELF_SIGNED_CERT_IN_CHAIN')).toMatch(/DATABASE_SSL_CA/);
    expect(explain('XX000', POOLER, 'Tenant or user not found')).toMatch(/postgres\.YOUR_PROJECT_REF/);
    expect(explain('28P01')).toMatch(/password/);
    expect(explain('ECONNREFUSED')).toMatch(/could not be reached/);
    expect(explain('42P01')).toBeNull(); // an ordinary fault keeps its own message
  });

  it('takes the certificate as a file or as text', async () => {
    const pem = '-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----\n';
    const dir = await mkdtemp(path.join(tmpdir(), 'dreampocket-'));
    await writeFile(path.join(dir, 'ca.crt'), pem);
    expect(readCertificate(path.join(dir, 'ca.crt'))).toBe(pem);
    expect(readCertificate(pem)).toBe(pem);
    expect(readCertificate(pem.replaceAll('\n', '\\n'))).toBe(pem);
    expect(readCertificate(pem.replaceAll('\n', ' '))).toBe(pem); // pasted into a one-line box
    await rm(dir, { recursive: true });
  });
});

describe('on a public site', () => {
  afterEach(() => { config.trustProxy = false; });

  it('never uses the administrator password printed in this repository', () => {
    expect(adminPassword(undefined, false)).toBe('DreamAdmin1');
    expect(adminPassword(undefined, true)).toBeNull();
    expect(adminPassword('DreamAdmin1', true)).toBeNull(); // .env.example copied without a change
    expect(adminPassword('my own choice', true)).toBe('my own choice');
  });

  it('counts wrong passwords for each visitor, not for everyone behind the host’s proxy', async () => {
    const db = await testDatabase();
    config.trustProxy = true;
    const server = await listen(createApp(db));
    const attempt = (visitor: string, email = config.demo.email) =>
      request(server).post('/api/auth/login').agent(reuse).set('X-Requested-With', 'dreampocket').set('X-Forwarded-For', `${visitor}, 172.70.1.1, 10.0.0.1`)
        .send({ email, password: 'wrong' }).then((r) => r.status);
    for (let i = 0; i < 10; i++) expect(await attempt('203.0.113.5')).toBe(401);
    expect(await attempt('203.0.113.5')).toBe(429);
    expect(await attempt('203.0.113.6')).toBe(401);

    // Someone who changes address every time still gets only thirty tries at one account.
    for (let i = 11; i < 30; i++) expect(await attempt(`198.51.100.${i}`)).toBe(401);
    expect(await attempt('198.51.100.99', ` ${config.demo.email.toUpperCase()} `)).toBe(429);
    expect(await attempt('198.51.100.99', 'someone.else@example.test')).toBe(401);
    server.close();
    await db.close();
  });
});
