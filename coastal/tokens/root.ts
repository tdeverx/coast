const read = new Map<string, string>();
/**
 * A token as the whole page has it, by its name, like `--ink`. Read once: no colour and no share in tokens.css ever changes, and every
 * piece asks, while the page is being put together. Each look then made the browser work out all that was new so far.
 * Not for sizes and motion, which are others on a small screen or for someone who wants less movement.
 */
export function rootToken(name: string) {
  const had = read.get(name);
  if (had) return had;
  const now = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  // Before the styles are in there is none, and that is not worth keeping.
  if (now) read.set(name, now);
  return now;
}
