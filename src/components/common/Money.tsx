import { animate, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { formatPaise } from '@shared/money';
import { cn } from '@/lib/cn';

/** An amount that counts to its new value when it changes. Screen readers get only the final one. */
export function AnimatedMoney({ paise, className }: { paise: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(paise);
  const reduced = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node || shown.current === paise) return;
    const from = shown.current;
    shown.current = paise;
    if (reduced) {
      node.textContent = formatPaise(paise);
      return;
    }
    const controls = animate(from, paise, {
      duration: 0.7,
      ease: [0.2, 0.8, 0.2, 1],
      // Whole rupees while moving, the exact figure at rest.
      onUpdate: (v) => (node.textContent = formatPaise(Math.round(v / 100) * 100)),
      onComplete: () => (node.textContent = formatPaise(paise)),
    });
    return () => {
      controls.stop();
      node.textContent = formatPaise(paise);
    };
  }, [paise, reduced]);

  return (
    <span className={cn('num', className)}>
      <span aria-hidden ref={ref}>{formatPaise(shown.current)}</span>
      <span className="sr-only">{formatPaise(paise)}</span>
    </span>
  );
}

/** Savings fill in the accent. Progress paid in DreamCoins fills in the coin colour. */
export function ProgressBar({ percent, label, coins, className }: { percent: number; label: string; coins?: boolean; className?: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className={cn('h-2.5 overflow-hidden rounded-full bg-raised', className)}>
      <div className={cn('h-full origin-left rounded-full transition-[width] duration-700 ease-out', coins ? 'bg-coin' : 'bg-accent-bar')} style={{ width: `${percent}%`, animation: 'load-line 0.7s ease-out' }} />
    </div>
  );
}
