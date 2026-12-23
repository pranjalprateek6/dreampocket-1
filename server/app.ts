import fs from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { config } from './config.ts';
import type { Database } from './db/client.ts';
import { AppError } from './lib/errors.ts';
import { errorHandler, requireAdmin, requireUser } from './lib/http.ts';
import { listPlans } from './services/membership.ts';
import { adminRoutes } from './routes/admin.ts';
import { authRoutes, loadSession } from './routes/auth.ts';
import { customerRoutes } from './routes/customer.ts';

export function createApp(db: Database, options: { rateLimit?: boolean; staticDir?: string } = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          styleSrc: ["'self'", "'unsafe-inline'"], // the motion library animates inline styles
          scriptSrc: ["'self'"],
          connectSrc: ["'self'"],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests: config.cookieSecure ? [] : null,
        },
      },
      strictTransportSecurity: config.cookieSecure,
    }),
  );

  const api = express.Router();
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  api.get('/health', async (_req, res) => {
    await db.asSystem((tx) => tx.query('SELECT 1'));
    res.json({ ok: true, database: db.kind });
  });
  // The welcome page shows prices before anyone has an account.
  api.get('/plans', async (_req, res) => {
    res.json(await db.asSystem(listPlans));
  });
  // Browsers cannot attach this header across sites without a CORS grant, and none is given.
  api.use((req, _res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD' || req.get('X-Requested-With') === 'dreampocket') return next();
    next(new AppError(403, 'CROSS_SITE', 'This request did not come from DreamPocket.'));
  });
  api.use(express.json({ limit: '300kb' }));
  api.use(loadSession(db));
  api.use('/auth', authRoutes(db, options.rateLimit ?? true));
  api.use('/admin', requireAdmin, adminRoutes(db));
  api.use(requireUser, customerRoutes(db));
  api.use((_req, _res, next) => next(new AppError(404, 'NOT_FOUND', 'This address does not exist.')));
  app.use('/api', api);

  const index = options.staticDir && path.join(options.staticDir, 'index.html');
  if (index && fs.existsSync(index)) {
    app.use(express.static(options.staticDir!, { index: false, maxAge: '1h' }));
    app.get('/{*path}', (_req, res) => res.set('Cache-Control', 'no-cache').sendFile(index));
  }
  app.use(errorHandler);
  return app;
}
