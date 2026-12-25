import { tick } from 'svelte';

/** Nobody has the keyboard: what had it is gone or can no longer be used. A piece that only takes it for what is in it counts as nobody too, as `but`. */
export function nobody(but?: Element) {
  const at = document.activeElement;
  return !at || at === document.body || at === but || !!at.closest('[inert]');
}

/** Once the page has changed, the keyboard goes there, unless someone has it by then or `still` says it is no longer wanted. */
export const handKeys = (to: () => HTMLElement | undefined, still: () => unknown = () => true, but?: () => Element | undefined) =>
  void tick().then(() => { if (still() && nobody(but?.())) to()?.focus({ preventScroll: true }); });
