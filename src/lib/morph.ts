/**
 * Grows a pocket on a wall into its own page. The browser compares the two pictures, so the page only has to
 * say when it is on screen. Without support, or with reduced motion, the link simply opens.
 */
let arrived: (() => void) | null = null;

export function morph(field: HTMLElement, open: () => void): boolean {
  if (!('startViewTransition' in document) || matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const object = field.querySelector<HTMLElement>('[data-object]');
  field.style.viewTransitionName = 'pocket-field';
  if (object) object.style.viewTransitionName = 'pocket-object';
  document.documentElement.dataset.morph = '';
  const transition = document.startViewTransition(
    () =>
      new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 600); // never hold the page if something else opened
        arrived = () => {
          clearTimeout(timer);
          resolve();
        };
        open();
      }),
  );
  const tidy = () => {
    arrived = null;
    delete document.documentElement.dataset.morph;
    field.style.viewTransitionName = '';
    if (object) object.style.viewTransitionName = '';
  };
  transition.finished.then(tidy, tidy);
  transition.ready.catch(() => undefined); // skipped, for example because the tab was hidden
  return true;
}

export const morphArrived = () => arrived?.();
