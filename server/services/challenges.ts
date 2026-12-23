import { challengeProgress } from '../../shared/challenges.ts';
import type { ChallengeKind } from '../../shared/constants.ts';
import { istDay } from '../../shared/dates.ts';
import type { Challenge, ChallengeView, SaveResult } from '../../shared/types.ts';
import { conflict, forbidden, notFound } from '../lib/errors.ts';
import { notify, type Ctx } from './context.ts';
import { lockWallet } from './ledger.ts';
import { currentPlan, memberCoins } from './membership.ts';
import { changeCoins, savingDays } from './rewards.ts';

const CHALLENGE_COLUMNS = `c.id, c.title, c.description, c.kind, c.amount_paise AS "amountPaise", c.target, c.duration_days AS "durationDays",
  c.reward_coins AS "rewardCoins", c.plus_only AS "plusOnly", c.active`;

interface Enrolment {
  id: string;
  challengeId: string;
  title: string;
  kind: ChallengeKind;
  amountPaise: number;
  target: number;
  rewardCoins: number;
  joinedAt: string;
}

async function measure(ctx: Ctx, items: { kind: ChallengeKind; amountPaise: number; joinedAt: string }[]) {
  if (items.length === 0) return [];
  const days = await savingDays(ctx);
  const goals = await ctx.tx.query<{ percent: number; completedAt: string | null }>(
    `SELECT LEAST(100, saved_paise * 100 / target_paise)::int AS percent, completed_at AS "completedAt"
     FROM savings_goals WHERE user_id = $1`,
    [ctx.userId],
  );
  return items.map((item) =>
    challengeProgress(item.kind, item.amountPaise, {
      days,
      joinedDay: istDay(new Date(item.joinedAt)),
      today: istDay(),
      bestGoalPercent: Math.max(0, ...goals.map((g) => g.percent)),
      goalsCompletedSinceJoining: goals.filter((g) => g.completedAt && new Date(g.completedAt) >= new Date(item.joinedAt)).length,
    }),
  );
}

/** Refreshes progress on joined challenges and pays for any that are now complete. Needs the wallet lock. */
export async function evaluateChallenges(ctx: Ctx): Promise<SaveResult['challenges']> {
  const { tx, userId } = ctx;
  await tx.query(`UPDATE user_challenges SET status = 'expired' WHERE user_id = $1 AND status = 'active' AND deadline <= now()`, [userId]);
  const joined = await tx.query<Enrolment>(
    `SELECT u.id, u.challenge_id AS "challengeId", c.title, c.kind, c.amount_paise AS "amountPaise", c.target, c.reward_coins AS "rewardCoins",
            u.joined_at AS "joinedAt"
     FROM user_challenges u JOIN saving_challenges c ON c.id = u.challenge_id WHERE u.user_id = $1 AND u.status = 'active'`,
    [userId],
  );
  const measured = await measure(ctx, joined);
  const completed: SaveResult['challenges'] = [];
  for (const [i, item] of joined.entries()) {
    const progress = Math.min(measured[i].progress, item.target);
    const done = progress >= item.target;
    await tx.query(
      `UPDATE user_challenges SET progress = $2, status = CASE WHEN $3 THEN 'completed' ELSE status END,
         completed_at = CASE WHEN $3 THEN now() END WHERE id = $1`,
      [item.id, progress, done],
    );
    if (!done) continue;
    const coins = await memberCoins(ctx, item.rewardCoins);
    await changeCoins(ctx, coins, 'challenge', item.challengeId, `Challenge complete: ${item.title}`);
    await notify(ctx, 'rewards', 'Challenge complete', `${item.title}. You earned ${coins} DreamCoins.`, '/rewards/challenges');
    completed.push({ title: item.title, coins });
  }
  return completed;
}

export async function listChallenges(ctx: Ctx): Promise<ChallengeView[]> {
  const rows = await ctx.tx.query<Challenge & { enrolment: ChallengeView['enrolment'] }>(
    `SELECT ${CHALLENGE_COLUMNS}, CASE WHEN u.id IS NOT NULL THEN jsonb_build_object('id', u.id, 'status', u.status, 'progress', u.progress,
        'joinedAt', u.joined_at, 'deadline', u.deadline, 'completedAt', u.completed_at, 'currentPaise', NULL) END AS enrolment
     FROM saving_challenges c
     LEFT JOIN LATERAL (SELECT * FROM user_challenges WHERE challenge_id = c.id AND user_id = $1 ORDER BY joined_at DESC LIMIT 1) u ON true
     WHERE c.active OR u.status = 'active' ORDER BY c.sort, c.title`,
    [ctx.userId],
  );
  const live = rows.filter((r) => r.enrolment?.status === 'active');
  const measured = await measure(ctx, live.map((r) => ({ ...r, joinedAt: r.enrolment!.joinedAt })));
  live.forEach((row, i) => {
    row.enrolment!.progress = Math.min(measured[i].progress, row.target);
    row.enrolment!.currentPaise = measured[i].currentPaise;
  });
  return rows;
}

export async function joinChallenge(ctx: Ctx, challengeId: string): Promise<{ joined: true; completed: SaveResult['challenges'] }> {
  await lockWallet(ctx);
  const challenge = await ctx.tx.one<Challenge>(`SELECT ${CHALLENGE_COLUMNS} FROM saving_challenges c WHERE id = $1 AND active`, [challengeId]);
  if (!challenge) throw notFound('That challenge');
  if (challenge.plusOnly && (await currentPlan(ctx)).id !== 'plus') throw forbidden('PLUS_ONLY', 'This challenge is for Plus members.');
  const row = await ctx.tx.one(
    `INSERT INTO user_challenges (user_id, challenge_id, deadline) VALUES ($1, $2, now() + make_interval(days => $3))
     ON CONFLICT (user_id, challenge_id) WHERE status IN ('active', 'completed') DO NOTHING RETURNING id`,
    [ctx.userId, challengeId, challenge.durationDays],
  );
  if (!row) throw conflict('ALREADY_JOINED', 'You have already joined this challenge.');
  return { joined: true, completed: await evaluateChallenges(ctx) };
}
