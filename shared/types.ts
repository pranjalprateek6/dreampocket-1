import type { ChallengeKind, DealCategory, Frequency, GoalCategory, GoalIcon, GoalTone, OfferKind } from './constants.ts';
import type { Quote } from './payments.ts';

/** Shapes the API returns. Timestamps are ISO strings; money is whole paise. */

export type Theme = 'dark' | 'light' | 'system';
export type PlanId = 'free' | 'plus';

export interface CurrentUser {
  id: string;
  email: string;
  role: 'user' | 'admin';
  isDemo: boolean;
  createdAt: string;
  fullName: string;
  avatarUrl: string | null;
  theme: Theme;
  notifySavings: boolean;
  notifyRewards: boolean;
  notifyPayments: boolean;
}

export interface Wallet {
  balancePaise: number;
  unallocatedPaise: number;
}

export type GoalStatus = 'active' | 'paused' | 'completed' | 'archived';
export interface Goal {
  id: string;
  name: string;
  description: string;
  category: GoalCategory;
  icon: GoalIcon;
  tone: GoalTone;
  targetPaise: number;
  savedPaise: number;
  targetDate: string | null;
  status: GoalStatus;
  createdAt: string;
  completedAt: string | null;
}
export interface GoalMilestone {
  percent: number;
  coins: number;
  rewardTitle: string | null;
  claimedAt: string | null;
}
export interface GoalActivity {
  id: number;
  kind: string;
  deltaPaise: number;
  balanceAfterPaise: number;
  createdAt: string;
  description: string;
}
export interface GoalDetail {
  goal: Goal;
  milestones: GoalMilestone[];
  activity: GoalActivity[];
  autoSave: AutoSaveRule[];
  /** Average saved per week over the last 8 weeks, for the finish estimate. */
  weeklyPacePaise: number;
}

export type TransactionType = 'deposit' | 'allocation' | 'reallocation' | 'payment' | 'refund' | 'cashback' | 'redemption';
export type TransactionStatus = 'success' | 'pending' | 'failed' | 'refunded';
export interface Transaction {
  id: string;
  type: TransactionType;
  status: TransactionStatus;
  description: string;
  amountPaise: number;
  walletDeltaPaise: number;
  coins: number;
  goalId: string | null;
  goalName: string | null;
  /** The look of the pocket involved, so a list can show it. */
  goalIcon: GoalIcon | null;
  goalTone: GoalTone | null;
  fromGoalId: string | null;
  fromGoalName: string | null;
  merchantId: string | null;
  metadata: {
    merchantName?: string;
    listPaise?: number;
    discountPaise?: number;
    cashbackPaise?: number;
    failureReason?: string | null;
    reversal?: boolean;
  };
  cashbackStatus: CashbackStatus | null;
  createdAt: string;
  updatedAt: string;
}
export interface TransactionPage {
  items: Transaction[];
  page: number;
  pages: number;
  total: number;
}

export interface AutoSaveRule {
  id: string;
  goalId: string;
  goalName: string;
  goalStatus: GoalStatus;
  amountPaise: number;
  frequency: Frequency;
  source: 'unallocated' | 'topup';
  active: boolean;
  nextRunAt: string;
  lastRunAt: string | null;
  lastResult: string | null;
}

export interface Coins {
  balance: number;
  earned: number;
  redeemed: number;
}
export interface CoinEntry {
  id: number;
  delta: number;
  balanceAfter: number;
  kind: string;
  description: string;
  createdAt: string;
}

export interface Reward {
  id: string;
  title: string;
  brand: string;
  category: DealCategory;
  description: string;
  coinCost: number;
  stock: number | null;
  validDays: number;
  plusOnly: boolean;
  active: boolean;
}
export interface Voucher {
  id: string;
  title: string;
  brand: string;
  category: DealCategory;
  description: string;
  source: 'coins' | 'milestone' | 'offer';
  coinsSpent: number;
  code: string;
  status: 'active' | 'used' | 'expired' | 'void';
  issuedAt: string;
  expiresAt: string;
  usedAt: string | null;
}
export interface RewardsView {
  coins: Coins;
  rewards: Reward[];
  vouchers: Voucher[];
  milestones: { percent: number; coins: number; rewardTitle: string | null }[];
}

export interface Merchant {
  id: string;
  name: string;
  category: DealCategory;
  cashbackBps: number;
  cashbackCapPaise: number;
  active: boolean;
}
export interface Offer {
  id: string;
  merchantId: string;
  merchantName: string;
  title: string;
  description: string;
  terms: string;
  category: DealCategory;
  kind: OfferKind;
  rateBps: number;
  flatPaise: number;
  maxBenefitPaise: number;
  minSpendPaise: number;
  rewardId: string | null;
  rewardTitle: string | null;
  usesPerUser: number;
  plusOnly: boolean;
  active: boolean;
  endsAt: string | null;
  activated: boolean;
  timesUsed: number;
}
export type CashbackStatus = 'pending' | 'confirmed' | 'rejected';
export interface CashbackRecord {
  id: string;
  transactionId: string;
  merchantName: string;
  amountPaise: number;
  status: CashbackStatus;
  reason: string | null;
  confirmAfter: string;
  createdAt: string;
  resolvedAt: string | null;
}
export interface PaymentQuote extends Quote {
  coins: number;
}

export interface Challenge {
  id: string;
  title: string;
  description: string;
  kind: ChallengeKind;
  amountPaise: number;
  target: number;
  durationDays: number;
  rewardCoins: number;
  plusOnly: boolean;
  active: boolean;
}
export interface ChallengeView extends Challenge {
  enrolment: {
    id: string;
    status: 'active' | 'completed' | 'expired';
    progress: number;
    joinedAt: string;
    deadline: string;
    completedAt: string | null;
    /** Amount saved in the current day or week, for the daily and weekly challenges. */
    currentPaise: number | null;
  } | null;
}

export interface Plan {
  id: PlanId;
  name: string;
  pricePaise: number;
  maxActiveGoals: number | null;
}
export interface Subscription {
  id: string;
  planId: PlanId;
  status: 'active' | 'cancelled' | 'expired';
  pricePaise: number;
  startedAt: string;
  currentPeriodEnd: string;
  cancelledAt: string | null;
}
export interface MembershipView {
  plan: Plan;
  plans: Plan[];
  current: Subscription | null;
  history: Subscription[];
  activeGoals: number;
  coinMultiplierPercent: number;
}

export interface Notification {
  id: string;
  kind: 'savings' | 'rewards' | 'payments' | 'account';
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface Overview {
  wallet: Wallet;
  goals: Goal[];
  coins: Coins;
  plan: Plan;
  streak: { days: number; savedToday: boolean; bonusEvery: number; bonusCoins: number };
  activeVouchers: number;
  affordableRewards: number;
  weekly: ChallengeView | null;
  offers: Offer[];
  recent: Transaction[];
  unread: number;
  autoSave: { activeRules: number; nextRunAt: string | null };
  pendingCashback: number;
}

export interface PaymentResult {
  transaction: Transaction;
  goal: Goal;
  coinsEarned: number;
  voucherTitle: string | null;
}

/** What a savings action set off, so the interface can celebrate exactly what happened. */
export interface SaveResult {
  goal: Goal;
  milestones: { percent: number; coins: number; voucherTitle: string | null }[];
  challenges: { title: string; coins: number }[];
  streakBonus: number;
}

// ---------------------------------------------------------------- administrator
export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: 'user' | 'admin';
  isDemo: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  planId: PlanId;
  balancePaise: number;
  goals: number;
  coins: number;
}
export interface AdminOverview {
  users: number;
  plusMembers: number;
  walletPaise: number;
  savedPaise: number;
  activeGoals: number;
  pendingCashbackPaise: number;
  coinsOutstanding: number;
  daily: { day: string; savedPaise: number; spentPaise: number }[];
  categories: { category: GoalCategory; savedPaise: number; goals: number }[];
  audit: { id: number; action: string; entity: string; entityId: string | null; adminName: string | null; createdAt: string }[];
}
export type AdminTransaction = Transaction & { userName: string; userEmail: string };
export type AdminGoal = Goal & { userId: string; userName: string };
export type AdminCashback = CashbackRecord & { userName: string };
export type AdminSubscription = Subscription & { userId: string; userName: string };
export interface AppSetting {
  key: string;
  value: number;
  label: string;
  description: string;
}
export interface MilestoneConfig {
  percent: number;
  coins: number;
  rewardId: string | null;
  active: boolean;
}
