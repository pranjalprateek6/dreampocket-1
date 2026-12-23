/** Money is always a whole number of paise. Rupees exist only at the edges of the UI. */

export const PAISE_PER_RUPEE = 100;
/** ₹1 crore: a sane ceiling for one simulated operation. */
export const MAX_AMOUNT_PAISE = 1_00_00_000 * PAISE_PER_RUPEE;

export const isValidAmount = (paise: unknown): paise is number =>
  typeof paise === 'number' && Number.isSafeInteger(paise) && paise > 0 && paise <= MAX_AMOUNT_PAISE;

/**
 * Parses what a person types ("1,500", "₹99.50") without floating-point arithmetic.
 * Returns null for anything that is not a plain amount with at most two decimals.
 */
export function parseRupees(input: string): number | null {
  const text = input.replace(/[₹,\s]/g, '');
  const match = /^(\d{1,9})(?:\.(\d{0,2}))?$/.exec(text);
  if (!match) return null;
  return Number(match[1]) * PAISE_PER_RUPEE + Number((match[2] ?? '').padEnd(2, '0'));
}

const whole = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** ₹1,00,000 or ₹99.50: paise appear only when there are some. */
export function formatPaise(paise: number): string {
  const abs = Math.abs(paise);
  const rupees = Math.trunc(abs / PAISE_PER_RUPEE);
  const rest = abs % PAISE_PER_RUPEE;
  return `${paise < 0 ? '−' : ''}₹${whole.format(rupees)}${rest ? `.${String(rest).padStart(2, '0')}` : ''}`;
}

/** Basis points of an amount, rounded down so a reward never exceeds its stated rate. */
export const bpsOf = (paise: number, bps: number): number => Math.floor((paise * bps) / 10_000);

/** Whole-number progress, clamped to 0–100. 99.9% stays 99 until the goal is really full. */
export const percentOf = (saved: number, target: number): number =>
  target <= 0 ? 0 : Math.min(100, Math.max(0, Math.floor((saved * 100) / target)));
