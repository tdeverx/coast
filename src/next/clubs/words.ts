// What is said about a club anywhere: who is in it, how far each of them is, and when it meets. No looks in here.
import type { ClubTile, Far, Member } from '#lib/clubs/model.js';
import type { PlannedParty } from '#lib/planning/parties.js';
import type { WordPlace } from '#lib/social/words.js';
import type { Hub } from '../hub/hub.svelte';
import { and, whatOf, whenOf } from '../planning/planning.svelte';
import { partOf } from '../together/words';
import { many, percent } from '../when';

/** Everyone in it but you. */
export const others = (members: Member[]) => members.filter(({ mine }) => !mine);
export const names = (people: { username: string; mine: boolean }[]) => and(people.map(({ username, mine }) => (mine ? 'You' : username)));
/** How far someone is in something, in a few words. */
export const farOf = ({ place, part, through }: Pick<Far, 'place' | 'part' | 'through'>) => (through ? 'Finished it' : !place ? 'Not begun' : place.episode != null || place.track != null || place.unit === 'pages' ? partOf(place) : part ? `${percent(part)} in` : 'Begun');
/** What waits and where that goes on. */
export const waitsOf = (waiting: number, opens: WordPlace | null | undefined) => (waiting ? opens ? `${waiting.toLocaleString('en-GB')} more from ${partOf(opens)} on` : undefined : undefined);
/** When it meets next, and for what. */
export const meetsOf = (night: PlannedParty) => `${whenOf(night)}. ${night.name?.trim() || whatOf(night)}`;
/** What it is on, or that it is on nothing. */
export const onOf = (titles: string[]) => (titles.length ? and(titles) : 'Nothing picked yet');
export const people = (count: number) => many(count, 'person', 'people');

/** Another evening, with everyone in it asked. What it is on is put on already where that is one thing. A game each plays by themselves. */
export function planFor(hub: Hub, { id, name, members, now }: ClubTile) {
  const fits = now.map(({ title }) => title).filter(({ kind }) => kind !== 'game');
  hub.planning.begin({ club: { id, name }, friends: others(members).map((one) => one.id), titles: fits.length === 1 ? fits : [] });
}
