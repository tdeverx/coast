// Does the same to every piece on the page at the same moment, as a hand would.
import { bounce } from '../../coastal/materials/liquid-glass/press-surface';

export type Doing = 'point' | 'press' | 'pull' | 'knock';
/** Only says what a pointer does, the pieces hear it their own way (materials/pointed.ts). Every piece gets a hand of its own, with a number no real pointer has. */
const HANDS = 9000;
const send = (to: Element, name: string, hand: number, x: number, y: number) =>
  to.dispatchEvent(new PointerEvent(`pointer${name}`, { pointerId: HANDS + hand, pointerType: 'mouse', isPrimary: true, button: 0, clientX: x, clientY: y, bubbles: !/enter|leave/.test(name) }));
/** Every piece of glass in sight that answers a hand, apart from what we are steered with and what flowed away. */
const pieces = () => [...document.querySelectorAll<HTMLElement>('[data-lg-flex], [data-lg-segmented]')].filter((node) => {
  const box = node.getBoundingClientRect();
  return !node.closest('[data-layer="player"]') && box.width > 1 && box.bottom > 0 && box.top < innerHeight && getComputedStyle(node).visibility !== 'hidden' && !node.parentElement?.closest('[data-connected="true"]');
});

export function together(what: Doing, done: () => void) {
  const spots = pieces().map((node, hand) => {
    // In a segment the chosen one is held, so the clear glass comes along.
    const box = node.getBoundingClientRect(), held = (node.querySelector('[data-lg-segment][data-selected]') ?? node).getBoundingClientRect();
    return { node, hand, x: held.x + held.width / 2, y: held.y + held.height / 2, end: box.right };
  });
  const later: ReturnType<typeof setTimeout>[] = [], after = (ms: number, act: () => void) => { later.push(setTimeout(act, ms)); };
  const all = (name: string) => () => { for (const { node, hand, x, y } of spots) send(node, name, hand, x, y); };
  if (what === 'knock') {
    for (const { node } of spots) bounce(node, [[node, { x: 400, y: 0 }]], { alone: true });
    after(900, done);
  } else { all('enter')(); all('move')(); }
  if (what === 'point') { after(700, all('leave')); after(1500, done); }
  if (what === 'press') { after(350, all('down')); after(850, all('up')); after(1350, all('leave')); after(2100, done); }
  if (what === 'pull') {
    after(350, all('down'));
    // Each as far past its own edge.
    after(450, () => { for (const { node, hand, y, end } of spots) send(node, 'move', hand, end + 200, y); });
    after(1050, all('up')); after(1550, all('leave')); after(2300, done);
  }
  return () => { for (const one of later) clearTimeout(one); all('up')(); all('leave')(); };
}
