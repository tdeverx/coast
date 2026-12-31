// What the bar at the foot goes along on the page of a world: all of it, in hours. Play goes on where you are, and dragging the line takes you along the timeline.
import type { Snippet } from 'svelte';
import type { Along } from '../foot.svelte';
import { wayBack } from '../way-back';
import { hours } from './lines';
import { begunIn, playTitle } from './play';
import { cardOf } from './shown';
import type { Trip } from './trip.svelte';
import type { Verse } from './verse.svelte';

export function worldLine({ verse, trip, may, orders }: { verse: Verse; trip: Trip; /** Someone may play here. */ may: boolean; orders: Snippet }): Along {
  const at = verse.at(verse.there(trip.look ?? verse.place));
  /** In the middle of the one before or after what is on the screen. */
  const step = (by: number) => { const one = verse.line[at + by]; return one && (() => { trip.line?.go(one === verse.next ? verse.place : verse.from(one) + hours([one]) / 2); trip.line?.go(); }); };
  return {
    onplay: () => void playTitle(verse.next), play: may ? (begunIn(verse.next) ? 'Resume' : 'Play') : undefined, off: !verse.next.have, holds: (to) => verse.line.some(({ item }) => item?.id === to),
    onlook: (to) => trip.line?.go(to), onseek: (to) => { trip.line?.go(to); trip.line?.go(); }, onback: step(-1), onskip: step(1),
    pages: [
      wayBack(!!trip.away, () => trip.line?.back()),
      { id: 'orders', icon: 'sliders', label: verse.u.strands.length > 1 ? 'Lines and order' : 'Order', pressed: !!verse.route || verse.every, menu: orders },
    ],
    playing: {
      kind: 'page', one: 'title', id: verse.u.id, title: verse.u.name, at: verse.place, length: verse.length, look: trip.look, chapters: verse.chapters,
      what: (to) => { const one = verse.there(to), shown = cardOf(one); return { id: one.key, name: shown?.name ?? one.name, line: one.season === null ? verse.parts.find(({ list }) => list.includes(one))?.name : shown?.line, art: shown?.wide || undefined, at: `${Math.round(to)} h`, rest: `−${Math.round(verse.length - to)} h` }; },
    },
  };
}
