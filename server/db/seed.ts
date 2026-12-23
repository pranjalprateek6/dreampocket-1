import { randomBytes } from 'node:crypto';
import type { GoalInput } from '../../shared/schemas.ts';
import { config } from '../config.ts';
import { createAccount, hashPassword } from '../services/auth.ts';
import type { Ctx } from '../services/context.ts';
import { allocate, createGoal, deposit } from '../services/goals.ts';
import { upgrade } from '../services/membership.ts';
import { pay } from '../services/payments.ts';
import type { Database, Tx } from './client.ts';
import { seedCatalogue } from './migrate.ts';

const exists = (tx: Tx, email: string) => tx.one<{ id: string }>('SELECT id FROM users WHERE lower(email) = lower($1)', [email]);

interface Sample {
  name: string;
  plus: boolean;
  deposit: number;
  daysAgo: number;
  goals: (Pick<GoalInput, 'name' | 'category' | 'icon' | 'tone'> & { target: number; saved: number })[];
  payment?: { merchantId: string; rupees: number; outcome: 'success' | 'pending' };
}

/** Fictional customers, so the admin dashboard has something to show. They cannot sign in. */
const SAMPLES: Sample[] = [
  {
    name: 'Meera Iyer', plus: true, deposit: 48000, daysAgo: 21,
    goals: [
      { name: 'MacBook for college', category: 'education', icon: 'laptop', tone: 'sky', target: 90000, saved: 27000 },
      { name: 'Rainy day fund', category: 'emergency', icon: 'shield', tone: 'forest', target: 60000, saved: 16000 },
    ],
    payment: { merchantId: 'metro-mart', rupees: 1200, outcome: 'success' },
  },
  {
    name: 'Kabir Khan', plus: false, deposit: 15000, daysAgo: 12,
    goals: [{ name: 'Royal Enfield down payment', category: 'vehicle', icon: 'bike', tone: 'pista', target: 40000, saved: 11000 }],
    payment: { merchantId: 'zomato', rupees: 650, outcome: 'success' },
  },
  {
    name: 'Ananya Das', plus: true, deposit: 32000, daysAgo: 6,
    goals: [
      { name: 'Ladakh in June', category: 'travel', icon: 'mountain', tone: 'blush', target: 45000, saved: 22500 },
      { name: 'Camera', category: 'technology', icon: 'camera', tone: 'coral', target: 55000, saved: 6000 },
    ],
    payment: { merchantId: 'skytrips', rupees: 4500, outcome: 'pending' },
  },
  { name: 'Rohan Patil', plus: false, deposit: 5000, daysAgo: 3, goals: [{ name: 'Headphones', category: 'technology', icon: 'headphones', tone: 'lilac', target: 8000, saved: 3200 }] },
];

async function seedSample(tx: Tx, sample: Sample, email: string): Promise<void> {
  const userId = await createAccount(tx, { email, fullName: sample.name, passwordHash: await hashPassword(randomBytes(24).toString('base64')) });
  const ctx: Ctx = { tx, userId };
  if (sample.plus) await upgrade(ctx);
  await deposit(ctx, sample.deposit * 100);
  let first: string | undefined;
  for (const { target, saved, ...goal } of sample.goals) {
    const created = await createGoal(ctx, { ...goal, description: '', targetPaise: target * 100, targetDate: null });
    await allocate(ctx, created.id, saved * 100);
    first ??= created.id;
  }
  if (sample.payment) {
    await pay(ctx, { merchantId: sample.payment.merchantId, amountPaise: sample.payment.rupees * 100, offerId: null, goalId: first!, outcome: sample.payment.outcome });
  }
  // Spread the history out so the charts are not one spike on installation day.
  const shift = `- make_interval(days => ${sample.daysAgo})`;
  await tx.query(`UPDATE users SET created_at = created_at ${shift} WHERE id = $1`, [userId]);
  await tx.query(`UPDATE savings_goals SET created_at = created_at ${shift} WHERE user_id = $1`, [userId]);
  await tx.query(`UPDATE transactions SET created_at = created_at ${shift} WHERE user_id = $1`, [userId]);
  await tx.query(`UPDATE savings_allocations SET created_at = created_at ${shift} WHERE user_id = $1`, [userId]);
}

/** Catalogue, demo customer, administrator and sample customers. Safe to run again: existing accounts are left alone. */
export async function seed(db: Database, options: { samples?: boolean } = {}): Promise<void> {
  await seedCatalogue(db);

  await db.asSystem(async (tx) => {
    if (await exists(tx, config.demo.email)) return;
    const id = await createAccount(tx, { email: config.demo.email, passwordHash: await hashPassword(config.demo.password), fullName: 'Aarav Sharma', isDemo: true });
    await tx.query('SELECT app.load_demo_data($1)', [id]);
  });

  const { password } = config.admin;
  if (password) {
    await db.asSystem(async (tx) => {
      if (await exists(tx, config.admin.email)) return;
      await createAccount(tx, { email: config.admin.email, passwordHash: await hashPassword(password), fullName: 'DreamPocket Admin', role: 'admin' });
    });
  } else {
    console.warn('No administrator was created. On a public site or a hosted database, choose your own ADMIN_PASSWORD first.');
  }

  if (options.samples === false) return;
  for (const sample of SAMPLES) {
    const email = `${sample.name.toLowerCase().replace(' ', '.')}@sample.dreampocket.test`;
    await db.asSystem(async (tx) => {
      if (!(await exists(tx, email))) await seedSample(tx, sample, email);
    });
  }
}
