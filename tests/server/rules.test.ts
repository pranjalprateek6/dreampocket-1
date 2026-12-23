import { describe, expect, it } from 'vitest';
import { challengeProgress } from '../../shared/challenges.ts';
import { nextRun, streakLength } from '../../shared/dates.ts';
import { bpsOf, formatPaise, parseRupees, percentOf } from '../../shared/money.ts';
import { quotePurchase, type QuoteOffer } from '../../shared/payments.ts';

describe('money in whole paise', () => {
  it('parses typed amounts exactly, including ones floating point gets wrong', () => {
    expect(parseRupees('1,00,000')).toBe(10000000);
    expect(parseRupees('₹99.5')).toBe(9950);
    expect(parseRupees('1.15')).toBe(115); // 1.15 * 100 is 114.99999999999999
    expect(parseRupees('0.07')).toBe(7);
  });
  it.each(['', '-5', '1.234', 'abc', '1e5', '1.2.3', '9999999999'])('rejects %j', (text) => expect(parseRupees(text)).toBeNull());
  it('formats with Indian grouping and shows paise only when present', () => {
    expect(formatPaise(1000000)).toBe('₹10,000');
    expect(formatPaise(123456789)).toBe('₹12,34,567.89');
    expect(formatPaise(-5005)).toBe('−₹50.05');
  });
  it('rounds rates down and never shows 100% early', () => {
    expect(bpsOf(999, 500)).toBe(49);
    expect(percentOf(9999, 10000)).toBe(99);
    expect(percentOf(12000, 10000)).toBe(100);
  });
});

describe('purchase quotes', () => {
  const store = { cashbackBps: 500, cashbackCapPaise: 50000 };
  const offer = (o: Partial<QuoteOffer>): QuoteOffer => ({ kind: 'cashback_percent', rateBps: 0, flatPaise: 0, maxBenefitPaise: 0, minSpendPaise: 0, ...o });

  it('matches the brief: ₹2,000 at the Gaming Store returns ₹100', () => {
    expect(quotePurchase(200000, store, null)).toMatchObject({ payablePaise: 200000, cashbackPaise: 10000, discountPaise: 0 });
  });
  it('caps discounts and applies usual cashback to the discounted price', () => {
    const q = quotePurchase(1000000, store, offer({ kind: 'discount_percent', rateBps: 1000, maxBenefitPaise: 40000 }));
    expect(q).toMatchObject({ discountPaise: 40000, payablePaise: 960000, cashbackPaise: 48000 });
  });
  it('uses the larger of offer and usual cashback, never both', () => {
    expect(quotePurchase(100000, store, offer({ rateBps: 800 })).cashbackPaise).toBe(8000);
    expect(quotePurchase(100000, store, offer({ rateBps: 100 })).cashbackPaise).toBe(5000);
  });
  it('ignores an offer below its minimum spend', () => {
    expect(quotePurchase(39800, store, offer({ kind: 'cashback_flat', flatPaise: 10000, minSpendPaise: 39900 }))).toMatchObject({ offerApplied: false, cashbackPaise: 1990 });
  });
});

describe('streaks, schedules and challenges', () => {
  it('keeps yesterday’s streak alive until today ends, and breaks on a gap', () => {
    expect(streakLength(['2026-03-01', '2026-02-28', '2026-02-27'], '2026-03-01')).toBe(3);
    expect(streakLength(['2026-02-28', '2026-02-27'], '2026-03-01')).toBe(2);
    expect(streakLength(['2026-02-27'], '2026-03-01')).toBe(0);
  });
  it('clamps monthly saves to the last day of short months', () => {
    expect(nextRun(new Date('2026-01-31T06:00:00Z'), 'monthly').toISOString()).toBe('2026-02-28T06:00:00.000Z');
    expect(nextRun(new Date('2026-12-15T06:00:00Z'), 'monthly').toISOString()).toBe('2027-01-15T06:00:00.000Z');
  });
  it('counts weeks from the joining day and ignores savings made before it', () => {
    const facts = {
      joinedDay: '2026-03-04', today: '2026-03-12', bestGoalPercent: 0, goalsCompletedSinceJoining: 0,
      days: [
        { day: '2026-03-03', netPaise: 90000 }, { day: '2026-03-04', netPaise: 30000 }, { day: '2026-03-10', netPaise: 20000 },
        { day: '2026-03-11', netPaise: 40000 }, { day: '2026-03-12', netPaise: -10000 },
      ],
    };
    expect(challengeProgress('weekly_amount', 50000, facts)).toEqual({ progress: 1, currentPaise: 30000 });
    expect(challengeProgress('total_saved', 0, facts).progress).toBe(80000);
  });
});
