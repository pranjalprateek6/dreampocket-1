import { Check, Lock } from 'lucide-react';
import { Link } from 'react-router';
import { formatPaise } from '@shared/money';
import type { Offer } from '@shared/types';
import { PaintedObject } from '@/components/objects/DreamObject';
import { cn } from '@/lib/cn';
import { formatBps } from '@/lib/format';
import { dealObject, OBJECT_TONE, type FieldTone } from '@/lib/objects';

/** The part of the offer that matters most, large enough to scan a wall by. */
export function offerValue(o: Offer): { figure: string; unit: string } {
  switch (o.kind) {
    case 'cashback_percent': return { figure: formatBps(o.rateBps), unit: 'cashback' };
    case 'cashback_flat': return { figure: formatPaise(o.flatPaise), unit: 'cashback' };
    case 'discount_percent': return { figure: formatBps(o.rateBps), unit: 'off' };
    case 'voucher': return { figure: 'Voucher', unit: o.rewardTitle ? `for ${o.rewardTitle}` : '' };
  }
}

export function OfferCard({ offer: o, locked, tone, className }: { offer: Offer; locked: boolean; tone?: FieldTone; className?: string }) {
  const { figure, unit } = offerValue(o);
  const object = dealObject(o.category);
  return (
    <Link to={`/deals/${encodeURIComponent(o.id)}`} data-tone={tone ?? OBJECT_TONE[object]} className={cn('field relative flex min-h-[300px] flex-[1_1_50%] flex-col overflow-hidden sm:min-h-[400px] sm:flex-[1_1_260px]', className)}>
      <span className="relative z-10 block p-5 sm:p-7">
        <span className="flex items-center gap-2 text-body font-[650] sm:text-title">
          <span className="min-w-0 truncate">{o.merchantName}</span>
          {locked && <Lock size={18} className="ml-auto shrink-0" aria-label="Plus members only" />}
          {o.activated && <Check size={20} className="ml-auto shrink-0" aria-label="Activated" />}
        </span>
        <span className="loud mt-3 block text-[40px] sm:text-[56px]">{figure}</span>
        <span className="mt-1.5 block text-label leading-snug sm:text-body">{unit}</span>
        <span className="mt-0.5 block text-label text-muted">{o.minSpendPaise > 0 ? `Spend ${formatPaise(o.minSpendPaise)} or more` : 'No minimum spend'}</span>
      </span>
      <span className="mt-auto grid place-items-center"><PaintedObject name={object} className="lifts w-[min(94%,300px)]" /></span>
    </Link>
  );
}
