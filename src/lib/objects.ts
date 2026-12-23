import type { DealCategory, GoalIcon, GoalTone } from '@shared/constants';
import measured from '@/assets/objects/measure.json';

/**
 * DreamPocket's objects. Each is rendered twice, as bare plaster and fully painted, with a map that says
 * how much of the object lies below every point. scripts/objects makes them; nothing here is stock art.
 */
export const OBJECTS = [
  'controller', 'palm', 'sneaker', 'laptop', 'phone', 'headphones', 'camera', 'suitcase', 'mountain', 'bag', 'books', 'lifebuoy', 'car', 'scooter', 'house', 'gift', 'target', 'tiffin', 'coins',
] as const;
export type ObjectName = (typeof OBJECTS)[number];
export type FieldTone = GoalTone | 'ink';

export type Milestone = 10 | 25 | 50 | 75 | 100;
interface Measured {
  /** Left, top, right and bottom of the object, as shares of its square frame. */
  box: number[];
  /** Height of the paint at each milestone, measured from the top of the frame. */
  marks: Record<string, number | null>;
}
export const measure = (name: ObjectName): Measured => (measured as Record<string, Measured>)[name] ?? { box: [0.08, 0.17, 0.92, 0.87], marks: { 10: 0.8, 25: 0.7, 50: 0.53, 75: 0.36, 100: 0.17 } };

/** The colour each object looks best on. */
export const OBJECT_TONE: Record<ObjectName, FieldTone> = {
  controller: 'ultramarine', palm: 'sea', sneaker: 'blush', laptop: 'sky', phone: 'marigold', headphones: 'lilac', camera: 'coral', suitcase: 'marigold', mountain: 'blush', bag: 'pista',
  books: 'coral', lifebuoy: 'sky', car: 'marigold', scooter: 'pista', house: 'plum', gift: 'forest', target: 'lilac', tiffin: 'coral', coins: 'ink',
};

const GOAL_OBJECT: Record<GoalIcon, ObjectName> = {
  gamepad: 'controller', palmtree: 'palm', footprints: 'sneaker', laptop: 'laptop', smartphone: 'phone', headphones: 'headphones', camera: 'camera', plane: 'suitcase', mountain: 'mountain',
  'shopping-bag': 'bag', shirt: 'bag', graduation: 'books', book: 'books', shield: 'lifebuoy', heart: 'lifebuoy', car: 'car', bike: 'scooter', home: 'house', gift: 'gift', target: 'target',
};
export const goalObject = (icon: GoalIcon): ObjectName => GOAL_OBJECT[icon] ?? 'target';

/** What a person can choose for a pocket: every object once, with its name. Older pockets keep their own key. */
export const GOAL_CHOICES: { icon: GoalIcon; label: string }[] = [
  { icon: 'gamepad', label: 'Game controller' }, { icon: 'palmtree', label: 'Beach' }, { icon: 'footprints', label: 'Shoes' }, { icon: 'laptop', label: 'Laptop' },
  { icon: 'smartphone', label: 'Phone' }, { icon: 'headphones', label: 'Headphones' }, { icon: 'camera', label: 'Camera' }, { icon: 'plane', label: 'Suitcase' },
  { icon: 'mountain', label: 'Mountain' }, { icon: 'shopping-bag', label: 'Shopping bag' }, { icon: 'book', label: 'Books' }, { icon: 'shield', label: 'Safety ring' },
  { icon: 'car', label: 'Car' }, { icon: 'bike', label: 'Scooter' }, { icon: 'home', label: 'Home' }, { icon: 'gift', label: 'Gift' }, { icon: 'target', label: 'Target' },
];

const DEAL_OBJECT: Record<DealCategory, ObjectName> = { electronics: 'headphones', fashion: 'sneaker', food: 'tiffin', gaming: 'controller', travel: 'suitcase', shopping: 'bag' };
export const dealObject = (category: DealCategory): ObjectName => DEAL_OBJECT[category];

/** A second colour each deal object also looks right on, for when two of a kind stand side by side. */
const SECOND_TONE: Record<DealCategory, FieldTone> = { electronics: 'pista', fashion: 'sky', food: 'lilac', gaming: 'sky', travel: 'blush', shopping: 'marigold' };

/** Colours for a wall of deals or vouchers. Neighbours that would share a colour take turns. */
export function wallTones(categories: DealCategory[]): FieldTone[] {
  const tones: FieldTone[] = [];
  categories.forEach((c, i) => {
    const own = OBJECT_TONE[DEAL_OBJECT[c]];
    tones.push(tones[i - 1] === own ? SECOND_TONE[c] : own);
  });
  return tones;
}

const files = import.meta.glob<string>('../assets/objects/*.webp', { eager: true, query: '?url', import: 'default' });
type Layer = 'blank' | 'painted' | 'blank-small' | 'painted-small' | 'level' | 'shade';
export const objectImage = (name: ObjectName, layer: Layer) => files[`../assets/objects/${name}-${layer}.webp`] ?? '';

export interface Paint {
  painted: HTMLImageElement;
  /** Share of the object below each pixel, 1 to 255. */
  level: Uint8ClampedArray;
  size: number;
}
const paints = new Map<ObjectName, Promise<Paint>>();

async function decode(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

/** Loads what is needed to paint an object part of the way up. Each object is prepared once. */
export function loadPaint(name: ObjectName): Promise<Paint> {
  let paint = paints.get(name);
  if (!paint) {
    paint = Promise.all([decode(objectImage(name, 'painted')), decode(objectImage(name, 'level'))]).then(([painted, map]) => {
      const size = 360;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      context.drawImage(map, 0, 0, size, size);
      const { data } = context.getImageData(0, 0, size, size);
      const level = new Uint8ClampedArray(size * size);
      for (let i = 0; i < level.length; i++) level[i] = data[i * 4]!;
      return { painted, level, size };
    });
    paint.catch(() => paints.delete(name)); // a failed download may be tried again
    paints.set(name, paint);
  }
  return paint;
}
