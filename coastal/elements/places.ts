import { resized } from '../materials/resized';

/** Safari can wait for good for the picture of a film that is drawn, and the whole page with it. Nothing else draws a film like that. */
export const careful = typeof window !== 'undefined' && 'GestureEvent' in window;
/**
 * The films that tell of no picture while they play, like that of a guest in a party in Safari. The film itself does show
 * it. So it goes to where it is seen, and is never drawn.
 */
export const silent = new WeakSet<HTMLVideoElement>();

type Stay = { home: ParentNode; places: Map<HTMLElement, number>; at?: HTMLElement };
const stays = new WeakMap<HTMLVideoElement, Stay>();

/** The film stands in the largest place that wants it, and back home when none does. In Safari a move within one task stops nothing. */
function settle(film: HTMLVideoElement, stay: Stay) {
  let at: HTMLElement | undefined, most = 0;
  for (const [place, size] of stay.places) if (size > most) { at = place; most = size; }
  if (at === stay.at) return;
  stay.at = at;
  (at ?? stay.home).prepend(film);
}

/** Lets a film stand in `place` while it is the largest one. Returns what gives the place up. */
export function stand(film: HTMLVideoElement, place: HTMLElement) {
  let stay = stays.get(film);
  if (!stay) stays.set(film, stay = { home: film.parentNode!, places: new Map() });
  const here = stay;
  const measure = () => { here.places.set(place, place.offsetWidth * place.offsetHeight); settle(film, here); };
  const still = resized(measure, place);
  measure();
  return () => { still(); here.places.delete(place); settle(film, here); };
}
