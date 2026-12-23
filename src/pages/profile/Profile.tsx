import { ChevronRight, LogOut, RotateCcw } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import type { MembershipView, RewardsView } from '@shared/types';
import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/common/Button';
import { Tag } from '@/components/common/Page';
import { ConfirmSheet } from '@/components/common/Sheet';
import { useAuth, useUser } from '@/context/AuthContext';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { formatNumber, plural } from '@/lib/format';
import { account, auth } from '@/services/customer';

function Row({ to, label, value }: { to: string; label: string; value?: string }) {
  return (
    <Link to={to} className="group flex min-h-[72px] items-center gap-4">
      <span className="flex-1 text-title font-[650] underline decoration-transparent transition-colors duration-150 group-hover:decoration-field-line">{label}</span>
      {value && <span className="num text-title text-muted">{value}</span>}
      <ChevronRight size={22} className="-mr-1 text-muted transition-transform duration-150 group-hover:translate-x-1" aria-hidden />
    </Link>
  );
}

export function Profile() {
  const user = useUser();
  const { logout, setUser } = useAuth();
  const navigate = useNavigate();
  const membership = useResource<MembershipView>('/membership');
  const rewards = useResource<RewardsView>('/rewards');
  const [sheet, setSheet] = useState<'reset' | 'logout' | null>(null);
  const reset = useAction(useCallback(async () => {
    await account.resetDemo();
    return auth.me();
  }, []), (me) => {
    if (me) setUser(me);
    setSheet(null);
    toast.success('Demo data restored');
    navigate('/home');
  });
  const leave = useAction(useCallback(() => logout(), [logout]));
  const plan = membership.data?.plan;

  return (
    <div className="grid gap-x-24 gap-y-10 pt-4 lg:grid-cols-[1fr_1.1fr] lg:pt-10">
      <title>Profile | DreamPocket</title>
      <header className="lg:sticky lg:top-[124px] lg:self-start">
        <Avatar name={user.fullName} url={user.avatarUrl} size={128} />
        <h1 className="loud mt-7 text-page [overflow-wrap:anywhere]">{user.fullName}</h1>
        <p className="mt-3 truncate text-title text-muted">{user.email}</p>
        {plan && <p className="mt-5"><Tag tint={plan.id === 'plus' ? 'good' : 'neutral'} className="px-4! py-1.5! text-label!">{plan.id === 'plus' ? 'Plus member' : 'Free member'}</Tag></p>}
      </header>
      <div>
        <div className="divide-y divide-line border-y border-line">
          <Row to="/profile/membership" label="Membership" value={plan?.id === 'plus' ? 'Plus' : 'Free'} />
          <Row to="/rewards/coins" label="DreamCoins" value={rewards.data && formatNumber(rewards.data.coins.balance)} />
          <Row to="/rewards" label="Rewards and vouchers" value={rewards.data && plural(rewards.data.vouchers.length, 'voucher')} />
          <Row to="/deals" label="Deals" />
          <Row to="/profile/settings" label="Settings" />
          <Row to="/profile/help" label="Help and support" />
          <Row to="/profile/about" label="About DreamPocket" />
          {user.role === 'admin' && <Row to="/admin" label="Admin dashboard" />}
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          {user.isDemo && <Button variant="secondary" icon={RotateCcw} onClick={() => setSheet('reset')}>Reset demo data</Button>}
          <Button variant="secondary" icon={LogOut} onClick={() => setSheet('logout')}>Logout</Button>
        </div>
      </div>
      <ConfirmSheet open={sheet === 'reset'} onClose={() => setSheet(null)} title="Reset demo data?" confirmLabel="Reset" danger busy={reset.busy} error={reset.error?.message} onConfirm={() => reset.run()}>
        Everything you changed in this demo account is replaced with the original sample: a ₹10,000 wallet, three pockets and 750 DreamCoins.
      </ConfirmSheet>
      <ConfirmSheet open={sheet === 'logout'} onClose={() => setSheet(null)} title="Log out?" confirmLabel="Logout" busy={leave.busy} error={leave.error?.message} onConfirm={() => leave.run()}>
        Your pockets and history will be here when you return.
      </ConfirmSheet>
    </div>
  );
}
