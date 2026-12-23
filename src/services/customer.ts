import type { AutoSaveInput, GoalInput, LoginInput, PaymentInput, ProfileInput, SignupInput } from '@shared/schemas';
import type {
  AutoSaveRule, CurrentUser, Goal, GoalStatus, MembershipView, Offer, PaymentQuote, PaymentResult, SaveResult, Transaction, Wallet,
} from '@shared/types';
import { http } from './http';

/**
 * Actions a customer can take. Those that move money, coins or membership take an
 * idempotency key first, so a retry after a lost connection can never run twice.
 */
export const auth = {
  me: () => http.get<CurrentUser | null>('/auth/me'),
  signup: (input: SignupInput) => http.post<CurrentUser>('/auth/signup', input),
  login: (input: LoginInput) => http.post<CurrentUser>('/auth/login', input),
  demo: () => http.post<CurrentUser>('/auth/demo'),
  logout: () => http.post('/auth/logout'),
  changePassword: (input: { current: string; next: string }) => http.post('/auth/password', input),
};

export const savings = {
  deposit: (key: string, amountPaise: number) => http.post<Wallet>('/wallet/deposit', { amountPaise }, key),
  createGoal: (key: string, input: GoalInput) => http.post<Goal>('/goals', input, key),
  editGoal: (id: string, input: GoalInput) => http.patch<SaveResult>(`/goals/${id}`, input),
  allocate: (key: string, goalId: string, amountPaise: number) => http.post<SaveResult>(`/goals/${goalId}/allocate`, { amountPaise }, key),
  move: (key: string, input: { fromGoalId: string; toGoalId: string | null; amountPaise: number }) => http.post<SaveResult>('/goals/move', input, key),
  setStatus: (key: string, goalId: string, action: 'pause' | 'resume' | 'archive' | 'restore' | 'complete') =>
    http.post<SaveResult & { goal: { status: GoalStatus } }>(`/goals/${goalId}/status`, { action }, key),
  createAutoSave: (key: string, input: AutoSaveInput) => http.post<AutoSaveRule>('/autosave', input, key),
  setAutoSave: (id: string, active: boolean) => http.patch<AutoSaveRule>(`/autosave/${id}`, { active }),
  deleteAutoSave: (id: string) => http.delete(`/autosave/${id}`),
  runAutoSave: (key: string, id: string) => http.post<{ saved: boolean; message: string }>(`/autosave/${id}/run`, undefined, key),
};

export const payments = {
  quote: (input: { merchantId: string; amountPaise: number; offerId: string | null }) => http.post<PaymentQuote>('/payments/quote', input),
  pay: (key: string, input: PaymentInput) => http.post<PaymentResult>('/payments', input, key),
  settle: (key: string, id: string, outcome: 'success' | 'failed') => http.post<PaymentResult>(`/payments/${id}/settle`, { outcome }, key),
  refund: (key: string, id: string) =>
    http.post<{ transaction: Transaction; goal: Goal; cashbackReversedPaise: number }>(`/payments/${id}/refund`, undefined, key),
};

export const rewards = {
  redeem: (key: string, id: string) => http.post<{ title: string; balance: number }>(`/rewards/${encodeURIComponent(id)}/redeem`, undefined, key),
  useVoucher: (key: string, id: string) => http.post(`/vouchers/${id}/use`, undefined, key),
  activateOffer: (id: string) => http.post<Offer>(`/offers/${encodeURIComponent(id)}/activate`),
  joinChallenge: (key: string, id: string) =>
    http.post<{ completed: SaveResult['challenges'] }>(`/challenges/${encodeURIComponent(id)}/join`, undefined, key),
};

export const account = {
  upgrade: (key: string) => http.post<MembershipView>('/membership/upgrade', undefined, key),
  cancel: (key: string) => http.post<MembershipView>('/membership/cancel', undefined, key),
  endNow: (key: string) => http.post<MembershipView>('/membership/end', undefined, key),
  updateProfile: (input: ProfileInput) => http.patch<CurrentUser>('/profile', input),
  markRead: (id: string | null) => http.post('/notifications/read', { id }),
  resetDemo: () => http.post('/demo/reset'),
};
