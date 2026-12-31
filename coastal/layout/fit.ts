import type { Attachment } from 'svelte/attachments';
import { resized } from '../materials/resized';

/** Cards of one shape fill the width: as many as come closest to their usual size, all a little smaller or larger. `beside`: what stands among them and is no card, and `data-over` says that it has a line of its own because no card fits next to it. `large`: they are what is there, so as large in a `Side` as on a page. */
export const fit = (cards: boolean, beside = '', large = false): Attachment<HTMLElement> => (node) => {
  if (!cards) return;
  // by hand: large ones are never small to fit one more in
  const fewer = large ? 0.4 : 0;
  let times = 1;
  // It may have been fitted before, by one that is gone. From its usual size it comes out the same each time, and a list that measures it comes to rest.
  node.style.removeProperty('--outer-card');
  // Their usual size where this stands: smaller in a `Side`, unless they are what it is there for.
  const base = (!large && node.parentElement && getComputedStyle(node.parentElement).getPropertyValue('--outer-card').trim()) || 'var(--size-card)';
  const fill = () => {
    // As it is laid out, not as it is drawn: a card may still be growing into place.
    const first = beside ? node.querySelector(`:scope > :not(${beside})`) : node.firstElementChild, one = first ? parseFloat(getComputedStyle(first).width) : 0;
    if (!one) return;
    const { paddingInlineStart, paddingInlineEnd, columnGap } = getComputedStyle(node), gap = parseFloat(columnGap), usual = one / times;
    const room = node.clientWidth - parseFloat(paddingInlineStart) - parseFloat(paddingInlineEnd) + gap;
    const next = Math.floor((1000 * (room / Math.max(1, Math.round(room / (usual + gap) - fewer)) - gap)) / usual) / 1000;
    if (Math.abs(next - times) > 0.001) node.style.setProperty('--outer-card', `calc(${(times = next)} * ${base})`);
    if (beside) node.toggleAttribute('data-over', parseFloat(getComputedStyle(node.querySelector(beside)!).width) + gap + usual * times > room - gap + 1);
  };
  // Right away, not only once it is watched: whoever comes back to a place further down needs all of its height at once.
  fill();
  const still = resized(fill, node);
  if (!beside) return still;
  // What stands beside them is there before the first of them, and may keep it all as high as it was.
  const comes = new MutationObserver(fill);
  comes.observe(node, { childList: true });
  return () => { comes.disconnect(); still(); };
};
