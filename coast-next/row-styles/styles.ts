// The row styles Taylor approved: how a row says its title, and what is in it, with the looks of each, and the pages each look can stand on. No looks in here.
import type { IconName } from '../../coastal';

export type PlaceId = 'for-you' | 'movie' | 'show' | 'collection' | 'person' | 'network' | 'studio' | 'lists' | 'list' | 'genres' | 'later' | 'upcoming' | 'profile';
export const places: Record<PlaceId, { name: string; icon: IconName; /** The page itself is not built. */ soon?: boolean }> = {
  'for-you': { name: 'For You', icon: 'home' }, movie: { name: 'Movie', icon: 'film' }, show: { name: 'Show', icon: 'tv' }, collection: { name: 'Collection', icon: 'layers' },
  person: { name: 'Person', icon: 'user' }, network: { name: 'Network', icon: 'globe' }, studio: { name: 'Studio', icon: 'film' },
  lists: { name: 'Your lists', icon: 'list' }, list: { name: 'List in chapters', icon: 'list' }, genres: { name: 'Genres', icon: 'layers' },
  later: { name: 'Later', icon: 'bookmark' }, upcoming: { name: 'Upcoming', icon: 'calendar' }, profile: { name: 'Profile', icon: 'user', soon: true },
};
export type Look = { id: string; name: string; on: PlaceId[]; /** When it is there, where that is not always. */ when?: string };
export type Part = 'titles' | 'content';
export const parts: Record<Part, { name: string; says: string }> = { titles: { name: 'Row titles', says: 'How a row says what it is there for. Any cards can stand under them.' }, content: { name: 'Row content', says: 'What is in a row. Its title can be any of the ones above.' } };
export type Style = { n: number; part: Part; id: string; name: string; looks: Look[]; when?: string };

const style = (id: string, name: string, looks: Look[], when?: string): Omit<Style, 'n' | 'part'> => ({ id, name, looks, when });
const look = (id: string, name: string, on: PlaceId[], when?: string): Look => ({ id, name, on, when });
const titles = [
  style('name', 'A plain name', [look('plain', 'Only the name', ['for-you']), look('leads', 'Leads to all of it', ['for-you', 'movie', 'show'], 'When there is more than fits in the row.')], 'What a row has when nothing says it better.'),
  style('cutout', 'Name cut out of artwork', [
    look('like', 'More like one', ['for-you']), look('because', 'Because you liked', ['for-you']), look('meets', 'One meets another', ['for-you']),
    look('genre', 'A genre', ['for-you'], 'The picture in the name follows the card you point at.'), look('from', 'From a network or studio', ['for-you']),
    look('whole', 'A whole list or genre', ['lists', 'genres']), look('chapter', 'A chapter', ['list']),
  ], 'A long name goes on to the next line, word by word. Press it to open what it names.'),
  style('before', 'Before the next one', [look('movies', 'With movies', ['for-you', 'later', 'upcoming']), look('episodes', 'With episodes', ['for-you', 'later', 'upcoming'])], 'While something you follow is coming, with what to watch before it.'),
  style('in-time', 'Over by a time', [look('clock', 'With a clock', ['for-you'])], 'Between 17:00 and 23:00. Press the time for half an hour later.'),
  style('stars', 'What you gave stars', [look('stars', 'With your stars', ['for-you'])], 'Once you have rated a few. Press a star for another rating.'),
  style('loved', 'Friends love these', [look('faces', 'With their faces', ['for-you'])], 'When friends share their ratings. Point at a card to see who loved it.'),
];
const content = [
  style('cards', 'Cards with a line', [look('line', 'As high as usual', ['for-you', 'collection', 'person']), look('larger', 'One larger row', ['for-you'], 'Don’t miss. One on a page at most.')], 'What most rows have. There are no cards without a line any more.'),
  style('large', 'Large cards', [look('worth', 'Worth a look', ['for-you']), look('newest', 'Newest', ['network', 'studio']), look('next', 'What comes next', ['movie'], 'After you have seen a movie of a collection.')], 'The same cards everywhere, only the title is another one.'),
  style('progress', 'Progress', [look('yours', 'Yours', ['for-you']), look('profile', 'With finished and dropped', ['profile'])], 'Always the first row of For You.'),
  style('numbers', 'Large numbers', [
    look('top', 'Top ten', ['for-you', 'network', 'studio']), look('days', 'Days', ['for-you', 'later'], 'While something has a date.'),
    look('decades', 'Decades', ['for-you', 'person', 'network', 'studio']), look('time', 'How long it takes', ['later']),
  ]),
  style('top-first', 'Top ten, number one large', [look('first', 'One large, the rest as lines', ['for-you'])], 'Approved, but no page uses it yet.'),
  style('networks', 'Networks and studios', [look('networks', 'Networks', ['for-you']), look('studios', 'Studios', ['for-you'])], 'With three or more. Their logo is cut out, or their name while there is no logo. Point at one and its posters come out.'),
  style('worlds', 'Worlds', [look('planets', 'As planets', ['for-you'])], 'In the colour of the world, with its logo. Only with worlds switched on.'),
  style('collections', 'Collections', [look('pile', 'As a pile', ['for-you', 'movie'], 'On a movie: the ones it is part of.')], 'Point at one to open it.'),
  style('albums', 'Albums', [look('record', 'With the record', ['for-you'])], 'Once you have played some music.'),
  style('tickets', 'Party tickets', [look('planned', 'Planned', ['upcoming'], 'While a party is planned.'), look('nights', 'Nights you were at', ['for-you'], 'After you were at a few watch parties.')], 'One ticket for both.'),
  style('guide', 'TV guide', [look('tonight', 'Tonight', ['for-you'], 'On evenings when something you have is on. Press a network to open it.'), look('week', 'A week', ['upcoming', 'network'])]),
  style('episodes', 'Episodes as slices', [look('middle', 'All seasons in one row', ['show'])], 'It opens at the episode you are at. What you haven’t seen stays blurred, and a closed one only says whether you have seen it.'),
  style('cast', 'Cast and crew', [look('circles', 'As circles', ['movie', 'show'])]),
  style('trailers', 'Trailers', [look('wide', 'Wide cards', ['movie', 'show'])]),
  style('kept', 'What you keep up', [look('marks', 'With a mark for each', ['profile']), look('number', 'Only the number', ['profile'])], 'It counts your longest run, and never goes down.'),
];
export const styles: Style[] = [...titles.map((one) => ({ part: 'titles' as const, ...one })), ...content.map((one) => ({ part: 'content' as const, ...one }))].map((one, i) => ({ n: i + 1, ...one }));

/** Every page some look of it can stand on. */
export const onOf = ({ looks }: Style) => [...new Set(looks.flatMap(({ on }) => on))];
