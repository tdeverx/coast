// What the page of an album or an artist has. A song leads to the album it is on. No looks in here.
import { untrack } from 'svelte';
import { goto } from '$app/navigation';
import { clock } from 'coastal';
import { discsOf, numbered, type AlbumAnswer, type ArtistAnswer, type MusicAnswer } from '#lib/music/pages.js';
import { long } from '../card/badges';
import { Asked } from '../makers/asked.svelte';
import { discussions } from '../together/title.svelte';
import type { Acts, Fill, Hands, Spec } from '../page/sheet';
import { ratesOf } from '../page/rates';
import { under } from '../page/under';
import { ofAlbum } from '../stats/heard';
import { stats } from '../stats/row.svelte';
import { picturesOf } from '../pictures';
import { plays } from '../plays.svelte';
import { friendsOf } from '../title/friends';
import { picturedTop } from '../title/gallery';
import { gallery } from '../title/gallery.svelte';
import { spanOf, topicLines } from '../page/facts';
import { shownOf } from '../titles';
import { many } from '../when';
import { albumHero, artistHero, lined, sizeOf } from './words';

const shuffle = (kind: 'album' | 'artist', workId: string) => ({ icon: 'shuffle' as const, label: 'Shuffle', onclick: () => void plays.music({ kind, workId }, true) });
const friends = ({ known }: Hands, { id, item }: { id: string; item: AlbumAnswer['item'] }): Spec => ({ key: 'friends', as: 'friends', ask: () => { known.show([id]); }, friends: friendsOf(known.social[id], false), art: picturesOf(item, false)[0] });

/** An album: every song with its number, and what goes well with it. A press on a song plays the album from there on. */
function album(one: AlbumAnswer, hands: Hands, pictures: Spec, talks: Spec[], numbers: Spec): { rows: Spec[]; acts: Acts } {
  const discs = discsOf(one.songs), all = discs.flatMap(({ songs }) => songs), first = all.findIndex(({ here }) => here), maker = one.by.find(({ id }) => id), can = hands.can.play;
  const seconds = all.every((song) => song.seconds) ? all.reduce((sum, song) => sum + song.seconds!, 0) : 0;
  return {
    acts: { title: shownOf(one.item), main: can && first >= 0 ? [{ icon: 'play', label: 'Play', onclick: () => void plays.songs(all, first) }] : [], more: can && first >= 0 ? [shuffle('album', one.id)] : [] },
    rows: [
      { key: 'songs', name: 'Songs', as: 'lines', groups: discs.map(({ disc, songs }) => { const numbers = numbered(songs); return { label: `Disc ${disc}`, title: discs.length > 1 ? `Disc ${disc}` : undefined, lines: songs.map((song, i) => ({ number: numbers[i], label: song.name, line: song.by, value: song.seconds ? clock(song.seconds) : undefined, plays: plays.heard(song.id), disabled: !can || !song.here, onclick: () => void plays.songs(all, all.indexOf(song)) })) }; }) },
      { key: 'by', name: `More from ${maker?.name ?? 'them'}`, as: 'cards', href: maker && `/music/work/${maker.id}`, cards: one.more.map((item) => ({ title: lined(item, item.year ? String(item.year) : undefined) })) },
      numbers, ...talks, friends(hands, one), pictures,
      { key: 'about', as: 'about', id: one.id, story: one.story, rates: ratesOf(hands, shownOf(one.item)), details: [
        ...one.by.map(({ id, name }) => ({ label: 'By', value: name, href: id ? `/music/work/${id}` : undefined })), ...(one.year ? [{ label: 'Released', value: String(one.year) }] : []),
        ...(all.length ? [{ label: 'Songs', value: String(all.length) }] : []), ...(seconds ? [{ label: 'Length', value: long(Math.max(1, Math.round(seconds / 60))) }] : []), ...topicLines(one.genres, hands.can.all),
      ] },
      { key: 'after', name: 'Goes well after it', as: 'records', decks: one.after.map((item) => { const { id, name, line, talls, href } = shownOf(item); return { id, name, line, arts: talls.slice(0, 1), href }; }) },
      under(hands, 'album', one.id),
    ],
  };
}
/** Who made it: what you play most of theirs, every record they made, and who is like them. */
function artist(one: ArtistAnswer, hands: Hands, pictures: Spec): { rows: Spec[]; acts: Acts } {
  const can = hands.can.play, plain = can && one.here;
  return {
    acts: { title: shownOf(one.item), main: plain ? [{ icon: 'play', label: 'Play', onclick: () => void plays.music({ kind: 'artist', workId: one.id }) }] : [], more: plain ? [shuffle('artist', one.id)] : [] },
    rows: [
      { key: 'most', name: 'What you play most', as: 'ranked', songs: one.songs.map((song, i) => { const on = plays.heard(song.id); return { id: song.id, name: song.name, line: on === 'now' ? 'Playing' : on ? 'On hold' : many(song.plays, 'play'), art: song.album && picturesOf(song.album, false), onclick: can && song.here ? () => void plays.songs(one.songs, i) : undefined }; }) },
      { key: 'records', name: 'Every record, newest first', as: 'cards', cards: one.records.map(({ item, year, songs }, i) => ({ title: lined(item, sizeOf(songs)), ...(year && one.records[i - 1]?.year !== year && { place: `’${String(year).slice(2)}` }) })) },
      friends(hands, one), pictures,
      { key: 'about', as: 'about', id: one.id, story: one.story, rates: ratesOf(hands, shownOf(one.item)), details: [
        ...(one.records.length ? [{ label: 'Records', value: String(one.records.length) }] : []), ...spanOf(one.records.map(({ year }) => year)), ...(one.since ? [{ label: 'With you since', value: String(one.since) }] : []),
      ] },
      { key: 'alike', name: 'If you like them', as: 'people', people: one.alike.map((item) => { const { id, name, talls, href } = shownOf(item); return { id, name, art: talls, href }; }) },
      under(hands, 'album', one.id),
    ],
  };
}

export const music = (id: string): Fill => (hands) => {
  const asked = new Asked<MusicAnswer>(`music/${id}/page`);
  // What changes while someone is here, like how often it was played, is asked for again behind what is shown.
  $effect(() => { void hands.revision; untrack(() => void asked.load(asked.stage === 'ready')); return asked.stop; });
  const answer = $derived(asked.answer), one = $derived(answer?.kind === 'track' ? undefined : answer);
  $effect(() => { if (answer?.kind === 'track') void goto(`/music/work/${answer.album}`, { replaceState: true }); });
  const talks = discussions(hands, () => one?.kind === 'album' ? one.item : undefined);
  const numbers = stats(hands, () => (one?.kind === 'album' ? one.id : undefined), (all, crowd) => (one?.kind === 'album' ? ofAlbum(one, all, crowd) : []));
  let picked = $state<string>();
  const pictures = gallery(hands, () => (hands.can.all ? one?.id : undefined), () => picked, (which) => { picked = picked === which ? undefined : which; hands.up(); }), picture = $derived(pictures.of(picked));
  const made = $derived(one && (one.kind === 'album' ? album(one, hands, pictures.row, talks.rows, numbers.row) : artist(one, hands, pictures.row)));
  return {
    get name() { return one?.name; }, lives: 'album',
    get waits() { return one ? undefined : { stage: asked.stage === 'ready' ? 'loading' as const : asked.stage, what: 'music', again: () => void asked.load() }; },
    get top() { if (!one) return undefined; const own = one.kind === 'album' ? albumHero(one, undefined, hands.can.all) : artistHero(one); return [picture ? picturedTop(own, picture) : own]; },
    get fits() { return picture ? undefined : one?.id; },
    acts: () => ({ ...made?.acts, ...(picture && { back: { icon: 'close', label: `Back to ${one?.name}`, onclick: () => { picked = undefined; } } }) }), get rows() { return made?.rows ?? []; },
  };
};
