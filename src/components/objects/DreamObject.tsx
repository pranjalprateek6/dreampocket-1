import { animate, useInView, useReducedMotion } from 'motion/react';
import { useEffect, useRef, type CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import { loadPaint, measure, objectImage, type ObjectName, type Paint } from '@/lib/objects';

/** Objects stand a little off centre in their frames to leave room for a shadow. This puts the object itself in the middle. */
export function centred(name: ObjectName, style?: CSSProperties): CSSProperties {
  const [left = 0, , right = 1] = measure(name).box;
  return { ...style, translate: `${((1 - left - right) * 50).toFixed(2)}% 0` };
}

/** Draws the painted object over the plaster, up to `fill`. The wet edge is a few levels soft. */
function draw(canvas: HTMLCanvasElement, mask: HTMLCanvasElement, { painted, level, size }: Paint, fill: number) {
  const maskContext = mask.getContext('2d')!;
  const image = maskContext.createImageData(size, size);
  const top = fill * 255;
  for (let i = 0; i < level.length; i++) {
    const over = top - level[i]!;
    image.data[i * 4 + 3] = over >= 1 ? 255 : over <= -1 ? 0 : (over + 1) * 127.5;
  }
  maskContext.putImageData(image, 0, 0);
  const context = canvas.getContext('2d')!;
  const side = canvas.width;
  context.globalCompositeOperation = 'source-over';
  context.clearRect(0, 0, side, side);
  if (fill <= 0) return;
  context.drawImage(painted, 0, 0, side, side);
  if (fill >= 1) return;
  context.globalCompositeOperation = 'destination-in';
  context.imageSmoothingQuality = 'high';
  context.drawImage(mask, 0, 0, side, side);
}

/**
 * A dream, standing on its field. It starts as bare plaster and is painted from the ground up as money is
 * saved, so the object is the progress bar. It is a picture: say the amount in words beside it.
 */
export function DreamObject({ name, fill = 1, motion = 'rise', eager, className, style }: {
  name: ObjectName;
  /** From 0, bare plaster, to 1, fully painted. */
  fill?: number;
  /** `rise` paints up from the ground when first seen. `settle` starts where it is and moves only on a change. `follow` tracks a finger or the page exactly. */
  motion?: 'rise' | 'settle' | 'follow';
  eager?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef<{ name: ObjectName; fill: number } | null>(null);
  const seen = useInView(box, { once: true, amount: 0.25 });
  const reduced = useReducedMotion();
  const target = Math.min(1, Math.max(0, fill));

  useEffect(() => {
    const surface = canvas.current;
    if (!surface || !seen || !('createImageBitmap' in window)) return;
    let stopped = false;
    let moving: { stop: () => void } | undefined;
    loadPaint(name).then(
      (paint) => {
        if (stopped) return;
        const side = Math.min(1080, Math.round(surface.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
        if (side > 0 && surface.width !== side) surface.width = surface.height = side;
        const mask = document.createElement('canvas');
        mask.width = mask.height = paint.size;
        const from = shown.current?.name === name ? shown.current.fill : motion === 'rise' ? 0 : target;
        const show = (value: number) => {
          shown.current = { name, fill: value };
          draw(surface, mask, paint, value);
        };
        if (reduced || from === target || motion === 'follow') return show(target);
        moving = animate(from, target, { duration: 0.6 + Math.abs(target - from) * 0.9, ease: [0.25, 0.8, 0.3, 1], onUpdate: show });
      },
      () => undefined, // the plaster stays, and the amount is written beside it
    );
    return () => {
      stopped = true;
      moving?.stop();
    };
  }, [name, target, seen, reduced, motion]);

  const loading = eager ? 'eager' : 'lazy';
  return (
    <span ref={box} aria-hidden className={cn('relative block aspect-square select-none', className)} style={centred(name, style)}>
      <img src={objectImage(name, 'shade')} alt="" loading={loading} draggable={false} className="absolute inset-0 size-full" />
      <img src={objectImage(name, 'blank')} alt="" loading={loading} draggable={false} className="absolute inset-0 size-full" />
      <canvas ref={canvas} width={2} height={2} className="absolute inset-0 size-full" />
    </span>
  );
}

/** The finished object with its shadow, for places that do not show progress. */
export function PaintedObject({ name, small, eager, className, style }: { name: ObjectName; small?: boolean; eager?: boolean; className?: string; style?: CSSProperties }) {
  const loading = eager ? 'eager' : 'lazy';
  return (
    <span aria-hidden className={cn('relative block aspect-square select-none', className)} style={centred(name, style)}>
      {!small && <img src={objectImage(name, 'shade')} alt="" loading={loading} draggable={false} className="absolute inset-0 size-full" />}
      <img src={objectImage(name, small ? 'painted-small' : 'painted')} alt="" loading={loading} draggable={false} className="absolute inset-0 size-full" />
    </span>
  );
}

/** A small tile of an object on its field, for lists. */
export function ObjectThumb({ name, tone, size = 56, className }: { name: ObjectName; tone?: string; size?: number; className?: string }) {
  return (
    <span data-tone={tone} aria-hidden className={cn('grid shrink-0 place-items-center overflow-hidden rounded-thumb', tone ? 'bg-tone' : 'bg-surface', className)} style={{ width: size, height: size }}>
      <PaintedObject name={name} small className="w-[92%]" />
    </span>
  );
}
