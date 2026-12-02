import { DestroyRef, inject, signal } from '@angular/core';

/** True while the user asks the system for less motion. Call it in an injection context. */
export function reducedMotion() {
  const media = matchMedia('(prefers-reduced-motion: reduce)'), on = signal(media.matches), change = () => on.set(media.matches);
  media.addEventListener('change', change);
  inject(DestroyRef).onDestroy(() => media.removeEventListener('change', change));
  return on.asReadonly();
}
