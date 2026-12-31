// What the page of a game has: your time in it, everything there is to get as one picture that fills in, and what is like it.
// All there is to get is that one row gone through: it stays the page of the game, and one that is pressed comes up to the top, where you say whether you have it. No looks in here.
import { untrack } from 'svelte';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import { screen } from 'coastal';
import type { GameAnswer, KnownVersions, Prize } from '#lib/games/pages.js';
import type { SteamReviews } from '#lib/providers/steam/reviews.server.js';
import { api, change } from '#lib/ui/client.js';
import { Asked } from '../makers/asked.svelte';
import { meets } from '../makers/leads.svelte';
import { personHref } from '../makers/makers';
import { told } from '../notes/told';
import { discussions } from '../together/title.svelte';
import { steamSaid, steamScores } from '../title/outside';
import type { Acts, Fill, Line, Spec } from '../page/sheet';
import { ratesOf } from '../page/rates';
import { under } from '../page/under';
import { ofGame } from '../stats/played';
import { stats } from '../stats/row.svelte';
import { cardOf, picturesOf, stillOf } from '../pictures';
import { friendsOf } from '../title/friends';
import { picturedTop } from '../title/gallery';
import { gallery } from '../title/gallery.svelte';
import { wholeLine } from '../title/lines';
import { detailsWithTopics } from '../page/facts';
import { shownOf } from '../titles';
import { gameHero, gotOf, takesIn, timeIn, versionsIn, wonAt } from './words';

/** by hand: two lines of three */
const LAST = 6;
/** `all`: everything there is to get, in place of the other rows. */
export const played = (id: string, all = false): Fill => (hands) => {
  const asked = new Asked<GameAnswer>(`games/${id}/page`), { known } = hands, whole = `/games/${id}/achievements`;
  $effect(() => { void hands.revision; untrack(() => void asked.load(asked.stage === 'ready')); return asked.stop; });
  const game = $derived(asked.answer), prizes = $derived(game?.prizes ?? []), got = $derived(gotOf(prizes)), art = $derived(game && picturesOf(game.card, true)[0]);
  /** The one that was pressed stays at the top, until another is pressed. */
  let picked = $state(untrack(() => page.url.searchParams.get('at') ?? undefined)), busy = $state(false);
  const prize = $derived(all ? prizes.find((one) => one.id === picked) : undefined);
  const pick = (which: string) => { picked = picked === which ? undefined : which; hands.up(); };
  const pictures = gallery(hands, () => (all ? undefined : game && id), () => picked, pick), picture = $derived(pictures.of(picked));
  async function say(one: Prize) {
    busy = true;
    try { await change(`games/${id}/achievements/${one.id}`, { unlocked: !one.done }); } catch (cause) { told.failed(one.name, cause); } finally { busy = false; }
  }
  const line = (one: Prize, more: Partial<Line>): Line => ({ icon: one.done ? 'trophy' : 'key', label: one.name, line: one.line, value: wonAt(one), ...more });
  let steam = $state.raw<SteamReviews>(), heard: Promise<unknown> | undefined;
  /** What Steam says is kept with the game, and comes once its row is near. */
  const hear = () => (game ? heard ??= api<SteamReviews>(`games/${id}/reviews`, undefined, 'GET', { signal: hands.gone }).then((answer) => { if (!hands.gone.aborted) steam = answer; }, () => {}) : undefined);
  let editions = $state.raw<KnownVersions>(), looked: Promise<unknown> | undefined;
  /** What the catalogue has besides, once the row before it is near. Without an answer there is what Coast knows. */
  const look = () => (game ? looked ??= api<KnownVersions>(`games/${id}/versions`, undefined, 'GET', { signal: hands.gone }).then((answer) => { if (!hands.gone.aborted) editions = answer; }, () => {}) : undefined);
  const talks = discussions(hands, () => game?.card, { ask: hear, get said() { return steamSaid(steam); }, get scores() { return steamScores(steam); } });
  const numbers = stats(hands, () => (all ? undefined : game?.id), (answer, crowd) => (game ? ofGame(game, answer, crowd) : []));
  const rows = $derived.by((): Spec[] => {
    if (!game) return [];
    const mine = timeIn(game);
    if (all) {
      const lines = (done: boolean) => [{ label: 'All of them', lines: prizes.filter((one) => one.done === done && (done || one.line)).map((one) => line(one, { pressed: one.id === picked, onclick: () => pick(one.id) })) }];
      return [
        { key: 'picture', name: `${got} of ${prizes.length} in ${game.name}`, as: 'mosaic', art, pieces: prizes, here: picked, onpick: pick, says: { name: 'Every one you get shows a piece', line: got === prizes.length ? 'You have all of them' : `${prizes.length - got} to go` } },
        { key: 'open', name: 'Still to get', as: 'lines', loose: true, groups: lines(false) }, { key: 'have', name: 'You have these', as: 'lines', loose: true, groups: lines(true) },
      ];
    }
    return [
      { key: 'time', name: 'Your time in it', as: 'lines', groups: [{ label: 'Your time in it', lines: mine }] },
      { key: 'takes', name: 'How long it takes', as: 'lines', groups: [{ label: 'How long it takes', lines: takesIn(game) }] },
      { key: 'prizes', name: `${got} of ${prizes.length} achievements`, as: 'mosaic', href: whole, art, pieces: prizes, onpick: (which) => void goto(`${whole}?at=${which}`) },
      { key: 'last', name: 'The last ones you got', as: 'lines', loose: true, groups: [{ label: 'The last ones you got', lines: prizes.filter(({ done }) => done).slice(0, LAST).map((one) => line(one, { href: `${whole}?at=${one.id}` })) }] },
      numbers.row, ...talks.rows,
      { key: 'friends', as: 'friends', ask: () => { known.show([id]); }, friends: friendsOf(known.social[id], !game.finished), art },
      { key: 'cast', name: 'Cast', as: 'people', people: game.cast.map(({ id, name, line, art, person }) => ({ id, name, line, art: art && cardOf(art), href: person && hands.can.all ? personHref(person) : undefined, onclick: person && hands.can.all ? meets({ id: person, name, art, line }) : undefined })) },
      pictures.row,
      { key: 'about', as: 'about', art: stillOf(game.card), id, story: game.story, rates: ratesOf(hands, shownOf(game.card), game.finished), details: detailsWithTopics(game.facts, game.genres, hands.can.all) },
      { key: 'versions', name: 'Every version of it', as: 'lines', ask: look, groups: [{ label: 'Every version of it', lines: versionsIn(game, editions) }] },
      { key: 'alike', name: 'More like it', as: 'cards', cards: game.alike.map((one) => ({ title: shownOf(one) })) },
      under(hands, 'game', id, game.alike.length ? undefined : game.card),
    ];
  });
  const acts = (): Acts => {
    if (!game) return {};
    const back = prize || picture ? { icon: 'close' as const, label: `Back to ${game.name}`, onclick: () => { picked = undefined; } } : all ? { icon: 'close' as const, label: `Back to ${game.name}`, href: `/games/${id}` } : undefined;
    // What is brought up here is no title: you have it or you do not.
    if (prize) return { main: hands.can.use ? [{ icon: prize.done ? 'undo' : 'check', label: prize.done ? 'I don’t have it' : 'I have it', busy, onclick: () => void say(prize) }] : [], back };
    // Coast starts no games. What has it does, and that is a computer.
    return { title: shownOf(game.card), stars: game.finished && hands.can.use && !picture, main: game.opens && !screen.narrow ? [{ icon: 'gamepad', label: `Play on ${game.opens.name}`, href: game.opens.href }] : [], back };
  };
  return {
    get name() { return game && (all ? `Achievements in ${game.name}` : game.name); }, lives: 'game',
    get waits() { return game ? undefined : { stage: asked.stage === 'ready' ? 'loading' as const : asked.stage, what: 'game', again: () => void asked.load() }; },
    get top() { if (!game) return undefined; const own = gameHero(game, undefined, hands.can.all); return [prize ? { ...own, id: prize.id, logo: undefined, name: prize.name, path: game.name, facts: [], story: prize.line, note: wonAt(prize) ?? 'Still to get' } : picture ? picturedTop(own, picture) : own]; },
    get fits() { return game && !all && !prize && !picture ? id : undefined; },
    acts, get rows() { return rows; },
    // The same bar as every page has: how far someone is, in hours, of how long it takes most people. Coast starts no games, so it has no button.
    along: () => { if (!game) return undefined; const most = Math.max(game.takes ?? 0, game.minutes) / 60; return wholeLine({ id, name: game.name, one: 'hour', at: game.finished ? most : game.minutes / 60, length: most }); },
  };
};
