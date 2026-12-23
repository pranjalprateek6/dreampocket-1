import { Router } from 'express';
import { z } from 'zod';
import {
  allocateSchema, autoSaveSchema, depositSchema, goalActionSchema, goalEditSchema, goalSchema, historySchema, moveSchema, paymentSchema, profileSchema,
  quoteSchema, settleSchema,
} from '../../shared/schemas.ts';
import type { Database } from '../db/client.ts';
import { forbidden } from '../lib/errors.ts';
import { handle, handleOnce, parse, uuidParam } from '../lib/http.ts';
import { updateProfile } from '../services/auth.ts';
import { createAutoSave, deleteAutoSave, listAutoSave, runAutoSave, setAutoSaveActive } from '../services/autosave.ts';
import { joinChallenge, listChallenges } from '../services/challenges.ts';
import { activateOffer, findOffer, listCashback, listMerchants, listOffers } from '../services/deals.ts';
import { allocate, changeGoalStatus, createGoal, deposit, editGoal, goalDetail, listGoals, move } from '../services/goals.ts';
import { findTransaction, listTransactions } from '../services/history.ts';
import { cancel, endNow, membershipView, upgrade } from '../services/membership.ts';
import { listNotifications, markNotificationsRead, overview, runDueWork } from '../services/overview.ts';
import { pay, quotePayment, refundPayment, settlePayment } from '../services/payments.ts';
import { coinHistory, markVoucherUsed, redeemReward, rewardsView } from '../services/rewards.ts';

export function customerRoutes(db: Database): Router {
  const r = Router();

  r.get('/overview', async (req, _res, next) => {
    const userId = req.user!.id;
    await db.asActor({ userId, role: req.user!.role }, (tx) => runDueWork({ tx, userId }));
    next();
  }, handle(db, overview));

  // Wallet and pockets
  r.post('/wallet/deposit', handleOnce(db, (ctx, req) => deposit(ctx, parse(depositSchema, req.body).amountPaise)));
  r.get('/goals', handle(db, (ctx) => listGoals(ctx, true)));
  r.post('/goals', handleOnce(db, (ctx, req) => createGoal(ctx, parse(goalSchema, req.body))));
  r.post('/goals/move', handleOnce(db, (ctx, req) => {
    const v = parse(moveSchema, req.body);
    return move(ctx, v.fromGoalId, v.toGoalId, v.amountPaise);
  }));
  r.get('/goals/:id', handle(db, (ctx, req) => goalDetail(ctx, uuidParam(req))));
  r.patch('/goals/:id', handle(db, (ctx, req) => editGoal(ctx, uuidParam(req), parse(goalEditSchema, req.body))));
  r.post('/goals/:id/allocate', handleOnce(db, (ctx, req) => allocate(ctx, uuidParam(req), parse(allocateSchema, req.body).amountPaise)));
  r.post('/goals/:id/status', handleOnce(db, (ctx, req) => changeGoalStatus(ctx, uuidParam(req), parse(goalActionSchema, req.body).action)));

  // Auto Save
  r.get('/autosave', handle(db, listAutoSave));
  r.post('/autosave', handleOnce(db, (ctx, req) => createAutoSave(ctx, parse(autoSaveSchema, req.body))));
  r.patch('/autosave/:id', handle(db, (ctx, req) => setAutoSaveActive(ctx, uuidParam(req), parse(z.object({ active: z.boolean() }), req.body).active)));
  r.delete('/autosave/:id', handle(db, (ctx, req) => deleteAutoSave(ctx, uuidParam(req))));
  r.post('/autosave/:id/run', handleOnce(db, (ctx, req) => runAutoSave(ctx, uuidParam(req))));

  // Payments and history
  r.get('/merchants', handle(db, listMerchants));
  r.post('/payments/quote', handle(db, (ctx, req) => quotePayment(ctx, parse(quoteSchema, req.body))));
  r.post('/payments', handleOnce(db, (ctx, req) => pay(ctx, parse(paymentSchema, req.body))));
  r.post('/payments/:id/settle', handleOnce(db, (ctx, req) => settlePayment(ctx, uuidParam(req), parse(settleSchema, req.body).outcome)));
  r.post('/payments/:id/refund', handleOnce(db, (ctx, req) => refundPayment(ctx, uuidParam(req))));
  r.get('/transactions', handle(db, (ctx, req) => listTransactions(ctx, parse(historySchema, req.query))));
  r.get('/transactions/:id', handle(db, (ctx, req) => findTransaction(ctx, uuidParam(req))));

  // Rewards, deals and challenges
  r.get('/rewards', handle(db, rewardsView));
  r.post('/rewards/:id/redeem', handleOnce(db, (ctx, req) => redeemReward(ctx, String(req.params.id))));
  r.post('/vouchers/:id/use', handleOnce(db, (ctx, req) => markVoucherUsed(ctx, uuidParam(req))));
  r.get('/coins', handle(db, coinHistory));
  r.get('/offers', handle(db, listOffers));
  r.get('/offers/:id', handle(db, (ctx, req) => findOffer(ctx, String(req.params.id))));
  r.post('/offers/:id/activate', handle(db, (ctx, req) => activateOffer(ctx, String(req.params.id))));
  r.get('/cashback', handle(db, listCashback));
  r.get('/challenges', handle(db, listChallenges));
  r.post('/challenges/:id/join', handleOnce(db, (ctx, req) => joinChallenge(ctx, String(req.params.id))));

  // Membership, notifications and profile
  r.get('/membership', handle(db, membershipView));
  r.post('/membership/upgrade', handleOnce(db, upgrade));
  r.post('/membership/cancel', handleOnce(db, cancel));
  r.post('/membership/end', handleOnce(db, endNow));
  r.get('/notifications', handle(db, listNotifications));
  r.post('/notifications/read', handle(db, (ctx, req) => markNotificationsRead(ctx, parse(z.object({ id: z.uuid().nullable().default(null) }), req.body).id)));
  r.patch('/profile', handle(db, (ctx, req) => updateProfile(ctx, parse(profileSchema, req.body))));

  r.post('/demo/reset', async (req, res) => {
    if (!req.user!.isDemo) throw forbidden('NOT_DEMO', 'Only the demo account can be reset to sample data.');
    await db.asSystem((tx) => tx.query('SELECT app.load_demo_data($1)', [req.user!.id]));
    res.json({ ok: true });
  });
  return r;
}
