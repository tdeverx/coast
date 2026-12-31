/**
 * Whether something has the whole screen over the layer `node` stands in, like a player or a book. `Frame` says so on the layer. For what moves
 * or is heard by itself: a browser still counts it as in sight there. Says how it is at once. What stands on the stage itself is never under it.
 */
export function under(node: Element, tell: (is: boolean) => void) {
  const layer = node.closest('[data-layer]');
  if (!layer) return () => {};
  const say = () => tell(layer.hasAttribute('data-hidden')), watch = new MutationObserver(say);
  watch.observe(layer, { attributes: true, attributeFilter: ['data-hidden'] });
  say();
  return () => watch.disconnect();
}
