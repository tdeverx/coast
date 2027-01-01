// What the page of a movie, a show or a collection has: the top is the only place that tells you something, so a trailer that is chosen further down comes up there.
// A movie's page is another one before you see it, in the middle of it and after. A show is one row and one line, however many seasons it has, and each of its episodes has a page of its own, with a line that says how far you are in that one. No looks in here.
import { untrack } from 'svelte';
import { goto } from '$app/navigation';
import { clock, type Featured, type Part } from 'coastal';
import type { CreditedPeople, MediaInsights } from '#lib/media/details.js';
import { makerHref } from '#lib/media/makers.js';
import type { ReadingDetailData } from '#lib/reading/presentation.js';
import { ApiError } from '#lib/ui/client.js';
import type { MediaView } from '#lib/ui/types.js';
import { minute } from '../card/facts.svelte';
import { changed } from '../card/menu/changed.svelte';
import type { Clip } from '../card/trailers';
import type { Along } from '../foot.svelte';
import { meets } from '../makers/leads.svelte';
import { peoplePath } from '../library/people';
import { personHref } from '../makers/makers';
import { keep, kept } from '../page/kept';
import { discussions } from '../together/title.svelte';
import { outsideOf, outsideScores } from './outside';
import type { Act, Acts, Fill, Line, Spec } from '../page/sheet';
import { under } from '../page/under';
import { cardOf, picturedAs, picturesOf, stillOf } from '../pictures';
import { plays } from '../plays.svelte';
import { reads } from '../reading/sheet.svelte';
import { topicLines } from '../page/facts';
import { episodeHero, factsOf, heroOf, nameOf, screenTopics, shownOf } from '../titles';
import { detailsOf, makersOf, peopleOf, reviewsOf, scoresOf } from './about';
import { setEnds, showEnds } from './ends';
import { friendsOf } from './friends';
import { picturedTop } from './gallery';
import { gallery } from './gallery.svelte';
import { movieLine, reachedIn, setLine, showLine, wholeLine } from './lines';
import { episodeNote, noteOf, screened, showOf, standsOn, type Detail } from './pages';
import { followingIn, lookNote, momentOf, placeAt, rowsOf, setsOf, type Row, type Scene } from './scenes';
import { allOf, counted, reached } from './seasons';
import { stats } from '../stats/row.svelte';
import { ofMovie, ofShow } from '../stats/screen';
import { coast, type Source } from './source';

/** What is kept of it for whoever comes back. */
type Had = { detail?: Detail; at?: { id: string; season?: string }; reading?: ReadingDetailData };
/** `from`: where it gets what it says, for a page that is not for someone who is signed in. `came`: the episode of a show someone came here for. */
export const titled = (id: string, from: Source = coast, came?: string): Fill => (hands) => {
  const visits = !!from.visits, { known: others, gone } = hands;
  /** Everything around it that leads on to more: not for who came by a link, and not for a profile that only gets what its home allows. */
  const wide = $derived(!visits && hands.can.all);
  /** `gone`: there is no such title, or nothing that is watched or read. */
  let detail = $state.raw<Detail>(), stage = $state<'loading' | 'ready' | 'gone' | 'failed'>('loading');
  /** A book or a comic, which fills the page in its own way. */
  let reading = $state.raw<ReadingDetailData>();
  const book = visits ? undefined : reads(() => reading)(hands);
  let chosen = $state<string>();
  /** Which season someone came here for. */
  let asked: string | undefined;
  /** What Coast says about the show, on the page of one of its episodes. */
  let home = $state.raw<Detail>();
  /** All of a show's episodes. After a change they stay on the screen until they were read again. */
  let episodes = $state.raw<MediaView[] | 'failed'>();
  let round = $state(0);
  /** The episode that is wide, and the one the line is at when that is not where you are. In a collection that is a title. */
  let opened = $state<string>(), watched = $state<string>();
  /** The second of the movie someone looks at, when that is not where they stopped. */
  let look = $state<number>();
  const path = `media/${id}`;
  let asking: AbortController | undefined;
  /** `quiet`: something changed, so what is shown stays until the new answer is there. */
  async function load(quiet = false) {
    asking?.abort();
    const { signal } = asking = new AbortController();
    const had = quiet || visits ? undefined : kept<Had>(path);
    // Whoever was here before finds it as it was, until the new answer is there.
    if (had) { ({ detail, reading } = had); if (detail) asked = had.at?.season; stage = 'ready'; }
    else if (!quiet) { stage = 'loading'; detail = undefined; reading = undefined; episodes = undefined; }
    try {
      let answer = await from.read(id, signal);
      if ('reading' in answer) { if (visits) stage = 'gone'; else { reading = answer.reading as ReadingDetailData; stage = 'ready'; keep(path, { reading }); } return; }
      // What has a page elsewhere is shown there, also for who came by an old address.
      if (!screened(answer.item.kind)) { const to = shownOf(answer.item).href; if (!visits && !to.startsWith('/media/')) await goto(to, { replaceState: true }); else stage = 'gone'; return; }
      const at = visits ? { id: answer.item.id } : standsOn(answer);
      if (at.id !== answer.item.id) answer = await from.read(at.id, signal);
      if ('reading' in answer) { stage = 'gone'; return; }
      detail = answer; stage = 'ready';
      if (!visits) keep(path, { detail, at } satisfies Had);
      if (quiet) round += 1; else if (!had) asked = at.season;
    } catch (cause) {
      if (signal.aborted) return;
      if (!quiet && !had) stage = cause instanceof ApiError && (cause.status === 404 || cause.status === 400) ? 'gone' : 'failed';
    }
  }
  $effect(() => { untrack(() => void load()); return () => asking?.abort(); });
  let seen: string | undefined;
  $effect(() => { const now = hands.revision; untrack(() => { if (seen !== undefined && seen !== now && stage === 'ready') void load(true); seen = now; }); });
  // The episodes come right after the page itself, and all at once: they are one row.
  const above = $derived(detail?.item.kind === 'episode' && !visits ? showOf(detail) : undefined), show = $derived(detail?.item.kind === 'show' && detail.seasons.length ? detail.item.id : undefined);
  $effect(() => {
    const which = above;
    void round;
    if (!which) return;
    const going = new AbortController(), at = `media/${which}`;
    untrack(() => { home ??= kept<Had>(at)?.detail; });
    from.read(which, going.signal).then((answer) => { if (going.signal.aborted || 'reading' in answer) return; home = answer; keep(at, { ...kept<Had>(at), detail: answer } satisfies Had); }, () => {});
    return () => going.abort();
  });
  $effect(() => {
    const which = show;
    void round;
    if (!which) return;
    const going = new AbortController(), at = `media/${which}/episodes`;
    const take = (list: MediaView[]) => {
      // It begins with the one you came for, or are in the middle of.
      if (!Array.isArray(episodes)) {
        const own = list.find((one) => one.id === came)?.id;
        opened = own ?? list.find((one) => one.id === detail?.next?.id && !!factsOf(one).left)?.id;
        watched = own ?? (asked === undefined ? undefined : list.find(({ seasonId }) => seasonId === asked)?.id);
      }
      episodes = list;
    };
    // Whoever comes back from one of them finds the row there at once.
    untrack(() => { const had = visits ? undefined : kept<MediaView[]>(at); if (had && !Array.isArray(episodes)) take(had); });
    from.episodes(which, going.signal).then((list) => { if (going.signal.aborted) return; take(list); if (!visits) keep(at, list); }, () => { if (!going.signal.aborted && !Array.isArray(untrack(() => episodes))) episodes = 'failed'; });
    return () => going.abort();
  });
  // A movie's scenes, for whoever is in the middle of it.
  let scenes = $state.raw<Scene[]>([]);
  $effect(() => {
    const which = halfwayIn;
    scenes = [];
    if (!which || !(wide || visits)) return;
    const going = new AbortController();
    from.scenes(which, going.signal).then((answer) => { if (!going.signal.aborted) scenes = answer; }, () => {});
    return () => going.abort();
  });

  // What others know about it, and its trailers, are asked for as their rows come near.
  let tmdb = $state.raw<MediaInsights | null>(), trakt = $state.raw<MediaInsights | null>(), clips = $state.raw<Clip[]>([]), credited = $state.raw<CreditedPeople>(), told: Promise<unknown> | undefined;
  const tell = () => {
    if (!known || !(wide || visits)) return;
    return told ??= Promise.all([from.insights(known, 'tmdb', gone).then((answer) => { if (!gone.aborted) tmdb = answer; }, () => {}), from.insights(known, 'trakt', gone).then((answer) => { if (!gone.aborted) trakt = answer; }, () => {})]);
  };
  /** An episode has its own cast, with its guests, which only Coast's list of everyone in it knows. */
  const meet = () => {
    const which = item;
    if (which?.kind !== 'episode' || !from.people) return tell();
    return Promise.all([tell(), from.people(which.id, gone).then((answer) => { if (!gone.aborted) credited = answer; }, () => { if (!gone.aborted) credited = { cast: detail?.cast ?? [], crew: [] }; })]);
  };
  const roll = () => (known && playable && (hands.can.trailers || visits) ? from.clips(known).then((all) => { if (!gone.aborted) clips = all; }, () => {}) : undefined);

  const item = $derived(detail?.item), known = $derived(item && (item.kind === 'movie' || item.kind === 'show' || item.kind === 'episode' || visits) ? item.id : undefined), playable = $derived(!!item?.available && (hands.can.play || visits));
  /** The show, on its own page and on that of an episode. */
  const series = $derived(item?.kind === 'episode' ? home : item?.kind === 'show' ? detail : undefined), seasons = $derived(series?.seasons ?? []);
  const list = $derived(Array.isArray(episodes) ? allOf(episodes, seasons, (one) => changed.of(one), undefined, wide) : []), line = $derived(counted(list)), at = $derived(reached(line, series?.next));
  const episode = $derived(item?.kind === 'episode' ? item : undefined);
  const clip = $derived(clips.find((one) => one.id === chosen));
  /** Which part of each trailer is film, once that is known. */
  let parts = $state.raw<Record<string, { part?: Part }>>({});
  const measure = (which: string) => { const one = clips.find(({ id }) => id === which); if (one && !parts[which]) void from.crop(one).then((part) => { parts = { ...parts, [which]: { part } }; }); };
  const choose = (which: string) => { chosen = chosen === which ? undefined : which; look = undefined; hands.up(); };
  const own = $derived(item ? { ...factsOf(item), ...changed.of(item.id) } : {});
  // A movie: before you see it, in the middle of it, or after.
  const moment = $derived(item?.kind === 'movie' && item.available ? (visits ? 'new' : momentOf(own)) : undefined), here = $derived(item?.progress ?? 0), length = $derived(item?.duration || (item?.runtimeMinutes ?? 0) * 60);
  const halfwayIn = $derived(moment === 'halfway' ? item?.id : undefined);
  /** After a movie your stars stand at the top, so they are not further down as well. */
  const rates = $derived(hands.can.rate && !own.comes && moment !== 'seen');
  const sets = $derived(item?.kind === 'movie' && !visits ? setsOf(item.id, detail?.collections) : []), set = $derived(sets[0]);
  const videos = $derived(item ? clips.map(({ id, name, picture }) => ({ id, name, art: [`${picture}&size=card`, ...picturedAs(picturesOf(item, true), {})] })) : []);
  const pictures = gallery(hands, () => (wide ? item?.id : undefined), () => chosen, choose, { ask: roll, get clips() { return { all: videos, onpick: (which: string) => { measure(which); choose(which); }, onlook: measure }; } }), picture = $derived(pictures.of(chosen));
  const plain = $derived.by((): Featured | undefined => {
    if (!item) return undefined;
    if (episode) return episodeHero(episode, {}, wide, { season: detail?.parents.find(({ kind }) => kind === 'season')?.id ?? seasons.find(({ seasonNumber }) => seasonNumber === episode.seasonNumber)?.mediaId });
    const one = heroOf(item, {}, wide), [kind, year, ...rest] = one.facts ?? [], by = detail?.maker, maker = by && (wide ? { label: by.name, href: makerHref(by.kind, by.name) } : by.name), count = seasons.filter(({ seasonNumber }) => seasonNumber > 0).length;
    // Who made it stands with its genres, after what is only said.
    const told = Math.max(0, rest.length - screenTopics(item).length);
    return { ...one, facts: [kind, year, count ? `${count} season${count > 1 ? 's' : ''}` : undefined, ...rest.slice(0, told), maker, ...rest.slice(told)].flatMap((fact) => fact || []) };
  });
  const lead = $derived.by((): Featured | undefined => {
    if (!plain || !detail || !item) return undefined;
    if (picture) return picturedTop(plain, picture);
    if (clip) return { ...plain, id: `${item.id}-${clip.id}`, art: [clip.picture, ...picturedAs(plain.art, {})], note: clip.name, trailer: { src: clip.url, part: parts[clip.id]?.part, wait: !parts[clip.id] } };
    if (moment === 'halfway' && here) {
      const place = placeAt(nameOf(item), scenes, look ?? here, here, length), art = [place.whole, ...(typeof plain.art === 'string' ? [plain.art] : plain.art ?? [])].filter((src) => src !== undefined);
      return { ...plain, art, story: look === undefined ? plain.story : undefined, note: look === undefined ? noteOf(detail, minute(), hands.can.play) : lookNote(place, look, scenes) };
    }
    if (!episode) return { ...plain, note: visits ? from.note : moment === 'seen' ? (own.rating ? `You gave it ${own.rating}` : hands.can.rate ? 'What did you think?' : undefined) : noteOf(detail, minute(), hands.can.play) };
    return { ...plain, note: visits ? from.note : episodeNote(episode, minute(), hands.can.play) };
  });
  // A collection: how far you are in it, and which title is in view.
  const members = $derived(visits ? [] : detail?.members ?? []), reach = $derived(reachedIn(members, (one) => changed.of(one))), inView = $derived.by(() => { const one = members.findIndex(({ id }) => id === watched); return one < 0 || one === Math.floor(reach) ? undefined : one; });
  const coming = $derived(members[Math.floor(reach)] ?? members[0]), begun = $derived(!!coming && !!factsOf(coming).left);
  const goes = $derived(/* What plays: this episode, else where you go on. */ episode ?? detail?.next ?? (item?.kind === 'collection' && coming?.available ? coming : undefined)), halfway = $derived(!!goes && !!factsOf(goes).left), again = $derived(goes?.id === item?.id && !!own.watched && !halfway);
  const start = (which: MediaView, startSeconds?: number) => void plays.media(which.id, { continuationId: which.id === (above ?? item?.id) ? undefined : above ?? item?.id, startSeconds });
  const main = $derived<Act[]>(!goes || !hands.can.play || own.comes || (episode && !visits && !episode.available) ? [] : [{ icon: 'play', label: look !== undefined ? `Play from ${clock(look)}` : halfway ? 'Resume' : again ? 'Watch again' : item?.kind === 'collection' ? `Play ${nameOf(goes)}` : 'Play', onclick: () => start(goes, look) }]);
  /** The line goes along with the row, and says nothing of its own while that is where you are. */
  const looked = $derived.by(() => { const one = watched === undefined ? -1 : line.findIndex(({ item: it }) => it.id === watched); return one < 0 || one === Math.floor(at) ? undefined : one; });
  /** Its own first episode. Seasons of the show it belongs to can stand before that. */
  const first = $derived(Math.max(0, line.findIndex(({ item: one }) => !one.seasonTitle)));
  const begins = $derived(Math.max(0, list.findIndex(({ item: one }) => one.id === (watched ?? line[Math.min(line.length - 1, series?.next ? Math.floor(at) : Math.max(first, Math.floor(at)))]?.item.id)) - (watched ? 0 : 2))); // by hand: with the two before it, to see where you came from

  const people = $derived(detail ? episode && from.people ? credited ? peopleOf({ cast: credited.cast }, credited.crew) : [] : peopleOf(detail, tmdb?.crew) : []);
  /** What is always true of it, with the way to the page each of those has. */
  const details = $derived.by((): Line[] => {
    if (!detail || !item || !known) return [];
    const to: Record<string, (name: string) => string> = { Network: (name) => makerHref('networks', name), Studio: (name) => makerHref('studios', name) };
    return [...detailsOf(visits ? { ...detail, availability: [] } : detail, tmdb).map((one) => ({ ...one, href: wide ? to[one.label]?.(one.value) : undefined })), ...makersOf(people, item.kind).map(({ id, ...one }) => ({ ...one, href: wide ? personHref(id) : undefined })), ...(visits ? [] : topicLines(screenTopics(item), wide))];
  });
  const talks = discussions(hands, () => (wide ? (item?.kind === 'movie' ? item : series?.item) : undefined), // everything said about a show is one conversation, also on the page of an episode
    { ask: tell, get part() { return !!episode; }, get said() { return outsideOf(tmdb, trakt); }, get scores() { return outsideScores(tmdb, trakt); } });
  // An episode is a part of its show, which has them.
  const numbers = stats(hands, () => (visits || !item || (item.kind !== 'movie' && item.kind !== 'show') ? undefined : item.id), (all, crowd) => (item?.kind === 'movie' ? ofMovie(item, all, crowd, tmdb?.money) : item ? ofShow(item, line, at, all, crowd) : []), () => (item?.kind === 'movie' ? tell() : undefined));
  const usual = $derived<Record<Row, Spec>>({
    stats: numbers.row,
    media: pictures.row,
    // Faces of whoever made it come with what others know, unless the title says who that was.
    cast: { key: 'cast', name: 'Cast and crew', as: 'people', ask: meet, href: wide && item ? peoplePath(item.id) : undefined, people: people.map(({ id, name, as, art }) => ({ id, name, line: as || undefined, art: art && cardOf(art), href: wide ? personHref(id) : undefined, onclick: wide ? meets({ id, name, art, line: as || undefined }) : undefined })) },
    friends: { key: 'friends', as: 'friends', ask: () => { if (item && wide) others.show([item.id]); }, friends: item && wide ? friendsOf(others.social[item.id], item.kind === 'movie' ? moment !== 'seen' : !!episode && !own.watched) : [], art: item && picturesOf(item, true)[0] },
    // The smallest collection it is in lies open, in order like on the page of that collection, and begins at the one after this. Any others are stacks under it.
    set: { key: 'set', name: set ? nameOf({ kind: 'collection', title: set.title }) : '', href: set && `/media/${set.id}`, as: 'cards', at: set && item ? followingIn(item.id, set.items) : 0, here: item?.id, still: true, guide: true, cards: set ? set.items.map((one, i) => ({ title: shownOf(one), place: i + 1 })) : [] },
    sets: { key: 'sets', name: 'Other collections', as: 'decks', decks: sets.slice(1).map((one) => ({ id: one.id, name: nameOf({ kind: 'collection', title: one.title }), line: `${one.items.length} titles`, arts: one.items.flatMap((title) => picturesOf(title, false).slice(0, 1)).slice(0, 3), href: `/media/${one.id}` })) },
    about: { key: 'about', as: 'about', ask: tell, id: item?.id ?? '', story: plain?.story, art: stillOf(item), rates: known && item && rates ? { title: shownOf(item), facts: own } : undefined, /* Who came by a link has no side to read them in. */ scores: visits && known ? scoresOf(tmdb, trakt) : [], reviews: visits && known ? reviewsOf(tmdb, trakt) : [], details },
  });
  const rows = $derived.by((): Spec[] => {
    if (stage !== 'ready' || !item) return [];
    return [
      ...(show ? [{ key: 'episodes', as: 'episodes' as const, all: episodes === 'failed' ? 'failed' as const : episodes && list, at: begins, opened, onopened: (which?: string) => { opened = which; }, onlook: (which: string) => { watched = which; }, page: visits ? undefined : (which: string) => titled(which, from) }] : []),
      // In the order it is seen, each with its number, and what you have seen has its tick whichever badges you picked.
      ...(show ? [] : [{ key: 'members', name: 'In order', as: 'cards' as const, at: Math.min(members.length - 1, Math.floor(reach)), still: true, guide: true, onlook: (which: string) => { watched = which; }, cards: members.map((one, i) => ({ title: shownOf(one), place: i + 1 })) }]),
      // Who is in an episode is its own, while what is said there is about the whole show, so its people come first.
      ...(episode ? [usual.cast, usual.friends] : []),
      ...(item.kind === 'show' ? [usual.stats] : []),
      ...talks.rows,
      ...(item.kind === 'movie' ? rowsOf[moment ?? 'new'] : [...(episode ? [] : ['friends', 'cast']), 'media', 'about'] as Row[]).map((which) => usual[which]),
      ...(!wide || (episode && !series) ? [] : [under(hands, series ? 'show' : 'movie', (series?.item ?? item).id, series?.item ?? item)]),
    ];
  });
  const along = (): Along | undefined => {
    if (book && reading) return book.along?.();
    if (stage !== 'ready' || !item) return undefined;
    const next = hands.can.play ? (episode ? (episode.available ? episode : undefined) : detail?.next) : undefined, what = { id: item.id, name: nameOf(item), onplay: next ? () => start(next) : undefined };
    if (moment === 'halfway' && here && length > here) return movieLine({ ...what, scenes, here, length, look, onlook: (to) => { look = to; chosen = undefined; } });
    if (line.length > 1) return { ...showLine({ ...what, all: line, at, look: looked, label: next && factsOf(next).left ? 'Resume' : 'Play', onlook: (to) => { watched = line[to]?.item.id; const which = list.findIndex((one) => one.item.id === watched); if (which >= 0) hands.show('episodes', which); } }), ends: showEnds(line, detail?.next ?? undefined, changed.of) };
    // An episode, and a movie that is not begun, or seen: the same bar, which only says how far someone is.
    if ((item.kind === 'movie' || (episode && !visits)) && length) return wholeLine({ ...what, one: 'minute', at: item.watched ? length / 60 : here / 60, length: length / 60, play: item.watched ? 'Play again' : 'Play' });
    if (members.length > 1) return { ...setLine({ ...what, onplay: coming && hands.can.play ? () => start(coming) : undefined, off: !coming?.available, all: members, at: reach, look: inView, label: begun ? 'Resume' : 'Play', onlook: (to) => { watched = members[to]?.id; hands.show('members', to); } }), ends: setEnds(members, coming, changed.of) };
    return undefined;
  };
  const acts = (at: string): Acts => {
    if (book && reading) return book.acts!(at);
    if (!item) return {};
    const back: Act | undefined = clip || picture ? { icon: 'close', label: `Back to ${nameOf(item)}`, onclick: () => { chosen = undefined; } } : look !== undefined ? { icon: 'history', label: 'Back to where you are', onclick: () => { look = undefined; } } : undefined;
    // Someone who came by a link has the link's own buttons.
    if (visits) return { main: from.main, back };
    return { title: shownOf(item), facts: own, main, part: !!episode, stars: !visits && hands.can.rate && moment === 'seen' && !clip && !picture, tight: look !== undefined, back };
  };
  return {
    get name() { return book && reading ? book.name : item && nameOf(item); }, get lives() { return reading?.item.kind ?? item?.kind; },
    get waits() { return stage === 'ready' ? undefined : { stage, what: 'title', again: () => void load() }; },
    get top() { return book && reading ? book.top : lead && [lead]; }, get fits() { return book && reading ? book.fits : visits || picture || clip || look !== undefined || episode ? undefined : item?.id; }, get hold() { return clip ? 0 : undefined; },
    acts, along, get rows() { return book && reading ? book.rows : rows; },
  };
};
