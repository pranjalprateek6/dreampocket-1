import type { OfferKind } from './constants.ts';
import { bpsOf } from './money.ts';

export interface QuoteMerchant {
  cashbackBps: number;
  cashbackCapPaise: number;
}
export interface QuoteOffer {
  kind: OfferKind;
  rateBps: number;
  flatPaise: number;
  maxBenefitPaise: number;
  minSpendPaise: number;
}
export interface Quote {
  /** Price before any discount. */
  listPaise: number;
  discountPaise: number;
  /** What leaves the pocket. */
  payablePaise: number;
  cashbackPaise: number;
  offerApplied: boolean;
  givesVoucher: boolean;
}

/**
 * Works out what a purchase costs and returns. Pure, so the rules can be tested alone.
 * An activated offer competes with the merchant's usual cashback: the larger one applies.
 */
export function quotePurchase(listPaise: number, merchant: QuoteMerchant, offer: QuoteOffer | null): Quote {
  const applies = offer !== null && listPaise >= offer.minSpendPaise;
  const capped = (value: number) => (offer!.maxBenefitPaise > 0 ? Math.min(value, offer!.maxBenefitPaise) : value);

  let discountPaise = 0;
  let offerCashback = 0;
  if (applies && offer.kind === 'discount_percent') discountPaise = capped(bpsOf(listPaise, offer.rateBps));
  if (applies && offer.kind === 'cashback_percent') offerCashback = capped(bpsOf(listPaise, offer.rateBps));
  if (applies && offer.kind === 'cashback_flat') offerCashback = Math.min(offer.flatPaise, listPaise);

  const payablePaise = listPaise - discountPaise;
  const usualCashback = Math.min(bpsOf(payablePaise, merchant.cashbackBps), merchant.cashbackCapPaise);
  return {
    listPaise,
    discountPaise,
    payablePaise,
    cashbackPaise: Math.max(usualCashback, offerCashback),
    offerApplied: applies,
    givesVoucher: applies && offer.kind === 'voucher',
  };
}
