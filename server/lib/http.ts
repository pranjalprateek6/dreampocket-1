import { createHash } from 'node:crypto';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { z } from 'zod';
import type { CurrentUser } from '../../shared/types.ts';
import type { Actor, Database } from '../db/client.ts';
import type { Ctx } from '../services/context.ts';
import { AppError } from './errors.ts';

declare module 'express-serve-static-core' {
  interface Request {
    user?: CurrentUser;
    sessionToken?: string;
  }
}

export const requireUser: RequestHandler = (req, _res, next) =>
  next(req.user ? undefined : new AppError(401, 'SIGNED_OUT', 'Log in to continue.'));

/** Administrator routes look like missing pages to everyone else. */
export const requireAdmin: RequestHandler = (req, _res, next) =>
  next(req.user?.role === 'admin' ? undefined : new AppError(404, 'NOT_FOUND', 'This page does not exist.'));

const isUuid = (v: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);

/** Reads a path parameter that must be a UUID. Anything else is simply not found. */
export function uuidParam(req: Request, name = 'id'): string {
  const value = String(req.params[name]);
  if (!isUuid(value)) throw new AppError(404, 'NOT_FOUND', 'That item was not found.');
  return value;
}

/** Runs `fn` in one database transaction as the signed-in person and sends what it returns. */
export function handle(db: Database, fn: (ctx: Ctx, req: Request) => Promise<unknown>): RequestHandler {
  return async (req, res) => {
    const actor: Actor = { userId: req.user!.id, role: req.user!.role };
    res.json(await db.asActor(actor, (tx) => fn({ tx, userId: actor.userId }, req)));
  };
}

/**
 * Like handle, but safe to retry. The key and the money movement commit together, so a
 * repeated or double-clicked request returns the first answer and changes nothing.
 */
export function handleOnce(db: Database, fn: (ctx: Ctx, req: Request) => Promise<unknown>): RequestHandler {
  return handle(db, async (ctx, req) => {
    const key = req.get('Idempotency-Key');
    if (!key || key.length < 8 || key.length > 100) {
      throw new AppError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'This request needs an Idempotency-Key header.');
    }
    const hash = createHash('sha256').update(`${req.method} ${req.originalUrl} ${JSON.stringify(req.body ?? null)}`).digest('hex');
    // A concurrent twin waits here until the first commits, then finds its row.
    const fresh = await ctx.tx.one('INSERT INTO idempotency_keys (user_id, key, request_hash) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING key', [ctx.userId, key, hash]);
    if (!fresh) {
      const previous = await ctx.tx.one<{ hash: string; response: unknown }>(
        'SELECT request_hash AS hash, response FROM idempotency_keys WHERE user_id = $1 AND key = $2',
        [ctx.userId, key],
      );
      if (previous!.hash !== hash) throw new AppError(409, 'IDEMPOTENCY_KEY_REUSED', 'This key was already used for a different request.');
      return previous!.response;
    }
    const result = await fn(ctx, req);
    await ctx.tx.query('UPDATE idempotency_keys SET response = $3 WHERE user_id = $1 AND key = $2', [ctx.userId, key, JSON.stringify(result)]);
    return result;
  });
}

export function parse<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value ?? {});
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  throw new AppError(422, 'INVALID_INPUT', issue.message);
}

/** Turns any error into a safe JSON answer. Unexpected ones are logged and never described to the client. */
export function errorHandler(error: unknown, _req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) return next(error);
  if (error instanceof AppError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  const status = (error as { status?: number }).status;
  if (status === 413) {
    res.status(413).json({ error: { code: 'TOO_LARGE', message: 'That upload is too large.' } });
  } else if (status === 400) {
    res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'The request could not be read.' } });
  } else {
    console.error(error);
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong on our side. Nothing was changed. Try again.' } });
  }
}
