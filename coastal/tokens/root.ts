import { createSubscriber } from 'svelte/reactivity';

const read = new Map<string, string>();
export type Scheme = 'dark' | 'light';
let chosen: Scheme = 'dark', films = 0, tell = () => {};
const watched = createSubscriber((update) => { tell = update; return () => { tell = () => {}; }; });
const is = (): Scheme => (films ? 'dark' : chosen);
function change(by: () => void) {
  const before = is();
  by();
  if (is() === before) return;
  // The page has the new colours before anyone asks for them.
  document.documentElement.dataset.scheme = is();
  read.clear();
  tell();
}
/**
 * Whether the page is dark or light. Dark is how the kit starts. The app keeps what someone chose, as with `blurs`, and says when the device goes from one to the other.
 * It changes what the colours in tokens.css are and which light the glass has, and nothing else.
 */
export const scheme = {
  get now(): Scheme { watched(); return is(); },
  set now(to: Scheme) { change(() => { chosen = to; }); },
  /** A film has the whole screen, and everything over it is dark for as long. Gives back what ends it. */
  film() { change(() => { films += 1; }); return () => change(() => { films -= 1; }); },
};

/**
 * A token as the whole page has it, by its name, like `--ink`. Read once for each scheme: no colour and no share in tokens.css changes besides that, and every
 * piece asks, while the page is being put together. Each look then made the browser work out all that was new so far.
 * Not for sizes and motion, which are others on a small screen or for someone who wants less movement.
 */
export function rootToken(name: string) {
  watched();
  const had = read.get(name);
  if (had) return had;
  const now = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  // Before the styles are in there is none, and that is not worth keeping.
  if (now) read.set(name, now);
  return now;
}
