import type { Ends, NoteContent } from './note';
import { saying } from './note';
import { pointed } from '../materials/pointed';

/** One press of Escape sends one away, wherever on the screen they are said. One that closed something is spent on that. */
const spent = new WeakSet<Event>();

/**
 * Which of the notes are being said, and for how long. Everything that says notes works by this, so they all behave the same:
 * the newest one, or as many of the newest as there is room for with the oldest of those on top, so nothing changes places
 * when another one comes. `onleave` hears whether someone sent it away themselves, or its time was over. They wait for as long as someone is on them or the page is out of sight.
 */
export function useSaying(notes: () => NoteContent[], able: () => boolean, onleave: (note: NoteContent, sent: boolean) => void, { most = 1, lead = () => undefined }: {
  /** How many are said at once. */
  most?: number;
  /** One that goes before all of them, on top of `most`. */
  lead?: () => NoteContent | undefined;
} = {}) {
  let pin = $state<string>(), hidden = $state(false), over = $state(false);
  const now = $derived.by(() => {
    if (!able()) return [];
    const first = lead(), rest = notes().filter((note) => note.id !== first?.id);
    const newest = rest.slice(0, most).reverse(), pinned = rest.find((note) => note.id === pin);
    // What someone is on does not go away for something newer.
    if (pinned && newest.length && !newest.includes(pinned)) newest[0] = pinned;
    return first ? [first, ...newest] : newest;
  });
  const front = $derived(now[0]), key = $derived(front && saying(front)), held = $derived(pin !== undefined || over || hidden);
  const others = $derived([lead(), ...notes()].filter((note): note is NoteContent => !!note && !now.includes(note)));
  const leave = (note = front, sent = true) => { if (note?.id === pin) pin = undefined; if (note) onleave(note, sent); };

  // What is left of the time of each. One that comes or goes changes nothing for the others.
  const left = new Map<string, number>();
  /** When each goes, for a note that shows it. */
  let ends = $state.raw(new Map<string, Ends>());
  const timed = $derived(now.map((note) => `${note.stays ?? ''}|${saying(note)}`).join('\n'));
  $effect(() => {
    const lines = timed ? timed.split('\n') : [];
    for (const line of left.keys()) if (!lines.includes(line)) left.delete(line);
    // Once it is let go it is there for its whole time again.
    if (held) { ends = new Map(lines.filter((line) => !line.startsWith('|')).map((line) => [line.slice(line.indexOf('|') + 1), { at: Infinity, over: 1 }])); return left.clear(); }
    const start = performance.now(), waits = lines.filter((line) => !line.startsWith('|')).map((line) => {
      const time = left.get(line) ?? parseFloat(line) * 1000;
      left.set(line, time);
      return { line, time, wait: setTimeout(() => leave(now.find((note) => line.endsWith(`|${saying(note)}`)), false), time) };
    });
    ends = new Map(waits.map(({ line, time }) => [line.slice(line.indexOf('|') + 1), { at: start + time, over: parseFloat(line) * 1000 }]));
    return () => { for (const { line, time, wait } of waits) { clearTimeout(wait); left.set(line, Math.max(0, time - (performance.now() - start))); } };
  });
  $effect(() => {
    const look = () => { hidden = document.hidden; }, stop = new AbortController();
    look();
    document.addEventListener('visibilitychange', look, { signal: stop.signal });
    window.addEventListener('keydown', (event) => { if (event.key === 'Escape' && front && !event.defaultPrevented && !spent.has(event)) { spent.add(event); leave(); } }, { signal: stop.signal });
    return () => stop.abort();
  });
  // What comes up under a pointer that is already there is held as well.
  $effect(() => { if (over && front && pin === undefined) pin = front.id; });
  const off = () => { pin = undefined; };
  return {
    /** The one that counts, or the one on top. */
    get front() { return front; },
    get key() { return key; },
    /** All that are being said, from the top. */
    get now() { return now; },
    /** The ones that wait. */
    get others() { return others; },
    /** The same note, with when it goes. */
    timed: (note: NoteContent): NoteContent => ({ ...note, ends: ends.get(saying(note)) ?? note.ends }),
    /** Sends one away, or else the one in front. */
    leave: (note?: NoteContent) => leave(note),
    /** For what the notes stand in: they hold still under a pointer or the keyboard. */
    hold: (node: HTMLElement) => {
      const stop = new AbortController(), { signal } = stop, on = () => { pin = front?.id; };
      const past = pointed(node, (is) => { over = is; if (!is) off(); });
      node.addEventListener('focusin', (event) => { if ((event.target as Element).matches(':focus-visible')) on(); }, { signal });
      node.addEventListener('focusout', off, { signal });
      // Gone from under a pointer it is let go too.
      return () => { stop.abort(); past(); over = false; off(); };
    },
  };
}
