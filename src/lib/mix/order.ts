// What comes next in a mix: which show is shuffled, and each goes on in its own order. No looks in here.
export type Show = { id: string; parts: { minutes: number }[] };
export type Often = 'never' | 'sometimes' | 'often';
export type Pick = { id: string; part?: number };
/** by hand: how many episodes stand between two movies */
const BETWEEN: Record<Exclude<Often, 'never'>, number> = { sometimes: 5, often: 2 };

/** Numbers from 0 to 1, the same ones each time for the same start. */
export function dice(seed: number) { let now = seed >>> 0; return () => { now = (now + 0x6d2b79f5) >>> 0; let to = Math.imul(now ^ (now >>> 15), now | 1); to ^= to + Math.imul(to ^ (to >>> 7), to | 61); return ((to ^ (to >>> 14)) >>> 0) / 4294967296; }; }
const shuffled = <One>(all: One[], roll: () => number) => { const list = [...all]; for (let i = list.length - 1; i > 0; i--) { const at = Math.floor(roll() * (i + 1)); [list[i], list[at]] = [list[at]!, list[i]!]; } return list; };

/**
 * The next ones. Every show has its turn before one comes round again, and at least half of the others stand between two of the same show.
 * `at` is the part each show is up to, and after its last one it begins again. `before` is what played before these, the newest last, and `since` how many episodes ago a movie was.
 */
export function order({ shows, movies, often, at, before = [], since = 0, many, roll }: { shows: Show[]; movies: string[]; often: Often; at: Record<string, number>; before?: string[]; since?: number; many: number; roll: () => number }): Pick[] {
  const list: Pick[] = [], up = { ...at }, playable = shows.filter(({ parts }) => parts.length);
  // The one that plays had its turn, so the others go first.
  let turn: Show[] = shuffled(playable.filter(({ id }) => id !== before.at(-1)), roll), films: string[] = [], from = since;
  const heard = before.filter((id) => playable.some((one) => one.id === id)), rest = Math.floor(playable.length / 2);
  let film = before.findLast((id) => movies.includes(id));
  while (list.length < many && (playable.length || (movies.length && often !== 'never'))) {
    if (movies.length && often !== 'never' && (!playable.length || from >= BETWEEN[often])) {
      if (!films.length) { films = shuffled(movies, roll); if (films.length > 1 && films[0] === film) films.push(films.shift()!); }
      film = films.shift()!; list.push({ id: film }); from = 0; continue;
    }
    if (!turn.length) turn = shuffled(playable, roll);
    const late = rest ? heard.slice(-rest) : [], show = turn.find(({ id }) => !late.includes(id)) ?? turn[0]!, part = (up[show.id] ?? 0) % show.parts.length;
    list.push({ id: show.id, part }); up[show.id] = part + 1; heard.push(show.id); turn = turn.filter((one) => one !== show); from++;
  }
  return list;
}
