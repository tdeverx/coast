/** Twelve made-up titles with the kind of tags a real one has. */
import { from } from '../for-you/media';
export type Watch = { id: string; name: string; kind: 'Movie' | 'Show'; year: number; line: string; genres: string[]; tags: string[]; wide: string; tall: string };
const facts: Record<string, Pick<Watch, 'kind' | 'year' | 'line' | 'genres' | 'tags'>> = {
  'night-ferry': { kind: 'Movie', year: 2021, line: 'Movie, 1 hr 54 min', genres: ['Mystery'], tags: ['midnight', 'ferry', 'mystery', 'slow burn', 'missing person'] },
  saltglass: { kind: 'Show', year: 2024, line: 'Show, season 1', genres: ['Drama'], tags: ['lighthouse', 'grief', 'small town', 'painter', 'storm'] },
  'amber-route': { kind: 'Movie', year: 2019, line: 'Movie, 2 hr 11 min', genres: ['Adventure'], tags: ['road trip', 'desert', '1950s', 'best friend', 'getaway'] },
  understory: { kind: 'Show', year: 2022, line: 'Show, season 2', genres: ['Fantasy'], tags: ['forest', 'curse', 'childhood', 'creature', 'village'] },
  'parallax-motel': { kind: 'Movie', year: 2023, line: 'Movie, 1 hr 38 min', genres: ['Science Fiction'], tags: ['time loop', 'motel', 'dark comedy', 'insomnia', 'mistaken identity'] },
  'kestrel-station': { kind: 'Show', year: 2020, line: 'Show, season 3', genres: ['Science Fiction'], tags: ['space', 'artificial intelligence', 'found family', 'stranded', 'radio'] },
  'hollow-tide': { kind: 'Movie', year: 2018, line: 'Movie, 1 hr 47 min', genres: ['Horror'], tags: ['haunted house', 'sea', 'curse', 'shipwreck', 'village'] },
  emberline: { kind: 'Show', year: 2025, line: 'Show, season 1', genres: ['Crime'], tags: ['heist', 'taxi', 'con artist', 'nightclub', 'sibling relationship'] },
  'paper-astronomers': { kind: 'Movie', year: 2016, line: 'Movie, 1 hr 32 min', genres: ['Family'], tags: ['astronomy', 'father daughter relationship', 'coming of age', 'summer', 'love letter'] },
  'glasshouse-nine': { kind: 'Movie', year: 2022, line: 'Movie, 2 hr 03 min', genres: ['Mystery'], tags: ['experiment', 'whodunit', 'nature', 'robot', 'witty'] },
  'low-sun': { kind: 'Movie', year: 2017, line: 'Movie, 1 hr 41 min', genres: ['Romance'], tags: ['farewell', 'summer', 'band', 'first love', 'highway'] },
  winterkeep: { kind: 'Show', year: 2023, line: 'Show, season 4', genres: ['Fantasy'], tags: ['snow', 'medieval', 'witch', 'dragon', 'family'] },
};
export const titles: Watch[] = from(0).map(({ id, name, wide, tall }) => ({ id, name, wide: wide!, tall: tall!, ...facts[id]! }));
export const titleOf = (id: string) => titles.find((one) => one.id === id)!;
