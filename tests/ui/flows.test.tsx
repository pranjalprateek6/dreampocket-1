import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import type { PaymentQuote, PaymentResult } from '../../shared/types.ts';
import { App } from '../../src/App.tsx';
import { DataProvider } from '../../src/context/DataContext.tsx';
import { useAction } from '../../src/hooks/useAction.ts';
import { clearCache } from '../../src/lib/cache.ts';
import { Pay } from '../../src/pages/payments/Pay.tsx';
import { savings } from '../../src/services/customer.ts';
import { customer, fakeApi, goal, merchant, noOffers } from './api.ts';

beforeEach(() => {
  clearCache();
  sessionStorage.setItem('dp-splash', 'seen');
});

describe('money actions', () => {
  const setup = () => renderHook(() => useAction(savings.deposit), { wrapper: DataProvider });

  it('sends one request for a double click', async () => {
    const calls = fakeApi({ 'POST /wallet/deposit': { body: {} } });
    const { result } = setup();
    await act(async () => {
      await Promise.all([result.current.run(100), result.current.run(100)]);
    });
    expect(calls).toHaveLength(1);
  });

  it('retries a lost request with the same key, so it cannot run twice', async () => {
    let online = false;
    const calls = fakeApi({ 'POST /wallet/deposit': () => (online ? { body: {} } : 'offline') });
    const { result } = setup();
    await act(async () => void (await result.current.run(100)));
    expect(result.current.error?.code).toBe('OFFLINE');
    online = true;
    await act(async () => void (await result.current.run(100)));
    expect(result.current.error).toBeNull();
    expect(calls[1].key).toBe(calls[0].key);
  });

  it('uses a new key after a definite refusal, and for a different amount', async () => {
    const calls = fakeApi({ 'POST /wallet/deposit': { status: 422, body: { error: { code: 'INVALID_INPUT', message: 'No.' } } } });
    const { result } = setup();
    await act(async () => void (await result.current.run(100)));
    await act(async () => void (await result.current.run(100)));
    await act(async () => void (await result.current.run(200)));
    expect(new Set(calls.map((c) => c.key)).size).toBe(3);
  });
});

describe('paying from a pocket', () => {
  const quote: PaymentQuote = { listPaise: 200_000, discountPaise: 0, payablePaise: 200_000, cashbackPaise: 10_000, offerApplied: false, givesVoucher: false, coins: 200 };
  const base = {
    'GET /merchants': { body: [merchant] },
    'GET /offers': { body: noOffers },
    'GET /goals': { body: [goal()] },
    'POST /payments/quote': { body: quote },
  };
  async function toReview() {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/pay']}><DataProvider><Pay /></DataProvider></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: /Gaming Store/ }));
    await user.type(screen.getByLabelText(/Amount to pay/), '2000');
    await user.click(screen.getByRole('button', { name: 'Choose a pocket' }));
    await user.click(await screen.findByRole('radio', { name: /PS5/ }));
    await user.click(screen.getByRole('button', { name: 'Review payment' }));
    return user;
  }

  it('summarises the example from the brief before anything is paid', async () => {
    const calls = fakeApi(base);
    await toReview();
    const row = (label: string) => screen.getByText(label).nextElementSibling;
    expect(row('Available balance')).toHaveTextContent('₹5,000');
    expect(row('Remaining balance')).toHaveTextContent('₹3,000');
    expect(row('Demo cashback')).toHaveTextContent('₹100');
    expect(calls.some((c) => c.path === '/payments')).toBe(false);
  });

  it('never shows success when the server refuses the payment', async () => {
    fakeApi({ ...base, 'POST /payments': { status: 409, body: { error: { code: 'INSUFFICIENT_BALANCE', message: 'PS5 holds only ₹1,000.' } } } });
    const user = await toReview();
    await user.click(screen.getByRole('button', { name: 'Pay ₹2,000' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('PS5 holds only ₹1,000.');
    expect(screen.queryByText('Payment successful')).not.toBeInTheDocument();
  });

  it('says so when the simulated bank declines', async () => {
    const declined = {
      transaction: { id: 't1', type: 'payment', status: 'failed', amountPaise: 200_000, metadata: { merchantName: 'Gaming Store', failureReason: 'The demo bank declined this payment.' } },
      goal: goal(), coinsEarned: 0, voucherTitle: null,
    } as unknown as PaymentResult;
    fakeApi({ ...base, 'POST /payments': { body: declined } });
    const user = await toReview();
    await user.click(screen.getByRole('radio', { name: 'Decline' }));
    await user.click(screen.getByRole('button', { name: 'Pay ₹2,000' }));
    expect(await screen.findByText('Payment failed')).toBeVisible();
    expect(screen.getByText('No money left your pocket.')).toBeVisible();
  });
});

describe('who sees what', () => {
  const open = (path: string) => {
    window.history.pushState(null, '', path);
    render(<App />);
  };

  it('shows customers a missing page at the admin address', async () => {
    const calls = fakeApi({ 'GET /auth/me': { body: customer } });
    open('/admin');
    expect(await screen.findByText('This page does not exist')).toBeVisible();
    expect(calls.some((c) => c.path.startsWith('/admin'))).toBe(false);
  });

  it('sends visitors to onboarding, with all three ways in', async () => {
    fakeApi({ 'GET /auth/me': { body: null } });
    open('/home');
    expect(await screen.findByRole('heading', { name: 'Save for your dreams' })).toBeVisible();
    await waitFor(() => expect(window.location.pathname).toBe('/welcome'));
    for (const name of ['Get Started', 'Explore Demo', 'Login']) expect(screen.getAllByText(name)[0]).toBeVisible();
  });

  it('explains when the server is unreachable, and recovers', async () => {
    let online = false;
    fakeApi({ 'GET /auth/me': () => (online ? { body: null } : 'offline') });
    open('/login');
    const retry = await screen.findByRole('button', { name: 'Try again' });
    online = true;
    await userEvent.click(retry);
    expect(await screen.findByRole('heading', { name: 'Login' })).toBeVisible();
  });
});
