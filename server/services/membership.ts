import type { MembershipView, Plan, Subscription } from '../../shared/types.ts';
import { conflict } from '../lib/errors.ts';
import { getSetting, notify, type Ctx } from './context.ts';
import { lockWallet } from './ledger.ts';

const PLAN_COLUMNS = 'id, name, price_paise AS "pricePaise", max_active_goals AS "maxActiveGoals"';
export const SUBSCRIPTION_COLUMNS = `s.id, s.plan_id AS "planId", s.status, s.price_paise AS "pricePaise", s.started_at AS "startedAt",
  s.current_period_end AS "currentPeriodEnd", s.cancelled_at AS "cancelledAt"`;

export const listPlans = (tx: Ctx['tx']) => tx.query<Plan>(`SELECT ${PLAN_COLUMNS} FROM plans ORDER BY price_paise`);

/** Plus while a live subscription has time left, otherwise Free. */
export async function currentPlan({ tx, userId }: Ctx): Promise<Plan> {
  const plan = await tx.one<Plan>(
    `SELECT ${PLAN_COLUMNS} FROM plans WHERE id = CASE WHEN EXISTS (
       SELECT 1 FROM subscriptions WHERE user_id = $1 AND plan_id = 'plus' AND status IN ('active', 'cancelled') AND current_period_end > now()
     ) THEN 'plus' ELSE 'free' END`,
    [userId],
  );
  return plan!;
}

/** DreamCoins after the member rate. */
export async function memberCoins(ctx: Ctx, base: number): Promise<number> {
  if ((await currentPlan(ctx)).id !== 'plus') return base;
  return Math.floor((base * (await getSetting(ctx.tx, 'plus_multiplier_percent'))) / 100);
}

export async function membershipView(ctx: Ctx): Promise<MembershipView> {
  const { tx, userId } = ctx;
  const history = await tx.query<Subscription>(`SELECT ${SUBSCRIPTION_COLUMNS} FROM subscriptions s WHERE user_id = $1 ORDER BY started_at DESC`, [userId]);
  const goals = await tx.one<{ n: number }>(`SELECT count(*)::int AS n FROM savings_goals WHERE user_id = $1 AND status = 'active'`, [userId]);
  return {
    plan: await currentPlan(ctx),
    plans: await listPlans(tx),
    current: history.find((s) => s.status !== 'expired') ?? null,
    history,
    activeGoals: goals!.n,
    coinMultiplierPercent: await getSetting(tx, 'plus_multiplier_percent'),
  };
}

/** Starts Plus, or resumes it if it was cancelled but still has time left. Nothing is charged. */
export async function upgrade(ctx: Ctx): Promise<MembershipView> {
  const { tx, userId } = ctx;
  await lockWallet(ctx);
  await expireIfDue(ctx);
  const live = await tx.one<Subscription>(
    `SELECT ${SUBSCRIPTION_COLUMNS} FROM subscriptions s WHERE user_id = $1 AND status IN ('active', 'cancelled')`,
    [userId],
  );
  if (live?.status === 'active') throw conflict('ALREADY_PLUS', 'You already have DreamPocket Plus.');
  if (live) {
    await tx.query(`UPDATE subscriptions SET status = 'active', cancelled_at = NULL WHERE id = $1`, [live.id]);
    await notify(ctx, 'account', 'Plus will renew', 'Your cancellation was undone. No real payment is ever taken.', '/profile/membership');
  } else {
    await tx.query(
      `INSERT INTO subscriptions (user_id, plan_id, status, price_paise, current_period_end)
       SELECT $1, 'plus', 'active', price_paise, now() + interval '1 month' FROM plans WHERE id = 'plus'`,
      [userId],
    );
    await notify(ctx, 'account', 'Welcome to DreamPocket Plus', 'You can now keep as many active goals as you like.', '/profile/membership');
  }
  return membershipView(ctx);
}

/** Stops renewal. Plus stays until the period ends. */
export async function cancel(ctx: Ctx): Promise<MembershipView> {
  await lockWallet(ctx);
  const row = await ctx.tx.one(
    `UPDATE subscriptions SET status = 'cancelled', cancelled_at = now() WHERE user_id = $1 AND status = 'active' RETURNING id`,
    [ctx.userId],
  );
  if (!row) throw conflict('NOT_PLUS', 'There is no active Plus membership to cancel.');
  return membershipView(ctx);
}

/** Demo control: ends Plus now, to show that existing goals are kept. */
export async function endNow(ctx: Ctx): Promise<MembershipView> {
  await lockWallet(ctx);
  const row = await ctx.tx.one(
    `UPDATE subscriptions SET status = 'expired', current_period_end = now(), cancelled_at = COALESCE(cancelled_at, now())
     WHERE user_id = $1 AND status IN ('active', 'cancelled') RETURNING id`,
    [ctx.userId],
  );
  if (!row) throw conflict('NOT_PLUS', 'There is no Plus membership to end.');
  await notify(ctx, 'account', 'Your Plus membership ended', 'Every pocket is still yours. You can keep saving into each one.', '/profile/membership');
  return membershipView(ctx);
}

/** Renews active memberships at the current price and closes cancelled ones once their period is over. */
export async function expireIfDue(ctx: Ctx): Promise<void> {
  const { tx, userId } = ctx;
  const ended = await tx.one(
    `UPDATE subscriptions SET status = 'expired' WHERE user_id = $1 AND status = 'cancelled' AND current_period_end <= now() RETURNING id`,
    [userId],
  );
  if (ended) {
    await notify(ctx, 'account', 'Your Plus membership ended', 'Every pocket is still yours. You can keep saving into each one.', '/profile/membership');
  }
  await tx.query(
    `UPDATE subscriptions s SET price_paise = p.price_paise,
       current_period_end = s.current_period_end + make_interval(months => 1 + (EXTRACT(YEAR FROM age(now(), s.current_period_end)) * 12 + EXTRACT(MONTH FROM age(now(), s.current_period_end)))::int)
     FROM plans p WHERE p.id = s.plan_id AND s.user_id = $1 AND s.status = 'active' AND s.current_period_end <= now()`,
    [userId],
  );
}
