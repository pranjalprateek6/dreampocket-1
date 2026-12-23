import { nextRun } from '../../shared/dates.ts';
import { formatPaise } from '../../shared/money.ts';
import type { AutoSaveInput } from '../../shared/schemas.ts';
import type { AutoSaveRule } from '../../shared/types.ts';
import { conflict, notFound } from '../lib/errors.ts';
import { notify, type Ctx } from './context.ts';
import { allocate, deposit } from './goals.ts';
import { lockGoal, lockWallet } from './ledger.ts';

const RULE_QUERY = `SELECT a.id, a.goal_id AS "goalId", g.name AS "goalName", g.status AS "goalStatus", a.amount_paise AS "amountPaise", a.frequency,
  a.source, a.active, a.next_run_at AS "nextRunAt", a.last_run_at AS "lastRunAt", a.last_result AS "lastResult"
  FROM auto_save_rules a JOIN savings_goals g ON g.id = a.goal_id`;

export const listAutoSave = ({ tx, userId }: Ctx) =>
  tx.query<AutoSaveRule>(`${RULE_QUERY} WHERE a.user_id = $1 ORDER BY a.active DESC, a.next_run_at`, [userId]);

async function findRule({ tx, userId }: Ctx, id: string): Promise<AutoSaveRule> {
  const rule = await tx.one<AutoSaveRule>(`${RULE_QUERY} WHERE a.id = $1 AND a.user_id = $2`, [id, userId]);
  if (!rule) throw notFound('That Auto Save');
  return rule;
}

export async function createAutoSave(ctx: Ctx, input: AutoSaveInput): Promise<AutoSaveRule> {
  const goal = await lockGoal(ctx, input.goalId);
  if (goal.status !== 'active') throw conflict('GOAL_NOT_ACTIVE', `${goal.name} is ${goal.status}. Choose an active pocket.`);
  const row = await ctx.tx.one<{ id: string }>(
    `INSERT INTO auto_save_rules (user_id, goal_id, amount_paise, frequency, source, next_run_at) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [ctx.userId, input.goalId, input.amountPaise, input.frequency, input.source, nextRun(new Date(), input.frequency)],
  );
  return findRule(ctx, row!.id);
}

export async function setAutoSaveActive(ctx: Ctx, id: string, active: boolean): Promise<AutoSaveRule> {
  const rule = await findRule(ctx, id);
  await ctx.tx.query('UPDATE auto_save_rules SET active = $2, next_run_at = CASE WHEN $2 THEN $3::timestamptz ELSE next_run_at END WHERE id = $1', [
    id, active, nextRun(new Date(), rule.frequency),
  ]);
  return findRule(ctx, id);
}

export async function deleteAutoSave(ctx: Ctx, id: string): Promise<{ id: string }> {
  await findRule(ctx, id);
  await ctx.tx.query('DELETE FROM auto_save_rules WHERE id = $1 AND user_id = $2', [id, ctx.userId]);
  return { id };
}

/**
 * Runs one rule now. When it cannot save, it says why and moves no money.
 * All checks come first, so a skipped run never leaves a half-finished top-up behind.
 */
export async function runAutoSave(ctx: Ctx, id: string): Promise<{ saved: boolean; message: string }> {
  const wallet = await lockWallet(ctx);
  const rule = await findRule(ctx, id);
  const goal = await lockGoal(ctx, rule.goalId);
  const room = goal.targetPaise - goal.savedPaise;
  const amount = Math.min(rule.amountPaise, room); // the last save tops the goal up exactly

  let saved = false;
  let message: string;
  if (goal.status !== 'active') message = `Skipped: ${goal.name} is ${goal.status}.`;
  else if (room <= 0) message = `Skipped: ${goal.name} is already full.`;
  else if (rule.source === 'unallocated' && wallet.unallocatedPaise < amount) {
    message = `Skipped: you had ${formatPaise(wallet.unallocatedPaise)} unallocated and this needs ${formatPaise(amount)}.`;
  } else {
    if (rule.source === 'topup') await deposit(ctx, amount, 'Auto Save top-up');
    await allocate(ctx, goal.id, amount, `Auto Save to ${goal.name}`);
    saved = true;
    message = `Saved ${formatPaise(amount)} to ${goal.name}.`;
  }
  await ctx.tx.query('UPDATE auto_save_rules SET last_run_at = now(), last_result = $2 WHERE id = $1', [id, message]);
  await notify(ctx, 'savings', saved ? 'Auto Save ran' : 'Auto Save skipped', message, '/pockets/auto-save');
  return { saved, message };
}

/** Runs each rule that is due once, then schedules it from now, so downtime never causes a burst of saves. */
export async function runDueAutoSaves(ctx: Ctx): Promise<void> {
  const due = await ctx.tx.query<{ id: string; frequency: AutoSaveRule['frequency'] }>(
    'SELECT id, frequency FROM auto_save_rules WHERE user_id = $1 AND active AND next_run_at <= now() ORDER BY next_run_at FOR UPDATE',
    [ctx.userId],
  );
  for (const rule of due) {
    await runAutoSave(ctx, rule.id);
    await ctx.tx.query('UPDATE auto_save_rules SET next_run_at = $2 WHERE id = $1', [rule.id, nextRun(new Date(), rule.frequency)]);
  }
}
