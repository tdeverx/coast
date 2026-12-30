/**
 * Puts something out of focus for a picture of a movement, or lets it be (`none`, or nothing). It says ahead that this
 * goes on, as Safari's engine otherwise works every step of every blur out by itself instead of on the graphics card.
 */
export function blurring({ style }: HTMLElement, filter: string) {
  style.filter = filter;
  if (filter && filter !== 'none') style.willChange = 'opacity, filter';
  else style.removeProperty('will-change');
}
