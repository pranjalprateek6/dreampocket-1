import { randomBytes } from 'node:crypto';
import { MILESTONES } from '../../shared/constants.ts';
import { istDay, streakLength } from '../../shared/dates.ts';
import { PAISE_PER_RUPEE, percentOf } from '../../shared/money.ts';
import type { CoinEntry, Coins, Goal, Reward, RewardsView, SaveResult, Voucher } from '../../shared/types.ts';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.ts';
import { getSetting, notify, type Ctx } from './context.ts';
import { lockWallet, recordTransaction } from './ledger.ts';
import { currentPlan, memberCoins } from './membership.ts';

type CoinKind = 'milestone' | 'challenge' | 'streak' | 'goal' | 'promotion' | 'purchase' | 'redemption' | 'reversal';

export async function coinBalance({ tx, userId }: Ctx): Promise<number> {
  const row = await tx.one<{ balance: number }>(
    'SELECT balance_after AS balance FROM dreamcoins_ledger WHERE user_id = $1 ORDER BY id DESC LIMIT 1',
    [userId],
  );
  return row?.balance ?? 0;
}

export async function coinSummary(ctx: Ctx): Promise<Coins> {
  const row = await ctx.tx.one<{ earned: number; redeemed: number }>(
    `SELECT COALESCE(SUM(delta) FILTER (WHERE kind <> 'redemption'), 0)::int AS earned,
            COALESCE(-SUM(delta) FILTER (WHERE kind = 'redemption'), 0)::int AS redeemed
     FROM dreamcoins_ledger WHERE user_id = $1`,
    [ctx.userId],
  );
  return { balance: await coinBalance(ctx), ...row! };
}

/**
 * Adds or removes DreamCoins. The caller must hold the wallet lock.
 * (kind, ref) is unique per customer, so one event pays out once; returns false on a repeat.
 */
export async function changeCoins(ctx: Ctx, delta: number, kind: CoinKind, ref: string, description: string): Promise<boolean> {
  if (delta === 0) return false;
  const balance = (await coinBalance(ctx)) + delta;
  if (balance < 0) throw badRequest('NOT_ENOUGH_COINS', 'You do not have enough DreamCoins for this.');
  const row = await ctx.tx.one(
    `INSERT INTO dreamcoins_ledger (user_id, delta, balance_after, kind, ref, description) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (user_id, kind, ref) DO NOTHING RETURNING id`,
    [ctx.userId, delta, balance, kind, ref, description],
  );
  return row !== undefined;
}

const VOUCHER_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 characters, no 0/O or 1/I
const voucherCode = () => `DEMO-${[...randomBytes(10)].map((b) => VOUCHER_ALPHABET[b % 32]).join('')}`;

export async function issueVoucher(
  { tx, userId }: Ctx,
  rewardId: string,
  source: Voucher['source'],
  transactionId: string | null,
  coinsSpent = 0,
): Promise<{ id: string; title: string } | null> {
  const taken = await tx.one<{ ok: boolean }>('SELECT app.take_reward_stock($1) AS ok', [rewardId]);
  if (!taken!.ok) return null;
  const row = await tx.one<{ id: string; title: string }>(
    `WITH r AS (SELECT id, title, valid_days FROM rewards WHERE id = $2),
          v AS (INSERT INTO reward_redemptions (user_id, reward_id, source, transaction_id, coins_spent, code, expires_at)
                SELECT $1, r.id, $3, $4, $5, $6, now() + make_interval(days => r.valid_days) FROM r RETURNING id)
     SELECT v.id, r.title FROM v, r`,
    [userId, rewardId, source, transactionId, coinsSpent, voucherCode()],
  );
  return row!;
}

/** Pays each newly reached milestone. UNIQUE (goal_id, percent) guarantees a milestone pays once, ever. */
export async function awardMilestones(ctx: Ctx, goal: Goal): Promise<SaveResult['milestones']> {
  const { tx, userId } = ctx;
  const smallest = (await getSetting(tx, 'min_rewarded_target_rupees')) * PAISE_PER_RUPEE;
  if (goal.targetPaise < smallest) return [];
  const percent = percentOf(goal.savedPaise, goal.targetPaise);
  const awarded: SaveResult['milestones'] = [];
  for (const milestone of MILESTONES.filter((m) => m <= percent)) {
    const rule = await tx.one<{ coins: number; rewardId: string | null }>(
      'SELECT coins, reward_id AS "rewardId" FROM reward_milestones WHERE percent = $1 AND active',
      [milestone],
    );
    if (!rule) continue;
    const coins = await memberCoins(ctx, rule.coins);
    const claim = await tx.one<{ id: string }>(
      'INSERT INTO milestone_claims (user_id, goal_id, percent, coins) VALUES ($1, $2, $3, $4) ON CONFLICT (goal_id, percent) DO NOTHING RETURNING id',
      [userId, goal.id, milestone, coins],
    );
    if (!claim) continue;
    await changeCoins(ctx, coins, 'milestone', `${goal.id}:${milestone}`, `${goal.name} reached ${milestone}%`);
    const voucher = rule.rewardId ? await issueVoucher(ctx, rule.rewardId, 'milestone', null) : null;
    if (voucher) await tx.query('UPDATE milestone_claims SET redemption_id = $2 WHERE id = $1', [claim.id, voucher.id]);
    await notify(
      ctx,
      'savings',
      `${goal.name} reached ${milestone}%`,
      voucher ? `You earned ${coins} DreamCoins and a voucher: ${voucher.title}.` : `You earned ${coins} DreamCoins for this milestone.`,
      `/pockets/${goal.id}`,
    );
    awarded.push({ percent: milestone, coins, voucherTitle: voucher?.title ?? null });
  }
  return awarded;
}

/** Net amount moved into pockets per India calendar day. Spending does not undo a day's saving. */
export function savingDays({ tx, userId }: Ctx): Promise<{ day: string; netPaise: number }[]> {
  return tx.query(
    `SELECT to_char(created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS day, SUM(delta_paise)::bigint AS "netPaise"
     FROM savings_allocations WHERE user_id = $1 AND kind IN ('allocation', 'reallocation') GROUP BY 1`,
    [userId],
  );
}

export async function currentStreak(ctx: Ctx): Promise<{ days: number; savedToday: boolean }> {
  const days = (await savingDays(ctx)).filter((d) => d.netPaise > 0).map((d) => d.day);
  const today = istDay();
  return { days: streakLength(days, today), savedToday: days.includes(today) };
}

/** Pays the streak bonus on day 7, 14, 21 and so on, at most once per day. */
export async function awardStreak(ctx: Ctx): Promise<number> {
  const streak = await currentStreak(ctx);
  const every = await getSetting(ctx.tx, 'streak_every_days');
  if (!streak.savedToday || every === 0 || streak.days % every !== 0) return 0;
  const coins = await memberCoins(ctx, await getSetting(ctx.tx, 'streak_bonus_coins'));
  if (!(await changeCoins(ctx, coins, 'streak', istDay(), `${streak.days}-day saving streak`))) return 0;
  await notify(ctx, 'rewards', `${streak.days}-day saving streak`, `You earned ${coins} DreamCoins.`, '/rewards');
  return coins;
}

const REWARD_COLUMNS = `r.id, r.title, r.brand, r.category, r.description, r.coin_cost AS "coinCost", r.stock, r.valid_days AS "validDays",
  r.plus_only AS "plusOnly", r.active`;

export async function rewardsView(ctx: Ctx): Promise<RewardsView> {
  const { tx, userId } = ctx;
  return {
    coins: await coinSummary(ctx),
    rewards: await tx.query<Reward>(`SELECT ${REWARD_COLUMNS} FROM rewards r WHERE active ORDER BY coin_cost`),
    vouchers: await tx.query<Voucher>(
      `SELECT v.id, r.title, r.brand, r.category, r.description, v.source, v.coins_spent AS "coinsSpent", v.code, v.status,
              v.issued_at AS "issuedAt", v.expires_at AS "expiresAt", v.used_at AS "usedAt"
       FROM reward_redemptions v JOIN rewards r ON r.id = v.reward_id WHERE v.user_id = $1 ORDER BY v.issued_at DESC`,
      [userId],
    ),
    milestones: await tx.query(
      `SELECT m.percent, m.coins, r.title AS "rewardTitle" FROM reward_milestones m LEFT JOIN rewards r ON r.id = m.reward_id
       WHERE m.active ORDER BY m.percent`,
    ),
  };
}

export const coinHistory = ({ tx, userId }: Ctx) =>
  tx.query<CoinEntry>(
    `SELECT id, delta, balance_after AS "balanceAfter", kind, description, created_at AS "createdAt"
     FROM dreamcoins_ledger WHERE user_id = $1 ORDER BY id DESC LIMIT 200`,
    [userId],
  );

export async function redeemReward(ctx: Ctx, rewardId: string): Promise<{ voucherId: string; title: string; balance: number }> {
  await lockWallet(ctx);
  const reward = await ctx.tx.one<Reward>(`SELECT ${REWARD_COLUMNS} FROM rewards r WHERE id = $1 AND active`, [rewardId]);
  if (!reward) throw notFound('That voucher');
  if (reward.plusOnly && (await currentPlan(ctx)).id !== 'plus') throw forbidden('PLUS_ONLY', 'This voucher is for Plus members.');
  const balance = await coinBalance(ctx);
  if (balance < reward.coinCost) {
    throw badRequest('NOT_ENOUGH_COINS', `You need ${reward.coinCost - balance} more DreamCoins for this voucher.`);
  }
  const transactionId = await recordTransaction(ctx, {
    type: 'redemption',
    description: `Redeemed ${reward.title}`,
    amountPaise: 0,
    coins: -reward.coinCost,
  });
  const voucher = await issueVoucher(ctx, reward.id, 'coins', transactionId, reward.coinCost);
  if (!voucher) throw conflict('OUT_OF_STOCK', 'This voucher has run out.');
  await changeCoins(ctx, -reward.coinCost, 'redemption', voucher.id, `Redeemed ${reward.title}`);
  await notify(ctx, 'rewards', 'Voucher ready', `${reward.title} from ${reward.brand} is in your vouchers.`, '/rewards');
  return { voucherId: voucher.id, title: reward.title, balance: balance - reward.coinCost };
}

export async function markVoucherUsed({ tx, userId }: Ctx, voucherId: string): Promise<{ id: string }> {
  const row = await tx.one<{ id: string }>(
    `UPDATE reward_redemptions SET status = 'used', used_at = now()
     WHERE id = $1 AND user_id = $2 AND status = 'active' AND expires_at > now() RETURNING id`,
    [voucherId, userId],
  );
  if (!row) throw conflict('VOUCHER_UNAVAILABLE', 'This voucher has already been used or has expired.');
  return row;
}
