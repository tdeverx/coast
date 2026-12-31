// Every row design there is: how a row says its title, and what is in it, with everything each is used for and the pages that is on. It goes by `src/next`, so a row that changes there changes here. No looks in here.
import type { IconName } from '../../coastal';

export type PlaceId = 'for-you' | 'discover' | 'genre' | 'movie' | 'show' | 'episode' | 'collection' | 'book' | 'comic' | 'audiobook' | 'game' | 'album' | 'artist' | 'person' | 'network' | 'studio' | 'friends' | 'profile' | 'later' | 'lists' | 'list' | 'upcoming' | 'pictures' | 'achievements';
export const places: Record<PlaceId, { name: string; icon: IconName; /** It draws its rows itself, not with the one page of rows. */ own?: boolean }> = {
  'for-you': { name: 'For You', icon: 'home' }, discover: { name: 'Discover', icon: 'sparkle' }, genre: { name: 'Genre', icon: 'layers' },
  movie: { name: 'Movie', icon: 'film' }, show: { name: 'Show', icon: 'tv' }, episode: { name: 'Episode', icon: 'tv' }, collection: { name: 'Collection', icon: 'layers' },
  book: { name: 'Book', icon: 'book' }, comic: { name: 'Comic', icon: 'book' }, audiobook: { name: 'Audiobook', icon: 'book' }, game: { name: 'Game', icon: 'gamepad' }, album: { name: 'Album', icon: 'music' }, artist: { name: 'Artist', icon: 'music' },
  person: { name: 'Person', icon: 'user' }, network: { name: 'Network', icon: 'globe' }, studio: { name: 'Studio', icon: 'film' },
  friends: { name: 'Friends', icon: 'friends' }, profile: { name: 'Profile', icon: 'user' },
  later: { name: 'Later', icon: 'bookmark', own: true }, lists: { name: 'All your lists', icon: 'list', own: true }, list: { name: 'One list', icon: 'list', own: true }, upcoming: { name: 'Upcoming', icon: 'calendar', own: true },
  pictures: { name: 'All pictures', icon: 'image' }, achievements: { name: 'Achievements', icon: 'trophy' },
};
/** Pages with endless rows at their foot, about movies and shows, and those about anything. */
const screens: PlaceId[] = ['movie', 'show', 'episode', 'collection', 'person', 'network', 'studio'], under: PlaceId[] = [...screens, 'book', 'comic', 'audiobook', 'game', 'album', 'artist'];
const groups: { all: PlaceId[]; says: string }[] = [{ all: under, says: 'under every title, person, network and studio' }, { all: screens, says: 'under every movie, show, person, network and studio' }];

export type Look = { id: string; name: string; on: PlaceId[]; /** When it is there, where that is not always. */ when?: string };
export type Part = 'titles' | 'cards' | 'opens' | 'title' | 'friends' | 'unused';
export const parts: Record<Part, { name: string; says: string }> = {
  titles: { name: 'Row titles', says: 'How a row says what it is there for. Any cards can stand under them.' },
  cards: { name: 'Titles side by side', says: 'Movies, shows, books, games and albums as cards.' },
  opens: { name: 'Things that open into more', says: 'One picture for many titles, or for a person.' },
  title: { name: 'About one title', says: 'Only on the page of a title, or on one that belongs to it.' },
  friends: { name: 'Friends, evenings and features', says: 'What people do and say, what is on, and the rows that take the whole width.' },
  unused: { name: 'Not used anywhere', says: 'In the kit, but no page has them.' },
};
export type Style = { n: number; part: Part; id: string; name: string; says: string; looks: Look[] };

const style = (id: string, name: string, says: string, looks: Look[]) => ({ id, name, says, looks });
const look = (id: string, name: string, on: PlaceId[], when?: string): Look => ({ id, name, on, when });
const all: Record<Part, Omit<Style, 'n' | 'part'>[]> = {
  titles: [
    style('name', 'A plain name', 'What most rows have.', [
      look('plain', 'Only the name', ['discover', 'for-you', 'genre', ...under, 'friends', 'profile', 'later']), look('leads', 'With an arrow to all of it', ['movie', 'show', 'episode', 'album', 'profile', 'game'], 'Where there is more than the row has.'),
    ]),
    style('beside', 'A name with something beside it', 'What chooses between two rows, one thing to do, or a few quiet words.', [
      look('segment', 'Videos or images', ['movie', 'show', 'episode'], 'With both.'), look('button', 'Something to do', ['movie', 'show', 'episode', 'book', 'comic', 'game', 'album', 'friends', 'later'], 'Comment, review, start a party, plan a night, request all.'), look('words', 'A few quiet words', ['for-you', 'discover', 'later', 'lists'], 'How long until it is out, or how much is in a list.'),
    ]),
    style('cutout', 'A name cut out of artwork', 'For a name that leads somewhere. Press it to open that.', [
      look('like', 'More like one', ['discover', ...under]), look('because', 'Because you liked', ['discover']), look('meets', 'One meets another', ['discover', ...screens]),
      look('genre', 'A genre', ['discover', 'genre', ...under], 'The picture in the name follows the card you point at.'), look('from', 'From a network or studio', ['discover', ...screens]),
      look('before', 'Before a movie', ['for-you', 'discover', 'later'], 'While something you follow is coming.'), look('season', 'Before a new season', ['for-you', 'discover', 'later'], 'While something you follow is coming.'),
      look('whole', 'A whole list', ['lists']),
    ]),
    style('in-time', 'Over by a time', 'Press the time for half an hour later.', [look('clock', 'What still fits tonight', ['for-you', 'discover'], 'Between 17:00 and 23:00.')]),
    style('stars', 'Your stars', 'Press a star for another rating.', [look('stars', 'What you gave stars', ['for-you', 'discover'], 'Once you have rated a few.')]),
    style('loved', 'Faces of friends', 'Point at a card to see who loved it.', [look('faces', 'Friends love these', ['discover'], 'When friends share their ratings.')]),
  ],
  cards: [
    style('cards', 'Cards with a line', 'The usual row. The line says what it is, or why it is there.', [
      look('line', 'New to you', ['discover']), look('friends', 'With friends', ['discover']), look('later', 'Kept for later', ['for-you', 'later']), look('larger', 'Don’t miss, one larger row', ['discover']),
      look('known', 'Known for', ['person']), look('love', 'What you both love, or disagree on', ['profile']), look('books', 'More to read', ['book', 'comic']), look('games', 'More like a game', ['game']), look('albums', 'More from an artist', ['album']),
      look('waiting', 'Comments waiting for you', ['friends', 'profile'], 'Until you have finished the title.'),
    ]),
    style('wide', 'Wide cards', 'With who did it under the title.', [look('lately', 'What friends did, by day', ['friends', 'profile']), look('sent', 'Sent to you', ['friends'])]),
    style('large', 'Large cards', 'For a few worth stopping at.', [
      look('worth', 'Worth a look', ['discover']), look('newest', 'Newest', ['network', 'studio']), look('sixth', 'Every sixth row further down', ['discover', ...screens]),
    ]),
    style('progress', 'Progress', 'What you are in the middle of, with its own parts and how far you are.', [look('yours', 'Everything', ['for-you']), look('type', 'One type', ['discover'], 'On every type but music.'), look('profile', 'With finished and dropped', ['profile'])]),
    style('numbers', 'Large numbers', 'A place, a day or a year, before the first card it is about.', [
      look('top', 'Top ten', ['discover']), look('best', 'Best of a network or studio', ['network', 'studio']), look('week', 'Most watched among you', ['friends']), look('ranked', 'A ranked list', ['list']),
      look('order', 'A collection in order', ['collection', 'movie']), look('issues', 'Issues or parts in order', ['comic', 'book']),
      look('days', 'Days', ['for-you', 'discover', 'later', 'profile'], 'While something has a date.'), look('decades', 'Decades', ['discover', 'network', 'studio', 'person']), look('years', 'Years of an artist', ['artist']), look('time', 'How long it takes', ['later']),
    ]),
    style('top-first', 'The first one large, the rest as lines', 'Someone’s favourites, in their own order.', [look('movies', 'Favourite movies', ['profile']), look('shows', 'Favourite shows', ['profile']), look('games', 'Favourite games', ['profile'])]),
    style('ranked', 'Numbered lines', 'Four under each other.', [look('songs', 'What you play most', ['artist'])]),
  ],
  opens: [
    style('collections', 'Piles', 'Point at one to fan it out.', [look('pile', 'Collections', ['discover']), look('other', 'Other collections it is in', ['movie']), look('lists', 'Your lists', ['profile'])]),
    style('albums', 'Records', 'The record rolls out of its sleeve.', [look('lately', 'Played a lot lately', ['discover']), look('repeat', 'On repeat this week', ['discover']), look('after', 'Goes well after it', ['album']), look('music', 'Favourite music', ['profile'])]),
    style('networks', 'Picture walls', 'Point at one and you go in through its name.', [look('library', 'Your library', ['for-you']), look('networks', 'Networks', ['discover'], 'With three or more.'), look('studios', 'Studios', ['discover'], 'With three or more.')]),
    style('worlds', 'Universe circles', 'In the colour of the universe, with its titles going round it.', [look('planets', 'Universes', ['discover'], 'With universes switched on.')]),
    style('people', 'Circles', 'Always for people.', [look('cast', 'Cast and crew', ['movie', 'show', 'episode', 'game']), look('friends', 'Your friends', ['friends', 'profile']), look('play', 'Who you play', ['discover']), look('alike', 'If you like them', ['artist'])]),
  ],
  title: [
    style('episodes', 'Episodes', 'Every season in one row. One opens up, the rest stay slices.', [look('middle', 'It begins where you are', ['show'])]),
    style('media', 'Pictures and trailers', 'Press one to see it at the top of the page.', [look('videos', 'Videos', ['movie', 'show', 'episode', 'collection', 'game']), look('images', 'Images', ['movie', 'show', 'episode', 'collection', 'book', 'comic', 'game', 'album', 'artist', 'pictures']), look('posters', 'Posters', ['pictures']), look('logos', 'Logos', ['pictures'])]),
    style('lines', 'A plain list', 'Lines in columns, for what has no pictures.', [look('songs', 'Songs', ['album']), look('chapters', 'Chapters to listen to', ['audiobook', 'book', 'comic']), look('takes', 'How long it takes', ['game']), look('last', 'The last achievements you got', ['game']), look('open', 'Achievements still to get', ['achievements'])]),
    style('mosaic', 'Achievement picture', 'Every one you get shows a piece of the picture.', [look('all', 'Achievements', ['game', 'achievements'])]),
    style('about', 'About', 'The story, why it fits you, and what is always true of it.', [look('panel', 'About it', under)]),
    style('gave', 'What friends gave it', 'One line for each friend.', [look('lines', 'Friends', ['movie', 'show', 'episode', 'book', 'comic', 'game', 'album'], 'Once a friend has seen it or gave it stars.')]),
    style('quotes', 'Words as cards', 'On the page of the title itself, so without its artwork.', [look('reviews', 'Reviews', ['movie', 'show', 'episode', 'book', 'comic', 'game', 'album']), look('comments', 'Comments', ['movie', 'show', 'episode', 'book', 'comic', 'game', 'album'])]),
  ],
  friends: [
    style('watching', 'Watching now', 'What friends have on, with a button to join.', [look('now', 'Watching now', ['friends', 'profile'])]),
    style('words', 'Words on the card of a title', 'Press the words to read all of them.', [look('reviews', 'Reviews', ['friends', 'profile']), look('comments', 'Comments', ['profile'])]),
    style('round', 'A conversation', 'The latest comments on one title, on its feature card.', [look('talk', 'Comments on one title', ['friends'])]),
    style('feature', 'Across the whole page', 'One title, or one with a row inside it.', [look('one', 'One worth finding out about', ['discover']), look('collection', 'The collection you are in', ['for-you', 'discover']), look('prompt', 'Coast asks you something', ['friends'], 'Review it, react, comment or plan a night.')]),
    style('guide', 'TV guide', 'When something is on, and where.', [look('tonight', 'On tonight', ['discover'], 'On evenings when something you have is on.'), look('week', 'A network’s week', ['network']), look('whole', 'The whole guide', ['upcoming'])]),
    style('tickets', 'Tickets', 'One for every night with friends.', [look('planned', 'Planned', ['friends', 'profile'], 'While a party is planned.'), look('nights', 'Nights you were at', ['for-you', 'discover', 'profile'])]),
    style('kept', 'What you keep up', 'Your longest runs, so a number never goes down.', [look('marks', 'Streaks', ['profile'])]),
  ],
  unused: [
    style('tuck', 'Cards that overlap', 'Point at one and the rest move out of its way.', [look('tuck', 'Overlapping', [])]),
    style('votes', 'Sized by votes', 'Whoever chose it stands on top, and more votes make it larger.', [look('votes', 'With faces', [])]),
    style('joined', 'Joined by who is in both', 'A thread from one title to the next, through the person they share.', [look('joined', 'Shared cast', [])]),
    style('stack', 'A pile as thick as what is left', 'Fewer episodes left, a thinner pile.', [look('stack', 'What is left', [])]),
    style('pair', 'Two movies as one evening', 'Both in one picture.', [look('pair', 'Double bill', [])]),
    style('leans', 'A person with what they are in', 'Two titles lean out behind the face.', [look('leans', 'Someone’s row', [])]),
    style('meet', 'Where two universes meet', 'The title they share stands between them.', [look('meet', 'Crossovers', [])]),
    style('double', 'Two lines in one row', 'Together as high as one card.', [look('double', 'Two under each other', [])]),
  ],
};
export const styles: Style[] = (Object.keys(all) as Part[]).flatMap((part) => all[part].map((one) => ({ part, ...one }))).map((one, i) => ({ n: i + 1, ...one }));

/** Every page some look of it is on. */
export const onOf = ({ looks }: Style) => [...new Set(looks.flatMap(({ on }) => on))];
/** Pages as words, where those with the same rows at their foot are said at once. */
export const wordsOf = (on: PlaceId[]) => {
  const group = groups.find(({ all }) => all.every((id) => on.includes(id))), words = [...on.filter((id) => !group?.all.includes(id)).map((id) => places[id].name), ...(group ? [group.says] : [])].join(', ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};
