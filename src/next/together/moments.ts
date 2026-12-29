// What friends did, turned into something to say about it and one thing to do. Only from what they watched, rated and finished, so it works before anyone has written a word.
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { Highlights } from '#lib/social/highlights.js';
import type { Known } from '../hub/friends.svelte';
import { names } from '../notes/kinds';
import { shownOf } from '../titles';
import type { Ask } from './model';

/** From here on it was one long sitting. */
const BINGE = 4;
/** Loved, not only liked. */
const LOVED = 4.5;
const finished = new Set(['watch', 'reading-completed', 'game-completed']);
const music = new Set(['album', 'artist', 'track']);

/** What a moment may use besides the events. */
export type Around = { friends: Known[]; shows: Record<string, ShelfItem>; /** A night can be planned. */ plan: boolean };
type Did = { id: string; who: string; kind: string; root: string; item: ShelfItem; says?: string | null; episodes: number; stars: number; felt?: string | null };

function read(item: ShelfItem, shows: Around['shows']): Did[] {
  const { captionActivity: did, captionActor: actor } = item;
  if (!did || !actor || music.has(item.kind)) return [];
  const root = did.rootId ?? item.id;
  return [{ id: did.id, who: actor.username, kind: did.kind, root, item: shows[root] ?? item, says: item.captionSubtitle, episodes: did.episodes ?? 0, stars: did.rating ?? 0, felt: did.myReaction }];
}

const known = (who: string[], { friends }: Around) => who.flatMap(name => friends.find(one => one.name === name) ?? []);
/** The movie or the show itself, where it can be watched here together. */
const playable = (item: ShelfItem) => {
  const title = shownOf(item).item;
  return title?.available && (title.kind === 'movie' || title.kind === 'show') ? title : undefined;
};
const started = (item: ShelfItem) => !('href' in item) && (item.watched || item.progress > 0 || !!item.completedEpisodes);

/** What to do about something several of you are on: talk where you are in it too, else watch it with them. */
function along(item: ShelfItem, who: string[], around: Around): Pick<Ask, 'does' | 'with'> {
  const friends = known(who, around);
  return !started(item) && around.plan && friends.length && playable(item) ? { does: 'plan', with: friends } : { does: 'comment' };
}

/**
 * The one thing worth saying about these events: several friends on the same title, then a long sitting, then stars, then something finished, and else simply the newest.
 * `told`: what was said about already. It is added to, so a title comes by once.
 */
export function momentOf(events: ShelfItem[], around: Around, told: Set<string>): Ask | undefined {
  const all = events.flatMap(item => read(item, around.shows)).filter(one => !told.has(one.root));
  const best: { much: number; ask: Ask }[] = [];
  const reacts = ({ id, item, felt }: Did, note: string): Ask => ({ item, note, does: 'react', event: { id, felt } });
  for (const same of Map.groupBy(all.filter(one => finished.has(one.kind)), one => one.root).values()) {
    const who = [...new Set(same.map(one => one.who))], { item } = same[0]!;
    if (who.length < 2) continue;
    const both = who.length === 2 ? 'both' : 'all';
    const note = item.kind === 'show' ? `${names(who)} are ${both} on this one`
      : `${names(who)} ${both} ${item.kind === 'movie' ? 'watched' : 'finished'} it`;
    best.push({ much: 100 + who.length, ask: { item, note, ...along(item, who, around) } });
  }
  for (const one of all) {
    const { who, item, kind } = one;
    if (kind === 'watch' && one.episodes >= BINGE) best.push({ much: 50 + Math.min(one.episodes, 40), ask: reacts(one, `${who} watched ${one.episodes} episodes in one go`) });
    else if (one.stars >= LOVED) {
      const friends = known([who], around), note = `${who} gave it ${one.stars} stars`;
      const together = !started(item) && around.plan && friends.length && playable(item);
      best.push({ much: 40 + one.stars, ask: together ? { item, note, does: 'plan', with: friends } : reacts(one, note) });
    } else if (kind === 'reading-completed' || kind === 'game-completed') best.push({ much: 30, ask: reacts(one, `${who} finished it`) });
    else if (!one.felt) best.push({ much: 0, ask: reacts(one, [who, one.says].filter(Boolean).join(' · ')) });
  }
  // The first of those worth the most: events come newest first.
  const top = best.reduce<typeof best[number] | undefined>((first, one) => (!first || one.much > first.much ? one : first), undefined);
  if (top) told.add(rootOf(top.ask.item));
  return top?.ask;
}
const rootOf = (item: ShelfItem) => item.captionActivity?.rootId ?? item.id;

const where = { same: 'is on the same episode as you', ahead: 'is one episode ahead of you', behind: 'is one episode behind you' };
/** Friends who are where you are in a show. Everyone at the same place of it is one moment. */
export function nearYou({ near, titles }: Highlights, around: Around, told: Set<string>): Ask[] {
  return [...Map.groupBy(near, one => one.id)].flatMap(([id, all]) => {
    const item = titles[id];
    if (!item || told.has(id)) return [];
    told.add(id);
    const here = all.filter(one => one.step === all[0]!.step), who = here.map(one => one.username), { step } = here[0]!;
    const note = `${names(who)} ${who.length > 1 ? where[step].replace(/^is/, 'are') : where[step]}`;
    const friends = known(who, around);
    return [{ item, note, ...(around.plan && friends.length && playable(item) ? { does: 'plan' as const, with: friends } : { does: 'comment' as const }) }];
  });
}

/** How long it has been since a night with someone, with what you watched then. */
export function nightsOf({ nights, titles }: Highlights, around: Around, now: number): Ask[] {
  if (!around.plan) return [];
  return nights.flatMap(({ id, username, at }) => {
    const item = titles[id], friends = known([username], around);
    const weeks = Math.floor((now - Date.parse(at)) / (7 * 24 * 60 * 60 * 1000));
    return item && friends.length ? [{ item, note: `${weeks} weeks since you watched this with ${username}`, does: 'plan' as const, with: friends, another: true }] : [];
  });
}
