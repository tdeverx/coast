import { featureTopic, includingParents, type Topic } from '#lib/topics.js';
import { favouritePattern, PatternEvidence, type TastePatterns } from './taste-patterns';

/** What the model knows a title by. Any of it may be missing. People, studios and series are ids, only ever compared. */
export type TitleFacts = {
  genres: readonly string[];
  tags: readonly string[];
  /** Which of these tags someone gave it by hand, on their own server. */
  own?: readonly string[];
  year: number | null;
  audience: { score: number; scale: number; votes: number } | null;
  directors: readonly string[];
  writers: readonly string[];
  /** In billing order. */
  cast: readonly string[];
  studios: readonly string[];
  series: readonly string[];
  composers: readonly string[];
};
/** The same facts as numbers of the model's own genres and words, small enough to keep with a publication. */
export type TitleDetails = {
  genres: number[];
  /** A tag of someone's own that has no word for it is its own word. */
  words: [word: number | string, weight: number][];
  /** Themes its tags belong to that none of its words say, such as queer for a transgender lead. */
  themes: number[];
  tags: number;
  year: number;
  audience: [score: number, votes: number] | null;
  directors: string[];
  writers: string[];
  cast: [person: string, billing: number][];
  studios: string[];
  series: string[];
  composers: string[];
};
/** One opinion. `trust` is 1 for stars and less for weaker signs. Titles of one family are left out together. */
export type DetailVote = { root: string; family: string; stars: number; trust: number; title: TitleDetails };

type Layer = { weight: Float32Array; bias: Float32Array; in: number; out: number };
type Header = {
  version: number; size: number; heads: number; wordSize: number;
  genres: string[]; words: string[]; layers: Record<string, [number, number]>;
};
/** `usual` is what people would give something like it, `idea` the direction its tags point in. */
type Title = { details: TitleDetails; v: Float32Array; q: Float32Array; usual: number; idea: Float32Array; genres: number; words: number };

/** by hand: up to this many opinions a title someone knows is judged as if they had never said anything about it or its
 * family. Above it, only the average of all their stars still contains it. */
const EXACT = 100;
const FORMAT = 2;
const MOST_TAGS = 25, MOST_CAST = 30, LEADS = 5;
/** What two titles can have in common, in the order the model learned it. */
const KINDS = ['director', 'writer', 'cast', 'studio', 'series', 'composer', 'words', 'genres', 'genrePairs', 'genresAndIdeas', 'ideas'] as const;
const RARE = 6, STUDIO = 3;
/** by hand: how much a tag of someone's own says, which is about as much as a keyword few titles have. */
const OWN_TAG = 1.5;

function erf(x: number) {
  const t = 1 / (1 + .3275911 * Math.abs(x));
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x);
  return x < 0 ? -y : y;
}
const gelu = (x: number) => .5 * x * (1 + erf(x * Math.SQRT1_2));
const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x));
const pairs = (n: number) => n * (n - 1) / 2;
const unique = (values: readonly string[]) => [...new Set(values)];

/** Stars as a match: 3 stars is 50, 4 is 80, 5 is 100. */
export function starsToMatch(stars: number) {
  const s = clamp(stars, .5, 5);
  return s <= 3 ? 20 * (s - .5) : s <= 4 ? 50 + 30 * (s - 3) : 80 + 20 * (s - 4);
}

/** Providers and the model name a few genres differently. */
const genreNames: Record<string, string> = {
  family: 'children', 'science fiction': 'sci-fi', music: 'musical', 'film noir': 'film-noir', "children's": 'children', kids: 'children',
};
const small = new Set(['of', 'the', 'a', 'and', 'in', 'on', 'by', 'to', 'with', 'based', 'for', 'film', 'movie']);
/** The words of a tag, without endings: "werewolf stories" and "werewolf story" are the same thing. */
export function tagWords(tag: string) {
  return (tag.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(word => !small.has(word))
    .map(word => word.length > 3 ? word.replace(/(?<=[^s])s$/, '').replace(/ie$/, 'y') : word);
}

/** The match, from the stars the model expects and from what someone's own history says (`personal`).
 * With only a few opinions both count. A match goes under the middle only when both say so, and the model clearly: not
 * hiding something they would like comes first. `said` is what their own words add, `floor` a combination they proved to love. */
export function detailMatch(stars: number, opinions: number, personal: number, said = 0, floor = 0) {
  const share = Math.min(1, opinions / 5);
  const match = share * clamp(starsToMatch(stars) + said, 0, 100) + (1 - share) * personal;
  const kept = match >= 50 || (personal < 50 && match < 50 - 5 * share) ? match : 50;
  return Math.round(Math.max(kept, floor && clamp(floor + said, 0, 100)));
}

/** From this many opinions on, a kind of title is judged by its own alone. Below it, the other one helps out. */
export const ALONE = 15;
/** by hand: how much an opinion from the other kind weighs next to one of its own, at first. */
const LENT = .3;
const MOST_LENT = 80;
/** by hand: this far from someone's average is an opinion of its own, and this far together is a pattern. */
const APART = .5, PATTERN = .15;

/** What someone said about shows, to go on for movies while they said little about those, or the other way around.
 * It fades with every opinion of their own. A pattern is left behind once more of those go against it than along with
 * it: a single one is enough when they have no other about that genre or tag, and as many of both leave it in. */
export function lentVotes(model: DetailModel, own: readonly DetailVote[], other: readonly DetailVote[]): DetailVote[] {
  const amount = own.reduce((sum, { trust }) => sum + trust, 0), share = LENT * (1 - amount / ALONE);
  if (!amount || share <= 0) return [];
  const average = (votes: readonly DetailVote[]) => votes.reduce((sum, { stars }) => sum + stars, 0) / votes.length;
  const about = ({ title }: DetailVote) => model.traits(title).filter(trait => trait.startsWith('genre:') || trait.startsWith('tag:'));
  const lent = [...other].sort((a, b) => b.trust - a.trust || (a.root < b.root ? -1 : 1)).slice(0, MOST_LENT)
    .map(vote => ({ vote, traits: about(vote) }));
  if (!lent.length) return [];
  const usual = average(lent.map(({ vote }) => vote)), here = average(own);
  const signs = new Map<string, number>(), patterns = new Map<string, { sum: number; many: number }>();
  for (const vote of own) if (Math.abs(vote.stars - here) >= APART)
    for (const trait of about(vote)) signs.set(trait, (signs.get(trait) ?? 0) + Math.sign(vote.stars - here));
  for (const { vote, traits } of lent) for (const trait of traits) {
    const { sum, many } = patterns.get(trait) ?? { sum: 0, many: 0 };
    patterns.set(trait, { sum: sum + vote.stars - usual, many: many + 1 });
  }
  /** The direction of a pattern that does not hold here. */
  const left = new Map<string, number>();
  for (const [trait, sign] of signs) {
    const { sum, many } = patterns.get(trait) ?? { sum: 0, many: 0 };
    if (many >= 3 && Math.abs(sum / many) >= PATTERN && sign * sum < 0) left.set(trait, Math.sign(sum));
  }
  return lent.filter(({ vote, traits }) => !traits.some(trait => left.get(trait) === Math.sign(vote.stars - usual)))
    .map(({ vote }) => ({ ...vote, trust: vote.trust * share }));
}

/** Knows what kinds of details mean for taste, and nothing about any one title. */
export class DetailModel {
  readonly size: number;
  #heads: number;
  #genres: Map<string, number>;
  #words: Map<string, number>;
  #rarity: Float32Array;
  #middle: Float32Array;
  #wordSize: number;
  #wordScale: Float32Array;
  #meanings: Int8Array;
  /** Words that say the same thing have the same number. */
  #sense: Int32Array;
  /** The same themes as on the pages of genres and themes, each as the number of its word. */
  #themes = new Map<string, number>();
  #temperature: Float32Array;
  #doubt: Float32Array;
  #layers = new Map<string, Layer>();

  constructor(bytes: Uint8Array) {
    const at = bytes.byteOffset;
    const length = new DataView(bytes.buffer, at, 4).getUint32(0, true);
    const header = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length))) as Header;
    if (header.version !== FORMAT) throw new Error('Unknown taste model format');
    // The file is padded to multiples of four, but the buffer that holds it need not start on one.
    const whole = at % 4 ? bytes.slice() : bytes;
    let offset = whole.byteOffset + 4 + length;
    const take = <T>(type: new (buffer: ArrayBufferLike, at: number, count: number) => T, count: number, width: number) => {
      const part = new type(whole.buffer, offset, count);
      offset += count * width;
      return part;
    };
    this.size = header.size;
    this.#heads = header.heads;
    this.#wordSize = header.wordSize;
    this.#genres = new Map(header.genres.map((name, i) => [name.toLowerCase(), i]));
    this.#words = new Map(header.words.map((word, i) => [word, i]));
    this.#rarity = take(Float32Array, header.words.length, 4);
    this.#middle = take(Float32Array, header.wordSize, 4);
    this.#temperature = take(Float32Array, header.heads, 4).map(Math.exp);
    this.#doubt = take(Float32Array, KINDS.length, 4).map(Math.exp);
    for (const [name, [out, width]] of Object.entries(header.layers)) {
      this.#layers.set(name, { weight: take(Float32Array, out * width, 4), bias: take(Float32Array, out, 4), in: width, out });
    }
    this.#wordScale = take(Float32Array, header.words.length, 4);
    this.#sense = take(Int32Array, header.words.length, 4);
    this.#meanings = take(Int8Array, header.words.length * header.wordSize, 1);
    if (offset !== whole.byteOffset + whole.byteLength) throw new Error('Incomplete taste model');
  }

  #apply(name: string, x: ArrayLike<number>, activate: boolean) {
    const { weight, bias, in: width, out } = this.#layers.get(name)!;
    const y = new Float32Array(out);
    for (let row = 0, k = 0; row < out; row++) {
      let sum = bias[row];
      for (let i = 0; i < width; i++) sum += weight[k++] * x[i];
      y[row] = activate ? gelu(sum) : sum;
    }
    return y;
  }

  /** The first word for a theme that the model knows by itself. */
  #theme(topic: Topic) {
    const held = this.#themes.get(topic.trait);
    if (held !== undefined) return held;
    const word = topic.words.map(tagWords).find(words => words.length === 1 && this.#words.has(words[0]))?.[0];
    const at = word === undefined ? -1 : this.#words.get(word)!;
    this.#themes.set(topic.trait, at);
    return at;
  }

  /** Turns facts into the model's own genres and words. What it has no word for still counts as a tag. */
  details(facts: TitleFacts): TitleDetails {
    const genres = new Set<number>(), tags: string[] = [];
    for (const name of facts.genres) {
      const key = name.trim().toLowerCase();
      for (const part of this.#genres.has(key) ? [key] : key.split(/\s*(?:&|\/|,)\s*/)) {
        const at = this.#genres.get(genreNames[part] ?? part);
        if (at !== undefined) genres.add(at);
        else if (tagWords(part).some(word => this.#words.has(word))) tags.push(part);
      }
    }
    for (const tag of facts.tags) tags.push(tag.trim().toLowerCase());
    const kept = unique(tags).filter(Boolean).slice(0, MOST_TAGS), words = new Map<number | string, number>();
    const own = new Set(facts.own?.map(tag => tag.trim().toLowerCase())), themes = new Set<number>();
    for (const tag of kept) {
      const parts = tagWords(tag), known = parts.flatMap(word => this.#words.get(word) ?? []), topic = featureTopic('tags', tag);
      for (const at of known) words.set(at, (words.get(at) ?? 0) + this.#rarity[at] / Math.sqrt(parts.length));
      const wider = topic ? includingParents([topic]).filter(({ trait }) => trait.startsWith('tag:')).map(one => this.#theme(one)).filter(at => at >= 0) : [];
      for (const at of wider) themes.add(this.#sense[at]);
      // Without a word of its own a tag says what its theme says. Someone's own tag can mean anything, so it is also itself.
      if (!known.length && wider.length) words.set(wider[0], (words.get(wider[0]) ?? 0) + this.#rarity[wider[0]]);
      else if (own.has(tag) && !topic && (!known.length || parts.length > 1)) words.set('own:' + tag, OWN_TAG);
    }
    for (const word of words.keys()) if (typeof word === 'number') themes.delete(this.#sense[word]);
    const { audience, year } = facts, rated = !!audience && audience.votes > 0 && audience.scale > 0;
    return {
      genres: [...genres].sort((a, b) => a - b), words: [...words].map(([word, weight]) => [word, +weight.toFixed(4)]), themes: [...themes].sort((a, b) => a - b), tags: kept.length,
      year: year && year > 1800 ? year : 0,
      audience: rated ? [clamp(10 * audience.score / audience.scale, 1, 10), audience.votes] : null,
      directors: unique(facts.directors), writers: unique([...facts.directors, ...facts.writers]),
      cast: unique(facts.cast).slice(0, MOST_CAST).map((person, i) => [person, 3 / Math.max(3, i + 1)]),
      studios: unique(facts.studios), series: unique(facts.series), composers: unique(facts.composers),
    };
  }

  title(details: TitleDetails): Title {
    const { size } = this, width = this.#wordSize, count = details.genres.length, { tags, year, audience } = details;
    const meaning = new Float32Array(width), genres = new Float32Array(this.#genres.size);
    let length = 0;
    for (const [word, weight] of details.words) {
      length += weight * weight;
      if (typeof word === 'string') continue;
      const scale = weight * this.#wordScale[word];
      for (let d = 0, k = word * width; d < width; d++, k++) meaning[d] += scale * this.#meanings[k];
    }
    const idea = new Float32Array(width);
    let far = 0;
    for (let d = 0; d < width; d++) {
      meaning[d] /= Math.sqrt(tags + 3);
      if (tags) idea[d] = meaning[d] - this.#middle[d];
      far += idea[d] ** 2;
    }
    for (let d = 0; d < width; d++) idea[d] /= Math.sqrt(far) + 1e-6;
    for (const genre of details.genres) genres[genre] = 1;
    const known = year ? 1 : 0, since = known * (year - 1990) / 20;
    const z = this.#apply('facts2', this.#apply('facts1', [
      ...meaning, Math.log1p(tags) / 3, ...genres, count ? 0 : 1, count / 3, known, since, since ** 2,
      known * Math.max(0, year - 2000) / 20, known * Math.max(0, year - 2012) / 10, known * Math.max(0, 1970 - year) / 20,
      audience ? 1 : 0, audience ? audience[0] - 6.5 : 0, audience ? Math.log10(audience[1] + 1) - 3 : 0,
    ], true), false);
    return { details, v: z.slice(0, size), q: z.slice(size, 2 * size), idea, genres: count, words: Math.sqrt(length) + 1e-6,
      usual: 3.3 + (audience ? (audience[0] - 6.4) * .5 : 0) + z[2 * size] };
  }

  /** What a title is about and who made it, as terms that can go together. */
  traits({ genres, words, themes, directors, writers, cast, studios, series }: TitleDetails) {
    return unique([...genres.map(genre => 'genre:' + genre), ...words.map(([word]) => 'tag:' + (typeof word === 'string' ? word : this.#sense[word])),
      ...themes.map(theme => 'tag:' + theme),
      ...directors.map(id => 'director:' + id), ...writers.map(id => 'writer:' + id), ...cast.slice(0, LEADS).map(([id]) => 'cast:' + id),
      ...studios.map(id => 'studio:' + id), ...series.map(id => 'series:' + id)]);
  }

  /** Reads everything someone said about titles of one kind. */
  reader(votes: readonly DetailVote[]) {
    return new DetailReader(this, votes, (...args) => this.#apply(...args), this.#heads, this.#temperature, this.#doubt,
      this.#layers.get('shared')!);
  }
}

type Apply = (name: string, x: ArrayLike<number>, activate: boolean) => Float32Array;
/** A person, as far as these opinions tell. `points` and `off` are still without the person's own average. */
type Person = { user: Float32Array; mean: number; spread: number; amount: number; points: Float32Array; off: Float32Array };
/** What opinions add up to. All of it can be taken away again. */
type Sums = { amount: number; off: number; square: number; usual: number; seen: Float64Array; offs: Float64Array; v: Float64Array };
type Parts = { stars: Float32Array; seen: Float32Array[]; points: Float32Array; off: Float32Array };
/** Two lists instead of pairs: taking pairs apart was a third of the time a match took. */
type Places = Map<string | number, { at: number[]; weight: number[] }>;

export class DetailReader {
  #apply: Apply;
  #heads: number;
  #size: number;
  #temperature: Float32Array;
  #doubt: Float32Array;
  #shared: Layer;
  #votes: DetailVote[];
  #titles: Title[];
  #keys: Float32Array;
  #trust: Float32Array;
  #logs: Float64Array;
  #own: Float32Array;
  #ideas: Float32Array;
  /** Which opinions are about a title with this director, this word and so on. */
  #places = { directors: new Map() as Places, writers: new Map() as Places, cast: new Map() as Places, studios: new Map() as Places,
    series: new Map() as Places, composers: new Map() as Places, words: new Map() as Places, genres: new Map() as Places };
  #families = new Map<string, number[]>();
  #all: Person;
  /** What each opinion adds to the whole, so a few can be taken out again without reading the rest once more. */
  #parts: Parts;
  #sums: Sums;
  #model: DetailModel;
  #evidence: PatternEvidence | undefined;
  #patterns: { known: TastePatterns | undefined } | undefined;
  #without = new Map<string, { person: Person; left: Set<number> }>();

  constructor(model: DetailModel, votes: readonly DetailVote[], apply: Apply, heads: number, temperature: Float32Array, doubt: Float32Array,
    shared: Layer) {
    this.#model = model;
    this.#apply = apply;
    this.#heads = heads;
    this.#size = model.size;
    this.#temperature = temperature;
    this.#doubt = doubt;
    this.#shared = shared;
    this.#votes = votes.filter(vote => vote.trust > 0);
    this.#titles = this.#votes.map(vote => model.title(vote.title));
    this.#trust = Float32Array.from(this.#votes, vote => Math.min(1, vote.trust));
    this.#logs = Float64Array.from(this.#trust, Math.log);
    this.#keys = new Float32Array(this.#votes.length * model.size);
    const width = this.#titles[0]?.idea.length ?? 0;
    this.#ideas = new Float32Array(this.#votes.length * width);
    for (const [i, title] of this.#titles.entries()) {
      this.#keys.set(apply('k', title.q, false), i * model.size);
      this.#ideas.set(title.idea, i * width);
      const { details } = title, put = (place: Places, key: string | number, weight = 1) => {
        const held = place.get(key);
        if (!held) return void place.set(key, { at: [i], weight: [weight] });
        held.at.push(i);
        held.weight.push(weight);
      };
      for (const kind of ['directors', 'writers', 'studios', 'series', 'composers', 'genres'] as const)
        for (const key of details[kind]) put(this.#places[kind], key);
      for (const kind of ['cast', 'words'] as const) for (const [key, weight] of details[kind]) put(this.#places[kind], key, weight);
    }
    for (const [i, { root, family }] of this.#votes.entries()) for (const key of new Set([root, family])) {
      const same = this.#families.get(key);
      if (same) same.push(i);
      else this.#families.set(key, [i]);
    }
    const nothing = new Float32Array(this.#size + 3), one = nothing.slice();
    one[this.#size] = 1;
    const base = apply('av', nothing, false);
    this.#own = apply('av', one, false).map((value, h) => value - base[h]);
    const all = this.#votes.map((_, i) => i);
    this.#parts = this.#look(all);
    this.#sums = this.#add(all, this.#parts);
    this.#all = this.#person(this.#sums, this.#parts);
  }

  /** How many opinions there are to go on, each as far as it is trusted. */
  get opinions() {
    return this.#all.amount;
  }

  #average(rows: readonly number[], stars: (i: number) => number) {
    let total = 0, amount = 0;
    for (const i of rows) {
      total += this.#trust[i] * (stars(i) - this.#titles[i].usual);
      amount += this.#trust[i];
    }
    return { mean: total / (amount + 2), amount };
  }

  #look(rows: readonly number[]): Parts {
    const votes = this.#votes, titles = this.#titles, stars = new Float32Array(votes.length), seen: Float32Array[] = [];
    const points = new Float32Array(votes.length * this.#heads), offs = new Float32Array(votes.length);
    // Liking something never counts against what is like it: four stars and up are at least what was to be expected
    // of this person for that title.
    const before = this.#average(rows, i => votes[i].stars).mean;
    for (const i of rows) stars[i] = votes[i].stars < 4 ? votes[i].stars
      : Math.max(votes[i].stars, Math.min(5, titles[i].usual + before));
    const { mean, amount } = this.#average(rows, i => stars[i]), many = Math.log(amount + .5) / 3;
    for (const i of rows) {
      const off = offs[i] = stars[i] - titles[i].usual;
      seen[i] = this.#apply('val2', this.#apply('val1', [...titles[i].v, off, off - mean, stars[i] - 3.5, many], true), false);
      points.set(this.#apply('av', [...titles[i].v, off, off, stars[i] - 3.5], false), i * this.#heads);
    }
    return { stars, seen, points, off: offs };
  }

  /** Adds opinions up, or takes them away from a copy of `from`. */
  #add(rows: readonly number[], { stars, seen }: Parts, from?: Sums): Sums {
    const size = this.#size, sign = from ? -1 : 1;
    const sums: Sums = from ? { ...from, seen: from.seen.slice(), offs: from.offs.slice(), v: from.v.slice() }
      : { amount: 0, off: 0, square: 0, usual: 0, seen: new Float64Array(size), offs: new Float64Array(size), v: new Float64Array(size) };
    for (const i of rows) {
      const { v, usual } = this.#titles[i], trust = sign * this.#trust[i], off = stars[i] - usual;
      sums.amount += trust;
      sums.off += trust * off;
      sums.square += trust * off * off;
      sums.usual += trust * usual;
      for (let d = 0; d < size; d++) {
        sums.seen[d] += trust * seen[i][d];
        sums.offs[d] += trust * off * v[d];
        sums.v[d] += trust * v[d];
      }
    }
    return sums;
  }

  #person(sums: Sums, { points, off }: Pick<Parts, 'points' | 'off'>): Person {
    const size = this.#size, amount = Math.max(0, sums.amount), mean = sums.off / (amount + 2);
    const input = new Float32Array(2 * size + 5), near = (amount + 5) ** .75, far = (amount + 8) ** .6;
    for (let d = 0; d < size; d++) {
      input[d] = sums.seen[d] / near;
      input[size + d] = (sums.offs[d] - mean * sums.v[d]) / far;
    }
    const around = Math.max(0, sums.square - 2 * mean * sums.off + mean * mean * amount);
    const spread = Math.sqrt((around + .5) / (amount + 3)), many = Math.log(amount + .5) / 3;
    input.set([mean, spread, many, 1 / Math.sqrt(amount + .5), sums.usual / (amount + .5) - 3.5], 2 * size);
    return { user: this.#apply('user3', this.#apply('user2', this.#apply('user1', input, true), true), false), mean, spread, amount, points, off };
  }

  /** The person as if they had never said anything about this family. */
  #except(keys: readonly string[]) {
    const left = new Set(keys.flatMap(key => this.#families.get(key) ?? []));
    if (!left.size) return { person: this.#all, left };
    const name = [...left].sort((a, b) => a - b).join();
    const held = this.#without.get(name);
    if (held) return held;
    let person: Person;
    if (this.#votes.length - left.size > EXACT) person = this.#person(this.#add([...left], this.#parts, this.#sums), this.#parts);
    else {
      const rows = this.#votes.flatMap((_, i) => left.has(i) ? [] : [i]), parts = this.#look(rows);
      person = this.#person(this.#add(rows, parts), parts);
    }
    const result = { left, person };
    if (this.#without.size >= 64) this.#without.delete(this.#without.keys().next().value!);
    this.#without.set(name, result);
    return result;
  }

  /** How many are left to go on without these. */
  opinionsWithout(except: readonly string[]) {
    return this.#except(except).person.amount;
  }

  /** The match of a combination in this title that they proved to love, such as horror with queer stories, or 0.
   * Tags count by what they mean, so it takes no two titles with the same label. Only stars prove anything. */
  proven({ details }: Title, except: readonly string[] = []) {
    const traits = this.#model.traits(details), { left } = this.#except(except);
    const evidence = this.#evidence ??= new PatternEvidence(this.#votes.flatMap(({ root, family, stars, trust, title }) =>
      trust < 1 ? [] : [{ id: root, family, stars, traits: this.#model.traits(title) }]));
    const best = left.size ? evidence.without(traits, new Set([...left].map(i => this.#votes[i].root)))
      : favouritePattern((this.#patterns ??= { known: evidence.fit() }).known, traits);
    return best?.score ?? 0;
  }

  /** What a title shares with each title they know, one row of numbers for each kind. People, studios and series are
   * rare, so their rows come with the places that are not zero. */
  #compare({ details, idea, genres, words }: Title) {
    const many = this.#votes.length, width = idea.length, ideas = this.#ideas, places = this.#places;
    const rows = KINDS.map(() => new Float32Array(many)), found = KINDS.slice(0, RARE).map(() => [] as number[]);
    const add = (row: Float32Array, place: Places, key: string | number, weight: number, at?: number[]) => {
      const held = place.get(key);
      if (held) for (let j = 0; j < held.at.length; j++) {
        const i = held.at[j];
        if (at && !row[i]) at.push(i);
        row[i] += weight * held.weight[j];
      }
    };
    const count = (kind: number, place: Places, keys: readonly (string | readonly [string, number])[]) => {
      const row = rows[kind], at = found[kind];
      for (const key of keys) typeof key === 'string' ? add(row, place, key, 1, at) : add(row, place, key[0], key[1], at);
      if (kind !== STUDIO) for (const i of at) if (row[i] > 1) row[i] = 1;
    };
    count(0, places.directors, details.directors);
    count(1, places.writers, details.writers);
    count(2, places.cast, details.cast);
    count(STUDIO, places.studios, details.studios);
    count(4, places.series, details.series);
    count(5, places.composers, details.composers);
    for (const i of found[STUDIO]) rows[STUDIO][i] /= details.studios.length + this.#titles[i].details.studios.length - rows[STUDIO][i];
    const [word, genre, pair, both, close] = rows.slice(RARE);
    for (const key of details.genres) add(genre, places.genres, key, 1);
    for (const [key, weight] of details.words) add(word, places.words, key, weight);
    for (let i = 0, k = 0; i < many; i++) {
      const other = this.#titles[i], same = genre[i];
      if (word[i]) word[i] /= words * other.words;
      let alike = 0;
      for (let d = 0; d < width; d++, k++) alike += idea[d] * ideas[k];
      close[i] = alike <= 0 ? 0 : alike > 1 ? 1 : alike;
      if (!same) continue;
      pair[i] = pairs(same) / Math.max(1, pairs(genres) + pairs(other.genres) - pairs(same));
      genre[i] = same / (genres + other.genres - same);
      both[i] = genre[i] * close[i];
    }
    return { rows, found };
  }

  /** In stars, or null when nothing is left to go on. `except` names the title and its family. */
  stars(title: Title, except: readonly string[] = []) {
    const { person, left } = this.#except(except), size = this.#size, heads = this.#heads, each = size / heads, kinds = KINDS.length;
    const many = this.#votes.length;
    if (many === left.size) return null;
    const ask = this.#apply('q', title.q, false), output = new Float32Array(2 * heads + 6 + 2 * kinds);
    const { rows, found } = this.#compare(title), { weight: link, bias } = this.#shared, keys = this.#keys, trust = this.#trust;
    const [word, genre, pair, both, close] = rows.slice(RARE), logs = this.#logs;
    const weights = new Float64Array(many), lift = new Float64Array(many);
    let pulled = 0;
    for (let h = 0; h < heads; h++) {
      let highest = 0;
      const from = h * each, near = h * kinds, more = (heads + h) * kinds, heat = this.#temperature[h];
      const n = near + RARE, m = more + RARE;
      const n1 = link[n], n2 = link[n + 1], n3 = link[n + 2], n4 = link[n + 3], n5 = link[n + 4];
      const m1 = link[m], m2 = link[m + 1], m3 = link[m + 2], m4 = link[m + 3], m5 = link[m + 4];
      for (let i = 0; i < many; i++) {
        let alike = 0;
        for (let d = 0, k = i * size + from; d < each; d++, k++) alike += ask[from + d] * keys[k];
        weights[i] = bias[h] + alike * heat + logs[i] + n1 * word[i] + n2 * genre[i] + n3 * pair[i] + n4 * both[i] + n5 * close[i];
        lift[i] = 1 + bias[heads + h] + m1 * word[i] + m2 * genre[i] + m3 * pair[i] + m4 * both[i] + m5 * close[i];
      }
      for (let kind = 0; kind < RARE; kind++) for (const i of found[kind]) {
        weights[i] += link[near + kind] * rows[kind][i];
        lift[i] += link[more + kind] * rows[kind][i];
      }
      for (let i = 0; i < many; i++) if (weights[i] > highest && !left.has(i)) highest = weights[i];
      let total = Math.exp(-highest), value = 0, mass = 0;
      for (let i = 0; i < many; i++) {
        if (left.has(i)) continue;
        const weight = Math.exp(weights[i] - highest);
        total += weight;
        mass += weight;
        // An opinion counts from the person's own average, which is one line of the layer that made the points.
        value += weight * lift[i] * (person.points[i * heads + h] - person.mean * this.#own[h]);
      }
      output[h] = value / total;
      output[heads + h] = mass / total;
      pulled += output[h];
    }
    let fits = 0, length = 0;
    for (let d = 0; d < size; d++) {
      fits += title.v[d] * person.user[d];
      length += title.v[d] ** 2;
    }
    const last = 2 * heads + 6;
    output.set([fits, title.usual - 3.5, person.mean, person.spread, Math.log(person.amount + .5) / 3, Math.sqrt(length)], 2 * heads);
    for (let kind = 0; kind < kinds; kind++) {
      const row = rows[kind];
      let amount = 0, off = 0;
      const at = kind < RARE ? found[kind] : undefined, length = at ? at.length : many;
      for (let j = 0; j < length; j++) {
        const i = at ? at[j] : j;
        if (!row[i] || left.has(i)) continue;
        const weight = row[i] * trust[i];
        amount += weight;
        off += weight * (person.off[i] - person.mean);
      }
      output[last + kind] = off / (amount + this.#doubt[kind]);
      output[last + kinds + kind] = Math.log1p(amount) / 2;
    }
    return title.usual + person.mean + fits + pulled + this.#apply('out2', this.#apply('out1', output, true), false)[0];
  }
}
