import type { HistoryFilter } from '../../shared/constants.ts';
import type { Transaction, TransactionPage } from '../../shared/types.ts';
import { notFound } from '../lib/errors.ts';
import type { Ctx } from './context.ts';

export const TRANSACTION_SELECT = `t.id, t.type, t.status, t.description, t.amount_paise AS "amountPaise", t.wallet_delta_paise AS "walletDeltaPaise", t.coins,
  t.goal_id AS "goalId", g.name AS "goalName", coalesce(g.icon, f.icon) AS "goalIcon", coalesce(g.tone, f.tone) AS "goalTone", t.from_goal_id AS "fromGoalId", f.name AS "fromGoalName", t.merchant_id AS "merchantId", t.metadata,
  c.status AS "cashbackStatus", t.created_at AS "createdAt", t.updated_at AS "updatedAt"`;
export const TRANSACTION_JOINS = `LEFT JOIN savings_goals g ON g.id = t.goal_id LEFT JOIN savings_goals f ON f.id = t.from_goal_id
  LEFT JOIN cashback_records c ON c.transaction_id = t.id`;

const FILTER_TYPES: Record<HistoryFilter, string[]> = {
  all: ['deposit', 'allocation', 'reallocation', 'payment', 'refund', 'cashback', 'redemption'],
  deposits: ['deposit'],
  payments: ['payment'],
  savings: ['allocation', 'reallocation'],
  cashback: ['cashback'],
  refunds: ['refund'],
  rewards: ['redemption'],
};
const PAGE_SIZE = 20;

export async function listTransactions(
  { tx, userId }: Ctx,
  options: { filter: HistoryFilter; q: string; goalId?: string; page: number },
): Promise<TransactionPage> {
  const like = `%${options.q.replace(/[\\%_]/g, '\\$&')}%`;
  const where = `t.user_id = $1 AND t.type IN (${FILTER_TYPES[options.filter].map((t) => `'${t}'`).join(', ')})
    AND ($2 = '%%' OR t.description ILIKE $2 OR g.name ILIKE $2 OR f.name ILIKE $2)
    AND ($3::uuid IS NULL OR t.goal_id = $3 OR t.from_goal_id = $3)`;
  const params = [userId, like, options.goalId ?? null];
  const count = await tx.one<{ n: number }>(
    `SELECT count(*)::int AS n FROM transactions t LEFT JOIN savings_goals g ON g.id = t.goal_id LEFT JOIN savings_goals f ON f.id = t.from_goal_id WHERE ${where}`,
    params,
  );
  const items = await tx.query<Transaction>(
    `SELECT ${TRANSACTION_SELECT} FROM transactions t ${TRANSACTION_JOINS} WHERE ${where} ORDER BY t.created_at DESC, t.id LIMIT ${PAGE_SIZE} OFFSET $4`,
    [...params, (options.page - 1) * PAGE_SIZE],
  );
  return { items, page: options.page, pages: Math.max(1, Math.ceil(count!.n / PAGE_SIZE)), total: count!.n };
}

export async function findTransaction({ tx, userId }: Ctx, id: string): Promise<Transaction> {
  const row = await tx.one<Transaction>(`SELECT ${TRANSACTION_SELECT} FROM transactions t ${TRANSACTION_JOINS} WHERE t.id = $1 AND t.user_id = $2`, [id, userId]);
  if (!row) throw notFound('That transaction');
  return row;
}
