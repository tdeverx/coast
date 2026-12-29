// The pretend evenings: what you watched, what you have, and what happened to your streak. Nothing here is set up by anyone.
import { best, draw, everything, fuse, fusable, full, give, known, many, pays, price, ransom, season, type Contents, type Drawn, type Have } from './rules';
import { cardOf, showOf, shows, stickers, tiers, type CardId, type StickerId } from './shows';

export type Owned = { id: string; show: string; season: boolean; inside: Contents };
export type Stuck = { id: StickerId; x: number; y: number; turn: number };
const list = (...all: [CardId, ...number[]][]): Have => Object.fromEntries(all.map(([id, ...n]) => [id, tiers.map((_, i) => n[i] ?? 0)]));

export class Game {
  day = $state(1);
  coins = $state(2);
  seen = $state<Record<string, number>>({ saltglass: 5, kestrel: 3, amber: 0 });
  have = $state.raw<Have>(list(['low-water', 1], ['fog-signal', 1], ['arrival', 1], ['dark-side', 2]));
  mira = $state.raw<Have>(list(['drowned-bell', 2], ['keepers-stairs', 0, 2], ['lights-out', 2], ['greenhouse', 2], ['the-well', 2], ['lamp', 1], ['ring-road', 1]));
  /** What you watched last this evening. Its packs cost the least. */
  fresh = $state<string>();
  /** What was just watched, for the page to say what came of it. */
  after = $state.raw<{ show: string; card: CardId; turns: boolean; finished: boolean }>();
  owned = $state.raw<Owned[]>([]);
  stickers = $state<StickerId[]>(['popcorn', 'coast']);
  wall = $state.raw<Stuck[]>([{ id: 'buoy', x: 0.80, y: 0.26, turn: -0.2 }, { id: 'ringed', x: 0.88, y: 0.45, turn: 0.16 }, { id: 'bottle', x: 0.755, y: 0.56, turn: 0.1 }]);
  streak = $state(12);
  longest = $state(19);
  /** Nights that are gone, how many and how many days ago. */
  lost = $state.raw<{ nights: number; days: number }>();
  gift = $state<StickerId>();
  done = $state<Record<string, boolean>>({});
  #laid = false;
  #made = 0;

  cost = (show: string) => price(show, this.seen, this.fresh);
  known = (id: CardId) => known(this.seen, id);
  next = (show: string) => { const at = this.seen[show]!; return showOf(show).cards[at < showOf(show).episodes ? at : 0]!; };
  over = (show: string) => this.seen[show]! >= showOf(show).episodes;
  /** What there is to watch tonight: what you are on first, then the others. */
  readonly tonight = $derived([...shows].sort((a, b) => this.#rank(b.id) - this.#rank(a.id)));
  #rank = (id: string) => (this.over(id) ? -1 : id === this.fresh ? 3 : this.seen[id] ? 2 : 1);

  watch = (show: string) => {
    const again = this.over(show), card = this.next(show);
    // Watching something again is fine, it only pays the first time.
    if (!again) { this.seen[show]! += 1; this.coins += pays; }
    const finished = !again && this.over(show);
    this.fresh = show; this.done.watch = true;
    this.after = { show, card: card.id, turns: !again && many(this.have, card.id) > 0, finished };
    if (finished) this.#keep(show, true, season(show, this.have));
  };
  #keep = (show: string, whole: boolean, inside: Contents) => { this.owned = [{ id: `${whole ? 'season' : 'pack'}-${++this.#made}`, show, season: whole, inside }, ...this.owned]; return this.owned[0]!; };
  /** Paid for, but still closed: it is yours, also when you leave it for later. */
  buy = (show: string): Owned | undefined => {
    const { coins } = this.cost(show);
    if (this.coins < coins) return;
    this.coins -= coins;
    // The first Saltglass pack is laid out by hand, so whoever tries this meets a double, a better version and one that stays face down.
    const first = show === 'saltglass' && !this.#laid; if (first) this.#laid = true;
    return this.#keep(show, false, first ? { cards: [{ card: 'low-water', tier: 0 }, { card: 'wreckers', tier: 0 }, { card: 'lamp', tier: 2 }], sticker: 'lighthouse' } : draw(show, this.seen));
  };
  /** Torn open: what is in it is yours at once. Says which are new, and which decks are full now. */
  open = (pack: Owned) => {
    const news = pack.inside.cards.map(({ card }) => !many(this.have, card)), before = shows.filter(({ id }) => full(this.have, id));
    for (const { card, tier } of pack.inside.cards) this.have = give(this.have, card, tier);
    if (pack.inside.sticker) this.stickers.push(pack.inside.sticker);
    this.owned = this.owned.filter((one) => one !== pack); this.done.pack = true;
    return { news, full: this.#rewarded(before) };
  };
  /** A deck that is full gives the sticker with its name. */
  #rewarded = (before: typeof shows) => { const now = shows.filter((one) => full(this.have, one.id) && !before.includes(one)); for (const { id } of now) this.stickers.push(id); return now; };
  fuse = (id: CardId) => { const tier = fusable(this.have, id); if (tier < 0) return; this.have = fuse(this.have, id, tier); this.done.fuse = true; return tier + 1; };
  trade = (mine: Drawn, theirs: Drawn) => {
    const before = shows.filter(({ id }) => full(this.have, id));
    this.have = give(give(this.have, mine.card, mine.tier, -1), theirs.card, theirs.tier);
    this.mira = give(give(this.mira, theirs.card, theirs.tier, -1), mine.card, mine.tier);
    this.done.trade = true; return this.#rewarded(before);
  };
  stick = (stuck: Stuck) => { const at = this.stickers.indexOf(stuck.id); if (at >= 0) this.stickers.splice(at, 1); this.wall = [...this.wall, stuck]; this.done.stick = true; };
  send = (id: StickerId) => { const at = this.stickers.indexOf(id); if (at >= 0) this.stickers.splice(at, 1); };

  /** Tomorrow evening. `skip` is a day you never opened Coast. */
  sleep = (skip = false) => {
    this.day += skip ? 2 : 1; this.fresh = undefined; this.after = undefined;
    if (this.lost) { const days = this.lost.days + (skip ? 2 : 1); this.lost = days > ransom(this.lost.nights).length ? undefined : { ...this.lost, days }; }
    if (skip) { if (this.streak > (this.lost?.nights ?? 1)) this.lost = { nights: this.streak, days: 1 }; this.streak = 1; } else this.streak += 1;
    this.longest = Math.max(this.longest, this.streak);
    if (this.streak % 7 === 0) this.stickers.push('moon');
    // A friend thinks of you now and then.
    if (!this.done.gift && this.done.watch) { this.gift = 'onemore'; this.stickers.push('onemore'); this.done.gift = true; } else this.gift = undefined;
  };
  readonly prices = $derived(this.lost ? ransom(this.lost.nights) : []);
  readonly toll = $derived(this.lost ? this.prices[this.lost.days - 1]! : 0);
  save = () => { if (!this.lost || this.coins < this.toll) return; this.coins -= this.toll; this.streak += this.lost.nights; this.longest = Math.max(this.longest, this.streak); this.lost = undefined; this.done.streak = true; };

  best = (id: CardId) => best(this.have, id);
  many = (id: CardId) => many(this.have, id);
  name = (show: string) => (show === everything ? 'A bit of everything' : showOf(show).name);
  hidden = (id: CardId) => !this.known(id);
  sticker = (id: StickerId) => stickers.find((one) => one.id === id)!;
  /** What an unseen one may be called. */
  says = (id: CardId) => { const card = cardOf(id); return this.known(id) ? card.name : card.episode === undefined ? 'The legendary one' : `Episode ${card.episode + 1}`; };
}
