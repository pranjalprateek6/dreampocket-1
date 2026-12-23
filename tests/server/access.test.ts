import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app.ts';
import { config } from '../../server/config.ts';
import type { Database } from '../../server/db/client.ts';
import type { ChallengeView, Goal, MembershipView, Overview, Plan, RewardsView, TransactionPage } from '../../shared/types.ts';
import { listen, reuse, Client, expectBooksBalance, goalBody, testDatabase } from './helpers.ts';

let db: Database;
beforeAll(async () => { db = await testDatabase(); });
afterAll(() => db.close());
const customer = () => new Client(db).signup();
const administrator = () => new Client(db).login(config.admin.email, config.admin.password!);

describe('Free and Plus', () => {
  it('limits Free to one active goal, and Plus to none', async () => {
    const me = await customer();
    const first = await me.goal('First', 5000);
    await me.fails(403, 'PLAN_LIMIT', 'post', '/goals', goalBody('Second', 5000));
    await me.ok('post', `/goals/${first.id}/status`, { action: 'pause' });
    await me.goal('Second', 5000);
    await me.fails(403, 'PLAN_LIMIT', 'post', `/goals/${first.id}/status`, { action: 'resume' });
    await me.ok('post', '/membership/upgrade');
    await me.ok('post', `/goals/${first.id}/status`, { action: 'resume' });
    await me.goal('Third', 5000);
  });
  it('cannot be beaten by creating two goals at the same moment', async () => {
    const me = await customer();
    const results = await Promise.all(['A', 'B'].map((n) => me.send('post', '/goals', goalBody(n, 5000))));
    expect(results.map((r) => r.status).sort()).toEqual([200, 403]);
  });
  it('keeps every goal usable after Plus ends, but adds no new ones', async () => {
    const me = await customer();
    await me.ok('post', '/membership/upgrade');
    await me.deposit(500);
    const goals = [await me.goal('A', 5000), await me.goal('B', 5000), await me.goal('C', 5000)];
    expect((await me.ok<MembershipView>('post', '/membership/cancel')).plan.id).toBe('plus'); // paid period still running
    expect((await me.ok<MembershipView>('post', '/membership/end')).plan.id).toBe('free');
    expect((await me.ok<Goal[]>('get', '/goals')).map((g) => g.status)).toEqual(['active', 'active', 'active']);
    for (const g of goals) await me.ok('post', `/goals/${g.id}/allocate`, { amountPaise: 1000 });
    await me.fails(403, 'PLAN_LIMIT', 'post', '/goals', goalBody('D', 5000));
  });
});

describe('administrator permissions', () => {
  it('hides every admin address from customers and visitors', async () => {
    const me = await customer();
    for (const path of ['/overview', '/users', '/goals', '/transactions', '/cashback', '/subscriptions', '/config']) {
      await me.fails(404, 'NOT_FOUND', 'get', `/admin${path}`);
    }
    await me.fails(404, 'NOT_FOUND', 'put', '/admin/plans/plus', { pricePaise: 0, maxActiveGoals: null });
    await new Client(db).fails(404, 'NOT_FOUND', 'get', '/admin/users');
  });
  it('shows visitors the current plan prices without an account', async () => {
    const [visitor, admin] = [new Client(db), await administrator()];
    const price = async () => (await visitor.ok<Plan[]>('get', '/plans')).map((p) => [p.id, p.pricePaise]);
    expect(await price()).toEqual([['free', 0], ['plus', 19900]]);
    await admin.ok('put', '/admin/plans/plus', { pricePaise: 14900, maxActiveGoals: null });
    expect(await price()).toEqual([['free', 0], ['plus', 14900]]);
  });
  it('lets an administrator change prices, rates and rewards, and logs it', async () => {
    const [admin, me] = [await administrator(), await customer()];
    await admin.ok('put', '/admin/plans/plus', { pricePaise: 24900, maxActiveGoals: null });
    await admin.ok('put', '/admin/milestones/10', { coins: 80, rewardId: null, active: true });
    expect((await me.ok<MembershipView>('get', '/membership')).plans.find((p) => p.id === 'plus')!.pricePaise).toBe(24900);
    await me.deposit(1000);
    const goal = await me.goal('G', 10000);
    const saved = await me.ok<{ milestones: { coins: number }[] }>('post', `/goals/${goal.id}/allocate`, { amountPaise: 100000 });
    expect(saved.milestones[0].coins).toBe(80);
    await admin.fails(422, 'FREE_PLAN_PRICE', 'put', '/admin/plans/free', { pricePaise: 100, maxActiveGoals: 1 });
    const { audit } = await admin.ok<{ audit: { entity: string }[] }>('get', '/admin/overview');
    expect(audit.slice(0, 2).map((a) => a.entity)).toEqual(['milestone', 'plan']);
  });
  it('lets an administrator create offers that customers then see', async () => {
    const [admin, me] = [await administrator(), await customer()];
    const offer = {
      merchantId: 'amazon', title: 'Test offer', description: '', terms: '', category: 'shopping', kind: 'cashback_flat', rateBps: 0, flatPaise: 5000,
      maxBenefitPaise: 0, minSpendPaise: 10000, rewardId: null, usesPerUser: 1, plusOnly: false, active: true,
    };
    await admin.fails(422, 'INVALID_INPUT', 'post', '/admin/offers', { ...offer, flatPaise: 0 });
    const { id } = await admin.ok<{ id: string }>('post', '/admin/offers', offer);
    await me.ok('get', `/offers/${id}`);
    await admin.ok('put', `/admin/offers/${id}`, { ...offer, active: false });
    await me.fails(404, 'NOT_FOUND', 'get', `/offers/${id}`);
  });
  it('refuses a challenge nobody could finish in time', async () => {
    const admin = await administrator();
    const challenge = { title: 'Ten good days', description: '', kind: 'streak', amountPaise: 0, target: 10, durationDays: 5, rewardCoins: 100, plusOnly: false, active: true };
    expect(await admin.fails(422, 'INVALID_INPUT', 'post', '/admin/challenges', challenge)).toContain('Allow at least 10 days.');
    expect(await admin.fails(422, 'INVALID_INPUT', 'post', '/admin/challenges', { ...challenge, kind: 'weekly_amount', durationDays: 90 })).toContain('Enter an amount above ₹0.');
    await admin.ok('post', '/admin/challenges', { ...challenge, durationDays: 10 });
  });
  it('restores the demo account for an administrator and records it', async () => {
    const [admin, demo] = [await administrator(), await new Client(db).demo()];
    await demo.deposit(777);
    await admin.ok('post', '/admin/demo/reset');
    expect((await new Client(db).demo().then((c) => c.overview())).wallet.balancePaise).toBe(1000000);
    const { audit } = await admin.ok<{ audit: { action: string; entity: string }[] }>('get', '/admin/overview');
    expect(audit[0]).toMatchObject({ action: 'reset', entity: 'demo account' });
  });
});

describe('data isolation', () => {
  it('answers “not found” for another customer’s records', async () => {
    const [a, b] = [await customer(), await customer()];
    await a.deposit(100);
    const goal = await a.goal('Private', 5000);
    const { items } = await a.ok<TransactionPage>('get', '/transactions');
    await b.fails(404, 'NOT_FOUND', 'get', `/goals/${goal.id}`);
    await b.fails(404, 'NOT_FOUND', 'get', `/transactions/${items[0].id}`);
    await b.fails(404, 'NOT_FOUND', 'post', '/goals/move', { fromGoalId: goal.id, toGoalId: null, amountPaise: 100 });
  });
  it('is enforced by PostgreSQL when a query has no user filter at all', async () => {
    const [a, b] = [await customer(), await customer()];
    await a.deposit(100);
    const asB = { userId: b.user.id, role: 'user' } as const;
    expect(await db.asActor(asB, (tx) => tx.query('SELECT user_id FROM wallets'))).toEqual([{ user_id: b.user.id }]);
    expect(await db.asActor(asB, (tx) => tx.query('UPDATE wallets SET updated_at = now() WHERE user_id = $1 RETURNING user_id', [a.user.id]))).toEqual([]);
    await expect(db.asActor(asB, (tx) => tx.query(`INSERT INTO notifications (user_id, kind, title, body) VALUES ($1, 'account', 'x', 'x')`, [a.user.id]))).rejects.toThrow(/row-level security/);
    await expect(db.asActor(asB, (tx) => tx.query('SELECT password_hash FROM users'))).rejects.toThrow(/permission denied/);
    await expect(db.asActor(asB, (tx) => tx.query('SELECT * FROM sessions'))).rejects.toThrow(/permission denied/);
    expect(await db.asActor(asB, (tx) => tx.query('UPDATE plans SET price_paise = 0 RETURNING id'))).toEqual([]);
    await expect(db.asActor(asB, (tx) => tx.query('DELETE FROM dreamcoins_ledger'))).rejects.toThrow(/permission denied/);
  });
});

describe('authentication', () => {
  it('signs up, logs out, logs in, and needs no identity documents', async () => {
    const me = new Client(db);
    const user = await me.ok<Record<string, unknown>>('post', '/auth/signup', { fullName: ' Asha ', email: 'Asha@Example.test', password: 'Passw0rdOk' });
    expect(user).toMatchObject({ email: 'asha@example.test', fullName: 'Asha', role: 'user' });
    expect(user).not.toHaveProperty('password_hash');
    await me.ok('post', '/auth/logout');
    await me.fails(401, 'SIGNED_OUT', 'get', '/overview');
    await me.fails(401, 'BAD_CREDENTIALS', 'post', '/auth/login', { email: 'asha@example.test', password: 'Wrong1234' });
    await me.fails(401, 'BAD_CREDENTIALS', 'post', '/auth/login', { email: 'nobody@example.test', password: 'Wrong1234' });
    await me.login('ASHA@example.test', 'Passw0rdOk');
    await new Client(db).fails(409, 'EMAIL_TAKEN', 'post', '/auth/signup', { fullName: 'B', email: 'asha@example.test', password: 'Passw0rdOk' });
  });
  it.each([['short1A'], ['alllowercase1'], ['ALLUPPERCASE1'], ['NoNumbersHere']])('rejects the weak password %s', async (password) => {
    await new Client(db).fails(422, 'INVALID_INPUT', 'post', '/auth/signup', { fullName: 'A', email: 'weak@example.test', password });
  });
  it('cannot sign up as an administrator', async () => {
    const user = await new Client(db).ok<{ role: string }>('post', '/auth/signup', { fullName: 'Eve', email: 'eve@example.test', password: 'Passw0rdOk', role: 'admin', isDemo: true });
    expect(user.role).toBe('user');
  });
  it('sets an HttpOnly, SameSite cookie and stores only a hash of it', async () => {
    const res = await new Client(db).send('post', '/auth/demo').set('X-Requested-With', 'dreampocket');
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    const token = /dp_session=([^;]+)/.exec(cookie)![1];
    expect(await db.asSystem((tx) => tx.query('SELECT 1 FROM sessions WHERE token_hash = $1', [token]))).toEqual([]);
  });
  it('signs other devices out when the password changes', async () => {
    const phone = await customer();
    const laptop = await new Client(db).login(phone.user.email, 'Passw0rdOk');
    await phone.fails(422, 'WRONG_PASSWORD', 'post', '/auth/password', { current: 'Nope12345', next: 'NewPassw0rd' });
    await phone.ok('post', '/auth/password', { current: 'Passw0rdOk', next: 'NewPassw0rd' });
    await phone.overview();
    await laptop.fails(401, 'SIGNED_OUT', 'get', '/overview');
  });
  it('blocks cross-site writes and slows down password guessing', async () => {
    const app = await listen(createApp(db));
    expect((await request(app).post('/api/auth/demo').agent(reuse)).body.error.code).toBe('CROSS_SITE');
    const guess = () => request(app).post('/api/auth/login').agent(reuse).set('X-Requested-With', 'dreampocket').send({ email: 'asha@example.test', password: 'Guess1234' });
    const codes = [];
    for (let i = 0; i < 11; i += 1) codes.push((await guess()).status);
    expect(codes.filter((c) => c === 401)).toHaveLength(10);
    expect(codes.at(-1)).toBe(429);
  });
});

describe('demo account', () => {
  const summary = (o: Overview) => ({
    wallet: o.wallet, coins: o.coins.balance, plan: o.plan.id, goals: o.goals.map((g) => [g.name, g.savedPaise, g.targetPaise]),
  });
  const original = {
    wallet: { balancePaise: 1000000, unallocatedPaise: 50000 }, coins: 750, plan: 'free',
    goals: [['PS5', 500000, 5000000], ['Goa Trip', 300000, 1200000], ['Nike Shoes', 150000, 1500000]],
  };

  it('matches the brief, and its history adds up to its balances', async () => {
    const me = await new Client(db).demo();
    const overview = await me.overview();
    expect(summary(overview)).toEqual(original);
    expect(overview.streak).toMatchObject({ days: 4, savedToday: false });
    expect(overview.weekly?.enrolment).toMatchObject({ status: 'active', progress: 2 });
    await expectBooksBalance(db, me.user.id);
  });
  it('restores the sample data after changes', async () => {
    const me = await new Client(db).demo();
    const { goals } = await me.overview();
    await me.deposit(999);
    await me.ok('post', `/goals/${goals[0].id}/status`, { action: 'archive' });
    await me.ok('post', '/rewards/dining-100/redeem');
    await me.ok('post', '/challenges/daily-50/join');
    await me.ok('patch', '/profile', { fullName: 'Changed' });
    expect(summary(await me.overview())).not.toEqual(original);
    await me.ok('post', '/demo/reset');
    expect(summary(await me.overview())).toEqual(original);
    expect((await me.ok<RewardsView>('get', '/rewards')).vouchers).toHaveLength(1);
    expect((await me.ok<ChallengeView[]>('get', '/challenges')).find((c) => c.id === 'daily-50')!.enrolment).toBeNull();
    expect((await me.ok<{ fullName: string }>('get', '/auth/me')).fullName).toBe('Aarav Sharma');
    await expectBooksBalance(db, me.user.id);
  });
  it('is the only account that can be reset', async () => {
    await (await customer()).fails(403, 'NOT_DEMO', 'post', '/demo/reset');
  });
});

describe('persistence', () => {
  it('keeps accounts, sessions and balances across a restart', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'dreampocket-'));
    try {
      let disk = await testDatabase(dir);
      const before = await new Client(disk).signup();
      await before.deposit(4321);
      const goal = await before.goal('Lasting', 5000);
      await before.ok('post', `/goals/${goal.id}/allocate`, { amountPaise: 12345 });
      await disk.close();

      disk = await testDatabase(dir); // migrations and seed run again and change nothing
      const after = await new Client(disk).login(before.user.email, 'Passw0rdOk');
      const overview = await after.overview();
      expect(overview.wallet).toEqual({ balancePaise: 432100, unallocatedPaise: 432100 - 12345 });
      expect(overview.goals).toMatchObject([{ id: goal.id, savedPaise: 12345 }]);
      await disk.close();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
