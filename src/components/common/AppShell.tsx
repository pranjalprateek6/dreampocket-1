import { ArrowLeftRight, Bell, House, IndianRupee, Settings2, UserRound, WalletCards, type LucideIcon } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import type { Overview } from '@shared/types';
import { useAuth } from '@/context/AuthContext';
import { ShellToneContext } from '@/context/ShellTone';
import { useResource } from '@/hooks/useResource';
import { cn } from '@/lib/cn';
import type { FieldTone } from '@/lib/objects';
import { Avatar } from './Avatar';
import { Logo, LogoMark } from './Logo';
import { Skeleton } from './States';
import { ThemeToggle } from './ThemeToggle';

const primary: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/home', label: 'Home', icon: House },
  { to: '/pockets', label: 'Pockets', icon: WalletCards },
  { to: '/pay', label: 'Pay', icon: IndianRupee },
  { to: '/history', label: 'History', icon: ArrowLeftRight },
  { to: '/profile', label: 'Profile', icon: UserRound },
];
const desktop = [...primary.slice(0, 4), { to: '/rewards', label: 'Rewards' }, { to: '/deals', label: 'Deals' }];

export const SimulationNote = ({ className }: { className?: string }) => (
  <p className={cn('text-label text-muted', className)}>Simulation only. No real money is held or moved.</p>
);

/** Moves to the top of each new screen and fades it in. A pocket that is growing into its page brings its own movement. */
export function PageTransition() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0); // braces matter: browsers now return a promise here, which React would treat as clean-up
  }, [pathname]);
  return (
    <div key={pathname} className="page-enter">
      <Suspense fallback={<Skeleton className="h-64" />}>
        <Outlet />
      </Suspense>
    </div>
  );
}

const skip = 'sr-only z-50 rounded-full bg-accent px-5 py-3 font-[650] text-on-accent focus:not-sr-only focus:fixed focus:left-4 focus:top-4';
export const SkipLink = () => <a href="#main" className={skip}>Skip to content</a>;

export function AppShell() {
  const [tone, setTone] = useState<FieldTone | null>(null);
  return (
    <ShellToneContext value={setTone}>
      <div className="flex min-h-dvh flex-col">
        <SkipLink />
        <TopBar tone={tone} />
        <div className="@container flex-1">
          <main id="main" className="mx-auto w-full max-w-[1320px] px-5 pb-16 sm:px-8 lg:px-12 lg:pb-24">
            <PageTransition />
          </main>
        </div>
        <footer className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center justify-between gap-4 px-5 pb-32 pt-8 sm:px-8 lg:px-12 lg:pb-10">
          <SimulationNote />
          <Link to="/profile/help" className="text-label text-muted underline decoration-field-line hover:text-ink">Help and support</Link>
        </footer>
        <BottomBar />
      </div>
    </ShellToneContext>
  );
}

function TopBar({ tone }: { tone: FieldTone | null }) {
  const { user } = useAuth();
  const unread = useResource<Overview>('/overview').data?.unread ?? 0;
  return (
    <header data-tone={tone ?? undefined} className={cn('sticky top-0 z-30 transition-colors duration-300', tone ? 'field' : 'bg-ground')}>
      <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-3 px-5 sm:px-8 lg:h-[84px] lg:px-12">
        <Link to="/home" aria-label="DreamPocket" className="mr-auto flex items-center gap-3 rounded-full lg:mr-8">
          <Logo className="max-sm:hidden" />
          <span className="sm:hidden"><LogoMark size={36} /></span>
          <span className="rounded-full bg-raised px-3 py-1 text-caption font-[650] leading-5">Demo</span>
        </Link>
        <nav aria-label="Main" className="mr-auto hidden gap-1 lg:flex">
          {desktop.map(({ to, label }) => (
            <NavLink key={to} to={to} className={({ isActive }) => cn('flex min-h-11 items-center rounded-full px-4 text-body transition-colors duration-150', isActive ? 'font-[700] text-accent-ink' : 'font-[550] text-ink hover:bg-raised')}>
              {label}
            </NavLink>
          ))}
        </nav>
        {user?.role === 'admin' && <Link to="/admin" aria-label="Admin" title="Admin" className="grid size-11 place-items-center rounded-full hover:bg-raised max-sm:hidden"><Settings2 size={22} aria-hidden /></Link>}
        <ThemeToggle />
        <Link to="/notifications" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} className="relative grid size-11 place-items-center rounded-full transition-[background-color,scale] duration-150 hover:bg-raised active:scale-[0.96]">
          <Bell size={22} aria-hidden />
          {unread > 0 && <span className="num absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[12px] font-[700] leading-none text-on-accent">{unread}</span>}
        </Link>
        <Link to="/profile" aria-label="Profile" className="flex items-center rounded-full transition-[scale] duration-150 active:scale-[0.96] max-lg:hidden"><Avatar name={user?.fullName || 'You'} url={user?.avatarUrl ?? null} size={44} /></Link>
      </div>
    </header>
  );
}

function BottomBar() {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ground pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {primary.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink to={to} className={({ isActive }) => cn('flex min-h-[68px] flex-col items-center justify-center gap-1 text-caption transition-colors duration-150', isActive ? 'font-[700] text-accent-ink' : 'font-[550] text-muted')}>
              <Icon size={24} aria-hidden /> {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
