import { cubicOut } from 'svelte/easing';

export function settingsPageSlide(_node: HTMLElement, direction?: -1 | 1) {
  if (direction !== -1 && direction !== 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) return { duration: 0 };
  return {
    duration: 280,
    easing: cubicOut,
    css: (_progress: number, remaining: number) =>
      `translate: calc(clamp(12px, 4vw, 28px) * ${direction * remaining}) 0`,
  };
}
