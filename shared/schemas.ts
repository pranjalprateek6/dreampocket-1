import { z } from 'zod';
import { CHALLENGE_KINDS, DEAL_CATEGORIES, FREQUENCIES, GOAL_CATEGORIES, GOAL_ICONS, GOAL_TONES, HISTORY_FILTERS, OFFER_KINDS } from './constants.ts';
import { MAX_AMOUNT_PAISE } from './money.ts';

/** Validation rules shared by the browser forms and the API, so both always agree. */

export const amountPaise = z
  .number({ error: 'Enter an amount.' })
  .int('Use at most two decimal places.')
  .positive('Enter an amount above ₹0.')
  .max(MAX_AMOUNT_PAISE, 'The most you can use at once is ₹1,00,00,000.');

export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter an email address like name@example.com.'));

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .refine((v) => new TextEncoder().encode(v).length <= 72, 'Use a shorter password.')
  .regex(/[a-z]/, 'Add a lowercase letter.')
  .regex(/[A-Z]/, 'Add an uppercase letter.')
  .regex(/\d/, 'Add a number.');

export const signupSchema = z.object({
  fullName: z.string().trim().min(1, 'Enter your name.').max(80, 'Use 80 characters or fewer.'),
  email: emailSchema,
  password: passwordSchema,
});
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, 'Enter your password.').max(200) });
export const changePasswordSchema = z.object({ current: z.string().min(1, 'Enter your current password.').max(200), next: passwordSchema });

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

export const goalSchema = z.object({
  name: z.string().trim().min(1, 'Give your goal a name.').max(60, 'Use 60 characters or fewer.'),
  description: z.string().trim().max(300, 'Use 300 characters or fewer.').default(''),
  category: z.enum(GOAL_CATEGORIES),
  icon: z.enum(GOAL_ICONS),
  tone: z.enum(GOAL_TONES),
  targetPaise: amountPaise,
  targetDate: z.iso.date('Choose a date.').refine((d) => d > today(), 'Choose a date after today.').nullable(),
});
/** Editing may keep a target date that has since passed. */
export const goalEditSchema = goalSchema.extend({ targetDate: z.iso.date('Choose a date.').nullable() });

export const depositSchema = z.object({ amountPaise });
export const allocateSchema = z.object({ amountPaise });
export const moveSchema = z
  .object({ fromGoalId: z.uuid(), toGoalId: z.uuid().nullable(), amountPaise })
  .refine((v) => v.fromGoalId !== v.toGoalId, { path: ['toGoalId'], message: 'Choose a different pocket.' });
export const goalActionSchema = z.object({ action: z.enum(['pause', 'resume', 'archive', 'restore', 'complete']) });

export const autoSaveSchema = z.object({
  goalId: z.uuid('Choose a pocket.'),
  amountPaise,
  frequency: z.enum(FREQUENCIES),
  source: z.enum(['unallocated', 'topup']),
});

export const quoteSchema = z.object({
  merchantId: z.string().min(1).max(100),
  amountPaise,
  offerId: z.string().max(100).nullable().default(null),
});
export const paymentSchema = quoteSchema.extend({
  goalId: z.uuid(),
  /** The demo has no real bank, so the person chooses how the pretend one answers. */
  outcome: z.enum(['success', 'pending', 'failed']),
});
export const settleSchema = z.object({ outcome: z.enum(['success', 'failed']) });

export const historySchema = z.object({
  filter: z.enum(HISTORY_FILTERS).default('all'),
  q: z.string().trim().max(80).default(''),
  goalId: z.uuid().optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export const profileSchema = z.object({
  fullName: signupSchema.shape.fullName.optional(),
  avatarUrl: z
    .string()
    .max(200_000, 'Choose a smaller picture.')
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/, 'Use a PNG, JPEG or WebP picture.')
    .nullable()
    .optional(),
  theme: z.enum(['dark', 'light', 'system']).optional(),
  notifySavings: z.boolean().optional(),
  notifyRewards: z.boolean().optional(),
  notifyPayments: z.boolean().optional(),
});

// ---------------------------------------------------------------- administrator forms
const text = (max: number) => z.string().trim().max(max);
const wholePaise = z.number().int().min(0).max(MAX_AMOUNT_PAISE);
const coins = z.number().int().min(0).max(1_000_000);

export const adminSchemas = {
  plan: z.object({ pricePaise: wholePaise, maxActiveGoals: z.number().int().min(1).max(1000).nullable() }),
  setting: z.object({ value: z.number().int().min(0).max(1_000_000) }),
  milestone: z.object({ coins, rewardId: z.string().max(100).nullable(), active: z.boolean() }),
  merchant: z.object({
    name: text(60).min(1, 'Enter a name.'),
    category: z.enum(DEAL_CATEGORIES),
    cashbackBps: z.number().int().min(0).max(5000, 'Use 50% or less.'),
    cashbackCapPaise: wholePaise,
    active: z.boolean(),
  }),
  offer: z
    .object({
      merchantId: z.string().min(1, 'Choose a merchant.').max(100),
      title: text(80).min(1, 'Enter a title.'),
      description: text(300),
      terms: text(300),
      category: z.enum(DEAL_CATEGORIES),
      kind: z.enum(OFFER_KINDS),
      rateBps: z.number().int().min(0).max(5000, 'Use 50% or less.'),
      flatPaise: wholePaise,
      maxBenefitPaise: wholePaise,
      minSpendPaise: wholePaise,
      rewardId: z.string().max(100).nullable(),
      usesPerUser: z.number().int().min(1).max(1000),
      plusOnly: z.boolean(),
      active: z.boolean(),
    })
    .superRefine((v, ctx) => {
      const fail = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
      if ((v.kind === 'cashback_percent' || v.kind === 'discount_percent') && v.rateBps === 0) fail('rateBps', 'Enter a percentage above 0.');
      if (v.kind === 'cashback_flat' && v.flatPaise === 0) fail('flatPaise', 'Enter an amount above ₹0.');
      if (v.kind === 'cashback_flat' && v.minSpendPaise < v.flatPaise) fail('minSpendPaise', 'Minimum spend must be at least the cashback amount.');
      if (v.kind === 'voucher' && !v.rewardId) fail('rewardId', 'Choose the voucher to give.');
    }),
  reward: z.object({
    title: text(80).min(1, 'Enter a title.'),
    brand: text(60).min(1, 'Enter a brand.'),
    category: z.enum(DEAL_CATEGORIES),
    description: text(300),
    coinCost: z.number().int().min(1, 'Enter at least 1 DreamCoin.').max(1_000_000),
    stock: z.number().int().min(0).max(1_000_000).nullable(),
    validDays: z.number().int().min(1).max(730),
    plusOnly: z.boolean(),
    active: z.boolean(),
  }),
  challenge: z.object({
    title: text(80).min(1, 'Enter a title.'),
    description: text(300),
    kind: z.enum(CHALLENGE_KINDS),
    amountPaise: wholePaise,
    target: z.number().int().min(1).max(MAX_AMOUNT_PAISE),
    durationDays: z.number().int().min(1).max(730),
    rewardCoins: coins,
    plusOnly: z.boolean(),
    active: z.boolean(),
  }).superRefine((v, ctx) => {
    const fail = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    if ((v.kind === 'daily_amount' || v.kind === 'weekly_amount') && v.amountPaise === 0) fail('amountPaise', 'Enter an amount above ₹0.');
    if (v.kind === 'goal_percent' && v.target > 100) fail('target', 'Use 100% or less.');
    // A challenge nobody could finish in time is a mistake, not a challenge.
    if ((v.kind === 'daily_amount' || v.kind === 'streak') && v.target > v.durationDays) fail('durationDays', `Allow at least ${v.target} days.`);
    if (v.kind === 'weekly_amount' && v.target * 7 > v.durationDays) fail('durationDays', `Allow at least ${v.target * 7} days.`);
  }),
  cashback: z.object({ decision: z.enum(['confirmed', 'rejected']) }),
  subscription: z.object({ action: z.enum(['grant', 'expire']) }),
  coins: z.object({ delta: z.number().int().min(-1_000_000).max(1_000_000).refine((v) => v !== 0, 'Enter a number other than 0.'), reason: text(100).min(1, 'Enter a reason.') }),
};

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type GoalInput = z.infer<typeof goalSchema>;
export type AutoSaveInput = z.infer<typeof autoSaveSchema>;
export type PaymentInput = z.infer<typeof paymentSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type OfferInput = z.infer<typeof adminSchemas.offer>;
export type RewardInput = z.infer<typeof adminSchemas.reward>;
export type ChallengeInput = z.infer<typeof adminSchemas.challenge>;
export type MerchantInput = z.infer<typeof adminSchemas.merchant>;
