// Made-up people, each with a taste that is easy to get wrong. Nobody's real ratings.
import type { Person } from './weigh';

export type Made = Person & { id: string; name: string; asks: string; /** The movies that show it, by id. */ look: string[] };
const everyday = { 'knives-out': 4.5, 'glass-onion': 4, zodiac: 4, arrival: 5, interstellar: 4, 'the-dark-knight': 4, 'iron-man': 3, morbius: 1.5, 'superbad': 3, 'la-la-land': 3.5, 'the-departed': 4, '1917': 4, 'suicide-squad': 2, 'get-out': 4 };
export const people: Made[] = [
  { id: 'ghibli', name: 'Mika', asks: 'Dislikes anime, but loves Studio Ghibli.', said: { 'tag:anime': -1 },
    rated: { ...everyday, 'spirited-away': 5, 'my-neighbor-totoro': 5, 'howls-moving-castle': 4.5, 'princess-mononoke': 5, 'kikis-delivery-service': 4.5, 'dragon-ball-super-broly': 1.5, 'one-piece-film-red': 2 },
    look: ['ponyo', 'castle-in-the-sky', 'the-boy-and-the-heron', 'grave-of-the-fireflies', 'your-name', 'jujutsu-kaisen-0', 'demon-slayer-mugen-train', 'akira'] },
  { id: 'gore', name: 'Robin', asks: 'Loves horror, but hates gore.', said: { 'genre:Horror': 2, 'tag:gore': -2 },
    rated: { hereditary: 5, 'the-witch': 4.5, 'get-out': 5, 'a-quiet-place': 4, 'the-conjuring': 4, saw: 1, 'paddington-2': 3.5, 'the-martian': 3, 'iron-man': 2.5, 'lady-bird': 4, 'john-wick': 3, 'knives-out': 4 },
    look: ['midsommar', 'talk-to-me', 'insidious', 'nope', 'halloween', 'saw-ii'] },
  { id: 'new', name: 'Noor', asks: 'Is new here. Has rated nothing, only picked four things.', said: { 'genre:Romance': 2, 'genre:Comedy': 1, 'genre:Horror': -1, 'genre:War': -2 }, rated: {},
    look: ['when-harry-met-sally', 'notting-hill', 'superbad', 'past-lives', 'hereditary', '1917', 'dune'] },
  { id: 'changed', name: 'Jules', asks: 'Says they love superheroes, but keeps giving them two stars.', said: { 'tag:superhero': 2 },
    rated: { 'iron-man': 2, 'the-avengers': 2, 'suicide-squad': 1.5, morbius: 1, 'batman-begins': 2.5, 'black-panther': 2, moonlight: 5, 'past-lives': 4.5, parasite: 5, 'lady-bird': 4.5, whiplash: 4.5, 'the-grand-budapest-hotel': 4 },
    look: ['thor-ragnarok', 'guardians-of-the-galaxy', 'the-dark-knight', 'the-batman', 'spider-man-into-the-spider-verse', 'la-la-land'] },
  { id: 'once', name: 'Alex', asks: 'Dislikes anime, and gave one of them five stars.', said: { 'tag:anime': -1 }, rated: { ...everyday, 'your-name': 5, akira: 2 },
    look: ['weathering-with-you', 'suzume', 'a-silent-voice', 'spirited-away', 'jujutsu-kaisen-0'] },
];
