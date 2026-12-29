// One made-up person while someone tries things: what they said, what they rated, and what Coast makes of it right now.
import posters from 'virtual:posters';
import type { IconName } from '../../coastal';
import { people } from './people';
import { movies, type Movie } from './titles';
import { nameOf, ofOf, tasteOf, traitsOf, type Match, type Person, type Said, type Trait } from './weigh';

export const artOf = (id: string) => posters[id];
export const movieOf = (id: string) => movies.find((one) => one.id === id)!;
export const answers: { value: Said; label: string; icon: IconName }[] = [{ value: 2, label: 'Love', icon: 'heart' }, { value: 1, label: 'Like', icon: 'smile' }, { value: -1, label: 'Dislike', icon: 'minus' }, { value: -2, label: 'Hate', icon: 'closeCircle' }];
export const answerOf = (how: Said) => answers.find(({ value }) => value === how)!;
const loud: Record<string, string> = { 'marvel cinematic universe (mcu)': 'Marvel Cinematic Universe', 'world war ii': 'World War II', superhero: 'Superheroes', witch: 'Witches', 'murder mystery': 'Murder mysteries', musical: 'Musicals', slasher: 'Slashers', 'serial killer': 'Serial killers', 'Science Fiction': 'Science fiction', alien: 'Aliens' };
export const say = (trait: Trait) => { const name = nameOf(trait); return loud[name] ?? name[0]!.toUpperCase() + name.slice(1); };
/** In the middle of a sentence: a name keeps its capitals. */
export const word = (trait: Trait) => { const name = say(trait), of = ofOf(trait); return of === 'studio' || of === 'by' || /War II|Marvel/.test(name) ? name : name[0]!.toLowerCase() + name.slice(1); };
export const iconOf = (trait: Trait): IconName => ({ genre: 'film', tag: 'sparkle', studio: 'collection', by: 'user' } as const)[ofOf(trait)];

const listed = (of: string, ...names: string[]) => names.map((name) => `${of}:${name}` as Trait);
export const groups: { name: string; all: Trait[] }[] = [
  { name: 'Genres', all: listed('genre', 'Action', 'Comedy', 'Drama', 'Horror', 'Romance', 'Science Fiction', 'Fantasy', 'Mystery', 'Crime', 'Thriller', 'War', 'Animation') },
  { name: 'Themes', all: listed('tag', 'anime', 'superhero', 'gore', 'space', 'musical', 'murder mystery', 'coming of age', 'world war ii', 'time travel', 'witch', 'slasher', 'alien') },
  { name: 'Studios and directors', all: [...listed('studio', 'Studio Ghibli', 'A24', 'Pixar', 'Marvel Studios'), ...listed('by', 'Denis Villeneuve', 'Christopher Nolan', 'Greta Gerwig', 'Jordan Peele')] },
];
export const every = groups.flatMap(({ all }) => all);
/** One movie stands for each, and never for two. */
const fixed: Partial<Record<Trait, string>> = { 'tag:anime': 'your-name', 'studio:Studio Ghibli': 'spirited-away', 'genre:Horror': 'hereditary', 'tag:gore': 'saw', 'genre:Romance': 'pride-prejudice', 'genre:Comedy': 'superbad', 'genre:Fantasy': 'howls-moving-castle', 'tag:superhero': 'the-avengers', 'genre:Drama': 'moonlight', 'genre:Action': 'mad-max-fury-road', 'by:Denis Villeneuve': 'dune', 'by:Christopher Nolan': 'inception', 'studio:A24': 'the-witch', 'tag:space': 'the-martian', 'genre:Science Fiction': 'blade-runner-2049', 'tag:time travel': 'interstellar', 'genre:War': '1917', 'genre:Thriller': 'prisoners', 'genre:Crime': 'goodfellas' };
const used = new Set(Object.values(fixed)), faces = new Map<Trait, string>();
for (const trait of every) { const id = fixed[trait] ?? movies.find((movie) => traitsOf(movie).includes(trait) && !used.has(movie.id))?.id ?? movies.find((movie) => traitsOf(movie).includes(trait))!.id; used.add(id); faces.set(trait, id); }
export const faceOf = (trait: Trait) => artOf(faces.get(trait) ?? movies.find((movie) => traitsOf(movie).includes(trait))!.id);

export type Shown = { movie: Movie; match: Match };
const list = (ids: string[]) => { const names = ids.map((id) => movieOf(id).name); return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]!; };
/** The one with the shortest name of the first few, so it fits under a card. */
const short = (ids: string[]) => ids.slice(0, 3).map((id) => movieOf(id).name).sort((a, b) => a.length - b.length)[0]!;
const stars = (many: number) => many.toFixed(1).replace('.0', '');

export class Taste {
  who = $state('ghibli');
  person = $state.raw<Person>({ said: {}, rated: {} });
  /** Not interested, by id, and which of them come back later. */
  no = $state.raw<string[]>([]);
  constructor() { this.be('ghibli'); }
  be(id: string) { const { said, rated } = people.find((one) => one.id === id)!; this.who = id; this.person = { said, rated }; this.no = []; }
  /** Undefined takes it back. */
  tell(trait: Trait, how?: Said) { const { [trait]: _, ...rest } = this.person.said; this.person = { ...this.person, said: how ? { ...rest, [trait]: how } : rest, sure: this.person.sure?.filter((one) => one !== trait) }; }
  /** Asked whether it is still true, and it is. */
  keep(trait: Trait) { this.person = { ...this.person, sure: [...(this.person.sure ?? []), trait] }; }
  rate(id: string, given: number) { const { [id]: _, ...rest } = this.person.rated; this.person = { ...this.person, rated: given ? { ...rest, [id]: given } : rest }; }

  now = $derived(tasteOf(this.person, movies));
  said = $derived(Object.entries(this.person.said) as [Trait, Said][]);
  exceptions = $derived(this.now.exceptions());
  #open = $derived(movies.filter(({ id }) => !(id in this.person.rated) && !this.no.includes(id)).map((movie): Shown => ({ movie, match: this.now.matchOf(movie) })));
  picks = $derived(this.#open.filter(({ match }) => !match.hidden && (match.score ?? 0) > 50).sort((a, b) => b.match.score! - a.match.score! || a.movie.name.localeCompare(b.movie.name)));
  before = $derived(this.#open.filter(({ match }) => (match.today ?? 0) > 50).sort((a, b) => b.match.today! - a.match.today! || a.movie.name.localeCompare(b.movie.name)));
  /** What moves most, either way. */
  moved = $derived(this.#open.filter(({ match }) => match.today !== null && match.score !== null && Math.abs(match.score - match.today) >= 8).sort((a, b) => Math.abs(b.match.score! - b.match.today!) - Math.abs(a.match.score! - a.match.today!)));
  matchOf = (id: string) => this.now.matchOf(movieOf(id));

  /** For and against one movie, the strongest first. `trait` is what can be changed about it. */
  reasons(movie: Movie) {
    const { said, exception } = this.now.matchOf(movie), good: { trait: Trait; short: string; line: string; how?: Said }[] = [], bad: typeof good = [];
    if (exception && this.person.said[exception.from]! < 0) good.push({ trait: exception.because, how: exception.said, short: exception.said ? `You ${answerOf(exception.said).label.toLowerCase()} ${word(exception.because)}` : `You rate ${word(exception.because)} high`,
      line: exception.said ? `So it is an exception to ${word(exception.from)}` : `${exception.many} rated ${stars(exception.stars!)}, an exception to ${word(exception.from)}` });
    for (const { trait, how, left } of said) {
      const one = { trait, how, short: `You ${answerOf(how).label.toLowerCase()} ${word(trait)}`, line: left < 0.3 ? 'Hardly counts here, because of the exception' : left < 1 ? 'Counts less here' : 'You said so yourself' };
      (how > 0 ? good : bad).push(one);
    }
    for (const { trait, points, from } of this.now.learnedOf(movie)) {
      if (this.person.said[trait] || trait === exception?.because || Math.abs(points) < 0.5) continue;
      const one = { trait, short: `${say(trait)}, like ${short(from)}`, line: `You gave it ${stars(this.person.rated[from.slice(0, 3).find((id) => movieOf(id).name === short(from))!] ?? 0)} stars` };
      if ((points > 0) === ((this.person.rated[from[0]!] ?? 3) > 3)) (points > 0 ? good : bad).push(one);
    }
    return { good: good.slice(0, 4), bad: bad.slice(0, 4) };
  }
  whyOf = (movie: Movie) => this.reasons(movie).good[0]?.short ?? 'Fits what you rate high';

  /** Why someone may not be interested, with what each would do. Nothing is said about what they love, only offered. */
  offers(movie: Movie) {
    const all = traitsOf(movie).filter((trait) => every.includes(trait) || ofOf(trait) === 'by');
    return all.filter((trait) => !((this.person.said[trait] ?? 0) < 0)).map((trait) => {
      const then = tasteOf({ ...this.person, said: { ...this.person.said, [trait]: -1 } }, movies), gone = this.picks.filter(({ movie: other }) => other.id !== movie.id && (then.matchOf(other).score ?? 0) <= 50).length;
      return { trait, gone };
    }).sort((a, b) => Number(!a.gone) - Number(!b.gone) || a.gone - b.gone).slice(0, 5);
  }

  /** What Coast makes of the ratings, for someone to say yes or no to. */
  guesses = $derived.by(() => {
    const found = every.flatMap((trait) => {
      if (this.person.said[trait]) return [];
      const inside = this.now.seen.filter(({ traits }) => traits.has(trait));
      if (inside.length < 2) return [];
      const all = inside.map((one) => one.stars), middle = all.reduce((sum, one) => sum + one, 0) / all.length;
      const how: Said | undefined = middle >= 4.5 ? 2 : middle >= 4 ? 1 : middle <= 1.5 ? -2 : middle <= 2.3 ? -1 : undefined;
      return how ? [{ trait, how, line: list(inside.toSorted((a, b) => Math.abs(b.stars - 3) - Math.abs(a.stars - 3)).slice(0, 2).map(({ movie }) => movie.id)), many: inside.length, sure: inside.length * Math.abs(middle - 3) }] : [];
    });
    return found.sort((a, b) => b.sure - a.sure).slice(0, 5);
  });
}
