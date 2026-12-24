/** Who wants to hear when which element changes size. */
const heard = new Map<Element, Set<() => void>>();
let watch: ResizeObserver | undefined;

/**
 * Hears when any of these elements changes size, and once at the start. Gives back a way to stop.
 * The one way to follow a size here. There is a single watcher for the whole page, so whatever changed for one picture is
 * answered in one go and the glass is drawn once for all of it. With a watcher each, it was drawn again for every answer.
 */
export function resized(hear: () => void, ...elements: Element[]) {
  watch ??= new ResizeObserver((changes) => {
    for (const answer of new Set(changes.flatMap(({ target }) => [...(heard.get(target) ?? [])]))) answer();
  });
  for (const element of elements) {
    const who = heard.get(element) ?? new Set();
    heard.set(element, who.add(hear));
    // Asked again for one that is watched already, so whoever is new hears it too.
    watch.observe(element);
  }
  return () => {
    for (const element of elements) {
      const who = heard.get(element);
      if (!who?.delete(hear) || who.size) continue;
      heard.delete(element);
      watch?.unobserve(element);
    }
  };
}
