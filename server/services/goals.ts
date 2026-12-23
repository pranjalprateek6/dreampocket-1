import type { GoalInput } from '../../shared/schemas.ts';
import { formatPaise } from '../../shared/money.ts';
import type { Goal, GoalActivity, GoalDetail, GoalMilestone, SaveResult, Wallet } from '../../shared/types.ts';
import { badRequest, conflict, forbidden } from '../lib/errors.ts';
import { listAutoSave } from './autosave.ts';
import { evaluateChallenges } from './challenges.ts';
import { getSetting, notify, type Ctx } from './context.ts';
import { changeGoal, changeWallet, GOAL_COLUMNS, lockGoal, lockWallet, recordTransaction } from './ledger.ts';
import { currentPlan, memberCoins } from './membership.ts';
import { awardMilestones, awardStreak, changeCoins } from './rewards.ts';

export const listGoals = ({ tx, userId }: Ctx, includeArchived = false) =>
  tx.query<Goal>(
    `SELECT ${GOAL_COLUMNS} FROM savings_goals WHERE user_id = $1 AND ($2 OR status <> 'archived')
     ORDER BY array_position(ARRAY['active', 'paused', 'completed', 'archived'], status), created_at`,
    [userId, includeArchived],
  );

/** Adds simulated money to the wallet. It starts out unallocated. */
export async function deposit(ctx: Ctx, amountPaise: number, description = 'Added money'): Promise<Wallet> {
  const wallet = await lockWallet(ctx);
  await recordTransaction(ctx, { type: 'deposit', description, amountPaise, walletDeltaPaise: amountPaise });
  await changeWallet(ctx, { balance: amountPaise, unallocated: amountPaise });
  return { balancePaise: wallet.balancePaise + amountPaise, unallocatedPaise: wallet.unallocatedPaise + amountPaise };
}

async function hasGoalCapacity(ctx: Ctx): Promise<{ ok: boolean; limit: number | null }> {
  const { maxActiveGoals: limit } = await currentPlan(ctx);
  if (limit === null) return { ok: true, limit };
  const active = await ctx.tx.one<{ n: number }>(`SELECT count(*)::int AS n FROM savings_goals WHERE user_id = $1 AND status = 'active'`, [ctx.userId]);
  return { ok: active!.n < limit, limit };
}

async function assertGoalCapacity(ctx: Ctx): Promise<void> {
  const { ok, limit } = await hasGoalCapacity(ctx);
  if (!ok) {
    throw forbidden(
      'PLAN_LIMIT',
      `The Free plan has room for ${limit === 1 ? 'one active goal' : `${limit} active goals`}. Upgrade to Plus to add more. Goals you already have are not affected.`,
    );
  }
}

export async function createGoal(ctx: Ctx, input: GoalInput): Promise<Goal> {
  await lockWallet(ctx); // so two requests cannot both pass the plan limit
  await assertGoalCapacity(ctx);
  const goal = await ctx.tx.one<Goal>(
    `INSERT INTO savings_goals (user_id, name, description, category, icon, tone, target_paise, target_date)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING ${GOAL_COLUMNS}`,
    [ctx.userId, input.name, input.description, input.category, input.icon, input.tone, input.targetPaise, input.targetDate],
  );
  return goal!;
}

async function afterSaving(ctx: Ctx, goal: Goal): Promise<SaveResult> {
  return {
    goal,
    milestones: await awardMilestones(ctx, goal),
    challenges: await evaluateChallenges(ctx),
    streakBonus: await awardStreak(ctx),
  };
}

export async function editGoal(ctx: Ctx, goalId: string, input: GoalInput): Promise<SaveResult> {
  await lockWallet(ctx);
  const goal = await lockGoal(ctx, goalId);
  if (goal.status === 'archived') throw conflict('GOAL_ARCHIVED', 'Restore this pocket before editing it.');
  if (goal.status === 'completed' && input.targetPaise !== goal.targetPaise) {
    throw conflict('GOAL_COMPLETED', 'The target of a completed goal cannot change.');
  }
  if (input.targetPaise < goal.savedPaise) {
    throw badRequest('TARGET_BELOW_SAVED', `You have already saved ${formatPaise(goal.savedPaise)}. Choose a target of at least that much.`);
  }
  const updated = await ctx.tx.one<Goal>(
    `UPDATE savings_goals SET name = $3, description = $4, category = $5, icon = $6, tone = $7, target_paise = $8, target_date = $9, updated_at = now()
     WHERE id = $1 AND user_id = $2 RETURNING ${GOAL_COLUMNS}`,
    [goalId, ctx.userId, input.name, input.description, input.category, input.icon, input.tone, input.targetPaise, input.targetDate],
  );
  // A lower target can carry the goal past a milestone.
  return { goal: updated!, milestones: await awardMilestones(ctx, updated!), challenges: await evaluateChallenges(ctx), streakBonus: 0 };
}

function assertCanReceive(goal: Goal, amountPaise: number): void {
  if (goal.status !== 'active') {
    throw conflict('GOAL_NOT_ACTIVE', goal.status === 'paused' ? `Resume ${goal.name} to save into it.` : `${goal.name} is no longer taking savings.`);
  }
  const room = goal.targetPaise - goal.savedPaise;
  if (amountPaise > room) {
    throw badRequest(
      'EXCEEDS_TARGET',
      room > 0 ? `${goal.name} needs only ${formatPaise(room)} more. Enter that or less.` : `${goal.name} is already full.`,
    );
  }
}

/** Moves unallocated money into a pocket. The wallet total does not change. */
export async function allocate(ctx: Ctx, goalId: string, amountPaise: number, description?: string): Promise<SaveResult> {
  const wallet = await lockWallet(ctx);
  const goal = await lockGoal(ctx, goalId);
  assertCanReceive(goal, amountPaise);
  if (amountPaise > wallet.unallocatedPaise) {
    throw badRequest('INSUFFICIENT_UNALLOCATED', `You have ${formatPaise(wallet.unallocatedPaise)} unallocated. Add money or enter a smaller amount.`);
  }
  const id = await recordTransaction(ctx, { type: 'allocation', description: description ?? `Saved to ${goal.name}`, amountPaise, goalId });
  await changeWallet(ctx, { balance: 0, unallocated: -amountPaise });
  await changeGoal(ctx, goal, amountPaise, id, 'allocation');
  return afterSaving(ctx, goal);
}

/** Moves money between pockets, or back to unallocated when `toGoalId` is null. */
export async function move(ctx: Ctx, fromGoalId: string, toGoalId: string | null, amountPaise: number): Promise<SaveResult> {
  await lockWallet(ctx);
  const from = await lockGoal(ctx, fromGoalId);
  if (amountPaise > from.savedPaise) {
    throw badRequest('INSUFFICIENT_POCKET', `${from.name} has ${formatPaise(from.savedPaise)}. Enter that or less.`);
  }
  if (toGoalId === null) {
    const id = await recordTransaction(ctx, { type: 'reallocation', description: `Moved from ${from.name} to unallocated`, amountPaise, fromGoalId });
    await changeGoal(ctx, from, -amountPaise, id, 'reallocation');
    await changeWallet(ctx, { balance: 0, unallocated: amountPaise });
    return { goal: from, milestones: [], challenges: await evaluateChallenges(ctx), streakBonus: 0 };
  }
  const to = await lockGoal(ctx, toGoalId);
  assertCanReceive(to, amountPaise);
  const id = await recordTransaction(ctx, {
    type: 'reallocation', description: `Moved from ${from.name} to ${to.name}`, amountPaise, goalId: toGoalId, fromGoalId,
  });
  await changeGoal(ctx, from, -amountPaise, id, 'reallocation');
  await changeGoal(ctx, to, amountPaise, id, 'reallocation');
  return afterSaving(ctx, to);
}

export type GoalAction = 'pause' | 'resume' | 'archive' | 'restore' | 'complete';

export async function changeGoalStatus(ctx: Ctx, goalId: string, action: GoalAction): Promise<SaveResult> {
  const { tx, userId } = ctx;
  await lockWallet(ctx);
  const goal = await lockGoal(ctx, goalId);
  const allowed: Record<GoalAction, Goal['status'][]> = {
    pause: ['active'],
    resume: ['paused'],
    archive: ['active', 'paused', 'completed'],
    restore: ['archived'],
    complete: ['active', 'paused'],
  };
  if (!allowed[action].includes(goal.status)) {
    throw conflict('INVALID_STATUS', `${goal.name} is ${goal.status}, so it cannot be ${{ pause: 'paused', resume: 'resumed', archive: 'archived', restore: 'restored', complete: 'completed' }[action]}.`);
  }

  let next: Goal['status'];
  if (action === 'pause') next = 'paused';
  else if (action === 'resume') {
    await assertGoalCapacity(ctx);
    next = 'active';
  } else if (action === 'restore') {
    next = goal.completedAt ? 'completed' : (await hasGoalCapacity(ctx)).ok ? 'active' : 'paused';
  } else if (action === 'complete') {
    const reached = await tx.one('SELECT 1 FROM milestone_claims WHERE goal_id = $1 AND percent = 100', [goalId]);
    if (goal.savedPaise < goal.targetPaise && !reached) {
      throw conflict('GOAL_NOT_FULL', `${goal.name} still needs ${formatPaise(goal.targetPaise - goal.savedPaise)}.`);
    }
    next = 'completed';
  } else {
    next = 'archived';
    if (goal.savedPaise > 0) {
      const amountPaise = goal.savedPaise;
      const id = await recordTransaction(ctx, { type: 'reallocation', description: `Archived ${goal.name}, money moved to unallocated`, amountPaise, fromGoalId: goalId });
      await changeGoal(ctx, goal, -amountPaise, id, 'reallocation');
      await changeWallet(ctx, { balance: 0, unallocated: amountPaise });
    }
  }

  const updated = await tx.one<Goal>(
    `UPDATE savings_goals SET status = $3, completed_at = CASE WHEN $4 THEN now() ELSE completed_at END, updated_at = now()
     WHERE id = $1 AND user_id = $2 RETURNING ${GOAL_COLUMNS}`,
    [goalId, userId, next, action === 'complete'],
  );
  if (action === 'complete') {
    const coins = await memberCoins(ctx, await getSetting(tx, 'goal_complete_coins'));
    if (await changeCoins(ctx, coins, 'goal', goalId, `Completed ${goal.name}`)) {
      await notify(ctx, 'savings', `${goal.name} is complete`, `You earned ${coins} DreamCoins. The money stays in this pocket until you spend it.`, `/pockets/${goalId}`);
    }
  }
  return { goal: updated!, milestones: [], challenges: await evaluateChallenges(ctx), streakBonus: 0 };
}

export async function goalDetail(ctx: Ctx, goalId: string): Promise<GoalDetail> {
  const { tx, userId } = ctx;
  const goal = await lockGoal(ctx, goalId);
  const pace = await tx.one<{ total: number; weeks: number }>(
    `SELECT COALESCE(SUM(delta_paise), 0)::bigint AS total,
            GREATEST(1, LEAST(8, CEIL(EXTRACT(EPOCH FROM now() - (SELECT created_at FROM savings_goals WHERE id = $1)) / 604800)))::int AS weeks
     FROM savings_allocations WHERE goal_id = $1 AND kind IN ('allocation', 'reallocation') AND created_at > now() - interval '8 weeks'`,
    [goalId],
  );
  return {
    goal,
    milestones: await tx.query<GoalMilestone>(
      `SELECT m.percent, COALESCE(c.coins, m.coins) AS coins, r.title AS "rewardTitle", c.claimed_at AS "claimedAt"
       FROM reward_milestones m
       LEFT JOIN milestone_claims c ON c.percent = m.percent AND c.goal_id = $1
       LEFT JOIN rewards r ON r.id = m.reward_id
       WHERE m.active OR c.id IS NOT NULL ORDER BY m.percent`,
      [goalId],
    ),
    activity: await tx.query<GoalActivity>(
      `SELECT a.id, a.kind, a.delta_paise AS "deltaPaise", a.balance_after_paise AS "balanceAfterPaise", a.created_at AS "createdAt", t.description
       FROM savings_allocations a JOIN transactions t ON t.id = a.transaction_id
       WHERE a.goal_id = $1 AND a.user_id = $2 ORDER BY a.created_at DESC, a.id DESC LIMIT 100`,
      [goalId, userId],
    ),
    autoSave: (await listAutoSave(ctx)).filter((r) => r.goalId === goalId),
    weeklyPacePaise: Math.max(0, Math.round(pace!.total / pace!.weeks)),
  };
}
