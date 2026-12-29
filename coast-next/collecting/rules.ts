// How collecting works, without anything on the screen. Every number is a draft and made for a demo: a real evening pays less.
import { cardOf, cards, rarities, showOf, shows, stickers, tiers, type CardId, type StickerId } from './shows';

export const pays = 2;
/** One of a pack: which card, how good it is. */
export type Drawn = { card: CardId; tier: number };
export type Contents = { cards: Drawn[]; sticker?: StickerId };
export type Have = Record<CardId, number[]>;
export const everything = 'everything';

export const many = (have: Have, id: CardId) => (have[id] ?? []).reduce((sum, n) => sum + n, 0);
export const best = (have: Have, id: CardId) => (have[id] ?? []).findLastIndex((n) => n > 0);
export function give(have: Have, id: CardId, tier: number, by = 1): Have {
  const now = tiers.map((_, i) => have[id]?.[i] ?? 0);
  now[tier]! += by;
  return { ...have, [id]: now };
}
export const full = (have: Have, show: string) => showOf(show).cards.every(({ id }) => many(have, id) > 0);
/** You have seen its episode. The legendary one belongs to the whole show, so it only asks for a start. */
export const known = (seen: Record<string, number>, id: CardId) => { const { episode, show } = cardOf(id); return (seen[show] ?? 0) > (episode ?? 0); };

/** Cheapest right after an episode of it, cheap for what you watch, dear for what you never started. */
export function price(show: string, seen: Record<string, number>, fresh?: string): { coins: number; why: string } {
  if (show === everything) return { coins: 4, why: 'From everything you watch' };
  if (show === fresh) return { coins: 2, why: 'You just watched it, until midnight' };
  const at = seen[show] ?? 0;
  return at === 0 ? { coins: 8, why: 'You never started it' } : at < showOf(show).episodes ? { coins: 4, why: 'You’re watching it' } : { coins: 5, why: 'You finished it' };
}

function pick<T>(from: T[], often: (one: T) => number, chance: () => number): T {
  let at = chance() * from.reduce((sum, one) => sum + often(one), 0);
  return from.find((one) => (at -= often(one)) < 0) ?? from.at(-1)!;
}
const tierBy = (odds: number[], chance: () => number) => pick([0, 1, 2, 3], (tier) => odds[tier]!, chance);
/** Three cards and a sticker. Never the same card twice in one pack, and what you have seen comes more often than what you haven't. */
export function draw(show: string, seen: Record<string, number>, chance = Math.random): Contents {
  const left = cards.filter((one) => (show === everything ? (seen[one.show] ?? 0) > 0 : one.show === show)), drawn: Drawn[] = [];
  for (let i = 0; i < 3; i++) {
    const card = pick(left, ({ id, rarity }) => rarities[rarity].often * (known(seen, id) ? 1 : 0.4), chance);
    left.splice(left.indexOf(card), 1);
    drawn.push({ card: card.id, tier: tierBy([68, 23, 7.5, 1.5], chance) });
  }
  return { cards: dearLast(drawn), sticker: stickerFrom(show, chance) };
}
/** For a season you finished: five cards, all of them foil or holo or on the way there, and always the legendary one. */
export function season(show: string, have: Have, chance = Math.random): Contents {
  const { cards: all } = showOf(show), left = all.filter(({ rarity }) => rarity !== 'legendary'), drawn: Drawn[] = [];
  for (let i = 0; i < 4; i++) {
    const card = pick(left, ({ id }) => (many(have, id) ? 1 : 6), chance);
    left.splice(left.indexOf(card), 1);
    drawn.push({ card: card.id, tier: i ? tierBy([35, 45, 16, 4], chance) : 2 });
  }
  return { cards: [...dearLast(drawn), { card: all.at(-1)!.id, tier: 3 }], sticker: stickerFrom(show, chance) };
}
/** The best one comes last. */
const worthOf = ({ card, tier }: Drawn) => rarities[cardOf(card).rarity].worth * 2 ** tier;
const dearLast = (drawn: Drawn[]) => drawn.sort((a, b) => worthOf(a) - worthOf(b));
/** The one with the name of a show is only for a full deck. */
function stickerFrom(show: string, chance: () => number) {
  const own = stickers.filter((one) => one.show === show && one.id !== show), all = own.length ? [...own, ...own, ...stickers.filter((one) => !one.show)] : stickers.filter((one) => one.id !== one.show);
  return pick(all, () => 1, chance).id;
}

/** Two the same make one of the next. */
export const fusable = (have: Have, id: CardId) => (have[id] ?? []).findIndex((n, tier) => n >= 2 && tier < tiers.length - 1);
export const fuse = (have: Have, id: CardId, tier: number) => give(give(have, id, tier, -2), id, tier + 1);

/** What you have more than one of, the lowest finish first, so nobody trades their best one away by accident. */
export const spare = (have: Have): Drawn[] => shows.flatMap((show) => show.cards).filter(({ id }) => many(have, id) > 1).map(({ id }) => ({ card: id, tier: have[id]!.findIndex((n) => n > 0) }));
/** A friend says yes to what is worth at least as much, and to anything they are missing that is no less rare. */
export function agrees(mine: Drawn, theirs: Drawn, theirHave: Have): boolean {
  if (worthOf(mine) >= worthOf(theirs)) return true;
  return !many(theirHave, mine.card) && rarities[cardOf(mine.card).rarity].worth >= rarities[cardOf(theirs.card).rarity].worth;
}

/** What it costs to get lost nights back, by how many days ago that was. After the last one they are gone. */
export function ransom(nights: number): number[] {
  const by = Math.max(1, Math.round(nights / 12));
  return [2, 3, 5, 7, 10].map((coins) => coins * by);
}
