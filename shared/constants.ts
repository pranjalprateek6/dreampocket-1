export const GOAL_CATEGORIES = ['technology', 'gaming', 'travel', 'shopping', 'education', 'emergency', 'vehicle', 'other'] as const;
export const DEAL_CATEGORIES = ['electronics', 'fashion', 'food', 'gaming', 'travel', 'shopping'] as const;
export const MILESTONES = [10, 25, 50, 75, 100] as const;
export const GOAL_ICONS = [
  'target', 'gamepad', 'laptop', 'smartphone', 'headphones', 'camera', 'palmtree', 'plane', 'mountain', 'shopping-bag',
  'footprints', 'shirt', 'graduation', 'book', 'shield', 'heart', 'car', 'bike', 'home', 'gift',
] as const;
export const GOAL_TONES = ['ultramarine', 'sea', 'plum', 'forest', 'coral', 'marigold', 'blush', 'lilac', 'sky', 'pista'] as const;
export const FREQUENCIES = ['daily', 'weekly', 'monthly'] as const;
export const OFFER_KINDS = ['cashback_percent', 'cashback_flat', 'discount_percent', 'voucher'] as const;
export const CHALLENGE_KINDS = ['daily_amount', 'weekly_amount', 'streak', 'goal_percent', 'goal_complete', 'total_saved'] as const;
export const HISTORY_FILTERS = ['all', 'deposits', 'payments', 'savings', 'cashback', 'refunds', 'rewards'] as const;

export type GoalCategory = (typeof GOAL_CATEGORIES)[number];
export type DealCategory = (typeof DEAL_CATEGORIES)[number];
export type GoalIcon = (typeof GOAL_ICONS)[number];
export type GoalTone = (typeof GOAL_TONES)[number];
export type Frequency = (typeof FREQUENCIES)[number];
export type OfferKind = (typeof OFFER_KINDS)[number];
export type ChallengeKind = (typeof CHALLENGE_KINDS)[number];
export type HistoryFilter = (typeof HISTORY_FILTERS)[number];

export const GOAL_CATEGORY_LABELS: Record<GoalCategory, string> = {
  technology: 'Technology', gaming: 'Gaming', travel: 'Travel', shopping: 'Shopping', education: 'Education',
  emergency: 'Emergency fund', vehicle: 'Vehicle', other: 'Other',
};
export const DEAL_CATEGORY_LABELS: Record<DealCategory, string> = {
  electronics: 'Electronics', fashion: 'Fashion', food: 'Food', gaming: 'Gaming', travel: 'Travel', shopping: 'Shopping',
};
