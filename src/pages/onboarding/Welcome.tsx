import { ArrowDown } from 'lucide-react';
import { useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react';
import { Link } from 'react-router';
import { DEAL_CATEGORIES, DEAL_CATEGORY_LABELS, type GoalTone } from '@shared/constants';
import { formatPaise } from '@shared/money';
import type { Plan } from '@shared/types';
import { SimulationNote } from '@/components/common/AppShell';
import { Button, ButtonLink } from '@/components/common/Button';
import { Logo } from '@/components/common/Logo';
import { AnimatedMoney } from '@/components/common/Money';
import { DreamObject, ObjectThumb, PaintedObject } from '@/components/objects/DreamObject';
import { MilestoneRuler } from '@/components/objects/MilestoneRuler';
import { useDemoLogin } from '@/hooks/useDemoLogin';
import { cn } from '@/lib/cn';
import { dealObject, OBJECT_TONE, OBJECTS, type ObjectName } from '@/lib/objects';
import { http } from '@/services/http';

const lakh = 100_000_00;
const DREAMS: { name: string; object: ObjectName; tone: GoalTone; target: number; start: number }[] = [
  { name: 'Goa trip', object: 'palm', tone: 'sea', target: 12_000_00, start: 0.7 },
  { name: 'Game console', object: 'controller', tone: 'ultramarine', target: 50_000_00, start: 0.4 },
  { name: 'New camera', object: 'camera', tone: 'coral', target: 80_000_00, start: 0.35 },
  { name: 'Electric scooter', object: 'scooter', tone: 'pista', target: lakh, start: 0.45 },
  { name: 'First home', object: 'house', tone: 'plum', target: 10 * lakh, start: 0.25 },
];
const wrap = 'mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-14';
const lead = 'max-w-[34ch] text-title leading-snug text-muted lg:text-[24px]';

export function Welcome() {
  const demo = useDemoLogin();
  const sections = useRef<(HTMLElement | null)[]>([]);
  const [current, setCurrent] = useState(0);
  const count = 5;

  // The dock's arrow always leads to the section after the one being read.
  useEffect(() => {
    const onScroll = () => {
      const line = window.innerHeight * 0.45;
      const at = sections.current.findLastIndex((s) => s && s.getBoundingClientRect().top <= line);
      setCurrent(Math.max(0, at));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const next = () => sections.current[current + 1]?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  const at = (i: number) => (el: HTMLElement | null) => {
    sections.current[i] = el;
  };

  return (
    <div className="@container">
      <title>DreamPocket: Save for what matters</title>
      <main>
        <Save ref={at(0)} />
        <Track ref={at(1)} />
        <Rewarded ref={at(2)} />
        <Spend ref={at(3)} />
        <Plans ref={at(4)} />
      </main>
      <footer className="overflow-hidden pb-36 pt-20 lg:pt-28">
        <div className={cn(wrap, 'flex flex-wrap items-end justify-between gap-x-16 gap-y-6')}>
          <p className="firm max-w-[24ch] text-heading">Save for what matters. Spend with purpose.</p>
          <div className="max-w-[52ch] text-muted">
            <p>DreamPocket is a prototype. It is not a bank, a wallet or a payment service, and it never asks for KYC, PAN or Aadhaar.</p>
            <SimulationNote className="mt-2 text-body" />
          </div>
        </div>
        <p aria-hidden className="loud mt-16 select-none whitespace-nowrap text-center text-[15.3cqw] leading-[0.8]">DreamPocket</p>
      </footer>

      <div className="fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 mx-auto flex w-fit max-w-[calc(100%-24px)] gap-1.5 rounded-full bg-[#080f1c] p-1.5 sm:bottom-6 lg:max-xl:left-[46%]" data-theme="dark">
        <ButtonLink to="/signup" className="px-5! max-[380px]:px-3! max-[380px]:text-label sm:px-7!">Get Started</ButtonLink>
        <Button variant="secondary" busy={demo.busy} onClick={demo.enter} className="px-5! max-[380px]:px-3! max-[380px]:text-label sm:px-7!">Explore Demo</Button>
        {current < count - 1 && (
          <button type="button" aria-label="Next" title="Next" onClick={next} className="grid size-[54px] shrink-0 place-items-center rounded-full text-ink transition-[background-color,scale] duration-150 hover:bg-(--button) active:scale-[0.96]"><ArrowDown size={22} aria-hidden /></button>
        )}
      </div>
    </div>
  );
}

/** Text on one side, a dream on the other. On phones the dream sits under the words. */
function Split({ children, picture, className }: { children: ReactNode; picture: ReactNode; className?: string }) {
  return (
    <div className={cn(wrap, 'grid flex-1 content-between gap-6 pb-28 lg:items-center lg:grid-cols-[1fr_1.15fr] lg:gap-10 lg:pb-14', className)}>
      <div className="grid gap-6 lg:gap-[clamp(18px,3.4dvh,32px)]">{children}</div>
      <div className="grid min-w-0 place-items-center">{picture}</div>
    </div>
  );
}

/** The product itself, first: choose a dream, move the slider, and it fills with colour. */
function Save({ ref }: { ref: Ref<HTMLElement> }) {
  const [dream, setDream] = useState(DREAMS[0]!);
  const [share, setShare] = useState(dream.start);
  const [held, setHeld] = useState(false);
  const saved = Math.round((dream.target * share) / 100_00) * 100_00;
  return (
    <section ref={ref} data-tone={dream.tone} className="field flex min-h-dvh flex-col transition-colors duration-500">
      <header className={cn(wrap, 'flex h-[72px] items-center justify-between lg:h-[min(92px,11dvh)]')}>
        <Logo />
        <Link to="/login" className="-mr-3 grid min-h-11 place-items-center rounded-full px-4 font-[650] transition-colors hover:bg-(--button)">Login</Link>
      </header>
      <Split picture={<DreamObject key={dream.object} name={dream.object} fill={share} motion={held ? 'follow' : 'rise'} eager className="-my-6 w-[max(150px,min(86vw,82dvh-330px))] lg:my-0 lg:w-[min(100%,82dvh)]" />}>
        <h1 className="loud text-[clamp(44px,min(14.4vw,9dvh),128px)] lg:text-[clamp(64px,min(9.2cqw,13.4dvh),156px)]">Save for your dreams</h1>
        <p className={cn(lead, 'max-lg:hidden')}>Give each thing you want a pocket of its own. It starts as bare plaster and fills with colour as you save.</p>
        <div className="max-w-[560px] max-lg:hidden"><Saver dream={dream} share={share} saved={saved} onShare={(v) => { setHeld(true); setShare(v); }} /></div>
        <Picker dream={dream} onPick={(d) => { setHeld(false); setDream(d); setShare(d.start); }} className="max-lg:hidden" />
      </Split>
      <div className={cn(wrap, '-mt-24 grid gap-3 pb-[104px] sm:pb-[116px] lg:hidden')}>
        <Saver dream={dream} share={share} saved={saved} onShare={(v) => { setHeld(true); setShare(v); }} />
        <Picker dream={dream} onPick={(d) => { setHeld(false); setDream(d); setShare(d.start); }} />
      </div>
    </section>
  );
}

function Saver({ dream, share, saved, onShare }: { dream: (typeof DREAMS)[number]; share: number; saved: number; onShare: (share: number) => void }) {
  return (
    <div>
      <p className="num flex items-baseline justify-between gap-4 text-title"><span className="font-[650]">{dream.name}</span><span><b className="font-[700]">{formatPaise(saved)}</b> <span className="text-muted">of {formatPaise(dream.target)}</span></span></p>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(share * 100)}
        aria-label={`Saved for ${dream.name}`}
        aria-valuetext={`${formatPaise(saved)} of ${formatPaise(dream.target)}`}
        onChange={(e) => onShare(Number(e.target.value) / 100)}
        className="saver mt-1"
        style={{ '--at': `${share * 100}%` } as CSSProperties}
      />
    </div>
  );
}

function Picker({ dream, onPick, className }: { dream: (typeof DREAMS)[number]; onPick: (d: (typeof DREAMS)[number]) => void; className?: string }) {
  return (
    <div role="group" aria-label="Choose a dream" className={cn('flex gap-2.5', className)}>
      {DREAMS.map((d) => (
        <button key={d.object} type="button" aria-label={d.name} title={d.name} aria-pressed={d === dream} onClick={() => onPick(d)} className={cn('min-w-0 rounded-[18px] outline-ink transition-[outline-color,scale] duration-150 active:scale-[0.96]', d === dream ? 'outline-3 outline-offset-2' : '')}>
          <ObjectThumb name={d.object} tone={d.tone} size={60} className="size-[min(60px,14.6vw)]! rounded-[18px]! shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.28)]" />
        </button>
      ))}
    </div>
  );
}

/** Scrolling is saving: the paint climbs past each milestone as the page moves. */
function Track({ ref }: { ref: Ref<HTMLElement> }) {
  const track = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] });
  const [share, setShare] = useState(0.06);
  useMotionValueEvent(scrollYProgress, 'change', (v) => setShare(Math.round(Math.min(1, 0.06 + v * 1.02) * 200) / 200));
  const fill = reduced ? 0.5 : share;
  const percent = Math.floor(fill * 100);
  const target = 6 * lakh;
  return (
    <section ref={ref} data-tone="marigold" className="field">
      <div ref={track} className={reduced ? '' : 'h-[240dvh]'}>
        <div className="sticky top-0 flex min-h-dvh flex-col pt-14 lg:pt-20">
          <Split
            className="max-lg:content-center max-lg:gap-12"
            picture={
              <div className="flex w-full max-w-[min(100%,86dvh)] justify-center">
                <DreamObject name="car" fill={fill} motion="follow" className="min-w-0 flex-1 max-lg:max-w-[42dvh]" />
                <MilestoneRuler name="car" percent={percent} className="h-auto!" />
              </div>
            }
          >
            <h2 className="loud text-display lg:text-[clamp(72px,min(8.6cqw,16dvh),146px)]">Track every milestone</h2>
            <p className={lead}>See what you have saved, what is left, and when you should get there.</p>
            <p className="num text-title"><b className="font-[700]">{formatPaise(Math.round((target * fill) / 1000_00) * 1000_00)}</b> <span className="text-muted">of {formatPaise(target)}</span></p>
          </Split>
        </div>
      </div>
    </section>
  );
}

function Rewarded({ ref }: { ref: Ref<HTMLElement> }) {
  return (
    <section ref={ref} data-tone="ink" className="field">
      <div className={cn(wrap, 'grid items-center gap-x-10 pt-20 lg:min-h-[92dvh] lg:grid-cols-[1.15fr_1fr] lg:pt-10')}>
        <PaintedObject name="coins" className="-my-[14%] w-full max-w-[86dvh] justify-self-center max-lg:order-2 max-lg:max-w-[460px]" />
        <div className="grid gap-6 lg:gap-8">
          <h2 className="loud text-display lg:text-[clamp(72px,min(8.6cqw,16dvh),146px)]">Get rewarded</h2>
          <p className={lead}>Reach a milestone, keep a saving streak or finish a challenge to earn DreamCoins. Then trade them for demo vouchers.</p>
          <p className="max-w-[44ch] text-muted">DreamCoins are points, not money. Every voucher and offer here is made up for the demonstration.</p>
        </div>
      </div>
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        {DEAL_CATEGORIES.map((c) => (
          <li key={c} data-tone={OBJECT_TONE[dealObject(c)]} className="field overflow-hidden px-5 pt-5 lg:px-6 lg:pt-6">
            <span className="text-title font-[650]">{DEAL_CATEGORY_LABELS[c]}</span>
            <PaintedObject name={dealObject(c)} className="mx-auto w-[min(100%,240px)]" />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A working payment in miniature. It is reversible, so people press it twice. */
function Spend({ ref }: { ref: Ref<HTMLElement> }) {
  const [paid, setPaid] = useState(false);
  const target = 8_000_00;
  const saved = paid ? 2_000_00 : 6_000_00;
  return (
    <section ref={ref} data-tone="blush" className="field flex min-h-dvh flex-col pt-16 lg:pt-10">
      <Split picture={<DreamObject name="sneaker" fill={saved / target} className="-my-10 w-[min(100%,46dvh)] lg:my-0 lg:w-[min(100%,88dvh)]" />}>
        <h2 className="loud text-display lg:text-[clamp(72px,min(8.6cqw,16dvh),146px)]">Spend with purpose</h2>
        <p className={lead}>Pick the pocket that pays. The colour drops by what you spend, and no other dream is touched.</p>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
          <p className="num" aria-live="polite">
            <AnimatedMoney paise={saved} className="loud block text-page" />
            <span className="text-muted">left for new shoes</span>
          </p>
          <Button onClick={() => setPaid(!paid)}>{paid ? 'Refund ₹4,000' : 'Pay ₹4,000'}</Button>
        </div>
      </Split>
    </section>
  );
}

/** One dream or many: the plans argue by picture. */
function Plans({ ref }: { ref: Ref<HTMLElement> }) {
  const [plans, setPlans] = useState<Plan[]>([]);
  useEffect(() => {
    // The price is set by an administrator, so it is shown only once it is known.
    http.get<Plan[]>('/plans').then(setPlans, () => undefined);
  }, []);
  const price = (id: Plan['id']) => plans.find((p) => p.id === id)?.pricePaise;
  const many = OBJECTS.filter((o) => o !== 'coins' && o !== 'tiffin').slice(0, 16);
  const plus = price('plus');
  return (
    <section ref={ref} aria-label="Plans">
      <div className="grid lg:grid-cols-2">
        <div>
          <div data-tone="sky" className="field grid aspect-square place-items-center overflow-hidden lg:aspect-[1/0.86]"><PaintedObject name="laptop" className="w-[74%]" /></div>
          <PlanText name="Free" price={price('free') === undefined ? undefined : formatPaise(price('free')!)}>One dream at a time, with Auto Save, Pay, deals and rewards.</PlanText>
        </div>
        <div>
          <ul aria-hidden className="grid aspect-square grid-cols-4 grid-rows-4 lg:aspect-[1/0.86]">
            {many.map((o) => <li key={o} data-tone={OBJECT_TONE[o]} className="field grid min-h-0 place-items-center overflow-hidden"><PaintedObject name={o} small className="w-[88%]" /></li>)}
          </ul>
          <PlanText name="Plus" price={plus === undefined ? undefined : formatPaise(plus)} unit="a month">As many dreams as you like, faster DreamCoins and member-only offers. Upgrading is simulated too.</PlanText>
        </div>
      </div>
    </section>
  );
}

const PlanText = ({ name, price, unit, children }: { name: string; price?: string; unit?: string; children: ReactNode }) => (
  <div className="grid gap-3 px-5 pb-10 pt-8 sm:px-8 lg:px-14 lg:pt-10">
    <h2 className="flex flex-wrap items-baseline justify-between gap-x-6"><span className="loud text-page">{name}</span>{price && <span className="num text-heading font-[650]">{price} {unit && <span className="text-title font-[400] text-muted">{unit}</span>}</span>}</h2>
    <p className="max-w-[46ch] text-title leading-snug text-muted">{children}</p>
  </div>
);
