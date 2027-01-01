<!-- A title as Coast shows it anywhere: its card, with what is known about it, in the corners someone picked. What can be done with it comes with its menu. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, Card, factSays, type CardBadge } from 'coastal';
  import { iconOf, isWide, picturesOf, showPictures } from '../pictures';
  import TasteButton from '../taste/TasteButton.svelte';
  import { plays } from '../plays.svelte';
  import type { Shown } from '../titles';
  import { facesOf, heroOf } from '../titles';
  import { untrack, type ComponentProps, type Snippet } from 'svelte';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { intoParty } from '../hub/going.svelte';
  import { MATCH, badges, badgesOf, type BadgeId, type Facts, type Kind } from './badges';
  import { looksUp, minute, parties, playing, told } from './facts.svelte';
  import { filmed, growing, Showing } from './growing.svelte';
  import type { Known } from './known.svelte';
  import { making } from '../lists/making.svelte';
  import { canOf } from './menu/can';
  import { changed } from './menu/changed.svelte';
  import CatalogueMenu from './menu/CatalogueMenu.svelte';
  import type { Screen } from './menu/screen.svelte';
  import TitleMenu from './menu/TitleMenu.svelte';
  import { picks, targetOf } from './picks.svelte';
  import { places } from './places.svelte';
  let { title, wide: lies = false, whole = false, large = false, small = false, aside = false, caption, guide = false, known, here = false, still = false, why = false, slim, shows, place, picture, more, onopen, onenter, onpoint }: {
    title: Shown;
    /** A card about someone: their face, their words and the one thing to do with them. */
    more?: Pick<ComponentProps<typeof Card>, 'badges' | 'corners' | 'nest' | 'action' | 'by'>;
    /** Its wide picture, whatever it is. */
    wide?: boolean;
    /** An episode stands as its show does: in the shape you picked for shows, with the show's own poster. */
    whole?: boolean;
    /** One of a few worth stopping at: a large card, with its logo and what is always true of it. */
    large?: boolean;
    /** Where very many stand together: only its picture and its menu. */
    small?: boolean;
    /** It steps back behind the ones beside it. */
    aside?: boolean;
    /** Its name and a line under it, or `inside` it. Everything has them under it but a wide one, a large or a small one, and one with its name beside it. */
    caption?: boolean | 'inside';
    /** Among all the parts of one thing, where what you have seen is worth knowing whichever badges you picked. */
    guide?: boolean;
    /** Which friends were there, and how well it fits. */
    known?: Known;
    /** It is what stands at the top of the page. */
    here?: boolean;
    /** In a line of a row that has several, or in the side: a small card with its name beside it. */
    place?: 'side';
    /** Coast picked it for them, so under it stands why, once it fits them well enough to say so. */
    why?: boolean;
    /** Whether it is closed, in a row of `Strip`s. The tick is a button there, and closed it is all there is on it. */
    slim?: boolean;
    /** Drawn in place of its picture, for a row that shows its cards in another way. */
    picture?: Snippet;
    /** Nothing happens when someone stays on it, where a row has no room for a card that grows. */
    still?: boolean;
    /** It is out of its row, with its trailer. `there`: large enough for what is on it. */
    shows?: { showing: Showing; there: boolean; open: boolean; onpoint: (is: boolean) => void };
    /** A press does this where it should not go to the title's own page, like an episode that first opens up in its row. */
    onopen?: () => void;
    /** Brings its page up in another way than going there. In a tab of its own it is still that page. */
    onenter?: () => void;
    /** The pointer or the keyboard comes to it, or leaves. */
    onpoint?: (is: boolean) => void;
  } = $props();
  const kind = $derived(title.kind);
  /** The kind whose look and badges it has. */
  const as = $derived<Kind | undefined>(kind === 'film' || kind === 'series' || kind === 'episode' || kind === 'album' || kind === 'book' || kind === 'game' ? kind : kind === 'comic' || kind === 'volume' ? 'book' : kind === 'season' ? 'series' : kind === 'collection' ? 'film' : kind === 'track' || kind === 'artist' ? 'album' : undefined);
  // A row of wide pictures stays one, whatever shape you picked for the rest.
  const shape = $derived(lies || large ? 'wide' : as ? places.shape(whole && as === 'episode' ? 'series' : as) : 'poster'), wide = $derived(shape !== 'poster');
  const under = $derived(caption ?? !(lies || large || small || place)), can = $derived(canOf(page.data));
  // What only some badges need is looked up while one of them has a place on this kind of card.
  const work = $derived(title.thing?.workId ?? title.id), mine = $derived(can.use && !more?.badges ? new Set(Object.values(places.now[as ?? 'film']).flatMap((ids) => (ids ?? []) as BadgeId[])) : new Set<BadgeId>());
  const asks = $derived([...mine].some(looksUp)), revision = $derived(contentRevisionKey(page.data, ['tracking', 'social', 'planning']));
  $effect(() => (asks ? told.show(work, revision) : undefined));
  $effect(() => { if (mine.has('playing')) playing.look(); });
  $effect(() => (mine.has('join') ? parties.show() : undefined));
  const party = $derived(mine.has('join') ? parties.of(work) : undefined);
  // Each on its own: the answers for a whole page come in one, and a card nothing changed for is not made anew.
  const met = $derived(known?.social[title.id]), faces = $derived(facesOf(met)), score = $derived(known?.matches[title.id]), reason = $derived(why && score !== undefined && score >= MATCH.some ? known?.whys[title.id] : undefined);
  // What its menu changed since comes over what the row said.
  const now = $derived<Facts>({ ...title.facts, ...changed.of(title.id), friends: faces, friendly: met?.total, match: score, playing: mine.has('playing') && playing.on(work), party: party?.host, told: asks ? told.of(work) : undefined });
  /** What a large one has room for. */
  const hero = $derived(large && title.item ? heroOf(title.item) : undefined);
  const line = $derived(!large ? reason ?? title.line : kind === 'collection' ? ['Collection', title.line].filter(Boolean).join(', ') : kind === 'episode' || kind === 'season' ? title.line : hero?.facts?.map(factSays).join(', ') || title.line);
  /** Said on a large one, where a press goes. */
  const leads = $derived(!large ? undefined : kind === 'collection' ? { icon: 'collection' as const, label: 'See all' } : { icon: 'info' as const, label: 'Learn more' });
  // While several are picked, or put into a list, a press picks this one, and nothing else comes up on it.
  const target = $derived(targetOf(title)), putting = $derived(making.on), picking = $derived(picks.on || putting), picked = $derived(picking && !!target && (putting ? making : picks).has(target.id));
  const flip = () => { if (!target) return; if (putting) making.flip(target.id, title); else picks.flip(target); };
  const onpick = $derived(target && can.all ? () => picks.start(target) : undefined);
  // Someone stays on it. One in a row comes out of it, large, and one that is large already shows its trailer where it stands.
  const me = {}, own = untrack(() => (large && !shows ? new Showing() : undefined)), showing = $derived(shows?.showing ?? own);
  const film = $derived(filmed(title, can.play && can.trailers)), grows = $derived(!still && !small && !shows && !guide && !here && !onopen && !picking && !!title.item && (large ? !!film : kind !== 'collection' && isWide(title.item)));
  let rests = $state(false);
  // Someone who asked for less movement gets none that they did not start.
  const rest = (picture: HTMLElement, on?: HTMLElement) => {
    if (growing.covered || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (own) { own.look(film); rests = true; growing.inPlace = me; } else growing.grow(me, { get title() { return title; }, get known() { return known; } }, picture, on);
  };
  const point = (is: boolean) => { shows?.onpoint(is); onpoint?.(is); if (!is) growing.left(me); if (!is && rests) { rests = false; own?.stops(); if (growing.inPlace === me) growing.inPlace = undefined; } };
  $effect(() => () => { growing.gone(me); if (untrack(() => growing.inPlace) === me) growing.inPlace = undefined; });
  /** Its trailer is on it, so what to do with it stands at its foot and not in the middle. */
  const plain = $derived(!!shows || (rests && !!own?.film));
  const go = (event: MouseEvent) => { if (picking) { event.preventDefault(); flip(); } else if (onopen) { event.preventDefault(); onopen(); } else if (!event.metaKey && !event.ctrlKey) { event.preventDefault(); if (onenter) onenter(); else void goto(title.href); } };
  const corners = $derived.by(() => {
    if (slim) return { 'top-left': ['watched'] };
    const set = places.now[as ?? 'film'], placed = Object.values(set).some((ids) => ids?.includes('watched'));
    return guide && !placed ? { ...set, 'top-left': [...(set['top-left'] ?? []), 'watched'] } : set;
  });
  /** Whether you have seen it, as something to press. What still has to come cannot have been seen. */
  const tick = (it: Screen): CardBadge => ({ id: 'watched', icon: now.watched ? 'checkCircle' : 'check', on: !!now.watched, bare: true, large: true, asks: !now.watched, tone: now.watched && places.coloured('watched') ? badges.find(({ id }) => id === 'watched')?.tone : undefined, label: now.watched ? 'Watched' : 'Mark as watched', onclick: () => { if (!it.working) void (now.watched ? it.unwatched() : it.watched('now')); } });
  const ticks = $derived(slim !== undefined && can.all && !picking && !now.comes);
</script>

<svelte:window onpointermove={own && rests ? own.stir : undefined} />
{#snippet card(menu: Snippet | undefined, behind: Partial<Record<BadgeId, Snippet>>, request: (() => void) | undefined, it?: Screen)}
    <!-- The one thing to do right here: play it, or ask for it when it is not there. Someone who only looks has neither. -->
    {@const reads = title.kind === 'book' || title.kind === 'comic'}
    {@const action = !menu || title.kind === 'game' || title.kind === 'volume' ? undefined
      : title.thing ? (title.thing.available ? { icon: reads ? 'book' as const : 'play' as const, label: `${reads ? 'Read' : 'Play'} ${title.name}`, onclick: () => void (reads ? plays.read(title.thing!) : plays.music(title.thing!)) } : undefined)
      : !title.away && can.play && title.item && title.kind !== 'collection' && title.kind !== 'series' && title.kind !== 'season' ? { icon: 'play' as const, label: `Play ${title.name}`, onclick: () => void plays.media(title.id) }
      : title.away && request ? { icon: 'download' as const, label: `Request ${title.name}`, onclick: request } : undefined}
    {#snippet does()}
      {#if action}<Button bare material="none" icon={action.icon} label={action.label} onclick={action.onclick} />{/if}
      {#if it && can.keep}
        <Button bare material="none" icon="bookmark" label="Keep for later" pressed={it.active.watchlist} whenOn={{ label: 'Kept for later' }} disabled={it.working} onclick={() => it.keep('watchlist')} />
      {/if}
      {#if title.item && menu && can.suggest}<TasteButton what={title} />{/if}
    {/snippet}
    {#snippet aloud()}<Button bare material="none" icon="muted" label="Sound" pressed={growing.sound} whenOn={{ icon: 'volume', label: 'Mute' }} onclick={() => (growing.wants = !growing.sound)} />{/snippet}
    <Card name={title.name} size={large ? 'large' : small ? 'small' : 'card'} {aside} logo={hero?.logo} art={large && title.item ? picturesOf(title.item, true, 'large') : wide ? title.thumbs : whole && title.item ? showPictures(title.item) : title.talls} icon={iconOf(title.kind)} {shape} {picture} {slim} caption={as && !lies ? places.caption(as, !!under) : under} {line} {leads}
      badges={small && !picking ? [] : [...badgesOf(now, mine.has('ends') ? minute() : undefined, places.coloured).filter(({ id }) => id !== 'watched' || !ticks || !it).map((badge) => ({ ...badge, large: badge.id === 'watched', menu: picking ? undefined : behind[badge.id], onclick: badge.id === 'join' && party && !picking ? () => void intoParty(party.id) : undefined })), ...(ticks && it ? [tick(it)] : []), ...(here && !picking ? [{ id: 'here', icon: 'eye' as const, bare: true, label: 'Shown at the top' }] : [])]}
      corners={here && !picking ? { ...corners, 'top-right': ['here'] } : corners} action={picking ? undefined : action} menu={picking ? undefined : menu} picked={picking ? picked : undefined} href={title.href} {place} onclick={go}
      out={growing.is(me)} onrest={grows ? rest : undefined} onpoint={point} does={plain && !picking ? does : undefined} aloud={plain && showing?.film ? aloud : undefined} hushed={shows ? !shows.there || !!showing?.clear : own ? own.clear : undefined}
      trailer={showing?.film && plain ? { ...showing.film, play: (shows ? shows.there && shows.open : rests) && !growing.covered && !showing.over, sound: growing.sound, onplay: showing.starts, onend: showing.ends, onfail: showing.fails } : undefined} {...(picking ? undefined : more)} {...(!picking && more?.badges && { badges: more.badges.map((badge) => ({ menu: behind[badge.id as BadgeId], ...badge })) })} />
  {/snippet}
{#if title.thing}<CatalogueMenu thing={title.thing} match={score} {onpick} children={card} />{:else}<TitleMenu {title} {now} {can} {onpick} children={card} />{/if}
