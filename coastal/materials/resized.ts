/** One watcher for the whole page, and who wants to hear when which element changes size. */
function watcher(box: ResizeObserverBoxOptions) {
  const heard = new Map<Element, Set<() => void>>();
  let watch: ResizeObserver | undefined;
  // On its own, so it does not keep the first ones that ask: see `near.ts`.
  const watching = () => new ResizeObserver((changes) => {
    for (const answer of new Set(changes.flatMap(({ target }) => [...(heard.get(target) ?? [])]))) answer();
  });
  return (hear: () => void, ...elements: Element[]) => {
    watch ??= watching();
    for (const element of elements) {
      const who = heard.get(element) ?? new Set();
      heard.set(element, who.add(hear));
      // Asked again for one that is watched already, so whoever is new hears it too.
      watch.observe(element, { box });
    }
    return () => {
      for (const element of elements) {
        const who = heard.get(element);
        if (!who?.delete(hear) || who.size) continue;
        heard.delete(element);
        watch?.unobserve(element);
      }
    };
  };
}

/**
 * Hears when any of these elements changes size, and once at the start. Gives back a way to stop.
 * The one way to follow a size here. There is a single watcher for the whole page, so whatever changed for one picture is
 * answered in one go and the glass is drawn once for all of it. With a watcher each, it was drawn again for every answer.
 */
export const resized = watcher('content-box');
/** The same for all of an element with its padding and its border, which is what `offsetWidth` says. */
export const resizedWhole = watcher('border-box');
