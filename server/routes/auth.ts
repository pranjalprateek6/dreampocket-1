import { createHash } from 'node:crypto';
import { Router, type Request, type RequestHandler, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { changePasswordSchema, loginSchema, signupSchema } from '../../shared/schemas.ts';
import { config } from '../config.ts';
import type { Database } from '../db/client.ts';
import { AppError } from '../lib/errors.ts';
import { parse, requireUser } from '../lib/http.ts';
import { changePassword, endSession, getUser, hashPassword, signUp, startSession, userForToken, verifyLogin } from '../services/auth.ts';

// The __Host- prefix makes browsers insist on HTTPS and forbid other subdomains from setting it.
const COOKIE = config.cookieSecure ? '__Host-dp_session' : 'dp_session';
const cookieOptions = { httpOnly: true, secure: config.cookieSecure, sameSite: 'lax', path: '/' } as const;

function readCookie(header: string | undefined): string | undefined {
  const pair = header?.split(';').map((p) => p.trim()).find((p) => p.startsWith(`${COOKIE}=`));
  return pair?.slice(COOKIE.length + 1);
}

export const loadSession = (db: Database): RequestHandler => async (req, _res, next) => {
  const token = readCookie(req.headers.cookie);
  if (token) {
    req.user = await db.asSystem((tx) => userForToken(tx, token));
    req.sessionToken = token;
  }
  next();
};

export function authRoutes(db: Database, limited: boolean): Router {
  const router = Router();
  const limit = (max: number, skipSuccessfulRequests: boolean, keyGenerator?: (req: Request) => string): RequestHandler =>
    limited
      ? rateLimit({
          windowMs: 15 * 60_000, limit: max, skipSuccessfulRequests, ...(keyGenerator && { keyGenerator }), standardHeaders: true, legacyHeaders: false,
          validate: { trustProxy: false }, // TRUST_PROXY=all is a deliberate choice, explained in server/config.ts
          handler: (_req, _res, next) => next(new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many attempts. Wait 15 minutes and try again.')),
        })
      : (_req, _res, next) => next();

  async function signIn(res: Response, userId: string): Promise<void> {
    const { user, session } = await db.asSystem(async (tx) => ({ session: await startSession(tx, userId), user: await getUser(tx, userId) }));
    res.cookie(COOKIE, session.token, { ...cookieOptions, expires: session.expiresAt }).json(user);
  }

  router.get('/me', (req, res) => {
    res.json(req.user ?? null);
  });
  router.post('/signup', limit(20, false), async (req, res) => {
    const input = parse(signupSchema, req.body);
    const hash = await hashPassword(input.password); // slow on purpose, so kept outside the transaction
    await signIn(res, await db.asSystem((tx) => signUp(tx, input, hash)));
  });
  // Ten wrong passwords for each visitor, and thirty for each account in case someone fakes many addresses. Reaching
  // the second also keeps the owner from logging in for up to 15 minutes, though not from a session they already have.
  const account = (req: Request) =>
    createHash('sha256').update(String((req.body as { email?: unknown } | undefined)?.email).trim().toLowerCase()).digest('base64');
  router.post('/login', limit(10, true), limit(30, true, account), async (req, res) => {
    const input = parse(loginSchema, req.body);
    await signIn(res, await db.asSystem((tx) => verifyLogin(tx, input)));
  });
  router.post('/demo', limit(60, false), async (_req, res) => {
    const demo = await db.asSystem((tx) => tx.one<{ id: string }>('SELECT id FROM users WHERE is_demo AND lower(email) = lower($1)', [config.demo.email]));
    if (!demo) throw new AppError(503, 'NO_DEMO', 'The demo account has not been set up. Run npm run db:seed.');
    await signIn(res, demo.id);
  });
  router.post('/logout', async (req, res) => {
    if (req.sessionToken) await db.asSystem((tx) => endSession(tx, req.sessionToken!));
    res.clearCookie(COOKIE, cookieOptions).json({ ok: true });
  });
  router.post('/password', requireUser, limit(10, true), async (req, res) => {
    const input = parse(changePasswordSchema, req.body);
    res.json(await db.asSystem((tx) => changePassword(tx, req.user!.id, req.sessionToken!, input)));
  });
  return router;
}
