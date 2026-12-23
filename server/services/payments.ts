import { quotePurchase } from '../../shared/payments.ts';
import { formatPaise } from '../../shared/money.ts';
import type { PaymentInput } from '../../shared/schemas.ts';
import type { Goal, Merchant, Offer, PaymentQuote, PaymentResult, Transaction } from '../../shared/types.ts';
import { badRequest, conflict, notFound } from '../lib/errors.ts';
import { getSetting, notify, type Ctx } from './context.ts';
import { assertOfferAllowed, findOffer, MERCHANT_COLUMNS } from './deals.ts';
import { findTransaction } from './history.ts';
import { changeGoal, changeWallet, lockGoal, lockWallet, recordTransaction } from './ledger.ts';
import { memberCoins } from './membership.ts';
import { changeCoins, coinBalance, issueVoucher } from './rewards.ts';

async function price(ctx: Ctx, merchantId: string, amountPaise: number, offerId: string | null) {
  const merchant = await ctx.tx.one<Merchant>(`SELECT ${MERCHANT_COLUMNS} FROM merchants WHERE id = $1 AND active`, [merchantId]);
  if (!merchant) throw notFound('That merchant');
  let offer: Offer | null = null;
  if (offerId) {
    offer = await findOffer(ctx, offerId);
    if (offer.merchantId !== merchant.id) throw badRequest('OFFER_MISMATCH', `This offer is not for ${merchant.name}.`);
    await assertOfferAllowed(ctx, offer);
    if (!offer.activated) throw conflict('OFFER_NOT_ACTIVE', 'Activate this offer before using it.');
  }
  const quote = quotePurchase(amountPaise, merchant, offer);
  const per100 = await getSetting(ctx.tx, 'coins_per_100_rupees');
  const coins = await memberCoins(ctx, Math.floor((quote.payablePaise * per100) / 10_000));
  return { merchant, offer, quote: { ...quote, coins } satisfies PaymentQuote };
}

export const quotePayment = async (ctx: Ctx, input: { merchantId: string; amountPaise: number; offerId: string | null }) =>
  (await price(ctx, input.merchantId, input.amountPaise, input.offerId)).quote;

interface StoredTerms {
  merchantName: string;
  cashbackPaise: number;
  coins: number;
  voucherRewardId: string | null;
}

/** Moves the money and everything that follows from a successful purchase. */
async function capture(ctx: Ctx, transactionId: string, goal: Goal, payablePaise: number, terms: StoredTerms) {
  await changeGoal(ctx, goal, -payablePaise, transactionId, 'payment');
  await changeWallet(ctx, { balance: -payablePaise, unallocated: 0 });
  if (terms.cashbackPaise > 0) {
    const minutes = await getSetting(ctx.tx, 'cashback_confirm_minutes');
    await ctx.tx.query(
      `INSERT INTO cashback_records (user_id, transaction_id, merchant_name, amount_paise, confirm_after)
       VALUES ($1, $2, $3, $4, now() + make_interval(mins => $5))`,
      [ctx.userId, transactionId, terms.merchantName, terms.cashbackPaise, minutes],
    );
  }
  await changeCoins(ctx, terms.coins, 'purchase', transactionId, `Purchase at ${terms.merchantName}`);
  const voucher = terms.voucherRewardId ? await issueVoucher(ctx, terms.voucherRewardId, 'offer', transactionId) : null;
  await notify(ctx, 'payments', 'Payment successful', `${formatPaise(payablePaise)} to ${terms.merchantName} from ${goal.name}.`, '/history');
  return voucher?.title ?? null;
}

const insufficient = (goal: Goal, needed: number) =>
  badRequest('INSUFFICIENT_POCKET', `${goal.name} has ${formatPaise(goal.savedPaise)}, which is ${formatPaise(needed - goal.savedPaise)} short.`);

export async function pay(ctx: Ctx, input: PaymentInput): Promise<PaymentResult> {
  await lockWallet(ctx);
  const goal = await lockGoal(ctx, input.goalId);
  if (goal.status === 'archived') throw conflict('GOAL_ARCHIVED', 'Restore this pocket before paying from it.');
  const { merchant, offer, quote } = await price(ctx, input.merchantId, input.amountPaise, input.offerId);
  if (goal.savedPaise < quote.payablePaise) throw insufficient(goal, quote.payablePaise);

  const succeeded = input.outcome === 'success';
  const terms: StoredTerms = {
    merchantName: merchant.name,
    cashbackPaise: quote.cashbackPaise,
    coins: quote.coins,
    voucherRewardId: quote.givesVoucher ? offer!.rewardId : null,
  };
  const transactionId = await recordTransaction(ctx, {
    type: 'payment',
    status: input.outcome,
    description: { success: `Paid ${merchant.name}`, pending: `Payment to ${merchant.name}`, failed: `Payment to ${merchant.name} failed` }[input.outcome],
    amountPaise: quote.payablePaise,
    walletDeltaPaise: succeeded ? -quote.payablePaise : 0,
    goalId: goal.id,
    merchantId: merchant.id,
    offerId: quote.offerApplied ? offer!.id : null,
    metadata: {
      ...terms,
      listPaise: quote.listPaise,
      discountPaise: quote.discountPaise,
      failureReason: input.outcome === 'failed' ? 'The demo bank declined this payment.' : null,
    },
  });
  if (quote.offerApplied && input.outcome !== 'failed') {
    // A pending payment holds the activation, so it cannot back two purchases.
    await ctx.tx.query(`UPDATE offer_activations SET status = 'used', transaction_id = $3 WHERE user_id = $1 AND offer_id = $2 AND status = 'active'`, [
      ctx.userId, offer!.id, transactionId,
    ]);
  }
  let voucherTitle: string | null = null;
  if (succeeded) voucherTitle = await capture(ctx, transactionId, goal, quote.payablePaise, terms);
  if (input.outcome === 'failed') await notify(ctx, 'payments', 'Payment failed', `${formatPaise(quote.payablePaise)} to ${merchant.name} did not go through. No money left your pocket.`, '/history');
  return { transaction: await findTransaction(ctx, transactionId), goal, coinsEarned: succeeded ? quote.coins : 0, voucherTitle };
}

async function lockPayment({ tx, userId }: Ctx, id: string) {
  const row = await tx.one<{ status: Transaction['status']; type: string; amountPaise: number; goalId: string; merchantId: string | null; offerId: string | null; metadata: StoredTerms }>(
    `SELECT status, type, amount_paise AS "amountPaise", goal_id AS "goalId", merchant_id AS "merchantId", offer_id AS "offerId", metadata
     FROM transactions WHERE id = $1 AND user_id = $2 FOR UPDATE`,
    [id, userId],
  );
  if (!row || row.type !== 'payment') throw notFound('That payment');
  return row;
}

/** Finishes a pending payment. The balance is checked again, because it may have been spent meanwhile. */
export async function settlePayment(ctx: Ctx, transactionId: string, outcome: 'success' | 'failed'): Promise<PaymentResult> {
  const { tx } = ctx;
  await lockWallet(ctx);
  const payment = await lockPayment(ctx, transactionId);
  if (payment.status !== 'pending') throw conflict('PAYMENT_SETTLED', 'This payment has already been settled.');
  const goal = await lockGoal(ctx, payment.goalId);

  let failureReason: string | null = null;
  if (outcome === 'failed') failureReason = 'The demo bank declined this payment.';
  else if (goal.savedPaise < payment.amountPaise) failureReason = `${goal.name} no longer had enough money for this payment.`;

  let voucherTitle: string | null = null;
  if (failureReason) {
    await tx.query(
      `UPDATE transactions SET status = 'failed', description = $2, metadata = metadata || jsonb_build_object('failureReason', $3::text), updated_at = now() WHERE id = $1`,
      [transactionId, `Payment to ${payment.metadata.merchantName} failed`, failureReason],
    );
    // Give the offer back, unless it has been activated again since.
    await tx.query(
      `UPDATE offer_activations a SET status = 'active', transaction_id = NULL WHERE transaction_id = $1
       AND NOT EXISTS (SELECT 1 FROM offer_activations b WHERE b.user_id = a.user_id AND b.offer_id = a.offer_id AND b.status = 'active')`,
      [transactionId],
    );
    await notify(ctx, 'payments', 'Payment failed', `${failureReason} No money left your pocket.`, '/history');
  } else {
    await tx.query(`UPDATE transactions SET status = 'success', description = $2, wallet_delta_paise = -amount_paise, updated_at = now() WHERE id = $1`, [
      transactionId, `Paid ${payment.metadata.merchantName}`,
    ]);
    voucherTitle = await capture(ctx, transactionId, goal, payment.amountPaise, payment.metadata);
  }
  return {
    transaction: await findTransaction(ctx, transactionId),
    goal,
    coinsEarned: failureReason ? 0 : payment.metadata.coins,
    voucherTitle,
  };
}

/** Returns the full amount to the pocket it came from and undoes the purchase rewards. */
export async function refundPayment(ctx: Ctx, transactionId: string): Promise<{ transaction: Transaction; goal: Goal; cashbackReversedPaise: number }> {
  const { tx, userId } = ctx;
  const wallet = await lockWallet(ctx);
  const payment = await lockPayment(ctx, transactionId);
  if (payment.status === 'refunded') throw conflict('ALREADY_REFUNDED', 'This payment has already been refunded.');
  if (payment.status !== 'success') throw conflict('NOT_REFUNDABLE', 'Only successful payments can be refunded.');
  const goal = await lockGoal(ctx, payment.goalId);
  const { merchantName } = payment.metadata;

  const refundId = await recordTransaction(ctx, {
    type: 'refund',
    description: `Refund from ${merchantName}`,
    amountPaise: payment.amountPaise,
    walletDeltaPaise: payment.amountPaise,
    goalId: goal.id,
    merchantId: payment.merchantId,
    parentId: transactionId,
    metadata: { merchantName },
  });
  await tx.query(`UPDATE transactions SET status = 'refunded', updated_at = now() WHERE id = $1`, [transactionId]);
  await changeGoal(ctx, goal, payment.amountPaise, refundId, 'refund');
  await changeWallet(ctx, { balance: payment.amountPaise, unallocated: 0 });
  if (goal.status === 'archived') {
    await tx.query(`UPDATE savings_goals SET status = 'paused' WHERE id = $1`, [goal.id]);
    goal.status = 'paused';
  }

  const cashback = await tx.one<{ id: string; amount: number; status: string }>(
    'SELECT id, amount_paise AS amount, status FROM cashback_records WHERE transaction_id = $1 AND user_id = $2 FOR UPDATE',
    [transactionId, userId],
  );
  let cashbackReversedPaise = 0;
  if (cashback && cashback.status !== 'rejected') {
    await tx.query(`UPDATE cashback_records SET status = 'rejected', reason = 'The payment was refunded.', resolved_at = now() WHERE id = $1`, [cashback.id]);
  }
  if (cashback?.status === 'confirmed') {
    // Cashback already paid out is taken back: from unallocated first, then from the refunded pocket.
    cashbackReversedPaise = cashback.amount;
    const fromUnallocated = Math.min(wallet.unallocatedPaise, cashback.amount);
    const fromGoal = cashback.amount - fromUnallocated;
    const reversalId = await recordTransaction(ctx, {
      type: 'cashback',
      description: `Cashback reversed: ${merchantName}`,
      amountPaise: cashback.amount,
      walletDeltaPaise: -cashback.amount,
      goalId: fromGoal > 0 ? goal.id : null,
      merchantId: payment.merchantId,
      parentId: transactionId,
      metadata: { merchantName, reversal: true },
    });
    await changeWallet(ctx, { balance: -cashback.amount, unallocated: -fromUnallocated });
    if (fromGoal > 0) await changeGoal(ctx, goal, -fromGoal, reversalId, 'reversal');
  }

  const earned = await tx.one<{ delta: number }>(`SELECT delta FROM dreamcoins_ledger WHERE user_id = $1 AND kind = 'purchase' AND ref = $2`, [userId, transactionId]);
  if (earned) {
    // Coins already spent are forgiven rather than pushing the balance below zero.
    const take = Math.min(earned.delta, await coinBalance(ctx));
    if (take > 0) await changeCoins(ctx, -take, 'reversal', transactionId, `Purchase refunded: ${merchantName}`);
  }
  await tx.query(`UPDATE reward_redemptions SET status = 'void' WHERE user_id = $1 AND transaction_id = $2 AND source = 'offer' AND status = 'active'`, [userId, transactionId]);
  await notify(ctx, 'payments', 'Refund complete', `${formatPaise(payment.amountPaise)} from ${merchantName} is back in ${goal.name}.`, `/pockets/${goal.id}`);
  return { transaction: await findTransaction(ctx, transactionId), goal, cashbackReversedPaise };
}
