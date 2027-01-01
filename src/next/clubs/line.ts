// What the bar at the foot goes along on the page of a club: everything on its line, one place after the other, from the first month to what comes next.
import type { Along } from '../foot.svelte';
import { plays } from '../plays.svelte';
import { isMissing } from '../pictures';
import type { Trip } from '../world/trip.svelte';
import { wayBack } from '../way-back';
import type { ClubPage } from '#lib/clubs/model.js';

/** One place on it. */
export type Spot = { id: string; name: string; line?: string; art?: string };
const reads = new Set(['book', 'comic']);
/** `now`: which of the places is the one someone is at. */
export function clubLine({ club, spots, now, trip, may }: { club: ClubPage; spots: Spot[]; now: number; trip: Trip; /** Someone may play here. */ may: boolean }): Along {
  const at = now + 0.5, look = Math.min(spots.length - 1, Math.floor(trip.look ?? at)), step = (by: number) => (spots[look + by] ? () => { trip.line?.go(look + by + 0.5); trip.line?.go(); } : undefined);
  /** The first thing it is on that can go on from here. Games are played elsewhere. */
  const next = club.rounds.find(({ title, through }) => title.kind !== 'game' && !through && !isMissing(title))?.title;
  return {
    onplay: () => { if (next) void plays.title({ id: 'workId' in next && next.workId || next.id, kind: next.kind }); }, play: may && next ? (reads.has(next.kind) ? 'Read' : 'Play') : undefined, holds: (id) => club.rounds.some(({ title }) => title.id === id),
    onlook: (to) => trip.line?.go(to), onseek: (to) => { trip.line?.go(to); trip.line?.go(); }, onback: step(-1), onskip: step(1),
    pages: [wayBack(!!trip.away, () => trip.line?.back())],
    playing: {
      kind: 'page', one: 'place', step: 1, id: club.id, title: club.name, at, length: spots.length, look: trip.look, chapters: spots.map(({ name }, at) => ({ at, title: name })),
      what: (to) => { const spot = spots[Math.max(0, Math.min(spots.length - 1, Math.floor(to)))]!; return { id: spot.id, name: spot.name, line: spot.line, art: spot.art, at: spot.name, rest: '' }; },
    },
  };
}
