import type {TasteFeatures} from './taste-profile';

/**
 * A second way to work out how well a movie or show fits someone. It is only compared with the match people see
 * (docs/taste-match.md, "Trying a new score unseen") and never shown.
 *
 * Every star someone gave is explained by three things together: how good everyone else finds the title, how popular it
 * is, and what the title is made of. How far someone goes along with everyone else is worked out from their own ratings,
 * for three kinds of people: those who agree, those who go their own way and those who often think the opposite.
 */
type Named = Partial<Record<keyof TasteFeatures | 'creators' | 'networks', readonly {id: string}[]>>;
export type TrialTitle = {traits: [string, number][]; audience: number; popular: number};
export type TrialModel = {ratings: number; base: number; audience: number; popular: number; weights: Map<string, number>;
  /** The same ratings read without anyone else's opinion. */
  own: {base: number; weights: Map<string, number>}; kinds: number[]};

/** How much a trait of each kind may say. These and the numbers below come from public ratings, not from anyone in Coast. */
const TRUST: Record<string, number> = {genres: .0718, tags: .0811, directors: .0545, creators: .0545, writers: .0363, cast: .0247,
  studios: .0189, networks: .0189, decades: .0326, franchises: .0567, composers: .0116, countries: .01};
const LEVEL = .2088, POPULAR = .0953, NOISE = .4681, MIDDLE = 3.246, OWN_MIDDLE = MIDDLE + .3;
/** How someone goes along with everyone else: on average, how much that differs, and how common it is. */
const KINDS = [[.45, .2, .8], [0, .12, .12], [-.4, .25, .08]] as const;

/** Stars (0.5 to 5) as a match: 3 stars is 50%, 4 is 80%. */
export const starsToMatch = (stars: number) => stars <= 3 ? Math.max(0, 20 * (stars - .5)) : stars <= 4 ? 50 + 30 * (stars - 3) : Math.min(100, 80 + 20 * (stars - 4));

export function trialTitle(features: Named, audience?: {score: number; votes: number; scale?: number} | null): TrialTitle {
  const traits: [string, number][] = [];
  for (const [kind, weight] of Object.entries(TRUST)) {
    const ids = new Set((features[kind as keyof Named] ?? []).slice(0, 20).map(f => f.id));
    for (const id of ids) traits.push([kind + '|' + id, Math.sqrt(weight / ids.size)]);
  }
  const known = !!audience && (audience.scale ?? 10) === 10 && audience.votes > 0 && audience.score > 0, votes = known ? audience.votes : 0;
  return {traits, audience: known ? (audience.score - 6.5) * votes / (votes + 50) : 0, popular: Math.log10(votes + 10) - 3};
}

const dot = (a: Float64Array, b: Float64Array) => { let sum = 0; for (let i = 0; i < a.length; i++) sum += a[i] * b[i]; return sum; };

/** `doubt` says how much less an opinion counts than a rating: 1 is a rating. */
export function fitTrial(titles: readonly TrialTitle[], stars: readonly number[], doubt?: readonly number[]): TrialModel {
  const n = titles.length, index = new Map<string, number>(), starts = [0], ids: number[] = [], values: number[] = [];
  for (const {traits} of titles) {
    for (const [key, value] of traits) {
      let i = index.get(key);
      if (i === undefined) index.set(key, i = index.size);
      ids.push(i); values.push(value);
    }
    starts.push(ids.length);
  }
  const noise = Float64Array.from(titles, (_, i) => NOISE * (doubt?.[i] ?? 1)), sums = new Float64Array(index.size);
  const gather = (x: Float64Array) => {
    sums.fill(0);
    for (let i = 0; i < n; i++) for (let p = starts[i]; p < starts[i + 1]; p++) sums[ids[p]] += values[p] * x[i];
  };
  // How alike titles are is never written out title by title, so a long history costs what its traits cost.
  const alike = (x: Float64Array) => {
    gather(x);
    const level = LEVEL * x.reduce((a, b) => a + b, 0);
    return x.map((v, i) => { let sum = level + noise[i] * v; for (let p = starts[i]; p < starts[i + 1]; p++) sum += values[p] * sums[ids[p]]; return sum; });
  };
  const diagonal = noise.map((v, i) => { let sum = LEVEL + v; for (let p = starts[i]; p < starts[i + 1]; p++) sum += values[p] ** 2; return sum; });
  function solve(right: Float64Array) {
    const x = new Float64Array(n), rest = right.slice(), scaled = rest.map((v, i) => v / diagonal[i]), step = scaled.slice();
    let left = dot(rest, scaled);
    const enough = 1e-14 * Math.max(left, 1e-30);
    for (let turn = 0; turn < 400 && left > enough; turn++) {
      const moved = alike(step), size = left / dot(step, moved);
      for (let i = 0; i < n; i++) { x[i] += size * step[i]; rest[i] -= size * moved[i]; scaled[i] = rest[i] / diagonal[i]; }
      const next = dot(rest, scaled), keep = next / left;
      left = next;
      for (let i = 0; i < n; i++) step[i] = scaled[i] + keep * step[i];
    }
    return x;
  }
  const parts = [Float64Array.from(stars), new Float64Array(n).fill(1), Float64Array.from(titles, t => t.audience), Float64Array.from(titles, t => t.popular)];
  const solved = parts.map(solve), cross = parts.map(a => solved.map(b => dot(a, b)));
  const kinds = KINDS.map(([agrees, differs, common]) => {
    // Each kind has its own two unknowns: how much this person agrees, and what popular means to them.
    const mix = [1, -MIDDLE, -agrees, 0], [s, q] = [differs, Math.sqrt(POPULAR)], [a, b] = [2, 3].map(i => mix.reduce((sum, v, j) => sum + v * cross[j][i], 0));
    const m = [1 + s * s * cross[2][2], s * q * cross[2][3], 1 + q * q * cross[3][3]], size = m[0] * m[2] - m[1] ** 2;
    const agree = (m[2] * a * s - m[1] * b * q) / size, popular = (m[0] * b * q - m[1] * a * s) / size;
    let error = -(a * s * agree + b * q * popular);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) error += mix[i] * mix[j] * cross[i][j];
    return {fits: Math.log(common) - .5 * error - .5 * Math.log(size), mix: [1, -MIDDLE, -agrees - s * agree, -q * popular], audience: agrees + s * agree, popular: q * popular};
  });
  const best = Math.max(...kinds.map(k => k.fits)), odds = kinds.map(k => Math.exp(k.fits - best)), all = odds.reduce((a, b) => a + b);
  const shares = odds.map(v => v / all), blend = (pick: (kind: typeof kinds[number]) => number) => kinds.reduce((sum, kind, i) => sum + shares[i] * pick(kind), 0);
  function line(mix: number[], middle: number) {
    const x = new Float64Array(n);
    for (let i = 0; i < n; i++) x[i] = mix.reduce((sum, v, j) => sum + v * solved[j][i], 0);
    gather(x);
    return {base: middle + LEVEL * x.reduce((a, b) => a + b, 0), weights: new Map([...index].map(([key, i]) => [key, sums[i]]))};
  }
  return {ratings: n, ...line([0, 1, 2, 3].map(j => blend(k => k.mix[j])), MIDDLE), audience: blend(k => k.audience), popular: blend(k => k.popular),
    own: line([1, -OWN_MIDDLE, 0, 0], OWN_MIDDLE), kinds: shares};
}

/**
 * The match this model gives, from 0 to 100. `today` is what Coast learned without what someone said about their own
 * taste, `exception` what its rule for a favourite inside something they dislike gives. With `growing`, today's match
 * counts for less while someone has few ratings.
 */
export function scoreTrial(model: TrialModel, title: TrialTitle, today: number, {exception = 0, growing = false} = {}) {
  let joint = model.base + model.audience * title.audience + model.popular * title.popular, own = model.own.base;
  for (const [key, value] of title.traits) { joint += (model.weights.get(key) ?? 0) * value; own += (model.own.weights.get(key) ?? 0) * value; }
  // Everyone else's low opinion counts half against a title this person's own ratings speak for, and never hides it.
  let score = starsToMatch(joint < own && own >= 3.5 ? (joint + own) / 2 : joint);
  if (starsToMatch(own) >= 50 && score < 62) score = Math.max(score, 50.5 + 11.5 * Math.exp((score - 62) / 11.5));
  const share = growing ? .25 * model.ratings / (model.ratings + 10) : .25;
  score = Math.max(share * today + (1 - share) * score, exception);
  // Under 50 only when that is fairly sure.
  const unsure = .372 * (1 + model.ratings / 25) ** -.12;
  return Math.min(100, Math.max(0, score, Math.min(50, starsToMatch(joint + unsure))));
}

/** What someone said moves this score by the same share of the room left as it moves today's. */
export function withStatements(score: number, learned: number, shown: number) {
  if (learned === shown) return score;
  const share = shown > learned ? (shown - learned) / Math.max(1e-6, 100 - learned) : (shown - learned) / Math.max(1e-6, learned);
  return share > 0 ? score + (100 - score) * share : score * (1 + share);
}
