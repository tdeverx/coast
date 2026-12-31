// Firefox, and what is built on it like Zen, puts a button of its own on every film: it takes the film into a window of its own. It looks for a film under
// the pointer, and what people see here is only its picture, in a `Mirror`. So while someone points at that picture, the film of the `Reel` lies over it,
// cut to where the browser's button is. A press on that is the browser's, all else goes through to what lies under it.
// The film is never moved into a player: one that changes places leaves the window it was taken to.
import type { Attachment } from 'svelte/attachments';
import { frames } from '../materials/linked.svelte';

/** This browser has a button of its own for films. None says so itself, so it is known by what only those can do. */
const has = () => 'mozCaptureStream' in HTMLVideoElement.prototype;

type Spot = { place: Element; within: Element };
const spots = new WeakMap<HTMLVideoElement, { all: Spot[]; hide?: () => void }>();
const of = (film: HTMLVideoElement) => { let known = spots.get(film); if (!known) spots.set(film, known = { all: [] }); return known; };

/** It may lie over its picture. It has a size then, and still nothing of it is in sight. */
export const lies = (film: HTMLVideoElement) => !!spots.get(film)?.hide;

/** Someone looks at the film here for as long as this is there. They point at it while they point at something `within`. The last one that asked counts. */
export const looked = (film: HTMLVideoElement, within: Element): Attachment => (place) => {
  const { all } = of(film), spot = { place, within };
  all.push(spot);
  return () => { all.splice(all.indexOf(spot), 1); spots.get(film)?.hide?.(); };
};

/** by hand: that button as Firefox draws it, in px and as a share of the film: how large, how far from the right, how high its foot is, and up to which width it has no words beside it */
const BUTTON = { size: 40, right: 18, foot: 0.7, wide: 320 };
/** by hand: ms in which a press follows on the window it brings back */
const PRESS = 300;

/** For what holds the film: lays it over its picture while someone points at that. */
export const offered = (film?: HTMLVideoElement): Attachment<HTMLElement> => (node) => {
  if (!film || !has()) return;
  const known = of(film), stop = new AbortController(), { signal } = stop;
  /** It went to its window by that button, which the browser tells nobody. It would then write over the film that it did. */
  let out = false, on = false, heard = false, still: (() => void) | undefined, timer: ReturnType<typeof setTimeout> | undefined;
  const hide = () => { on = false; delete node.dataset.over; };
  // The browser keeps a press on its button to itself, but what lies under it is pressed all the same.
  const watch = () => {
    if (!on) return false;
    if (!known.all.at(-1)?.within.matches(':active')) heard = false;
    else if (!heard) { out = true; hide(); }
    return on;
  };
  window.addEventListener('pointermove', ({ clientX: x, clientY: y, pointerType }) => {
    const spot = known.all.at(-1);
    if (!spot || out || pointerType === 'touch' || !spot.within.contains(document.elementFromPoint(x, y))) return hide();
    const { left, top, right, width, height } = spot.place.getBoundingClientRect(), { size, foot, wide } = BUTTON;
    const from = right - BUTTON.right - size, above = top + height * foot - size;
    Object.assign(node.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, clipPath: `inset(${above - top}px ${BUTTON.right}px ${height * (1 - foot)}px ${from - left}px)` });
    // The browser goes by the size without the border, and takes a pointer on that for one on the film.
    film.style.borderLeftWidth = `${Math.max(0, width - wide)}px`;
    // Its own picture stands past its edge, as a `Mirror` shows it.
    film.style.objectPosition = `${-film.videoWidth}px 0`;
    node.dataset.over = '';
    const was = on;
    on = x >= from && x <= from + size && y >= above && y <= above + size;
    if (on && !was) { still?.(); still = frames(watch); }
  }, { signal, passive: true });
  document.documentElement.addEventListener('pointerleave', hide, { signal });
  window.addEventListener('pointerdown', () => { heard = true; clearTimeout(timer); }, { signal, capture: true });
  // It is back once it was closed there, which holds it, or once that brought this window to the front. A press on this window does that too, and says nothing.
  film.addEventListener('pause', () => { out = false; }, { signal });
  window.addEventListener('focus', () => { clearTimeout(timer); timer = setTimeout(() => { out = false; }, PRESS); }, { signal });
  known.hide = hide;
  return () => { hide(); still?.(); clearTimeout(timer); stop.abort(); known.hide = undefined; };
};
