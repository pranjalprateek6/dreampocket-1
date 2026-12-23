import type { Goal, TransactionStatus, TransactionType, Wallet } from '../../shared/types.ts';
import { notFound } from '../lib/errors.ts';
import type { Ctx } from './context.ts';

/**
 * The only module that changes balances.
 * Every operation starts with lockWallet, so two requests for one customer run one after
 * the other. At COMMIT, PostgreSQL re-checks wallet = pockets + unallocated.
 */

export const GOAL_COLUMNS = `id, name, description, category, icon, tone, target_paise AS "targetPaise", saved_paise AS "savedPaise",
  target_date AS "targetDate", status, created_at AS "createdAt", completed_at AS "completedAt"`;

export async function lockWallet({ tx, userId }: Ctx): Promise<Wallet> {
  const wallet = await tx.one<Wallet>(
    'SELECT balance_paise AS "balancePaise", unallocated_paise AS "unallocatedPaise" FROM wallets WHERE user_id = $1 FOR UPDATE',
    [userId],
  );
  if (!wallet) throw notFound('Your wallet');
  return wallet;
}

export async function lockGoal({ tx, userId }: Ctx, goalId: string): Promise<Goal> {
  const goal = await tx.one<Goal>(`SELECT ${GOAL_COLUMNS} FROM savings_goals WHERE id = $1 AND user_id = $2 FOR UPDATE`, [goalId, userId]);
  if (!goal) throw notFound('That pocket');
  return goal;
}

export async function changeWallet({ tx, userId }: Ctx, change: { balance: number; unallocated: number }): Promise<void> {
  await tx.query(
    `UPDATE wallets SET balance_paise = balance_paise + $2, unallocated_paise = unallocated_paise + $3, updated_at = now() WHERE user_id = $1`,
    [userId, change.balance, change.unallocated],
  );
}

/** Changes a pocket balance and writes the matching allocation entry. Updates `goal` in place. */
export async function changeGoal(
  { tx, userId }: Ctx,
  goal: Goal,
  deltaPaise: number,
  transactionId: string,
  kind: 'allocation' | 'reallocation' | 'payment' | 'refund' | 'reversal',
): Promise<void> {
  const row = await tx.one<{ saved: number }>(
    'UPDATE savings_goals SET saved_paise = saved_paise + $3, updated_at = now() WHERE id = $1 AND user_id = $2 RETURNING saved_paise AS saved',
    [goal.id, userId, deltaPaise],
  );
  goal.savedPaise = row!.saved;
  await tx.query(
    'INSERT INTO savings_allocations (user_id, goal_id, transaction_id, kind, delta_paise, balance_after_paise) VALUES ($1, $2, $3, $4, $5, $6)',
    [userId, goal.id, transactionId, kind, deltaPaise, goal.savedPaise],
  );
}

export interface NewTransaction {
  type: TransactionType;
  status?: TransactionStatus;
  description: string;
  amountPaise: number;
  walletDeltaPaise?: number;
  coins?: number;
  goalId?: string | null;
  fromGoalId?: string | null;
  merchantId?: string | null;
  offerId?: string | null;
  parentId?: string | null;
  metadata?: Record<string, unknown>;
}

export async function recordTransaction({ tx, userId }: Ctx, t: NewTransaction): Promise<string> {
  const row = await tx.one<{ id: string }>(
    `INSERT INTO transactions (user_id, type, status, description, amount_paise, wallet_delta_paise, coins, goal_id, from_goal_id,
       merchant_id, offer_id, parent_transaction_id, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING id`,
    [
      userId, t.type, t.status ?? 'success', t.description, t.amountPaise, t.walletDeltaPaise ?? 0, t.coins ?? 0, t.goalId ?? null,
      t.fromGoalId ?? null, t.merchantId ?? null, t.offerId ?? null, t.parentId ?? null, JSON.stringify(t.metadata ?? {}),
    ],
  );
  return row!.id;
}
