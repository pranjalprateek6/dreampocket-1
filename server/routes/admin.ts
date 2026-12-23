import { Router } from 'express';
import { adminSchemas, goalActionSchema } from '../../shared/schemas.ts';
import { config } from '../config.ts';
import type { Database } from '../db/client.ts';
import { notFound } from '../lib/errors.ts';
import { handle, parse, uuidParam } from '../lib/http.ts';
import * as admin from '../services/admin.ts';

export function adminRoutes(db: Database): Router {
  const r = Router();
  r.get('/overview', handle(db, admin.adminOverview));
  r.get('/users', handle(db, admin.adminUsers));
  r.post('/users/:id/coins', handle(db, (ctx, req) => admin.adminAdjustCoins(ctx, uuidParam(req), parse(adminSchemas.coins, req.body))));
  r.post('/users/:id/subscription', handle(db, (ctx, req) => admin.adminChangeSubscription(ctx, uuidParam(req), parse(adminSchemas.subscription, req.body).action)));
  r.get('/goals', handle(db, admin.adminGoals));
  r.post('/goals/:id/status', handle(db, (ctx, req) => admin.adminGoalAction(ctx, uuidParam(req), parse(goalActionSchema, req.body).action)));
  r.get('/transactions', handle(db, admin.adminTransactions));
  r.get('/cashback', handle(db, admin.adminCashback));
  r.post('/cashback/:id', handle(db, (ctx, req) => admin.adminResolveCashback(ctx, uuidParam(req), parse(adminSchemas.cashback, req.body).decision)));
  r.get('/subscriptions', handle(db, admin.adminSubscriptions));

  r.get('/config', handle(db, admin.adminConfig));
  r.put('/plans/:id', handle(db, (ctx, req) => admin.savePlan(ctx, String(req.params.id), parse(adminSchemas.plan, req.body))));
  r.put('/settings/:key', handle(db, (ctx, req) => admin.saveSetting(ctx, String(req.params.key), parse(adminSchemas.setting, req.body).value)));
  r.put('/milestones/:percent', handle(db, (ctx, req) => admin.saveMilestone(ctx, Number(req.params.percent) || 0, parse(adminSchemas.milestone, req.body))));
  r.post('/offers', handle(db, (ctx, req) => admin.saveOffer(ctx, parse(adminSchemas.offer, req.body), null)));
  r.put('/offers/:id', handle(db, (ctx, req) => admin.saveOffer(ctx, parse(adminSchemas.offer, req.body), String(req.params.id))));
  r.post('/rewards', handle(db, (ctx, req) => admin.saveReward(ctx, parse(adminSchemas.reward, req.body), null)));
  r.put('/rewards/:id', handle(db, (ctx, req) => admin.saveReward(ctx, parse(adminSchemas.reward, req.body), String(req.params.id))));
  r.post('/challenges', handle(db, (ctx, req) => admin.saveChallenge(ctx, parse(adminSchemas.challenge, req.body), null)));
  r.put('/challenges/:id', handle(db, (ctx, req) => admin.saveChallenge(ctx, parse(adminSchemas.challenge, req.body), String(req.params.id))));
  r.post('/merchants', handle(db, (ctx, req) => admin.saveMerchant(ctx, parse(adminSchemas.merchant, req.body), null)));
  r.put('/merchants/:id', handle(db, (ctx, req) => admin.saveMerchant(ctx, parse(adminSchemas.merchant, req.body), String(req.params.id))));

  r.post('/demo/reset', async (req, res) => {
    await db.asSystem(async (tx) => {
      const demo = await tx.one<{ id: string }>('SELECT id FROM users WHERE is_demo AND lower(email) = lower($1)', [config.demo.email]);
      if (!demo) throw notFound('The demo account');
      await tx.query('SELECT app.load_demo_data($1)', [demo.id]);
      await admin.audit({ tx, userId: req.user!.id }, 'reset', 'demo account', demo.id);
    });
    res.json({ ok: true });
  });
  return r;
}
