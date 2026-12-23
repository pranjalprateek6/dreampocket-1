/** Saving days follow the calendar in India, wherever the server runs. */
export const IST = 'Asia/Kolkata';
const isoDay = new Intl.DateTimeFormat('en-CA', { timeZone: IST });

export const istDay = (at: Date = new Date()): string => isoDay.format(at);

const dayNumber = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);

/**
 * Length of the current run of saving days. A run stays alive through today:
 * someone who saved yesterday but not yet today has not lost it.
 */
export function streakLength(savingDays: Iterable<string>, today: string): number {
  const days = new Set([...savingDays].map(dayNumber));
  const now = dayNumber(today);
  let cursor = days.has(now) ? now : now - 1;
  let length = 0;
  while (days.has(cursor)) {
    length += 1;
    cursor -= 1;
  }
  return length;
}

/** Next run of a recurring save. Month steps clamp to the last day (31 Jan, then 28 Feb). */
export function nextRun(from: Date, frequency: 'daily' | 'weekly' | 'monthly'): Date {
  const next = new Date(from);
  if (frequency === 'daily') next.setUTCDate(next.getUTCDate() + 1);
  else if (frequency === 'weekly') next.setUTCDate(next.getUTCDate() + 7);
  else {
    const day = next.getUTCDate();
    next.setUTCDate(1);
    next.setUTCMonth(next.getUTCMonth() + 1);
    const last = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
    next.setUTCDate(Math.min(day, last));
  }
  return next;
}
