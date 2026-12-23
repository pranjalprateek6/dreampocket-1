import { LogOut } from 'lucide-react';
import { useCallback, useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router';
import { PageTransition, SimulationNote, SkipLink } from '@/components/common/AppShell';
import { Button } from '@/components/common/Button';
import { Logo } from '@/components/common/Logo';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { useAuth } from '@/context/AuthContext';
import { useAction } from '@/hooks/useAction';
import { cn } from '@/lib/cn';

const NAV: { to: string; label: string; end?: boolean }[] = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/goals', label: 'Goals' },
  { to: '/admin/transactions', label: 'Transactions' },
  { to: '/admin/cashback', label: 'Cashback' },
  { to: '/admin/offers', label: 'Offers' },
  { to: '/admin/rewards', label: 'Rewards' },
  { to: '/admin/challenges', label: 'Challenges' },
  { to: '/admin/membership', label: 'Membership' },
];

/** The administrator interface: the same type and colour as the customer app, set denser, and marked as admin on every screen. */
export function AdminShell() {
  const { logout } = useAuth();
  const leave = useAction(useCallback(() => logout(), [logout]));
  const nav = useRef<HTMLElement>(null);
  const { pathname } = useLocation();

  // Narrow screens scroll the tabs sideways, so bring the current one into view.
  useEffect(() => {
    const tab = nav.current?.querySelector<HTMLElement>('[aria-current=page]');
    if (nav.current && tab) nav.current.scrollLeft = tab.offsetLeft - (nav.current.clientWidth - tab.offsetWidth) / 2;
  }, [pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <header data-tone="ink" className="field sticky top-0 z-30">
        <div className="mx-auto max-w-[1440px]">
          <div className="flex h-[68px] items-center gap-3 px-5 sm:px-8">
            <NavLink to="/admin" end className="mr-auto flex items-center gap-3 rounded-full">
              <Logo className="max-[359px]:text-body!" />
              <span className="rounded-full bg-raised px-3 py-1 text-caption font-[650] leading-5">Admin</span>
            </NavLink>
            <span className="max-[379px]:hidden"><ThemeToggle /></span>
            <Button variant="quiet" size="sm" icon={LogOut} className="no-underline! sm:-mr-1" busy={leave.busy} onClick={() => leave.run()}><span className="max-sm:sr-only">Logout</span></Button>
          </div>
          {leave.error && <p role="alert" className="px-5 pb-2 text-label sm:px-8">{leave.error.message}</p>}
          <nav ref={nav} aria-label="Admin" className="relative flex gap-7 overflow-x-auto px-5 [scrollbar-width:none] sm:px-8">
            {NAV.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => cn('flex min-h-[52px] shrink-0 items-center border-b-3 transition-colors duration-150', isActive ? 'border-[#20c997] font-[700]' : 'border-transparent text-muted hover:text-ink')}>{label}</NavLink>
            ))}
          </nav>
        </div>
      </header>
      <div className="@container flex-1">
        <main id="main" className="mx-auto w-full min-w-0 max-w-[1440px] px-5 pb-16 pt-9 sm:px-8 [&_header]:pt-0! [&_h1]:text-figure!">
          <PageTransition />
        </main>
      </div>
      <SimulationNote className="mx-auto w-full max-w-[1440px] px-5 pb-8 sm:px-8" />
    </div>
  );
}
