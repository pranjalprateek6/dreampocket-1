import type { ChallengeKind } from './constants.ts';
import { streakLength } from './dates.ts';

export interface SavingDay {
  day: string;
  netPaise: number;
}
export interface ChallengeFacts {
  /** Net amount moved into pockets per India calendar day. */
  days: SavingDay[];
  joinedDay: string;
  today: string;
  bestGoalPercent: number;
  goalsCompletedSinceJoining: number;
}

const dayNumber = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);

export function challengeProgress(
  kind: ChallengeKind,
  amountPaise: number,
  facts: ChallengeFacts,
): { progress: number; currentPaise: number | null } {
  const joined = dayNumber(facts.joinedDay);
  const now = dayNumber(facts.today);
  const days = facts.days.filter((d) => dayNumber(d.day) >= joined);

  switch (kind) {
    case 'daily_amount':
      return {
        progress: days.filter((d) => d.netPaise >= amountPaise).length,
        currentPaise: Math.max(0, days.find((d) => d.day === facts.today)?.netPaise ?? 0),
      };
    case 'weekly_amount': {
      // Weeks run from the day the person joined, not from Monday.
      const weeks = new Map<number, number>();
      for (const d of days) {
        const week = Math.floor((dayNumber(d.day) - joined) / 7);
        weeks.set(week, (weeks.get(week) ?? 0) + d.netPaise);
      }
      return {
        progress: [...weeks.values()].filter((sum) => sum >= amountPaise).length,
        currentPaise: Math.max(0, weeks.get(Math.floor((now - joined) / 7)) ?? 0),
      };
    }
    case 'streak':
      return { progress: streakLength(days.filter((d) => d.netPaise > 0).map((d) => d.day), facts.today), currentPaise: null };
    case 'total_saved':
      return { progress: Math.max(0, days.reduce((sum, d) => sum + d.netPaise, 0)), currentPaise: null };
    case 'goal_percent':
      return { progress: facts.bestGoalPercent, currentPaise: null };
    case 'goal_complete':
      return { progress: facts.goalsCompletedSinceJoining, currentPaise: null };
  }
}
