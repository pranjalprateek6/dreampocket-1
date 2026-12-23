import type { ChallengeInput, MerchantInput, OfferInput, RewardInput } from '@shared/schemas';
import type { AppSetting, Challenge, Merchant, MilestoneConfig, Offer, Plan, Reward } from '@shared/types';
import { http } from './http';

export interface AdminConfig {
  plans: Plan[];
  settings: AppSetting[];
  milestones: MilestoneConfig[];
  rewards: Reward[];
  merchants: Merchant[];
  offers: Offer[];
  challenges: Challenge[];
}

/** Creates when there is no id, updates when there is. */
const save = <T>(path: string) => (input: T, id: string | null) =>
  id ? http.put(`/admin/${path}/${encodeURIComponent(id)}`, input) : http.post(`/admin/${path}`, input);

export const admin = {
  saveOffer: save<OfferInput>('offers'),
  saveReward: save<RewardInput>('rewards'),
  saveChallenge: save<ChallengeInput>('challenges'),
  saveMerchant: save<MerchantInput>('merchants'),
  savePlan: (id: string, input: { pricePaise: number; maxActiveGoals: number | null }) => http.put(`/admin/plans/${id}`, input),
  saveSetting: (key: string, value: number) => http.put(`/admin/settings/${key}`, { value }),
  saveMilestone: (percent: number, input: Omit<MilestoneConfig, 'percent'>) => http.put(`/admin/milestones/${percent}`, input),
  resolveCashback: (id: string, decision: 'confirmed' | 'rejected') => http.post(`/admin/cashback/${id}`, { decision }),
  goalAction: (id: string, action: 'pause' | 'resume' | 'archive' | 'restore') => http.post(`/admin/goals/${id}/status`, { action }),
  subscription: (userId: string, action: 'grant' | 'expire') => http.post(`/admin/users/${userId}/subscription`, { action }),
  adjustCoins: (userId: string, input: { delta: number; reason: string }) => http.post(`/admin/users/${userId}/coins`, input),
  resetDemo: () => http.post('/admin/demo/reset'),
};
