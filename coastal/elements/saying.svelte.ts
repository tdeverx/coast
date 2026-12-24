import type { NoteContent } from './note';
import { saying } from './note';

/**
 * Which of the notes is being said, and for how long. Everything that says notes works by this, so they all behave the same:
 * the newest first, one at a time, and it waits for as long as someone is on it or the page is out of sight.
 */
export function useSaying(notes: () => NoteContent[], able: () => boolean, onleave: (note: NoteContent) => void) {
  let pin = $state<string>(), picked = $state<{ id: string; over: string }>(), hidden = $state(false), over = $state(false);
  // Someone's pick stands until there is something newer.
  const wanted = $derived(pin ?? (picked?.over === notes()[0]?.id ? picked?.id : undefined));
  const front = $derived(able() ? (notes().find((note) => note.id === wanted) ?? notes()[0]) : undefined);
  const key = $derived(front && saying(front)), stays = $derived(front?.stays), held = $derived(pin !== undefined || over || hidden);
  const others = $derived(notes().filter((note) => note.id !== front?.id));
  const leave = () => { const note = front; pin = undefined; if (note) onleave(note); };

  $effect(() => {
    if (!key || held || !stays) return;
    const wait = setTimeout(leave, stays * 1000);
    return () => clearTimeout(wait);
  });
  $effect(() => {
    const look = () => { hidden = document.hidden; }, stop = new AbortController();
    look();
    document.addEventListener('visibilitychange', look, { signal: stop.signal });
    window.addEventListener('keydown', (event) => { if (event.key === 'Escape') leave(); }, { signal: stop.signal });
    return () => stop.abort();
  });
  // What comes up under a pointer that is already there is held as well.
  $effect(() => { if (over && front && pin === undefined) pin = front.id; });
  const off = () => { pin = undefined; };
  return {
    get front() { return front; },
    get key() { return key; },
    get others() { return others; },
    leave,
    /** Says this one now, and lets the one that was there wait. */
    pick(note: NoteContent) { pin = undefined; picked = { id: note.id, over: notes()[0]?.id }; },
    /** For what the note stands in: it holds still under a pointer or the keyboard. */
    hold: (node: HTMLElement) => {
      const stop = new AbortController(), { signal } = stop, on = () => { pin = front?.id; };
      node.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') over = true; }, { signal });
      node.addEventListener('focusin', (event) => { if ((event.target as Element).matches(':focus-visible')) on(); }, { signal });
      node.addEventListener('pointerleave', () => { over = false; off(); }, { signal });
      node.addEventListener('focusout', off, { signal });
      return () => { stop.abort(); };
    },
  };
}
