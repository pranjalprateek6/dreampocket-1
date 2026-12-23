import { formatPaise } from '../../shared/money.ts';
import type { CashbackRecord, CashbackStatus, Merchant, Offer } from '../../shared/types.ts';
import { conflict, forbidden, notFound } from '../lib/errors.ts';
import { notify, type Ctx } from './context.ts';
import { changeWallet, lockWallet, recordTransaction } from './ledger.ts';
import { currentPlan } from './membership.ts';

export const MERCHANT_COLUMNS = `id, name, category, cashback_bps AS "cashbackBps", cashback_cap_paise AS "cashbackCapPaise", active`;

const OFFER_QUERY = `SELECT o.id, o.merchant_id AS "merchantId", m.name AS "merchantName", o.title, o.description, o.terms, o.category, o.kind,
    o.rate_bps AS "rateBps", o.flat_paise AS "flatPaise", o.max_benefit_paise AS "maxBenefitPaise", o.min_spend_paise AS "minSpendPaise",
    o.reward_id AS "rewardId", r.title AS "rewardTitle", o.uses_per_user AS "usesPerUser", o.plus_only AS "plusOnly", o.active, o.ends_at AS "endsAt",
    EXISTS (SELECT 1 FROM offer_activations a WHERE a.offer_id = o.id AND a.user_id = $1 AND a.status = 'active') AS activated,
    (SELECT count(*)::int FROM offer_activations a WHERE a.offer_id = o.id AND a.user_id = $1 AND a.status = 'used') AS "timesUsed"
  FROM merchant_offers o JOIN merchants m ON m.id = o.merchant_id LEFT JOIN rewards r ON r.id = o.reward_id`;
const LIVE = 'o.active AND m.active AND (o.ends_at IS NULL OR o.ends_at > now())';

export const listMerchants = ({ tx }: Ctx) => tx.query<Merchant>(`SELECT ${MERCHANT_COLUMNS} FROM merchants WHERE active ORDER BY sort, name`);

export const listOffers = ({ tx, userId }: Ctx) => tx.query<Offer>(`${OFFER_QUERY} WHERE ${LIVE} ORDER BY o.plus_only, m.sort, o.title`, [userId]);

export async function findOffer({ tx, userId }: Ctx, offerId: string): Promise<Offer> {
  const offer = await tx.one<Offer>(`${OFFER_QUERY} WHERE ${LIVE} AND o.id = $2`, [userId, offerId]);
  if (!offer) throw notFound('That offer');
  return offer;
}

export async function assertOfferAllowed(ctx: Ctx, offer: Offer): Promise<void> {
  if (offer.plusOnly && (await currentPlan(ctx)).id !== 'plus') throw forbidden('PLUS_ONLY', 'This offer is for Plus members.');
}

export async function activateOffer(ctx: Ctx, offerId: string): Promise<Offer> {
  await lockWallet(ctx);
  const offer = await findOffer(ctx, offerId);
  await assertOfferAllowed(ctx, offer);
  if (offer.timesUsed >= offer.usesPerUser) throw conflict('OFFER_USED_UP', `You have used this offer ${offer.usesPerUser} times, which is the limit.`);
  await ctx.tx.query(
    `INSERT INTO offer_activations (user_id, offer_id) VALUES ($1, $2) ON CONFLICT (user_id, offer_id) WHERE status = 'active' DO NOTHING`,
    [ctx.userId, offerId],
  );
  return findOffer(ctx, offerId);
}

export const CASHBACK_COLUMNS = `c.id, c.transaction_id AS "transactionId", c.merchant_name AS "merchantName", c.amount_paise AS "amountPaise", c.status, c.reason,
  c.confirm_after AS "confirmAfter", c.created_at AS "createdAt", c.resolved_at AS "resolvedAt"`;

export const listCashback = ({ tx, userId }: Ctx) =>
  tx.query<CashbackRecord>(`SELECT ${CASHBACK_COLUMNS} FROM cashback_records c WHERE user_id = $1 ORDER BY created_at DESC LIMIT 200`, [userId]);

/** Settles pending cashback. Confirmed cashback is added to the unallocated balance. */
export async function resolveCashback(ctx: Ctx, cashbackId: string, status: Exclude<CashbackStatus, 'pending'>, reason?: string): Promise<CashbackRecord> {
  const { tx, userId } = ctx;
  await lockWallet(ctx);
  const record = await tx.one<CashbackRecord>(
    `UPDATE cashback_records c SET status = $3, reason = $4, resolved_at = now()
     WHERE id = $1 AND user_id = $2 AND status = 'pending' RETURNING ${CASHBACK_COLUMNS}`,
    [cashbackId, userId, status, reason ?? null],
  );
  if (!record) throw conflict('CASHBACK_SETTLED', 'This cashback has already been settled.');
  if (status === 'confirmed') {
    const merchant = await tx.one<{ id: string | null }>('SELECT merchant_id AS id FROM transactions WHERE id = $1', [record.transactionId]);
    await recordTransaction(ctx, {
      type: 'cashback',
      description: `Demo cashback from ${record.merchantName}`,
      amountPaise: record.amountPaise,
      walletDeltaPaise: record.amountPaise,
      merchantId: merchant?.id,
      parentId: record.transactionId,
      metadata: { merchantName: record.merchantName },
    });
    await changeWallet(ctx, { balance: record.amountPaise, unallocated: record.amountPaise });
    await notify(ctx, 'rewards', 'Cashback confirmed', `${formatPaise(record.amountPaise)} from ${record.merchantName} was added to your unallocated balance.`, '/deals/cashback');
  } else {
    await notify(ctx, 'rewards', 'Cashback rejected', `${formatPaise(record.amountPaise)} from ${record.merchantName} was not approved. ${reason ?? ''}`.trim(), '/deals/cashback');
  }
  return record;
}
