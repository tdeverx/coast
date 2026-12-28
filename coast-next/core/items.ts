// Everything that can be opened, each as what the one page of rows is handed: a movie, a show, a collection, a book, a comic, an album, who made it, a game and what there is to get in it. Only what a kind has of its own is written here. No looks in here.
import { clock, type Featured, type IconName } from '../../coastal';
import type { MediaView } from '../../src/lib/ui/types';
import { lookNote, placeAt, rowsOf as orderOf, type Moment, type Row as Usual, type Scene } from '../../src/next/title/scenes';
import type { Made } from '../card/badges';
import type { Shown } from '../card/titles';
import { friends } from '../friends/who';
import * as pool from '../row-styles/pool';
import { heroOf, type Title } from '../search/brain/library';
import { inPart } from '../see-all/data';
import type { At, Core } from './core.svelte';
import { titleOf } from './data';
import { isHere } from './here';
import { albumHero, artistHero, bookHero, collectionHero, gameHero, runHero } from './heroes';
import { hereIn, networks, studios } from './houses';
import { idOf } from './library';
import { albumOf, albums, bookOf, books, chapterIn, chaptersOf, collectionOf, full, gameOf, games, genreOf, hours, issuesOf, lead, longOf, makerOf, makersHere, nextIn, placeOf, plays as counts, prizesOf, read, reading, recordsOf, runOf, runs, seenIn, seriesOf, since, songsOf, workAlbum, workBook, workGame, workRun, type Kind, type Work } from './media';
import type { Plays } from './plays.svelte';
import { everyWay, type Card, type Line, type Slice, type Spec } from './rows';
import type { About, Act, Sheet } from './sheet';
import { reviewsOf, seen as thingOf, talks } from '../together/data';
import { social } from '../together/hooks';

/** What a page is made with. `chosen` is the part of it that was brought up to the top, and `choose` does that. */
export type With = { core: Core; plays: Plays; chosen?: string; choose: (id?: string) => void };

// Rows more than one kind has. Each is written once, so it is the same row on all of them.
/** by hand: as many as fill a row twice */
const MANY = 12;
const inOrder = (cards: Card[], at = 0): Spec => ({ key: 'order', name: 'In order', as: 'cards', along: true, at, cards: cards.map((card, i) => ({ ...card, place: i + 1 })) });
/** What each of them did with it is made up. */
const withFriends = (name: string, ...did: string[]): Spec => ({ key: 'friends', name, as: 'people', decks: friends.slice(0, did.length).map(({ name, art }, i) => ({ id: name, name, line: did[i], arts: [art] })) });
const about = (lines: Line[], { story, rates }: { story?: string; rates?: string } = {}): Spec => ({ key: 'about', name: 'About', as: 'lines', lines, story, rates });
const line = (icon: IconName, label: string, value: string, onclick?: () => void): Line => ({ icon, label, value, onclick, opens: !!onclick });
const genreLine = (core: Core, name: string) => line('layers', 'Genre', name, () => core.go({ page: 'genre', id: name }));
const like = (cards: Card[], name = 'More like it'): Spec => ({ key: 'like', name, as: 'cards', cards: cards.slice(0, MANY) });
const works = (list: Work[]): Card[] => list.map((work) => ({ work }));

/** The same story as something else: the book of a movie, the comic of a show. It is the same one when it has the same name, or that and more after it. */
const plain = (name: string) => name.toLowerCase().replace(/^the /, ''), begins = (one: string, other: string) => one === other || (one.startsWith(other) && /^(:| \d)/.test(one.slice(other.length)));
const same = (one: string, other: string) => begins(plain(one), plain(other)) || begins(plain(other), plain(one));
const stories: { of: string; id: string; name: string; card: Card }[] = [
  ...pool.screen.map((title) => ({ of: title.kind as string, id: title.id, name: title.name, card: { title, line: title.kind === 'show' ? 'Show' : 'Movie' } })), ...books.map((one) => ({ of: 'book', id: one.id, name: one.name, card: { work: workBook(one, 'Book') } })),
  ...runs.map((one) => ({ of: 'comic', id: one.id, name: one.name, card: { work: workRun(one, 'Comic') } })), ...games.map((one) => ({ of: 'game', id: one.id, name: one.name, card: { work: workGame(one, 'Game') } })),
];
const elsewhere = (of: string, name: string): Spec[] => { const cards = stories.filter((one) => one.of !== of && same(one.name, name)).map(({ card }) => card); return cards.length ? [{ key: 'elsewhere', name: 'The same story', as: 'cards', cards }] : []; };
const many = (count: number, of: string) => `${count} ${of}${count === 1 ? '' : 's'}`;
/** A row with less than a few in it is left out. */
const enough = (row: Spec, few = 3) => ((row.cards ?? row.decks ?? []).length < few ? [] : [row]);
const through = (genre: string): Spec[] => { const all = everyWay(genre); return new Set(all.cards!.map((card) => ('work' in card ? card.work.kind : 'screen'))).size > 1 ? enough({ ...all, key: 'every way' }) : []; };

// Movies and shows
export const aboutTitle = (title: Title): About => ({ title: pool.card(title), kind: title.kind === 'show' ? 'series' : 'film', here: isHere('screen', title.id) });
/** by hand: where someone stopped in a movie, and where its scenes begin, as parts of all of it */
const STOPPED = 0.42, AT = [0, 0.12, 0.27, 0.46, 0.68, 0.89];
/** How long it is, and how far someone is in it, in seconds. */
export const lengthOf = (title: Title) => (title.minutes ?? 114) * 60, reached = (core: Core, title: Title) => { const moment = momentOf(core, title.id); return Math.round(lengthOf(title) * (moment === 'halfway' ? STOPPED : moment === 'seen' ? 1 : 0)); };
/** Only one movie has pictures of its scenes. */
export const scenesOf = (title: Title): Scene[] => AT.map((at, i) => ({ at: Math.round(at * lengthOf(title)), ...(title.id === 'avengers-age-of-ultron' && pool.scenes[i] && { name: pool.scenes[i].name, picture: pool.scenes[i].art }) }));
const inIt = (part: 'continue' | 'paused' | 'favourites', id: string) => inPart(part).some(({ title }) => title.id === id);
export const momentOf = (core: Core, id: string): Moment => core.moment ?? (inIt('continue', id) || inIt('paused', id) || id === 'avengers-age-of-ultron' ? 'halfway' : inIt('favourites', id) ? 'seen' : 'new');
/** by hand: how far someone is in the episodes of a show, and how long one is */
export const EPISODE = 7.4;
const LEFT = 25;
const slices: Slice[] = pool.seasons.flatMap((season, s) => season.episodes.map((episode, i) => ({ episode, i, s, season }))).map(({ episode, i, s, season }, at) => ({
  id: `episode ${at}`, name: episode.name, line: `Season ${s + 1}, episode ${i + 1}`, short: String(i + 1), art: episode.art, seen: at < Math.floor(EPISODE), left: at === Math.floor(EPISODE) ? LEFT : undefined, sealed: at > EPISODE, season: i ? undefined : { place: s + 1, art: season.art },
}));
export const episodes = slices.map((one, i): Partial<MediaView> & { id: string } => ({ id: one.id, title: one.name, seasonNumber: Number(one.line.match(/\d+/)![0]), episodeNumber: Number(one.short), watched: one.seen, progress: i === Math.floor(EPISODE) ? 1000 : 0, backdrop: one.art }));
const setsOf = (id: string) => pool.collections.filter(({ ids }) => ids.includes(id));

function screen(title: Title, { core, plays, chosen, choose }: With): Sheet {
  const { id, name, kind } = title, show = kind === 'show', moment = momentOf(core, id), own = heroOf({ ...title, large: title.large ?? pool.wideOf(title) }), art = pool.wideOf(title), scenes = scenesOf(title);
  const clips = (id === 'avengers-age-of-ultron' ? pool.scenes.slice(1, 4) : [title]).map((one, i) => ({ id: `clip ${i}`, name: ['Trailer', 'Final trailer', 'Teaser'][i]!, art: 'art' in one ? one.art : art }));
  const clip = clips.find((one) => one.id === chosen), episode = slices.find((one) => one.id === chosen), look = show || clip ? undefined : core.look;
  const top = ((): Featured => {
    if (clip) return { ...own, id: `${id} ${clip.id}`, art: clip.art, note: clip.name };
    if (episode) return { ...own, id: `${id} ${episode.id}`, logo: undefined, name: episode.name, art: episode.art, path: `${name}, ${episode.line.toLowerCase()}`, facts: ['42 min'], story: undefined, note: episode.left ? `${LEFT} min left` : episode.seen ? 'You have seen it' : 'Not seen yet' };
    if (show) return { ...own, note: `Season 2, episode 2, ${LEFT} min left` };
    if (moment === 'halfway' || look !== undefined) {
      const length = lengthOf(title), stopped = reached(core, title), place = placeAt(name, scenes, look ?? stopped, stopped, length);
      return { ...own, art: (!place.ahead && place.whole) || own.art, note: look === undefined ? `${pool.long(Math.round((length - stopped) / 60))} left` : lookNote(place, look, scenes) };
    }
    return { ...own, note: moment === 'seen' ? 'What did you think?' : undefined };
  })();
  const sets = setsOf(id), after = moment === 'seen' && !show && sets[0] ? pool.pick(sets[0].ids).slice(sets[0].ids.indexOf(id) + 1) : [];
  const near = pool.screen.filter((one) => one.id !== id && one.kind === kind).map((one) => ({ one, much: one.genres.filter((genre) => title.genres.includes(genre)).length })).filter(({ much }) => much).sort((one, other) => other.much - one.much).map(({ one }) => ({ title: one }));
  const house = [...networks, ...studios].find((one) => one.told && one.titles.some((one) => one.id === id));
  const usual: Record<Usual, Spec[]> = {
    trailers: [{ key: 'trailers', name: 'Trailers', as: 'clips', clips, here: chosen, onpick: choose }],
    cast: [{ key: 'cast', name: 'Cast and crew', as: 'people', href: `#library-${idOf({ part: 'person', from: `cast:${id}` })}`, decks: pool.castOf(id).map(({ name, as, art }) => ({ id: name, name, line: as, arts: [art], page: 'person' })) }],
    friends: [show ? withFriends('Friends who watch it', 'Watching it now', 'All caught up', 'All caught up', 'Season 1, episode 3', 'Wants to watch it') : withFriends('Friends who watched it', 'Watching it now', '4 stars', '5 stars', 'Watched it', 'Wants to watch it')],
    set: sets.length ? [{ key: 'sets', name: 'Collections', as: 'decks', decks: sets.map(({ name, ids }) => ({ id: name, name, line: `${ids.length} titles`, arts: pool.pick(ids, 3).map(pool.tallOf), page: 'collection' })) }] : [],
    about: [...elsewhere(kind, name), about([
      ...(title.year ? [line('calendar', show ? 'First aired' : 'Released', String(title.year))] : []), ...(title.minutes ? [line('clock', 'Length', pool.long(title.minutes))] : []), ...(title.certificate ? [line('info', 'Rated', title.certificate)] : []),
      ...(title.genres[0] ? [genreLine(core, title.genres[0])] : []), ...(house && hereIn(house).length ? [line(house.kind === 'Network' ? 'tv' : 'film', house.kind, house.name, () => core.go({ page: 'studio', id: house.name }))] : []),
    ], { story: title.story ?? undefined, rates: id })],
  };
  const play = () => plays.watch(title), again = episode?.seen || (!show && moment === 'seen'), begun = episode ? episode.left : show || moment === 'halfway';
  return {
    top: [top], about: () => aboutTitle(title),
    stars: !show && moment === 'seen' && !clip && look === undefined,
    acts: () => ({ main: [{ icon: 'play', label: look !== undefined ? `Play from ${clock(look)}` : again ? 'Watch again' : begun ? 'Resume' : 'Play', onclick: play }], more: [{ icon: 'star', label: 'Review', onclick: () => social.review(thingOf(title)) }, { icon: 'send', label: 'Send to a friend', onclick: () => social.send(thingOf(title)) }] }),
    rows: [
      ...(show ? [{ key: 'episodes', name: 'Episodes', as: 'slices' as const, slices, at: Math.floor(EPISODE) - 2, along: true, here: chosen, onpick: choose }] : []),
      ...(talks.some(({ key }) => key === id) ? [{ key: 'talk', name: 'Comments', as: 'talk' as const, talk: id }] : []),
      ...(reviewsOf(thingOf(title)).length ? [{ key: 'reviews', name: 'Reviews from friends', as: 'reviews' as const, talk: id }] : []),
      ...enough({ key: 'after', name: 'What comes next', as: 'large', cards: after.map((title) => ({ title })) }, 1),
      ...(show ? ['friends', 'cast', 'trailers', 'about'] as Usual[] : orderOf[moment]).flatMap((which) => usual[which]),
      ...enough(like(near)), ...through(title.genres[0] ?? ''),
    ],
    more: { kind: show ? 'show' : 'movie' },
  };
}

function collection(id: string | undefined, { core, plays }: With): Sheet {
  const { name, titles, story } = collectionOf(id), seen = seenIn(titles.length), next = titles[seen]!, years = titles.flatMap(({ year }) => year ?? []);
  return {
    top: [collectionHero(id)], about: () => ({ title: { id: `collection ${name}`, name, facts: {}, wide: '', tall: '' } as Shown, kind: 'collection', here: true }), acts: () => ({ main: [{ icon: 'play', label: `Play ${next.name}`, onclick: () => plays.watch(next) }] }),
    rows: [
      inOrder(titles.map((title, i) => ({ title, line: [title.year, pool.lengthOf(title)].filter(Boolean).join(', '), seen: i < seen }))),
      about([line('layers', 'Titles', String(titles.length)), ...(years.length ? [line('calendar', 'Years', `${Math.min(...years)} to ${Math.max(...years)}`)] : []), line('clock', 'All of it', pool.long(titles.reduce((sum, { minutes }) => sum + (minutes ?? 120), 0)))], { story }),
      { key: 'others', name: 'More collections', as: 'decks', decks: pool.collections.filter((one) => one.name !== name).map((one) => { const all = collectionOf(one.name).titles; return { id: one.name, name: one.name, line: `${all.length} titles`, arts: all.slice(0, 3).map(pool.tallOf), page: 'collection' }; }) },
    ],
    more: { kind: 'movie' },
  };
}

/** Everything one studio, network or person made, or one of them is in. It can be kept and liked like a collection can, and plays the first of it that nobody here has seen. */
export const madeBy = (id: string, name: string, titles: Title[], { plays }: { plays: Plays }): Pick<Sheet, 'about' | 'acts'> & { note: string } => {
  const here = titles.filter((one) => isHere('screen', one.id)), next = here.find((one) => !inIt('favourites', one.id)) ?? here[0];
  return { note: `${many(here.length, 'title')} in your library`, about: () => ({ title: { id: `maker ${id}`, name, facts: {}, wide: '', tall: '' } as Shown, kind: 'collection', here: true }), acts: () => ({ main: next ? [{ icon: 'play', label: `Play ${next.name}`, onclick: () => plays.watch(next) }] : [] }) };
};

// What is read, heard and played
export const thing = (kind: Kind | 'artist', id: string, name: string): About => ({ title: { id: `${kind} ${id}`, name, facts: {}, wide: '', tall: '' } as Shown, kind: kind as Made, here: kind === 'artist' || isHere(kind, id) });
const chapters = (book: ReturnType<typeof bookOf>, plays: Plays): Spec => ({ key: 'chapters', name: 'To listen to', as: 'lines', lines: chaptersOf(book).map(({ number, title, minutes }, i) => ({ number, label: title, value: clock(minutes * 60), plays: plays.of(book.id, i), onclick: () => plays.press(book.id, () => plays.listen(book, i), i) })) });

function book(id: string | undefined, { core, plays }: With): Sheet {
  const one = bookOf(id), series = seriesOf(one), on = plays.of(one.id), genre = genreOf(books, one.id), by = books.filter((other) => other.by === one.by && !series.includes(other) && other !== one);
  return {
    top: [bookHero(one, on === 'now')], about: () => thing('book', one.id, one.name),
    acts: () => ({ main: [{ icon: 'book', label: reading(one) ? 'Read on' : read(one) ? 'Read again' : 'Read', onclick: () => {} }, { icon: on === 'now' ? 'pause' : 'headphones', label: on === 'now' ? 'Pause' : reading(one) ? 'Listen on' : 'Listen', onclick: () => plays.press(one.id, () => plays.listen(one, chapterIn(one), true)) }] }),
    rows: [
      ...(series.length > 1 ? [inOrder(series.map((other) => ({ work: workBook(other, other.id === one.id ? 'This one' : other.page ? placeOf(other) : String(other.year)), seen: read(other) })))] : []),
      chapters(one, plays), withFriends('Friends who read it', 'Reading it now', 'Finished it', 'Finished it', 'Just started', 'Wants to read it'), ...elsewhere('book', one.name),
      about([line('user', 'Written by', one.by), line('calendar', 'Published', String(one.year)), line('book', 'Pages', String(one.pages)), line('headphones', 'To listen to', hours(one.hours)), genreLine(core, genre)], { rates: `book ${one.id}` }),
      ...enough({ key: 'by', name: `More by ${one.by}`, as: 'cards', cards: works(by.map((one) => workBook(one, String(one.year)))) }, 1),
      ...enough(like(works(books.filter((other) => other.id !== one.id && !series.includes(other) && !read(other)).sort((a, b) => Number(genreOf(books, b.id) === genre) - Number(genreOf(books, a.id) === genre)).map((one) => workBook(one))), 'When this one is done')), ...through(genre),
    ],
    more: { kind: 'book' },
  };
}

function comic(id: string | undefined, { core, chosen, choose }: With): Sheet {
  const run = runOf(id), issues = issuesOf(run), next = nextIn(run), issue = issues.find((one) => one.id === chosen) ?? issues[next - 1]!, genre = genreOf(runs, run.id);
  return {
    top: [{ ...runHero(run, issue), id: issue.id }], about: () => thing('comic', run.id, run.name), acts: () => ({ main: [{ icon: 'book', label: issue.number < next ? 'Read again' : issue.number === next && next > 1 ? 'Read on' : 'Read', onclick: () => {} }] }),
    rows: [
      { ...inOrder(issues.map((one) => ({ work: { id: one.id, kind: 'comic', name: one.arc || run.name, line: one.number < next ? 'Read' : one.number === next ? (next > 1 ? 'Page 9 of 22' : 'Start here') : String(one.year), art: one.art ?? run.art }, seen: one.number < next })), Math.max(0, next - 2)), here: chosen, onpick: choose },
      withFriends('Friends who read it', 'Reading it now', 'Finished it', 'Finished it', 'Just started', 'Wants to read it'), ...elsewhere('comic', run.name),
      about([line('calendar', 'Began', String(issues[0]!.year)), line('comic', 'Issues', String(issues.length)), genreLine(core, genre)], { rates: `comic ${run.id}` }),
      ...enough(like(works(runs.filter((one) => one.id !== run.id).map((one) => workRun(one))))), ...through(genre),
    ],
    more: { kind: 'comic' },
  };
}

const heart = (plays: Plays, album: ReturnType<typeof albumOf>, at: number): Act => ({ icon: 'shuffle', label: 'Shuffle', onclick: () => plays.hear(album, at) });
function album(id: string | undefined, { core, plays }: With): Sheet {
  const one = albumOf(id), songs = songsOf(one), on = plays.of(one.id), maker = makersHere.find(({ name }) => name === one.by)!, others = recordsOf(one.by).filter((other) => other.id !== one.id);
  return {
    top: [albumHero(one)], about: () => thing('album', one.id, one.name), acts: () => ({ main: [{ icon: on === 'now' ? 'pause' : 'play', label: on === 'now' ? 'Pause' : 'Play', onclick: () => plays.press(one.id, () => plays.hear(one)) }], more: [heart(plays, one, 3)] }),
    rows: [
      { key: 'songs', name: 'Songs', as: 'lines', lines: songs.map(({ name, length }, i) => ({ number: i + 1, label: name, value: clock(length), plays: plays.of(one.id, i), onclick: () => plays.press(one.id, () => plays.hear(one, i), i) })) },
      ...enough({ key: 'by', name: `More from ${one.by}`, as: 'cards', href: `#artist-${maker.id}`, cards: works(others.map((one) => workAlbum(one, String(one.year)))) }, 1),
      withFriends('Friends who play it', 'Playing it now', '41 plays', '22 plays', '9 plays', '3 plays'),
      about([line('user', 'By', one.by, () => core.go({ page: 'artist', id: maker.id })), line('calendar', 'Released', String(one.year)), line('clock', 'Length', longOf(one))], { rates: `album ${one.id}` }),
      { key: 'after', name: 'Goes well after it', as: 'records', decks: full.filter(({ by }) => by !== one.by).slice(3, 11).map(({ id, name, by, art }) => ({ id, name, line: by, arts: [art], page: 'album' })) },
    ],
    more: { kind: 'album' },
  };
}

function artist(id: string | undefined, { plays }: With): Sheet {
  const maker = id ? makerOf(id) : lead, records = recordsOf(maker.name);
  /** Songs with how often they were played. Only one of them has real names. */
  const most = (maker.id === lead.id ? counts : songsOf(records.find(({ single }) => !single) ?? records[0]!).slice(0, 8).map(({ name }, i): [string, number] => [name, 96 - i * 11])).map(([name, many], i) => ({ name, many, album: records[i % records.length]! }));
  return {
    top: [{ ...artistHero(maker), note: `Played ${most.reduce((sum, { many }) => sum + many, 0)} times` }], about: () => thing('artist', maker.id, maker.name), acts: () => ({ main: [{ icon: 'play', label: 'Play', onclick: () => plays.hear(records[0]!) }], more: [heart(plays, records.at(-1)!, 2)] }),
    rows: [
      { key: 'most', name: 'What you play most', as: 'ranked', decks: most.map(({ name, many, album }) => ({ id: name, name, line: `${many} plays`, arts: [album.art] })), onpick: (song) => plays.hear(most.find(({ name }) => name === song)!.album) },
      { key: 'records', name: 'Every record, newest first', as: 'cards', cards: records.map((one, i) => ({ work: workAlbum(one, one.single ? 'Single' : 'Album'), ...(one.year !== records[i - 1]?.year && { place: `’${String(one.year).slice(2)}` }) })) },
      withFriends('Friends who play them', 'Playing them now', '212 plays', '96 plays', '40 plays', '11 plays'),
      { key: 'like', name: 'If you like them', as: 'people', decks: makersHere.filter((one) => one.id !== maker.id && one.art).map(({ id, name, art }) => ({ id, name, line: many(recordsOf(name).length, 'record'), arts: [art], page: 'artist' })) },
    ],
    more: { kind: 'album' },
  };
}

const prizeLine = (one: ReturnType<typeof prizesOf>[number], onclick: () => void, pressed?: boolean): Line => ({ icon: one.done ? 'trophy' : 'key', label: one.name, line: one.line, pressed, onclick });
function game(id: string | undefined, { core }: With): Sheet {
  const one = gameOf(id), prizes = prizesOf(one), have = prizes.filter(({ done }) => done), all = () => core.go({ page: 'prizes', id: one.id }), genre = genreOf(games, one.id);
  return {
    top: [gameHero(one)], about: () => thing('game', one.id, one.name), acts: () => ({ main: [{ icon: 'gamepad', label: 'Play on Steam', onclick: () => {} }] }),
    rows: [
      { key: 'time', name: 'Your time in it', as: 'lines', lines: [...(one.hours ? [line('clock', 'Played', hours(one.hours)), line('calendar', 'Last played', since(one.days))] : []), line('gamepad', one.hours ? 'Still to go, about' : 'Takes about', hours(one.left))] },
      { key: 'prizes', name: `${have.length} of ${prizes.length} achievements`, as: 'mosaic', href: `#prizes-${one.id}`, mosaic: { art: one.wide, pieces: prizes }, onpick: all },
      withFriends('Friends who play it', 'Playing now', '41 hours', '22 hours', 'Finished it', '6 hours'), ...elsewhere('game', one.name),
      about([line('calendar', 'Released', String(one.year)), genreLine(core, genre)], { rates: `game ${one.id}` }),
      ...enough(like(works(games.filter((other) => other.id !== one.id).sort((a, b) => Number(genreOf(games, b.id) === genre) - Number(genreOf(games, a.id) === genre)).map((one) => workGame(one, String(one.year)))))), ...through(genre),
    ],
    more: { kind: 'game' },
  };
}
/** All there is to get in a game, which is the whole of one of its rows. It stays that game's page, so it has the same top, and one that is pressed comes up there. */
function prizes(id: string | undefined, made: With): Sheet {
  const { chosen, choose } = made, one = gameOf(id), all = prizesOf(one), have = all.filter(({ done }) => done), open = all.filter(({ done }) => !done), picked = all.find((one) => one.id === chosen), { top, about, acts } = game(id, made), lines = (list: typeof all) => list.map((prize) => prizeLine(prize, () => choose(prize.id), prize.id === chosen));
  return { about, acts, top: picked ? [{ ...top![0]!, id: picked.id, logo: undefined, name: picked.name, path: one.name, facts: [picked.line], note: picked.done ? 'You have it' : 'Still to get' }] : top, rows: [
    { key: 'picture', name: `${have.length} of ${all.length} in ${one.name}`, as: 'mosaic', mosaic: { art: one.wide, pieces: all, says: 'Every one you get shows a piece' }, here: chosen, onpick: choose },
    ...(open.length ? [{ key: 'open', name: 'Still to get', as: 'lines' as const, lines: lines(open) }] : []), ...(have.length ? [{ key: 'have', name: 'You have these', as: 'lines' as const, lines: lines(have) }] : []),
  ] };
}

/** What was brought up to the top is part of this one, so the way back says its name. */
const nameOf = ({ page, id }: At) => (page === 'title' ? titleOf(id!)?.name : page === 'comic' ? `issue ${nextIn(runOf(id))}` : gameOf(id).name);
export function itemOf(at: At, made: With): Sheet | undefined {
  const { page, id } = at, title = page === 'title' && id ? titleOf(id) : undefined;
  const sheet = title ? screen(title, made) : page === 'collection' ? collection(id, made) : page === 'book' ? book(id, made) : page === 'comic' ? comic(id, made) : page === 'album' ? album(id, made) : page === 'artist' ? artist(id, made) : page === 'game' ? game(id, made) : page === 'prizes' ? prizes(id, made) : undefined;
  return sheet && made.chosen && sheet.top ? { ...sheet, back: { icon: 'close', label: `Back to ${nameOf(at)}`, onclick: () => made.choose(undefined) } } : sheet;
}
