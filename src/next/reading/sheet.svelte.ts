// What the page of a book or a comic has. The top is about the one you came for, and another of its series comes up there when you press it.
// Its series stands in the order to read it, with where you are, and the bar at the foot goes along the same. No looks in here.
import { untrack } from 'svelte';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import type { AudiobookAnswer } from '#lib/audiobooks/model.js';
import type { ReadingCredit } from '#lib/reading/model.js';
import type { RunAnswer } from '#lib/reading/pages.js';
import { readingFacts, type ReadingDetailData } from '#lib/reading/presentation.js';
import { change } from '#lib/ui/client.js';
import { changed } from '../card/menu/changed.svelte';
import type { Along } from '../foot.svelte';
import { chaptersOf, hears } from '../listening/does';
import { hearing, heardTo } from '../listening/words';
import { Asked } from '../makers/asked.svelte';
import { told } from '../notes/told';
import { discussions } from '../together/title.svelte';
import type { Acts, Fill, Line, Spec } from '../page/sheet';
import { ratesOf } from '../page/rates';
import { under } from '../page/under';
import { stats } from '../stats/row.svelte';
import { ofReading } from '../stats/read';
import { picturesOf, stillOf } from '../pictures';
import { plays } from '../plays.svelte';
import { friendsOf } from '../title/friends';
import { picturedTop } from '../title/gallery';
import { gallery } from '../title/gallery.svelte';
import { wholeLine } from '../title/lines';
import { detailsWithTopics } from '../page/facts';
import { shownOf } from '../titles';
import { begun, cardFrom, issueName, placeIn, reachedIn, readingHero, runLine, type Reads, type Sort } from './words';

/** `of`: what Coast says of it. Until that is there this asks for nothing. */
export const reads = (of: () => ReadingDetailData | undefined): Fill => (hands) => {
  const detail = $derived(of()), id = $derived(detail?.item.id ?? ''), kind = $derived((detail?.item.kind ?? 'book') as Sort), { known } = hands;
  let chosen = $state<string>(), looked = $state<string>();
  const around = $derived.by(() => { const path = id && `reading/${id}/run`; return untrack(() => (path ? new Asked<RunAnswer>(path) : undefined)); });
  $effect(() => { const mine = around; void hands.revision; untrack(() => void (mine?.stage === 'ready' ? mine.load(true) : mine?.once())); return () => mine?.stop(); });
  // Who made a comic is known apart from the comic, and only what there is to know about it says so.
  const credits = $derived.by(() => { const path = id && kind === 'comic' ? `reading/${id}/credits` : ''; return untrack(() => (path ? new Asked<ReadingCredit[]>(path) : undefined)); });
  $effect(() => { const mine = credits; return () => mine?.stop(); });

  const run = $derived(around?.answer?.run), issues = $derived(run?.issues ?? []), more = $derived(around?.answer?.more ?? []);
  const own = $derived.by((): Reads | undefined => detail && { id, card: cardFrom(detail, issues.find((one) => one.id === id)?.card), number: detail.item.issueNumber ?? issues.find((one) => one.id === id)?.number, year: detail.item.publishedYear ?? undefined, story: detail.item.overview ?? undefined, pages: detail.item.pageCount ?? detail.progress?.totalPages ?? undefined, by: detail.item.authors, topics: detail.item.topics });
  const top = $derived(issues.find((one) => one.id === chosen) ?? own), card = $derived(top?.card), on = $derived(top?.id ?? '');
  // The same book to listen to. Another of the series brings its own.
  const sound = $derived.by(() => { const path = on && kind === 'book' ? `audiobooks/of/${on}` : ''; return untrack(() => (path ? new Asked<{ audiobook?: AudiobookAnswer }>(path) : undefined)); });
  $effect(() => { const mine = sound; void hands.revision; untrack(() => void mine?.load(mine.stage === 'ready')); return () => mine?.stop(); });
  const heard = $derived(sound?.answer?.audiobook), playing = $derived(heard && plays.ears?.heard(heard.id));
  // A wrong pair is wrong for everyone here, so only who runs Coast takes it apart. The audiobook then has its own page, to choose the right one.
  let busy = $state(false);
  async function apart({ id }: AudiobookAnswer) {
    busy = true;
    try { await change(`audiobooks/${id}/book`, { externalId: null }); await goto(`/audiobooks/${id}`); }
    catch (cause) { told.failed('That audiobook', cause); }
    finally { busy = false; }
  }

  const pictures = gallery(hands, () => (hands.can.all && id) || undefined, () => chosen, (which) => { chosen = chosen === which ? undefined : which; looked = undefined; hands.up(); }), picture = $derived(pictures.of(chosen));
  const hero = $derived.by(() => {
    if (!top || !own || !card) return undefined;
    const written = readingHero(kind, top.id === id ? own : { ...top, by: own.by }, run && { name: run.name, all: issues.length, read: issues.filter(({ card }) => card.watched).length }, hands.can.all);
    return heard ? { ...written, facts: [...(written.facts ?? []), hearing(heard)], note: [begun(card) || card.watched ? written.note : undefined, heardTo(heard)].filter(Boolean).join(' · ') || undefined } : written;
  });
  const may = $derived(hands.can.play && !!card?.available), label = $derived(card?.watched ? 'Read again' : card && begun(card) ? 'Read on' : 'Read'), open = () => { if (card && top) plays.read({ workId: card.workId ?? top.id }); };
  /** A phone has room for the words of one. That is the one someone is in the middle of. */
  const ears = $derived(!!heard && hands.can.play && (!!playing || (heard.at > 0 && !!card && !begun(card))));
  const begins = $derived(Math.max(0, issues.findIndex((one) => one.id === id) - 1)); // by hand: with the one before it, to see where you came from
  const choose = (which: string) => { chosen = which === id ? undefined : which; looked = which; hands.up(); };
  const talks = discussions(hands, () => card);
  // Where it is known what each of them did, a list of all of them says it twice.
  const facts = $derived.by((): Line[] => (!detail ? [] : [
    ...(credits?.answer?.length ? [...Map.groupBy(credits.answer, ({ role }) => role)].map(([role, all]) => ({ label: role.charAt(0).toUpperCase() + role.slice(1), line: all.map(({ name }) => name).join(', '), long: true })) : []),
    ...detailsWithTopics(readingFacts(detail.item).filter(({ label }) => label !== 'Series' && label !== 'Issue' && !(label === 'Authors' && credits?.answer?.length)), detail.item.topics ?? [], hands.can.all),
    ...(heard && page.data.user?.role === 'admin' ? [{ icon: 'headphones' as const, label: 'The audiobook is another book', line: 'Takes it off this page, for everyone here', disabled: busy, onclick: () => void apart(heard) }] : []),
  ]));
  // They are about the one that is up, like the rest of the page.
  const numbers = stats(hands, () => on || undefined, (all, crowd) => (card && top ? ofReading({ kind, card, pages: top.pages, id: on }, run, all, crowd) : []));
  const rows = $derived.by((): Spec[] => (!detail || !card ? [] : [
    { key: 'run', name: 'In order', as: 'cards', ask: () => around?.once(), at: begins, still: true, guide: true, here: chosen, onpick: choose, onlook: (which) => { looked = which; }, cards: run ? issues.map((one, i) => { const shown = shownOf(one.card); return { place: one.number && Number.isFinite(Number(one.number)) ? one.number : i + 1, title: { ...shown, id: one.id, name: issueName(kind, one, run.name), line: placeIn(issues, i), facts: { ...shown.facts, ...changed.of(one.id) } } }; }) : [] },
    ...(heard ? [{ key: 'chapters', name: 'To listen to', as: 'lines' as const, groups: chaptersOf(heard, hands.can.play) }] : []),
    numbers.row, ...talks.rows,
    { key: 'friends', as: 'friends', ask: () => { known.show([on]); }, friends: friendsOf(known.social[on], !card.watched), art: picturesOf(card, false)[0] },
    pictures.row,
    { key: 'about', as: 'about', art: stillOf(card), ask: () => credits?.load(), id: on, story: top?.story, rates: ratesOf(hands, shownOf(card), !!card.watched), details: facts },
    { key: 'more', name: kind === 'book' ? 'When this one is done' : 'More to read', as: 'cards', cards: more.map((one) => ({ title: shownOf(one) })) },
    under(hands, kind, id, more.length ? undefined : card),
  ]));
  const along = (): Along | undefined => {
    if (!detail || !card || !top) return undefined;
    // Until it is known what it belongs to, the bar says nothing, so it never says one thing and then another.
    if (around && !around.answer && around.stage === 'loading') return undefined;
    // A single book has the same bar: how far someone is in it.
    if (!run) { const { trackingProgress: far } = card, whole = far?.unit === 'percent' ? 100 : far?.total ?? own?.pages ?? 0; return whole ? wholeLine({ id, name: detail.item.title, one: far?.unit === 'percent' ? 'percent' : 'page', at: card.watched ? whole : far?.value ?? 0, length: whole, play: may ? label : undefined, onplay: may ? open : undefined }) : undefined; }
    // The page is about one of them, so the bar begins with that one, not with where someone is in all of them.
    const look = issues.findIndex((one) => one.id === (looked ?? id));
    return runLine({ id, name: run.name, kind, issues, look: look < 0 || look === Math.floor(reachedIn(issues)) ? undefined : look, onlook: (to) => { looked = issues[to]?.id; hands.show('run', to); } });
  };
  const acts = (): Acts => ({
    title: card && shownOf(card), stars: !!card?.watched && !picture, back: chosen ? { icon: 'close', label: `Back to ${detail?.item.title}`, onclick: () => { chosen = looked = undefined; } } : undefined,
    main: [...(may ? [{ icon: 'book' as const, label, bare: ears, onclick: open }] : []), ...(heard && hands.can.play ? [{ ...hears(heard, playing), bare: may && !ears }] : [])],
  });
  return { get name() { return detail?.item.title; }, get lives() { return detail?.item.kind; }, get top() { return hero && [picture ? picturedTop(hero, picture) : hero]; }, get fits() { return picture ? undefined : on || undefined; }, acts, along, get rows() { return rows; } };
};
