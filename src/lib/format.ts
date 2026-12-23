import { IST } from '@shared/dates';

const options = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-IN', { timeZone: IST, ...o });
const dayMonth = options({ day: 'numeric', month: 'short' });
const dayMonthYear = options({ day: 'numeric', month: 'short', year: 'numeric' });
const clock = options({ hour: 'numeric', minute: '2-digit' });
const year = options({ year: 'numeric' });
const isoDay = new Intl.DateTimeFormat('en-CA', { timeZone: IST });

export const formatDate = (iso: string | Date) => {
  const date = new Date(iso);
  return year.format(date) === year.format(new Date()) ? dayMonth.format(date) : dayMonthYear.format(date);
};
export const formatTime = (iso: string) => clock.format(new Date(iso));
export const formatDateTime = (iso: string) => `${dayMonthYear.format(new Date(iso))}, ${clock.format(new Date(iso))}`;

const daysBetween = (a: Date, b: Date) => Math.round((Date.parse(isoDay.format(b)) - Date.parse(isoDay.format(a))) / 86_400_000);

/** Today, Yesterday, or the date. */
export function formatDay(iso: string): string {
  const days = daysBetween(new Date(iso), new Date());
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : formatDate(iso);
}
export function formatWhen(iso: string): string {
  const days = daysBetween(new Date(iso), new Date());
  if (days > 1) return formatDate(iso);
  return `${days === 0 ? 'Today' : 'Yesterday'}, ${clock.format(new Date(iso))}`;
}
export function formatDue(iso: string): string {
  const days = daysBetween(new Date(), new Date(iso));
  if (days <= 0) return 'today';
  if (days === 1) return 'tomorrow';
  return days < 14 ? `in ${days} days` : `on ${formatDate(iso)}`;
}

const number = new Intl.NumberFormat('en-IN');
export const formatNumber = (n: number) => number.format(n);
export const plural = (n: number, one: string, many = `${one}s`) => `${formatNumber(n)} ${n === 1 ? one : many}`;
export const formatBps = (bps: number) => `${bps / 100}%`;
