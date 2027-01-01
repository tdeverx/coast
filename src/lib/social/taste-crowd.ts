/** What the model knows a movie by. Any of it may be missing. */
export type CrowdMovie = {
  tmdb: number | null;
  genres: readonly string[];
  year: number | null;
  audience: { score: number; scale: number; votes: number } | null;
};
/** One opinion. `trust` is 1 for stars and less for weaker signs. Titles of one family are left out together. */
export type CrowdVote = { root: string; family: string; stars: number; trust: number; movie: CrowdMovie };

type Layer = { weight: Float32Array; bias: Float32Array; in: number; out: number };
type Header = { version: number; titles: number; size: number; heads: number; genres: string[]; layers: Record<string, [number, number]> };
/** `usual` is what people give it, `cold` is 1 for a title nobody in the training data rated. */
type Title = { v: Float32Array; q: Float32Array; usual: number; cold: number };

/** by hand: up to this many opinions a title someone knows is judged as if they had never said anything about it or its
 * family. Above it, only the average of all their stars still contains it. */
const EXACT = 100;
const FORMAT = 1;

function erf(x: number) {
  const t = 1 / (1 + .3275911 * Math.abs(x));
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x);
  return x < 0 ? -y : y;
}
const gelu = (x: number) => .5 * x * (1 + erf(x * Math.SQRT1_2));
const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x));

/** Stars as a match: 3 stars is 50, 4 is 80, 5 is 100. */
export function starsToMatch(stars: number) {
  const s = clamp(stars, .5, 5);
  return s <= 3 ? 20 * (s - .5) : s <= 4 ? 50 + 30 * (s - 3) : 80 + 20 * (s - 4);
}

/** TMDB and the training data name a few genres differently. */
const genreNames: Record<string, string> = {
  family: 'children', 'science fiction': 'sci-fi', music: 'musical', 'film noir': 'film-noir', "children's": 'children', kids: 'children',
};

/** The match, from the stars the model expects and from what someone's own history says (`personal`).
 * With only a few opinions both count. A match goes under the middle only when both say so, and the model clearly: not
 * hiding something they would like comes first. `said` is what their own words add, `floor` a combination they proved to love. */
export function crowdMatch(stars: number, opinions: number, personal: number, said = 0, floor = 0) {
  const share = Math.min(1, opinions / 5);
  const match = share * clamp(starsToMatch(stars) + said, 0, 100) + (1 - share) * personal;
  const kept = match >= 50 || (personal < 50 && match < 50 - 5 * share) ? match : 50;
  return Math.round(Math.max(kept, floor && clamp(floor + said, 0, 100)));
}

export class CrowdModel {
  readonly size: number;
  readonly titles: number;
  #heads: number;
  #genres: Map<string, number>;
  #ids: Int32Array;
  #usual: Float32Array;
  #v: Int8Array;
  #vScale: Float32Array;
  #q: Int8Array;
  #qScale: Float32Array;
  #temperature: Float32Array;
  #layers = new Map<string, Layer>();

  constructor(bytes: Uint8Array) {
    const at = bytes.byteOffset;
    const length = new DataView(bytes.buffer, at, 4).getUint32(0, true);
    const header = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length))) as Header;
    if (header.version !== FORMAT) throw new Error('Unknown taste model format');
    const { titles, size } = header;
    // The file is padded to multiples of four, but the buffer that holds it need not start on one.
    const whole = at % 4 ? bytes.slice() : bytes;
    let offset = whole.byteOffset + 4 + length;
    const take = <T>(type: new (buffer: ArrayBufferLike, at: number, count: number) => T, count: number, width: number) => {
      const part = new type(whole.buffer, offset, count);
      offset += count * width;
      return part;
    };
    this.titles = titles;
    this.size = size;
    this.#heads = header.heads;
    this.#genres = new Map(header.genres.map((name, i) => [name.toLowerCase(), i]));
    this.#ids = take(Int32Array, titles, 4);
    this.#usual = take(Float32Array, titles, 4);
    this.#vScale = take(Float32Array, titles, 4);
    this.#qScale = take(Float32Array, titles, 4);
    this.#temperature = take(Float32Array, header.heads, 4);
    for (const [name, [out, width]] of Object.entries(header.layers)) {
      this.#layers.set(name, { weight: take(Float32Array, out * width, 4), bias: take(Float32Array, out, 4), in: width, out });
    }
    this.#v = take(Int8Array, titles * size, 1);
    this.#q = take(Int8Array, titles * size, 1);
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

  #find(tmdb: number | null) {
    if (!tmdb) return -1;
    let low = 0, high = this.#ids.length - 1;
    while (low <= high) {
      const middle = (low + high) >> 1, id = this.#ids[middle];
      if (id === tmdb) return middle;
      if (id < tmdb) low = middle + 1;
      else high = middle - 1;
    }
    return -1;
  }

  /** People have rated it, so the model knows more of it than its facts. */
  knows(movie: CrowdMovie) {
    return this.#find(movie.tmdb) >= 0;
  }

  title(movie: CrowdMovie): Title {
    const { size } = this;
    const row = this.#find(movie.tmdb);
    if (row >= 0) {
      const v = new Float32Array(size), q = new Float32Array(size);
      for (let i = 0; i < size; i++) {
        v[i] = this.#v[row * size + i] * this.#vScale[row];
        q[i] = this.#q[row * size + i] * this.#qScale[row];
      }
      return { v, q, usual: this.#usual[row], cold: 0 };
    }
    const { audience, year } = movie;
    const genres = new Float32Array(this.#genres.size);
    for (const name of movie.genres) {
      const key = name.trim().toLowerCase();
      for (const part of this.#genres.has(key) ? [key] : key.split(/\s*(?:&|\/|,)\s*/)) {
        const at = this.#genres.get(genreNames[part] ?? part);
        if (at !== undefined) genres[at] = 1;
      }
    }
    const count = genres.reduce((sum, n) => sum + n, 0);
    const known = year && year > 1800 ? 1 : 0, y = known ? year! : 0, since = known * (y - 1990) / 20;
    const rated = !!audience && audience.votes > 0 && audience.scale > 0;
    const score = rated ? clamp(10 * audience.score / audience.scale, 1, 10) : 0;
    const z = this.#apply('facts2', this.#apply('facts1', [
      ...genres, count ? 0 : 1, count / 3, known, since, since ** 2,
      known * Math.max(0, y - 2000) / 20, known * Math.max(0, y - 2012) / 10, known * Math.max(0, 1970 - y) / 20,
      rated ? 1 : 0, rated ? score - 6.5 : 0, rated ? Math.log10(audience.votes + 1) - 3 : 0,
    ], true), false);
    return { v: z.slice(0, size), q: z.slice(size, 2 * size),
      usual: 3.3 + (rated ? (score - 6.4) * .5 : 0) + z[2 * size], cold: 1 };
  }

  /** Reads everything someone said about movies. */
  reader(votes: readonly CrowdVote[]) {
    return new CrowdReader(this, votes, (...args) => this.#apply(...args), this.#heads, this.#temperature);
  }
}

type Apply = (name: string, x: ArrayLike<number>, activate: boolean) => Float32Array;
/** A person, as far as these opinions tell. `points` are still without the person's own average. */
type Person = { user: Float32Array; mean: number; spread: number; amount: number; points: Float32Array };
/** What opinions add up to. All of it can be taken away again. */
type Sums = { amount: number; off: number; square: number; usual: number; seen: Float64Array; offs: Float64Array; v: Float64Array };
type Parts = { stars: Float32Array; seen: Float32Array[]; points: Float32Array };

export class CrowdReader {
  #apply: Apply;
  #heads: number;
  #size: number;
  #temperature: Float32Array;
  #votes: CrowdVote[];
  #titles: Title[];
  #keys: Float32Array;
  #trust: Float32Array;
  #own: Float32Array;
  #families = new Map<string, number[]>();
  #all: Person;
  /** What each opinion adds to the whole, so a few can be taken out again without reading the rest once more. */
  #parts: Parts;
  #sums: Sums;
  #without = new Map<string, { person: Person; left: Set<number> }>();

  constructor(model: CrowdModel, votes: readonly CrowdVote[], apply: Apply, heads: number, temperature: Float32Array) {
    this.#apply = apply;
    this.#heads = heads;
    this.#size = model.size;
    this.#temperature = temperature.map(Math.exp);
    this.#votes = votes.filter(vote => vote.trust > 0);
    this.#titles = this.#votes.map(vote => model.title(vote.movie));
    this.#trust = Float32Array.from(this.#votes, vote => Math.min(1, vote.trust));
    this.#keys = new Float32Array(this.#votes.length * model.size);
    for (const [i, title] of this.#titles.entries()) this.#keys.set(apply('k', title.q, false), i * model.size);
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
    this.#all = this.#person(this.#sums, this.#parts.points);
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
    const points = new Float32Array(votes.length * this.#heads);
    // Liking something never counts against what is like it: four stars and up are at least what was to be expected
    // of this person for that title.
    const before = this.#average(rows, i => votes[i].stars).mean;
    for (const i of rows) stars[i] = votes[i].stars < 4 ? votes[i].stars
      : Math.max(votes[i].stars, Math.min(5, titles[i].usual + before));
    const { mean, amount } = this.#average(rows, i => stars[i]), many = Math.log(amount + .5) / 3;
    for (const i of rows) {
      const off = stars[i] - titles[i].usual;
      seen[i] = this.#apply('val2', this.#apply('val1', [...titles[i].v, off, off - mean, stars[i] - 3.5, many], true), false);
      points.set(this.#apply('av', [...titles[i].v, off, off, stars[i] - 3.5], false), i * this.#heads);
    }
    return { stars, seen, points };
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

  #person(sums: Sums, points: Float32Array): Person {
    const size = this.#size, amount = Math.max(0, sums.amount), mean = sums.off / (amount + 2);
    const input = new Float32Array(2 * size + 5), near = (amount + 5) ** .75, far = (amount + 8) ** .6;
    for (let d = 0; d < size; d++) {
      input[d] = sums.seen[d] / near;
      input[size + d] = (sums.offs[d] - mean * sums.v[d]) / far;
    }
    const around = Math.max(0, sums.square - 2 * mean * sums.off + mean * mean * amount);
    const spread = Math.sqrt((around + .5) / (amount + 3)), many = Math.log(amount + .5) / 3;
    input.set([mean, spread, many, 1 / Math.sqrt(amount + .5), sums.usual / (amount + .5) - 3.5], 2 * size);
    return { user: this.#apply('user3', this.#apply('user2', this.#apply('user1', input, true), true), false), mean, spread, amount, points };
  }

  /** The person as if they had never said anything about this family. */
  #except(keys: readonly string[]) {
    const left = new Set(keys.flatMap(key => this.#families.get(key) ?? []));
    if (!left.size) return { person: this.#all, left };
    const name = [...left].sort((a, b) => a - b).join();
    const held = this.#without.get(name);
    if (held) return held;
    let person: Person;
    if (this.#votes.length - left.size > EXACT) person = this.#person(this.#add([...left], this.#parts, this.#sums), this.#parts.points);
    else {
      const rows = this.#votes.flatMap((_, i) => left.has(i) ? [] : [i]), parts = this.#look(rows);
      person = this.#person(this.#add(rows, parts), parts.points);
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

  /** In stars, or null when nothing is left to go on. `except` names the title and its family. */
  stars(title: Title, except: readonly string[] = []) {
    const { person, left } = this.#except(except), size = this.#size, heads = this.#heads, each = size / heads;
    if (this.#votes.length === left.size) return null;
    const ask = this.#apply('q', title.q, false), output = new Float32Array(2 * heads + 7);
    const weights = new Float64Array(this.#votes.length);
    let pulled = 0;
    for (let h = 0; h < heads; h++) {
      let highest = 0;
      for (let i = 0; i < weights.length; i++) {
        if (left.has(i)) continue;
        let alike = 0;
        for (let d = h * each, k = i * size + h * each, end = d + each; d < end; d++, k++) alike += ask[d] * this.#keys[k];
        weights[i] = alike * this.#temperature[h] + Math.log(this.#trust[i]);
        highest = Math.max(highest, weights[i]);
      }
      let total = Math.exp(-highest), value = 0, mass = 0;
      for (let i = 0; i < weights.length; i++) {
        if (left.has(i)) continue;
        const weight = Math.exp(weights[i] - highest);
        total += weight;
        mass += weight;
        value += weight * person.points[i * heads + h];
      }
      // An opinion counts from the person's own average, which is one line of the layer that made the points.
      output[h] = (value - person.mean * mass * this.#own[h]) / total;
      output[heads + h] = mass / total;
      pulled += output[h];
    }
    let fits = 0, length = 0;
    for (let d = 0; d < size; d++) {
      fits += title.v[d] * person.user[d];
      length += title.v[d] ** 2;
    }
    output.set([fits, title.usual - 3.5, person.mean, person.spread, Math.log(person.amount + .5) / 3, Math.sqrt(length), title.cold], 2 * heads);
    return title.usual + person.mean + fits + pulled + this.#apply('out2', this.#apply('out1', output, true), false)[0];
  }
}
