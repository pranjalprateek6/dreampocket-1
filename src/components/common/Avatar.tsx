import { cn } from '@/lib/cn';

export function Avatar({ name, url, size = 40, className }: { name: string; url: string | null; size?: number; className?: string }) {
  const initials = name.split(/\s+/).slice(0, 2).map((p) => [...p][0]).join('').toUpperCase();
  return (
    <span className={cn('grid shrink-0 place-items-center overflow-hidden rounded-full bg-ink font-[700] text-ground', className)} style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {url ? <img src={url} alt="" className="size-full object-cover" /> : <span aria-hidden className="leading-none">{initials}</span>}
    </span>
  );
}
