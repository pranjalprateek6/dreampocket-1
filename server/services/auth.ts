import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { LoginInput, ProfileInput, SignupInput } from '../../shared/schemas.ts';
import type { CurrentUser } from '../../shared/types.ts';
import { config } from '../config.ts';
import type { Tx } from '../db/client.ts';
import { AppError, badRequest, conflict } from '../lib/errors.ts';
import { getSetting, notify, type Ctx } from './context.ts';
import { changeCoins } from './rewards.ts';

export const hashPassword = (password: string) => bcrypt.hash(password, config.bcryptCost);
/** Compared against when the email is unknown, so both cases take the same time. */
const decoyHash = bcrypt.hashSync(randomBytes(16).toString('hex'), config.bcryptCost);
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

const USER_QUERY = `SELECT u.id, u.email, u.role, u.is_demo AS "isDemo", u.created_at AS "createdAt", p.full_name AS "fullName", p.avatar_url AS "avatarUrl",
  p.theme, p.notify_savings AS "notifySavings", p.notify_rewards AS "notifyRewards", p.notify_payments AS "notifyPayments"
  FROM users u JOIN profiles p ON p.user_id = u.id`;

/** Creates an account with an empty wallet. No identity documents are asked for. Runs as system. */
export async function createAccount(
  tx: Tx,
  input: { email: string; passwordHash: string; fullName: string; role?: 'user' | 'admin'; isDemo?: boolean },
): Promise<string> {
  const user = await tx.one<{ id: string }>(
    `INSERT INTO users (email, password_hash, role, is_demo) VALUES ($1, $2, $3, $4) ON CONFLICT (lower(email)) DO NOTHING RETURNING id`,
    [input.email, input.passwordHash, input.role ?? 'user', input.isDemo ?? false],
  );
  if (!user) throw conflict('EMAIL_TAKEN', 'An account with this email already exists. Log in instead.');
  await tx.query('INSERT INTO profiles (user_id, full_name) VALUES ($1, $2)', [user.id, input.fullName]);
  await tx.query('INSERT INTO wallets (user_id) VALUES ($1)', [user.id]);
  return user.id;
}

export async function signUp(tx: Tx, input: SignupInput, passwordHash: string): Promise<string> {
  const userId = await createAccount(tx, { ...input, passwordHash });
  const ctx: Ctx = { tx, userId };
  const bonus = await getSetting(tx, 'welcome_bonus_coins');
  await changeCoins(ctx, bonus, 'promotion', 'welcome', 'Welcome bonus');
  await notify(ctx, 'account', 'Welcome to DreamPocket', `Your wallet is a simulation, so experiment freely. ${bonus} DreamCoins are waiting for you.`, '/rewards');
  return userId;
}

export async function verifyLogin(tx: Tx, input: LoginInput): Promise<string> {
  const user = await tx.one<{ id: string; hash: string }>('SELECT id, password_hash AS hash FROM users WHERE lower(email) = $1', [input.email]);
  const ok = await bcrypt.compare(input.password, user?.hash ?? decoyHash);
  if (!user || !ok) throw new AppError(401, 'BAD_CREDENTIALS', 'That email and password do not match. Check both and try again.');
  return user.id;
}

export async function startSession(tx: Tx, userId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + config.sessionDays * 86_400_000);
  // Only a hash is stored: a leaked database cannot be used to sign in.
  await tx.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [hashToken(token), userId, expiresAt]);
  await tx.query('UPDATE users SET last_login_at = now() WHERE id = $1', [userId]);
  return { token, expiresAt };
}

export const endSession = (tx: Tx, token: string) => tx.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);

export const userForToken = (tx: Tx, token: string) =>
  tx.one<CurrentUser>(`${USER_QUERY} JOIN sessions s ON s.user_id = u.id WHERE s.token_hash = $1 AND s.expires_at > now()`, [hashToken(token)]);

export async function getUser(tx: Tx, userId: string): Promise<CurrentUser> {
  return (await tx.one<CurrentUser>(`${USER_QUERY} WHERE u.id = $1`, [userId]))!;
}

/** Changes the password and signs out every other device. Runs as system. */
export async function changePassword(tx: Tx, userId: string, currentToken: string, input: { current: string; next: string }): Promise<{ ok: true }> {
  const user = await tx.one<{ hash: string; isDemo: boolean }>('SELECT password_hash AS hash, is_demo AS "isDemo" FROM users WHERE id = $1', [userId]);
  if (user!.isDemo) throw conflict('DEMO_ACCOUNT', 'The shared demo account keeps its password so everyone can use it.');
  if (!(await bcrypt.compare(input.current, user!.hash))) throw badRequest('WRONG_PASSWORD', 'Your current password is not right.');
  await tx.query('UPDATE users SET password_hash = $2 WHERE id = $1', [userId, await hashPassword(input.next)]);
  await tx.query('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [userId, hashToken(currentToken)]);
  return { ok: true };
}

const PROFILE_FIELDS = {
  fullName: 'full_name', avatarUrl: 'avatar_url', theme: 'theme',
  notifySavings: 'notify_savings', notifyRewards: 'notify_rewards', notifyPayments: 'notify_payments',
} as const;

export async function updateProfile({ tx, userId }: Ctx, input: ProfileInput): Promise<CurrentUser> {
  const fields = (Object.keys(PROFILE_FIELDS) as (keyof typeof PROFILE_FIELDS)[]).filter((k) => input[k] !== undefined);
  if (fields.length > 0) {
    await tx.query(
      `UPDATE profiles SET ${fields.map((k, i) => `${PROFILE_FIELDS[k]} = $${i + 2}`).join(', ')}, updated_at = now() WHERE user_id = $1`,
      [userId, ...fields.map((k) => input[k])],
    );
  }
  return getUser(tx, userId);
}
