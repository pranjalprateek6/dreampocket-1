import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '../../server/db/client.ts';
import type { ChallengeView, CoinEntry, Goal, Offer, PaymentResult, RewardsView, SaveResult } from '../../shared/types.ts';
import { Client, expectBooksBalance, testDatabase } from './helpers.ts';

let db: Database;
let me: Client;
beforeAll(async () => { db = await testDatabase(); });
afterAll(() => db.close());
beforeEach(async () => {
  me = await new Client(db).signup();
  await me.deposit(20000);
});
afterEach(() => expectBooksBalance(db, me.user.id));

const allocate = (goal: Goal, rupees: number) => me.ok<SaveResult>('post', `/goals/${goal.id}/allocate`, { amountPaise: rupees * 100 });
const giveCoins = (coins: number) =>
  db.asSystem((tx) => tx.query(
    `INSERT INTO dreamcoins_ledger (user_id, delta, balance_after, kind, ref, description)
     SELECT $1, $2::int, balance_after + $2::int, 'promotion', gen_random_uuid()::text, 'Test' FROM dreamcoins_ledger WHERE user_id = $1 ORDER BY id DESC LIMIT 1`,
    [me.user.id, coins]));

describe('milestone rewards', () => {
  it('pays every milestone passed in one save, with its voucher', async () => {
    const goal = await me.goal('Trip', 10000);
    const result = await allocate(goal, 5000);
    expect(result.milestones).toEqual([
      { percent: 10, coins: 50, voucherTitle: null },
      { percent: 25, coins: 100, voucherTitle: null },
      { percent: 50, coins: 200, voucherTitle: '₹100 off dinner' },
    ]);
    expect((await me.overview()).coins.balance).toBe(100 + 350);
  });
  it('never pays the same milestone twice, even after moving money out and back', async () => {
    const goal = await me.goal('Loop', 10000);
    await allocate(goal, 1000);
    await me.ok('post', '/goals/move', { fromGoalId: goal.id, toGoalId: null, amountPaise: 100000 });
    expect((await allocate(goal, 1000)).milestones).toEqual([]);
    expect((await me.overview()).coins.balance).toBe(150);
  });
  it('gives nothing for goals below the smallest rewarded target', async () => {
    expect((await allocate(await me.goal('Tiny', 100), 100)).milestones).toEqual([]);
  });
});

describe('DreamCoins', () => {
  it('starts with the welcome bonus and earns on eligible purchases', async () => {
    const goal = await me.goal('Food', 900); // below the rewarded size, so only the purchase pays
    await allocate(goal, 900);
    const paid = await me.ok<PaymentResult>('post', '/payments', { merchantId: 'zomato', amountPaise: 85000, goalId: goal.id, outcome: 'success' });
    expect(paid.coinsEarned).toBe(85);
    const history = await me.ok<CoinEntry[]>('get', '/coins');
    expect(history.map((h) => [h.kind, h.delta, h.balanceAfter])).toEqual([['purchase', 85, 185], ['promotion', 100, 100]]);
  });
  it('pays Plus members the higher rate', async () => {
    await me.ok('post', '/membership/upgrade');
    expect((await allocate(await me.goal('Plus', 10000), 1000)).milestones[0].coins).toBe(75);
  });
  it('pays the completion bonus once and only for a full goal', async () => {
    const goal = await me.goal('Full', 2000);
    await allocate(goal, 1900);
    await me.fails(409, 'GOAL_NOT_FULL', 'post', `/goals/${goal.id}/status`, { action: 'complete' });
    await allocate(goal, 100);
    const before = (await me.overview()).coins.balance;
    await me.ok('post', `/goals/${goal.id}/status`, { action: 'complete' });
    expect((await me.overview()).coins.balance).toBe(before + 150);
    await me.fails(409, 'INVALID_STATUS', 'post', `/goals/${goal.id}/status`, { action: 'complete' });
  });
});

describe('voucher redemption', () => {
  it('spends coins, issues one voucher and records it in history', async () => {
    await giveCoins(200);
    await me.ok('post', '/rewards/dining-100/redeem');
    const view = await me.ok<RewardsView>('get', '/rewards');
    expect(view.coins).toEqual({ balance: 100, earned: 300, redeemed: 200 });
    expect(view.vouchers).toMatchObject([{ title: '₹100 off dinner', status: 'active', coinsSpent: 200 }]);
    expect(view.vouchers[0].code).toMatch(/^DEMO-/);
    await me.ok('post', `/vouchers/${view.vouchers[0].id}/use`);
    await me.fails(409, 'VOUCHER_UNAVAILABLE', 'post', `/vouchers/${view.vouchers[0].id}/use`);
  });
  it('refuses when coins are short, stock is gone, or the voucher is for Plus', async () => {
    expect(await me.fails(422, 'NOT_ENOUGH_COINS', 'post', '/rewards/dining-100/redeem')).toBe('You need 100 more DreamCoins for this voucher.');
    await giveCoins(5000);
    await me.fails(403, 'PLUS_ONLY', 'post', '/rewards/lounge-pass/redeem');
    await db.asSystem((tx) => tx.query(`UPDATE rewards SET stock = 0 WHERE id = 'travel-500'`));
    await me.fails(409, 'OUT_OF_STOCK', 'post', '/rewards/travel-500/redeem');
    expect((await me.overview()).coins.balance).toBe(5100); // the refused redemption rolled back
  });
});

describe('offers', () => {
  it('must be activated first, applies once per activation, and can give a voucher', async () => {
    const goal = await me.goal('Games', 20000);
    await allocate(goal, 9000);
    const pay = { merchantId: 'gaming-store', offerId: 'gaming-voucher', amountPaise: 200000, goalId: goal.id, outcome: 'success' };
    await me.fails(409, 'OFFER_NOT_ACTIVE', 'post', '/payments', pay);
    expect((await me.ok<Offer>('post', '/offers/gaming-voucher/activate')).activated).toBe(true);
    const paid = await me.ok<PaymentResult>('post', '/payments', pay);
    expect(paid.voucherTitle).toBe('₹250 game credit');
    await me.fails(409, 'OFFER_NOT_ACTIVE', 'post', '/payments', pay);
    await me.ok('post', `/payments/${paid.transaction.id}/refund`);
    const { vouchers } = await me.ok<RewardsView>('get', '/rewards');
    expect(vouchers.find((v) => v.source === 'offer')!.status).toBe('void');
  });
  it('returns the activation when a pending payment fails', async () => {
    const goal = await me.goal('Food', 20000);
    await allocate(goal, 1000);
    await me.ok('post', '/offers/zomato-100/activate');
    const { transaction } = await me.ok<PaymentResult>('post', '/payments', { merchantId: 'zomato', offerId: 'zomato-100', amountPaise: 50000, goalId: goal.id, outcome: 'pending' });
    expect((await me.ok<Offer>('get', '/offers/zomato-100')).activated).toBe(false);
    await me.ok('post', `/payments/${transaction.id}/settle`, { outcome: 'failed' });
    expect((await me.ok<Offer>('get', '/offers/zomato-100')).activated).toBe(true);
  });
});

describe('challenges and streaks', () => {
  const backdate = (days: number) =>
    db.asSystem((tx) => tx.query(`UPDATE savings_allocations SET created_at = created_at - make_interval(days => $2) WHERE user_id = $1`, [me.user.id, days]));

  it('completes a challenge once and pays its reward', async () => {
    await me.ok('post', '/challenges/first-5000/join');
    await me.fails(409, 'ALREADY_JOINED', 'post', '/challenges/first-5000/join');
    const goal = await me.goal('Save', 20000);
    expect((await allocate(goal, 4999)).challenges).toEqual([]);
    expect((await allocate(goal, 1)).challenges).toEqual([{ title: 'Save your first ₹5,000', coins: 300 }]);
    expect((await allocate(goal, 1)).challenges).toEqual([]);
    const list = await me.ok<ChallengeView[]>('get', '/challenges');
    expect(list.find((c) => c.id === 'first-5000')!.enrolment!.status).toBe('completed');
  });
  it('pays the streak bonus on the seventh day in a row', async () => {
    const goal = await me.goal('Daily', 20000);
    for (let day = 0; day < 6; day += 1) {
      expect((await allocate(goal, 10)).streakBonus).toBe(0);
      await backdate(1);
    }
    expect((await allocate(goal, 10)).streakBonus).toBe(100);
    expect((await allocate(goal, 10)).streakBonus).toBe(0);
    expect((await me.overview()).streak).toMatchObject({ days: 7, savedToday: true });
  });
  it('keeps Plus challenges for Plus members', async () => {
    await me.fails(403, 'PLUS_ONLY', 'post', '/challenges/weekly-2000/join');
  });
});
