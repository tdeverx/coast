// How what someone says about their taste, what they rate and the exceptions to both weigh against each other. A proposal: Coast does not use it.
// The part that learns from ratings is Coast's own, unchanged. This only adds what people say themselves, and lets something narrow win from something wide.
import { scorePersonalTaste, trainPersonalTaste, type PersonalTasteObservation } from '../../src/lib/social/taste-personal';
import type { Movie } from './titles';

/** Hate, dislike, like, love. Nothing said is not in the list at all. */
export type Said = -2 | -1 | 1 | 2;
export type Of = 'genre' | 'tag' | 'studio' | 'by';
export type Trait = `${Of}:${string}`;
export type Person = { said: Partial<Record<Trait, Said>>; rated: Record<string, number>; /** Asked, and still true. */ sure?: Trait[] };

/** The narrower it is, the more it says. A tag is inside a genre, and a studio or a director is narrower than both. */
const WIDTH: Record<Of, number> = { genre: 0, tag: 1, studio: 2, by: 3 };
/** Where each answer pulls a match, and how hard. */
const PULL: Record<Said, { to: number; hard: number }> = { [-2]: { to: 2, hard: 0.9 }, [-1]: { to: 20, hard: 0.65 }, 1: { to: 80, hard: 0.45 }, 2: { to: 96, hard: 0.65 } };
/** From this many movies on it can be an exception. One can be chance. */
const ENOUGH = 2;
/** Against what someone said, from this many makers on, it is no exception any more: then they may have changed their mind. */
const SPREAD = 3;

export const ofOf = (trait: Trait) => trait.slice(0, trait.indexOf(':')) as Of;
export const nameOf = (trait: Trait) => trait.slice(trait.indexOf(':') + 1);
export const traitsOf = ({ genres, tags, studio, by }: Movie): Trait[] => [...genres.map((name): Trait => `genre:${name}`), ...tags.map((name): Trait => `tag:${name}`), `studio:${studio}`, `by:${by}`];
const mean = (all: number[]) => all.reduce((sum, one) => sum + one, 0) / all.length;
/** Stars as a direction: 3 says nothing, 5 is 1, 1 is -1. */
const leans = (stars: number) => Math.max(-1, Math.min(1, (stars - 3) / 2));

export type Exception = { from: Trait; because: Trait; /** 0 to 1. */ strength: number; stars?: number; many: number; said?: Said };
export type Match = {
  score: number | null; /** What Coast says today, with the same ratings. */ today: number | null;
  /** What someone said that counts here, the strongest first. */ said: { trait: Trait; how: Said; /** What is left of it, 0 to 1. */ left: number }[];
  exception?: Exception; /** Never suggested by itself. */ hidden: boolean;
};
export type Doubt = { trait: Trait; how: Said; many: number; stars: number };

export function tasteOf(person: Person, movies: readonly Movie[]) {
  const byId = new Map(movies.map((movie) => [movie.id, movie])), said = Object.entries(person.said) as [Trait, Said][];
  const seen = Object.entries(person.rated).flatMap(([id, stars]) => { const movie = byId.get(id); return movie ? [{ movie, stars, traits: new Set(traitsOf(movie)) }] : []; });
  const observe = (without: (one: (typeof seen)[number]) => Set<string>) => seen.map((one): PersonalTasteObservation => {
    const drop = without(one), { features, id } = one.movie;
    return {
      work: { id, kind: 'movie', medium: 'movie', chosen: true, rating: one.stars, explicit: 0, implicit: 3, consumed: true, repeated: false, completion: true },
      features: { ...features, genres: features.genres?.filter(({ name }) => !drop.has(`genre:${name}`)), tags: features.tags?.filter(({ name }) => !drop.has(`tag:${name}`)) },
    };
  });
  const against = (how: Said, stars: number) => Math.sign(leans(stars)) === -Math.sign(how);
  const today = trainPersonalTaste('movie', observe(() => new Set()), { asOf: 0 });

  /** What they rated against what they said, over many makers. */
  const doubts = said.flatMap(([trait, how]): Doubt[] => {
    if (person.sure?.includes(trait)) return [];
    const inside = seen.filter(({ traits }) => traits.has(trait)), off = inside.filter(({ stars }) => against(how, stars));
    const makers = new Set(off.map(({ movie }) => movie.studio));
    return makers.size >= SPREAD && off.length > inside.length / 2 ? [{ trait, how, many: off.length, stars: mean(off.map(({ stars }) => stars)) }] : [];
  });
  const doubted = new Map(doubts.map((one) => [one.trait, 1 / (1 + one.many / 4)]));
  // Five stars for an exception say nothing good about the whole kind, so what they said about the kind itself is not learned from it. Where they may have changed their mind it is.
  const learned = trainPersonalTaste('movie', observe(({ stars, traits }) => new Set(said.flatMap(([trait, how]) => (traits.has(trait) && !doubted.has(trait) && against(how, stars) ? [trait] : [])))), { asOf: 0 });

  /** The strongest narrower thing in this movie that goes against what they said about something wide. */
  function exceptionTo(trait: Trait, how: Said, movie: Movie): Exception | undefined {
    const found = traitsOf(movie).filter((one) => WIDTH[ofOf(one)] > WIDTH[ofOf(trait)]).flatMap((because): Exception[] => {
      const own = person.said[because];
      if (own && Math.sign(own) !== Math.sign(how)) return [{ from: trait, because, strength: Math.abs(own) === 2 ? 1 : 0.8, many: 0, said: own }];
      // Only what they rated of both counts: a director's other work says nothing about this kind.
      const both = seen.filter(({ traits, movie: other }) => other.id !== movie.id && traits.has(trait) && traits.has(because));
      if (both.length < ENOUGH) return [];
      const stars = mean(both.map((one) => one.stars)), strength = Math.max(0, -Math.sign(how) * leans(stars)) * (both.length / (both.length + 0.5));
      return strength > 0.3 ? [{ from: trait, because, strength, stars, many: both.length }] : [];
    });
    return found.sort((a, b) => b.strength - a.strength || b.many - a.many || WIDTH[ofOf(a.because)] - WIDTH[ofOf(b.because)])[0];
  }

  function matchOf(movie: Movie): Match {
    const base = scorePersonalTaste(learned, movie.features, { details: false }).score, traits = new Set(traitsOf(movie));
    let exception: Exception | undefined;
    const counts = said.filter(([trait]) => traits.has(trait)).map(([trait, how]) => {
      const one = exceptionTo(trait, how, movie);
      if (one && (!exception || one.strength > exception.strength)) exception = one;
      return { trait, how, left: (1 - (one?.strength ?? 0)) * (doubted.get(trait) ?? 1) };
    }).sort((a, b) => PULL[b.how].hard * b.left - PULL[a.how].hard * a.left);
    let score = base ?? (counts.length ? 50 : null);
    if (score !== null) {
      // The strongest counts whole, every next one half of the one before, so ten small likes are not one love.
      const by = counts.map(({ how, left }, i) => ({ to: PULL[how].to, hard: PULL[how].hard * left / 2 ** i })).reverse();
      for (const { to, hard } of by) score = score * (1 - hard) + to * hard;
      // What makes it an exception says more about this movie than everything else they rated.
      if (exception?.stars !== undefined) score = score * (1 - exception.strength / 2) + (50 + 50 * leans(exception.stars)) * exception.strength / 2;
    }
    return { score: score === null ? null : Math.round(score), today: scorePersonalTaste(today, movie.features, { details: false }).score, said: counts, exception, hidden: counts.some(({ how, left }) => how === -2 && left > 0.5) };
  }
  /** What there is an exception to, once each: the one that rests on most. */
  function exceptions(): Exception[] {
    const best = new Map<Trait, Exception>();
    for (const movie of movies) for (const [trait, how] of said) {
      const one = traitsOf(movie).includes(trait) ? exceptionTo(trait, how, movie) : undefined;
      if (one && !doubted.has(trait) && (one.stars === undefined || one.many > (best.get(trait)?.many ?? 0))) best.set(trait, one);
    }
    return [...best.values()];
  }
  /** What the ratings alone say for and against it, the strongest first, with the movies that say so. */
  const learnedOf = (movie: Movie) => (scorePersonalTaste(learned, movie.features).signals ?? []).flatMap((one) => {
    const name = one.groupExample ?? one.name, trait = traitsOf(movie).find((trait) => nameOf(trait) === name);
    const from = (one.contribution > 0 ? one.supporting : one.contradicting).filter((id) => id !== movie.id);
    return trait && from.length ? [{ trait, points: one.contribution, from }] : [];
  }).filter((one, at, all) => all.findIndex(({ trait }) => trait === one.trait) === at);
  return { matchOf, learnedOf, exceptions, doubts, seen };
}
