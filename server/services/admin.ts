import type { z } from 'zod';
import type { adminSchemas, ChallengeInput, MerchantInput, OfferInput, RewardInput } from '../../shared/schemas.ts';
import type {
  AdminCashback, AdminGoal, AdminOverview, AdminSubscription, AdminTransaction, AdminUser, AppSetting, Challenge, Merchant, MilestoneConfig, Offer, Plan, Reward,
} from '../../shared/types.ts';
import { AppError, notFound } from '../lib/errors.ts';
import type { Tx } from '../db/client.ts';
import type { Ctx } from './context.ts';
import { CASHBACK_COLUMNS, MERCHANT_COLUMNS, resolveCashback } from './deals.ts';
import { changeGoalStatus, type GoalAction } from './goals.ts';
import { TRANSACTION_JOINS, TRANSACTION_SELECT } from './history.ts';
import { GOAL_COLUMNS, lockWallet } from './ledger.ts';
import { endNow, SUBSCRIPTION_COLUMNS, upgrade } from './membership.ts';
import { changeCoins } from './rewards.ts';

/**
 * Administrator operations. The router admits administrators only, and row-level
 * security refuses these writes for everyone else, so both layers must agree.
 */
type Input<K extends keyof typeof adminSchemas> = z.infer<(typeof adminSchemas)[K]>;

export async function audit({ tx, userId }: Ctx, action: string, entity: string, entityId: string | null, details: unknown = {}): Promise<void> {
  await tx.query('INSERT INTO admin_audit_log (admin_id, action, entity, entity_id, details) VALUES ($1, $2, $3, $4, $5)', [
    userId, action, entity, entityId, JSON.stringify(details),
  ]);
}

export async function adminOverview({ tx }: Ctx): Promise<AdminOverview> {
  const totals = await tx.one<Omit<AdminOverview, 'daily' | 'categories' | 'audit'>>(
    `SELECT (SELECT count(*)::int FROM users WHERE role = 'user') AS users,
       (SELECT count(*)::int FROM subscriptions WHERE status IN ('active', 'cancelled') AND current_period_end > now()) AS "plusMembers",
       (SELECT COALESCE(SUM(balance_paise), 0)::bigint FROM wallets) AS "walletPaise",
       (SELECT COALESCE(SUM(saved_paise), 0)::bigint FROM savings_goals) AS "savedPaise",
       (SELECT count(*)::int FROM savings_goals WHERE status = 'active') AS "activeGoals",
       (SELECT COALESCE(SUM(amount_paise), 0)::bigint FROM cashback_records WHERE status = 'pending') AS "pendingCashbackPaise",
       (SELECT COALESCE(SUM(delta), 0)::int FROM dreamcoins_ledger) AS "coinsOutstanding"`,
  );
  return {
    ...totals!,
    daily: await tx.query(
      `SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
              COALESCE(SUM(t.amount_paise) FILTER (WHERE t.type = 'allocation'), 0)::bigint AS "savedPaise",
              COALESCE(SUM(t.amount_paise) FILTER (WHERE t.type = 'payment' AND t.status = 'success'), 0)::bigint AS "spentPaise"
       FROM generate_series((now() AT TIME ZONE 'Asia/Kolkata')::date - 29, (now() AT TIME ZONE 'Asia/Kolkata')::date, interval '1 day') AS d(day)
       LEFT JOIN transactions t ON (t.created_at AT TIME ZONE 'Asia/Kolkata')::date = d.day::date
       GROUP BY d.day ORDER BY d.day`,
    ),
    categories: await tx.query(
      `SELECT category, SUM(saved_paise)::bigint AS "savedPaise", count(*)::int AS goals FROM savings_goals WHERE status <> 'archived' GROUP BY category ORDER BY 2 DESC`,
    ),
    audit: await tx.query(
      `SELECT a.id, a.action, a.entity, a.entity_id AS "entityId", p.full_name AS "adminName", a.created_at AS "createdAt"
       FROM admin_audit_log a LEFT JOIN profiles p ON p.user_id = a.admin_id ORDER BY a.id DESC LIMIT 12`,
    ),
  };
}

export const adminUsers = ({ tx }: Ctx) =>
  tx.query<AdminUser>(
    `SELECT u.id, u.email, u.role, u.is_demo AS "isDemo", u.created_at AS "createdAt", u.last_login_at AS "lastLoginAt", p.full_name AS "fullName",
       w.balance_paise AS "balancePaise",
       CASE WHEN EXISTS (SELECT 1 FROM subscriptions s WHERE s.user_id = u.id AND s.status <> 'expired' AND s.current_period_end > now()) THEN 'plus' ELSE 'free' END AS "planId",
       (SELECT count(*)::int FROM savings_goals g WHERE g.user_id = u.id AND g.status <> 'archived') AS goals,
       COALESCE((SELECT balance_after FROM dreamcoins_ledger l WHERE l.user_id = u.id ORDER BY l.id DESC LIMIT 1), 0) AS coins
     FROM users u JOIN profiles p ON p.user_id = u.id JOIN wallets w ON w.user_id = u.id ORDER BY u.created_at DESC LIMIT 500`,
  );

export const adminGoals = ({ tx }: Ctx) =>
  tx.query<AdminGoal>(
    `SELECT g.*, p.full_name AS "userName" FROM (SELECT user_id AS "userId", ${GOAL_COLUMNS} FROM savings_goals) g
     JOIN profiles p ON p.user_id = g."userId" ORDER BY g."createdAt" DESC LIMIT 500`,
  );

export async function adminGoalAction(ctx: Ctx, goalId: string, action: GoalAction) {
  const owner = await ctx.tx.one<{ id: string }>('SELECT user_id AS id FROM savings_goals WHERE id = $1', [goalId]);
  if (!owner) throw notFound('That goal');
  const result = await changeGoalStatus({ tx: ctx.tx, userId: owner.id }, goalId, action);
  await audit(ctx, action, 'goal', goalId, { name: result.goal.name });
  return result.goal;
}

export const adminTransactions = ({ tx }: Ctx) =>
  tx.query<AdminTransaction>(
    `SELECT ${TRANSACTION_SELECT}, p.full_name AS "userName", u.email AS "userEmail" FROM transactions t ${TRANSACTION_JOINS}
     JOIN users u ON u.id = t.user_id JOIN profiles p ON p.user_id = t.user_id ORDER BY t.created_at DESC, t.id LIMIT 300`,
  );

export const adminCashback = ({ tx }: Ctx) =>
  tx.query<AdminCashback>(
    `SELECT ${CASHBACK_COLUMNS}, p.full_name AS "userName" FROM cashback_records c JOIN profiles p ON p.user_id = c.user_id
     ORDER BY (c.status = 'pending') DESC, c.created_at DESC LIMIT 300`,
  );

export async function adminResolveCashback(ctx: Ctx, id: string, decision: 'confirmed' | 'rejected') {
  const owner = await ctx.tx.one<{ id: string }>('SELECT user_id AS id FROM cashback_records WHERE id = $1', [id]);
  if (!owner) throw notFound('That cashback');
  const record = await resolveCashback({ tx: ctx.tx, userId: owner.id }, id, decision, decision === 'rejected' ? 'Rejected by an administrator.' : undefined);
  await audit(ctx, decision, 'cashback', id, { amountPaise: record.amountPaise });
  return record;
}

export async function adminAdjustCoins(ctx: Ctx, userId: string, input: Input<'coins'>) {
  const target: Ctx = { tx: ctx.tx, userId };
  await lockWallet(target);
  await changeCoins(target, input.delta, 'promotion', `admin:${Date.now()}`, input.reason);
  await audit(ctx, 'adjusted coins', 'user', userId, input);
  return { ok: true };
}

// ---------------------------------------------------------------- configuration
export async function adminConfig({ tx }: Ctx) {
  return {
    plans: await tx.query<Plan>('SELECT id, name, price_paise AS "pricePaise", max_active_goals AS "maxActiveGoals" FROM plans ORDER BY price_paise'),
    settings: await tx.query<AppSetting>('SELECT key, value, label, description FROM app_settings ORDER BY sort'),
    milestones: await tx.query<MilestoneConfig>('SELECT percent, coins, reward_id AS "rewardId", active FROM reward_milestones ORDER BY percent'),
    rewards: await tx.query<Reward>(
      `SELECT id, title, brand, category, description, coin_cost AS "coinCost", stock, valid_days AS "validDays", plus_only AS "plusOnly", active FROM rewards ORDER BY active DESC, coin_cost`,
    ),
    merchants: await tx.query<Merchant>(`SELECT ${MERCHANT_COLUMNS} FROM merchants ORDER BY sort, name`),
    offers: await tx.query<Offer>(
      `SELECT o.id, o.merchant_id AS "merchantId", m.name AS "merchantName", o.title, o.description, o.terms, o.category, o.kind, o.rate_bps AS "rateBps",
         o.flat_paise AS "flatPaise", o.max_benefit_paise AS "maxBenefitPaise", o.min_spend_paise AS "minSpendPaise", o.reward_id AS "rewardId",
         r.title AS "rewardTitle", o.uses_per_user AS "usesPerUser", o.plus_only AS "plusOnly", o.active, o.ends_at AS "endsAt", false AS activated,
         (SELECT count(*)::int FROM offer_activations a WHERE a.offer_id = o.id AND a.status = 'used') AS "timesUsed"
       FROM merchant_offers o JOIN merchants m ON m.id = o.merchant_id LEFT JOIN rewards r ON r.id = o.reward_id ORDER BY o.active DESC, m.sort, o.title`,
    ),
    challenges: await tx.query<Challenge>(
      `SELECT id, title, description, kind, amount_paise AS "amountPaise", target, duration_days AS "durationDays", reward_coins AS "rewardCoins",
         plus_only AS "plusOnly", active FROM saving_challenges ORDER BY active DESC, sort, title`,
    ),
  };
}

type Value = string | number | boolean | null;

/** Inserts a row, or updates it when an id is given. Table and column names come only from the constants below. */
async function save(tx: Tx, table: string, columns: Record<string, Value>, id: string | null, what: string): Promise<{ id: string }> {
  const names = Object.keys(columns);
  const values = Object.values(columns);
  const row = id
    ? await tx.one<{ id: string }>(`UPDATE ${table} SET ${names.map((n, i) => `${n} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING id`, [id, ...values])
    : await tx.one<{ id: string }>(`INSERT INTO ${table} (${names.join(', ')}) VALUES (${names.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`, values);
  if (!row) throw notFound(what);
  return row;
}

async function saveAndAudit(ctx: Ctx, table: string, what: string, columns: Record<string, Value>, id: string | null) {
  const row = await save(ctx.tx, table, columns, id, `That ${what}`);
  await audit(ctx, id ? 'updated' : 'created', what, row.id, columns);
  return row;
}

export const saveOffer = (ctx: Ctx, v: OfferInput, id: string | null) =>
  saveAndAudit(ctx, 'merchant_offers', 'offer', {
    merchant_id: v.merchantId, title: v.title, description: v.description, terms: v.terms, category: v.category, kind: v.kind, rate_bps: v.rateBps,
    flat_paise: v.flatPaise, max_benefit_paise: v.maxBenefitPaise, min_spend_paise: v.minSpendPaise, reward_id: v.rewardId, uses_per_user: v.usesPerUser,
    plus_only: v.plusOnly, active: v.active,
  }, id);

export const saveReward = (ctx: Ctx, v: RewardInput, id: string | null) =>
  saveAndAudit(ctx, 'rewards', 'voucher', {
    title: v.title, brand: v.brand, category: v.category, description: v.description, coin_cost: v.coinCost, stock: v.stock, valid_days: v.validDays,
    plus_only: v.plusOnly, active: v.active,
  }, id);

export const saveChallenge = (ctx: Ctx, v: ChallengeInput, id: string | null) =>
  saveAndAudit(ctx, 'saving_challenges', 'challenge', {
    title: v.title, description: v.description, kind: v.kind, amount_paise: v.amountPaise, target: v.target, duration_days: v.durationDays,
    reward_coins: v.rewardCoins, plus_only: v.plusOnly, active: v.active,
  }, id);

export const saveMerchant = (ctx: Ctx, v: MerchantInput, id: string | null) =>
  saveAndAudit(ctx, 'merchants', 'merchant', {
    name: v.name, category: v.category, cashback_bps: v.cashbackBps, cashback_cap_paise: v.cashbackCapPaise, active: v.active,
  }, id);

export async function savePlan(ctx: Ctx, id: string, v: Input<'plan'>) {
  if (id === 'free' && v.pricePaise !== 0) throw new AppError(422, 'FREE_PLAN_PRICE', 'The Free plan always costs ₹0.');
  const row = await ctx.tx.one('UPDATE plans SET price_paise = $2, max_active_goals = $3, updated_at = now() WHERE id = $1 RETURNING id', [id, v.pricePaise, v.maxActiveGoals]);
  if (!row) throw notFound('That plan');
  await audit(ctx, 'updated', 'plan', id, v);
  return row;
}

export async function saveSetting(ctx: Ctx, key: string, value: number) {
  const row = await ctx.tx.one('UPDATE app_settings SET value = $2 WHERE key = $1 RETURNING key', [key, value]);
  if (!row) throw notFound('That setting');
  await audit(ctx, 'updated', 'setting', key, { value });
  return row;
}

export async function saveMilestone(ctx: Ctx, percent: number, v: Input<'milestone'>) {
  const row = await ctx.tx.one('UPDATE reward_milestones SET coins = $2, reward_id = $3, active = $4 WHERE percent = $1 RETURNING percent', [percent, v.coins, v.rewardId, v.active]);
  if (!row) throw notFound('That milestone');
  await audit(ctx, 'updated', 'milestone', String(percent), v);
  return row;
}

export const adminSubscriptions = ({ tx }: Ctx) =>
  tx.query<AdminSubscription>(
    `SELECT ${SUBSCRIPTION_COLUMNS}, s.user_id AS "userId", p.full_name AS "userName" FROM subscriptions s JOIN profiles p ON p.user_id = s.user_id
     ORDER BY s.started_at DESC LIMIT 300`,
  );

export async function adminChangeSubscription(ctx: Ctx, userId: string, action: 'grant' | 'expire') {
  const target: Ctx = { tx: ctx.tx, userId };
  const view = action === 'grant' ? await upgrade(target) : await endNow(target);
  await audit(ctx, action === 'grant' ? 'granted Plus' : 'ended Plus', 'user', userId);
  return view.plan;
}
