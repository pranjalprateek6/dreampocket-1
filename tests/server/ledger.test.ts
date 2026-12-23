import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '../../server/db/client.ts';
import type { Goal, PaymentResult, SaveResult, TransactionPage, Wallet } from '../../shared/types.ts';
import { Client, expectBooksBalance, testDatabase } from './helpers.ts';

let db: Database;
let me: Client;
beforeAll(async () => { db = await testDatabase(); });
afterAll(() => db.close());
beforeEach(async () => {
  me = await new Client(db).signup();
  await me.ok('post', '/membership/upgrade'); // several goals at once
});
afterEach(() => expectBooksBalance(db, me.user.id));

const allocate = (goal: Goal, rupees: number) => me.ok<SaveResult>('post', `/goals/${goal.id}/allocate`, { amountPaise: rupees * 100 });
const buy = (goal: Goal, rupees: number, outcome = 'success', extra = {}) =>
  me.ok<PaymentResult>('post', '/payments', { merchantId: 'gaming-store', amountPaise: rupees * 100, goalId: goal.id, offerId: null, outcome, ...extra });
const saved = async (goal: Goal) => (await me.ok<Goal[]>('get', '/goals')).find((g) => g.id === goal.id)!.savedPaise;

describe('wallet balance', () => {
  it('adds deposits to both the wallet and the unallocated balance', async () => {
    expect(await me.ok<Wallet>('post', '/wallet/deposit', { amountPaise: 1000050 })).toEqual({ balancePaise: 1000050, unallocatedPaise: 1000050 });
  });
  it.each([0, -100, 10.5, 1e15, '100', null])('rejects the amount %j', async (amountPaise) => {
    await me.fails(422, 'INVALID_INPUT', 'post', '/wallet/deposit', { amountPaise });
    expect((await me.overview()).wallet.balancePaise).toBe(0);
  });
  it('replays a repeated request instead of depositing twice', async () => {
    const key = randomUUID();
    const first = await me.send('post', '/wallet/deposit', { amountPaise: 50000 }, key);
    const second = await me.send('post', '/wallet/deposit', { amountPaise: 50000 }, key);
    expect(second.body).toEqual(first.body);
    expect((await me.send('post', '/wallet/deposit', { amountPaise: 60000 }, key)).status).toBe(409);
    expect((await me.overview()).wallet.balancePaise).toBe(50000);
  });
  it('is protected by the database even if application code is wrong', async () => {
    await me.deposit(100);
    const breakIt = (sql: string) => db.asSystem((tx) => tx.query(sql, [me.user.id]));
    await expect(breakIt('UPDATE wallets SET balance_paise = balance_paise + 1 WHERE user_id = $1')).rejects.toThrow(/out of balance/);
    await expect(breakIt('UPDATE wallets SET unallocated_paise = -1 WHERE user_id = $1')).rejects.toThrow(/check constraint/);
  });
});

describe('allocations', () => {
  it('moves money from unallocated into the pocket and leaves the wallet total alone', async () => {
    await me.deposit(1000);
    const ps5 = await me.goal('PS5', 50000);
    expect((await allocate(ps5, 400)).goal.savedPaise).toBe(40000);
    expect((await me.overview()).wallet).toEqual({ balancePaise: 100000, unallocatedPaise: 60000 });
  });
  it('refuses more than is unallocated, and more than the goal needs', async () => {
    await me.deposit(2000);
    const small = await me.goal('Small', 1500);
    await me.fails(422, 'INSUFFICIENT_UNALLOCATED', 'post', `/goals/${(await me.goal('Big', 50000)).id}/allocate`, { amountPaise: 200001 });
    await me.fails(422, 'EXCEEDS_TARGET', 'post', `/goals/${small.id}/allocate`, { amountPaise: 150001 });
    await me.fails(404, 'NOT_FOUND', 'post', `/goals/${randomUUID()}/allocate`, { amountPaise: 100 });
  });
  it('lets only one of two simultaneous requests spend the same money', async () => {
    await me.deposit(100);
    const goal = await me.goal('Race', 5000);
    const results = await Promise.all([1, 2, 3].map(() => me.send('post', `/goals/${goal.id}/allocate`, { amountPaise: 10000 })));
    expect(results.map((r) => r.status).sort()).toEqual([200, 422, 422]);
    expect(await saved(goal)).toBe(10000);
  });
  it('stops savings into a paused goal', async () => {
    await me.deposit(100);
    const goal = await me.goal('Paused', 5000);
    await me.ok('post', `/goals/${goal.id}/status`, { action: 'pause' });
    await me.fails(409, 'GOAL_NOT_ACTIVE', 'post', `/goals/${goal.id}/allocate`, { amountPaise: 100 });
  });
});

describe('reallocations', () => {
  it('moves between pockets and back to unallocated', async () => {
    await me.deposit(1000);
    const [a, b] = [await me.goal('A', 5000), await me.goal('B', 5000)];
    await allocate(a, 1000);
    await me.ok('post', '/goals/move', { fromGoalId: a.id, toGoalId: b.id, amountPaise: 30000 });
    await me.ok('post', '/goals/move', { fromGoalId: a.id, toGoalId: null, amountPaise: 20000 });
    expect([await saved(a), await saved(b)]).toEqual([50000, 30000]);
    expect((await me.overview()).wallet).toEqual({ balancePaise: 100000, unallocatedPaise: 20000 });
    await me.fails(422, 'INSUFFICIENT_POCKET', 'post', '/goals/move', { fromGoalId: a.id, toGoalId: b.id, amountPaise: 50001 });
    await me.fails(422, 'INVALID_INPUT', 'post', '/goals/move', { fromGoalId: a.id, toGoalId: a.id, amountPaise: 100 });
  });
  it('returns the money to unallocated when a goal is archived', async () => {
    await me.deposit(700);
    const goal = await me.goal('Old idea', 5000);
    await allocate(goal, 700);
    await me.ok('post', `/goals/${goal.id}/status`, { action: 'archive' });
    expect((await me.overview()).wallet).toEqual({ balancePaise: 70000, unallocatedPaise: 70000 });
  });
});

describe('payments', () => {
  let ps5: Goal;
  let other: Goal;
  beforeEach(async () => {
    await me.deposit(8000);
    ps5 = await me.goal('PS5', 50000);
    other = await me.goal('Other', 50000);
    await allocate(ps5, 5000);
    await allocate(other, 1000);
  });

  it('deducts a successful payment from the chosen pocket only', async () => {
    const result = await buy(ps5, 2000);
    expect(result.goal.savedPaise).toBe(300000);
    expect(result.transaction).toMatchObject({ status: 'success', amountPaise: 200000, walletDeltaPaise: -200000, cashbackStatus: 'pending' });
    expect(result.transaction.metadata.cashbackPaise).toBe(10000);
    expect(await saved(other)).toBe(100000);
    expect((await me.overview()).wallet).toEqual({ balancePaise: 600000, unallocatedPaise: 200000 });
  });
  it('moves nothing for a failed payment, and records it as failed', async () => {
    const result = await buy(ps5, 2000, 'failed');
    expect(result.transaction).toMatchObject({ status: 'failed', walletDeltaPaise: 0 });
    expect(result.coinsEarned).toBe(0);
    expect(await saved(ps5)).toBe(500000);
    expect(await me.ok<unknown[]>('get', '/cashback')).toEqual([]);
  });
  it('holds a pending payment until it settles, once', async () => {
    const { transaction } = await buy(ps5, 2000, 'pending');
    expect(await saved(ps5)).toBe(500000);
    const settled = await me.ok<PaymentResult>('post', `/payments/${transaction.id}/settle`, { outcome: 'success' });
    expect(settled.transaction.status).toBe('success');
    expect(await saved(ps5)).toBe(300000);
    await me.fails(409, 'PAYMENT_SETTLED', 'post', `/payments/${transaction.id}/settle`, { outcome: 'success' });
  });
  it('fails a pending payment honestly if the money has gone by the time it settles', async () => {
    const { transaction } = await buy(ps5, 4000, 'pending');
    await buy(ps5, 3000);
    const settled = await me.ok<PaymentResult>('post', `/payments/${transaction.id}/settle`, { outcome: 'success' });
    expect(settled.transaction.status).toBe('failed');
    expect(settled.transaction.metadata.failureReason).toMatch(/no longer had enough/);
    expect(await saved(ps5)).toBe(200000);
  });
  it('refuses a payment larger than the pocket, even when the wallet could cover it', async () => {
    await me.fails(422, 'INSUFFICIENT_POCKET', 'post', '/payments', { merchantId: 'zomato', amountPaise: 100001, goalId: other.id, outcome: 'success' });
  });
  it('pays confirmed cashback into the unallocated balance', async () => {
    const { transaction } = await buy(ps5, 2000);
    await db.asSystem((tx) => tx.query(`UPDATE cashback_records SET confirm_after = now() WHERE transaction_id = $1`, [transaction.id]));
    expect((await me.overview()).wallet).toEqual({ balancePaise: 610000, unallocatedPaise: 210000 });
    expect((await me.overview()).wallet.balancePaise).toBe(610000); // not again on the next visit
  });
});

describe('refunds', () => {
  let goal: Goal;
  beforeEach(async () => {
    await me.deposit(2000);
    goal = await me.goal('PS5', 50000);
    await allocate(goal, 2000);
  });

  it('restores the full amount to the original pocket, once', async () => {
    const { transaction } = await buy(goal, 2000);
    const coins = (await me.overview()).coins.balance;
    await me.ok('post', `/payments/${transaction.id}/refund`);
    expect(await saved(goal)).toBe(200000);
    expect((await me.overview()).coins.balance).toBe(coins - 300); // ₹2,000 at 10 per ₹100, Plus rate
    expect(await me.ok('get', '/cashback')).toMatchObject([{ status: 'rejected' }]);
    await me.fails(409, 'ALREADY_REFUNDED', 'post', `/payments/${transaction.id}/refund`);
    const { items } = await me.ok<TransactionPage>('get', '/transactions?filter=refunds');
    expect(items).toMatchObject([{ type: 'refund', amountPaise: 200000, goalId: goal.id }]);
  });
  it('takes back cashback that was already paid, without going negative', async () => {
    const { transaction } = await buy(goal, 2000);
    await db.asSystem((tx) => tx.query('UPDATE cashback_records SET confirm_after = now() WHERE transaction_id = $1', [transaction.id]));
    await me.overview();
    await me.ok('post', `/goals/${goal.id}/allocate`, { amountPaise: 7000 }); // spend most of the ₹100 cashback
    await me.ok('post', `/payments/${transaction.id}/refund`);
    expect((await me.overview()).wallet).toEqual({ balancePaise: 200000, unallocatedPaise: 0 });
    expect(await saved(goal)).toBe(200000);
  });
  it('refuses to refund a failed payment', async () => {
    const { transaction } = await buy(goal, 500, 'failed');
    await me.fails(409, 'NOT_REFUNDABLE', 'post', `/payments/${transaction.id}/refund`);
  });
});

describe('Auto Save', () => {
  it('runs when due, skips with a reason when short of money, and never overdraws', async () => {
    await me.deposit(150);
    const goal = await me.goal('Habit', 5000);
    await me.ok('post', '/autosave', { goalId: goal.id, amountPaise: 10000, frequency: 'daily', source: 'unallocated' });
    const makeDue = () => db.asSystem((tx) => tx.query('UPDATE auto_save_rules SET next_run_at = now() WHERE user_id = $1', [me.user.id]));
    await makeDue();
    expect((await me.overview()).wallet.unallocatedPaise).toBe(5000);
    await makeDue();
    expect((await me.overview()).wallet.unallocatedPaise).toBe(5000);
    const [rule] = await me.ok<{ lastResult: string }[]>('get', '/autosave');
    expect(rule.lastResult).toMatch(/Skipped: you had ₹50/);
  });
  it('can top up the wallet first', async () => {
    const goal = await me.goal('Top-up', 5000);
    const rule = await me.ok<{ id: string }>('post', '/autosave', { goalId: goal.id, amountPaise: 25000, frequency: 'weekly', source: 'topup' });
    expect(await me.ok('post', `/autosave/${rule.id}/run`)).toMatchObject({ saved: true });
    expect((await me.overview()).wallet).toEqual({ balancePaise: 25000, unallocatedPaise: 0 });
  });
});
