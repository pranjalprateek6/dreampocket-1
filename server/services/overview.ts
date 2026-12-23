import type { Database } from '../db/client.ts';
import type { Notification, Overview } from '../../shared/types.ts';
import { runDueAutoSaves } from './autosave.ts';
import { evaluateChallenges, listChallenges } from './challenges.ts';
import { getSetting, type Ctx } from './context.ts';
import { listOffers, resolveCashback } from './deals.ts';
import { listGoals } from './goals.ts';
import { listTransactions } from './history.ts';
import { lockWallet } from './ledger.ts';
import { currentPlan, expireIfDue } from './membership.ts';
import { coinSummary, currentStreak } from './rewards.ts';

/** Work that time alone triggers: Auto Save, cashback, membership periods, voucher and challenge deadlines. */
export async function runDueWork(ctx: Ctx): Promise<void> {
  const { tx, userId } = ctx;
  const due = await tx.one<{ due: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM auto_save_rules WHERE user_id = $1 AND active AND next_run_at <= now())
         OR EXISTS (SELECT 1 FROM cashback_records WHERE user_id = $1 AND status = 'pending' AND confirm_after <= now())
         OR EXISTS (SELECT 1 FROM subscriptions WHERE user_id = $1 AND status <> 'expired' AND current_period_end <= now())
         OR EXISTS (SELECT 1 FROM reward_redemptions WHERE user_id = $1 AND status = 'active' AND expires_at <= now())
         OR EXISTS (SELECT 1 FROM user_challenges WHERE user_id = $1 AND status = 'active' AND deadline <= now()) AS due`,
    [userId],
  );
  if (!due!.due) return;
  await lockWallet(ctx);
  await expireIfDue(ctx);
  await tx.query(`UPDATE reward_redemptions SET status = 'expired' WHERE user_id = $1 AND status = 'active' AND expires_at <= now()`, [userId]);
  const cashback = await tx.query<{ id: string }>(`SELECT id FROM cashback_records WHERE user_id = $1 AND status = 'pending' AND confirm_after <= now()`, [userId]);
  for (const { id } of cashback) await resolveCashback(ctx, id, 'confirmed');
  await runDueAutoSaves(ctx);
  await evaluateChallenges(ctx);
}

/** Sweeps every customer with due work. Each runs in a separate transaction, so one failure affects nobody else. */
export async function runScheduler(db: Database): Promise<void> {
  const users = await db.asSystem((tx) =>
    tx.query<{ userId: string }>(
      `SELECT user_id AS "userId" FROM auto_save_rules WHERE active AND next_run_at <= now()
       UNION SELECT user_id FROM cashback_records WHERE status = 'pending' AND confirm_after <= now()
       UNION SELECT user_id FROM subscriptions WHERE status <> 'expired' AND current_period_end <= now()`,
    ),
  );
  await db.asSystem((tx) => tx.query('DELETE FROM sessions WHERE expires_at <= now()'));
  await db.asSystem((tx) => tx.query(`DELETE FROM idempotency_keys WHERE created_at < now() - interval '2 days'`));
  for (const { userId } of users) {
    await db
      .asActor({ userId, role: 'user' }, (tx) => runDueWork({ tx, userId }))
      .catch((error) => console.error(`Scheduled work failed for ${userId}:`, error));
  }
}

export async function overview(ctx: Ctx): Promise<Overview> {
  const { tx, userId } = ctx;
  const wallet = await lockWallet(ctx);
  const coins = await coinSummary(ctx);
  const challenges = await listChallenges(ctx);
  const weekly = challenges.filter((c) => c.kind === 'weekly_amount');
  const counts = await tx.one<{ vouchers: number; affordable: number; unread: number; rules: number; nextRunAt: string | null; pendingCashback: number }>(
    `SELECT (SELECT count(*)::int FROM reward_redemptions WHERE user_id = $1 AND status = 'active') AS vouchers,
            (SELECT count(*)::int FROM rewards WHERE active AND NOT plus_only AND coin_cost <= $2 AND (stock IS NULL OR stock > 0)) AS affordable,
            (SELECT count(*)::int FROM notifications WHERE user_id = $1 AND read_at IS NULL) AS unread,
            (SELECT count(*)::int FROM auto_save_rules WHERE user_id = $1 AND active) AS rules,
            (SELECT min(next_run_at) FROM auto_save_rules WHERE user_id = $1 AND active) AS "nextRunAt",
            (SELECT count(*)::int FROM cashback_records WHERE user_id = $1 AND status = 'pending') AS "pendingCashback"`,
    [userId, coins.balance],
  );
  const plan = await currentPlan(ctx);
  const offers = (await listOffers(ctx)).filter((o) => o.timesUsed < o.usesPerUser && (!o.plusOnly || plan.id === 'plus'));
  return {
    wallet,
    goals: await listGoals(ctx),
    coins,
    plan,
    streak: {
      ...(await currentStreak(ctx)),
      bonusEvery: await getSetting(tx, 'streak_every_days'),
      bonusCoins: await getSetting(tx, 'streak_bonus_coins'),
    },
    activeVouchers: counts!.vouchers,
    affordableRewards: counts!.affordable,
    weekly: weekly.find((c) => c.enrolment?.status === 'active') ?? weekly.find((c) => !c.plusOnly && c.enrolment?.status !== 'completed') ?? null,
    offers: offers.slice(0, 4),
    recent: (await listTransactions(ctx, { filter: 'all', q: '', page: 1 })).items.slice(0, 6),
    unread: counts!.unread,
    autoSave: { activeRules: counts!.rules, nextRunAt: counts!.nextRunAt },
    pendingCashback: counts!.pendingCashback,
  };
}

export const listNotifications = ({ tx, userId }: Ctx) =>
  tx.query<Notification>(
    `SELECT id, kind, title, body, link, read_at AS "readAt", created_at AS "createdAt" FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 60`,
    [userId],
  );

export async function markNotificationsRead({ tx, userId }: Ctx, id: string | null): Promise<{ ok: true }> {
  await tx.query('UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL AND ($2::uuid IS NULL OR id = $2)', [userId, id]);
  return { ok: true };
}
