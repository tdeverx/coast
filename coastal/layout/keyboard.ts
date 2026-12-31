import { tick } from 'svelte';

/** Nobody has the keyboard: what had it is gone or can no longer be used. A piece that only takes it for what is in it counts as nobody too, as `but`. */
export function nobody(but?: Element) {
  const at = document.activeElement;
  return !at || at === document.body || at === but || !!at.closest('[inert]');
}

/** Once the page has changed, the keyboard goes there, unless someone has it by then or `still` says it is no longer wanted. */
export const handKeys = (to: () => HTMLElement | undefined, still: () => unknown = () => true, but?: () => Element | undefined) =>
  void tick().then(() => { if (still() && nobody(but?.())) to()?.focus({ preventScroll: true }); });

/** What each key does, by its name, a letter small. What is left out does nothing. */
export type Keys = Partial<Record<string, (() => void) | undefined>>;

/**
 * Does what a key means for what plays, wherever the keyboard is, and says whether it did. What someone is in comes first:
 * in a field it types, on a button Space presses, and what goes along with the arrows itself keeps those.
 */
export function pressed(event: KeyboardEvent, keys: Keys) {
  if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return false;
  const on = event.target instanceof Element ? event.target : undefined, name = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (on?.closest('input, textarea, select, [contenteditable]')) return false;
  if (name === ' ' && on?.closest('button, a, summary, [role=button]')) return false;
  if (name.startsWith('Arrow') && on?.closest(ALONG)) return false;
  const act = keys[name];
  if (!act) return false;
  event.preventDefault();
  // Held down only the arrows go on, or it would play and pause and play again.
  if (!event.repeat || name.startsWith('Arrow')) act();
  return true;
}
/** What does something with the arrows itself. */
const ALONG = '[role=slider], [role=radiogroup], [role=menu], [role=dialog], [role=alertdialog], [aria-keyshortcuts], [data-arrows], [data-more]';
