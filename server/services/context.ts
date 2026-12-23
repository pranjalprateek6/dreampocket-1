import type { Tx } from '../db/client.ts';

/** The customer a service call acts for, inside one open database transaction. */
export interface Ctx {
  tx: Tx;
  userId: string;
}

export async function getSetting(tx: Tx, key: string): Promise<number> {
  const row = await tx.one<{ value: number }>('SELECT value FROM app_settings WHERE key = $1', [key]);
  if (!row) throw new Error(`Missing app setting: ${key}`);
  return row.value;
}

const PREFERENCE = { savings: 'notify_savings', rewards: 'notify_rewards', payments: 'notify_payments' } as const;

export async function notify(
  { tx, userId }: Ctx,
  kind: 'savings' | 'rewards' | 'payments' | 'account',
  title: string,
  body: string,
  link: string | null = null,
): Promise<void> {
  if (kind !== 'account') {
    const allowed = await tx.one(`SELECT 1 FROM profiles WHERE user_id = $1 AND ${PREFERENCE[kind]}`, [userId]);
    if (!allowed) return;
  }
  await tx.query('INSERT INTO notifications (user_id, kind, title, body, link) VALUES ($1, $2, $3, $4, $5)', [userId, kind, title, body, link]);
}
