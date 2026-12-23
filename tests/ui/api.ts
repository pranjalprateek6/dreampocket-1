import { vi } from 'vitest';
import type { CurrentUser, Goal, Merchant, Offer } from '../../shared/types.ts';

export interface Call {
  method: string;
  path: string;
  key: string | null;
  body: unknown;
}
type Reply = { status?: number; body: unknown } | 'offline';

/** Answers the browser’s requests from a table, and records each one. */
export function fakeApi(routes: Record<string, Reply | ((call: Call) => Reply | Promise<Reply>)>) {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const call: Call = {
      method: init.method ?? 'GET',
      path: url.replace(/^\/api/, ''),
      key: new Headers(init.headers).get('Idempotency-Key'),
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    };
    calls.push(call);
    const route = routes[`${call.method} ${call.path}`];
    const reply = typeof route === 'function' ? await route(call) : (route ?? { status: 404, body: { error: { code: 'NOT_FOUND', message: `No answer set for ${call.method} ${call.path}` } } });
    if (reply === 'offline') throw new TypeError('Failed to fetch');
    return new Response(JSON.stringify(reply.body), { status: reply.status ?? 200, headers: { 'Content-Type': 'application/json' } });
  });
  return calls;
}

export const customer: CurrentUser = {
  id: '00000000-0000-4000-8000-000000000001', email: 'person@example.test', role: 'user', isDemo: false, fullName: 'Test Person', avatarUrl: null, theme: 'dark',
  notifySavings: true, notifyRewards: true, notifyPayments: true,
} as CurrentUser;

export const goal = (over: Partial<Goal> = {}): Goal => ({
  id: '00000000-0000-4000-8000-0000000000a1', name: 'PS5', description: '', category: 'gaming', icon: 'gamepad', tone: 'ultramarine', targetPaise: 5_000_000, savedPaise: 500_000,
  targetDate: null, status: 'active', createdAt: '2026-10-25T10:00:00Z', completedAt: null, ...over,
}) as Goal;

export const merchant: Merchant = { id: 'gaming-store', name: 'Gaming Store', category: 'gaming', cashbackBps: 500, cashbackCapPaise: 50_000, active: true };
export const noOffers: Offer[] = [];
