<!-- A title as Coast shows it anywhere: its card, with what is known about it, in the corners someone picked. What can be done with it comes with its menu. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Card } from 'coastal';
  import { iconOf, picturesOf } from '../pictures';
  import { plays } from '../plays.svelte';
  import type { Shown } from '../titles';
  import { facesOf, heroOf } from '../titles';
  import type { Snippet } from 'svelte';
  import { badgesOf, type BadgeId, type Kind } from './badges';
  import type { Known } from './known.svelte';
  import { canOf } from './menu/can';
  import { changed } from './menu/changed.svelte';
  import CatalogueMenu from './menu/CatalogueMenu.svelte';
  import TitleMenu from './menu/TitleMenu.svelte';
  import { picks, targetOf } from './picks.svelte';
  import { places } from './places.svelte';
  let { title, wide: lies = false, large = false, caption = false, guide = false, known, here = false, place, onopen, onpoint }: {
    title: Shown;
    /** Its wide picture, whatever it is. */
    wide?: boolean;
    /** One of a few worth stopping at: a large card, with its logo and what is always true of it. */
    large?: boolean;
    caption?: boolean;
    /** Among all the parts of one thing, where what you have seen is worth knowing whichever badges you picked. */
    guide?: boolean;
    /** Which friends were there, and how well it fits. */
    known?: Known;
    /** It is what stands at the top of the page. */
    here?: boolean;
    /** In a line of a row that has several, or in the side: a small card with its name beside it. */
    place?: 'side';
    /** A press does this where it should not go to the title's own page, like an episode on the page of its series. */
    onopen?: () => void;
    /** The pointer or the keyboard comes to it, or leaves. */
    onpoint?: (is: boolean) => void;
  } = $props();
  const kind = $derived(title.kind);
  /** The kind whose look and badges it has. */
  const as = $derived<Kind | undefined>(kind === 'film' || kind === 'series' || kind === 'episode' || kind === 'album' ? kind : kind === 'season' ? 'series' : kind === 'collection' ? 'film' : kind === 'track' || kind === 'artist' ? 'album' : undefined);
  // A row of wide pictures stays one, whatever shape you picked for the rest.
  const shape = $derived(lies || large ? 'wide' : as ? places.shape(as) : 'poster'), wide = $derived(shape !== 'poster');
  // What its menu changed since comes over what the row said.
  const now = $derived({ ...title.facts, ...changed.of(title.id), friends: facesOf(known?.social[title.id]), match: known?.matches[title.id] });
  /** What a large one has room for. */
  const told = $derived(large && title.item ? heroOf(title.item) : undefined);
  const line = $derived(!large ? title.line : kind === 'collection' ? ['Collection', title.line].filter(Boolean).join(', ') : told?.facts?.join(', ') || title.line);
  /** Said on a large one, where a press goes. */
  const leads = $derived(!large ? undefined : kind === 'collection' ? { icon: 'collection' as const, label: 'See all' } : { icon: 'info' as const, label: 'Learn more' });
  const can = $derived(canOf(page.data));
  // While several are picked a press picks this one, and nothing else comes up on it.
  const target = $derived(targetOf(title)), picking = $derived(picks.on), picked = $derived(picking && !!target && picks.has(target.id));
  const onpick = $derived(target && (() => picks.start(target)));
  const go = (event: MouseEvent) => { if (picking) { event.preventDefault(); if (target) picks.flip(target); } else if (onopen) { event.preventDefault(); onopen(); } else if (!event.metaKey && !event.ctrlKey) { event.preventDefault(); void goto(title.href); } };
  const corners = $derived.by(() => {
    const set = places.now[as ?? 'film'], placed = Object.values(set).some((ids) => ids?.includes('watched'));
    return guide && !placed ? { ...set, 'top-left': [...(set['top-left'] ?? []), 'watched'] } : set;
  });
</script>

{#snippet card(menu: Snippet | undefined, behind: Partial<Record<BadgeId, Snippet>>, request: (() => void) | undefined)}
    <!-- The one thing to do right here: play it, or ask for it when it is not there. Someone who only looks has neither. -->
    {@const reads = title.kind === 'book' || title.kind === 'comic'}
    {@const action = !menu || title.kind === 'game' || title.kind === 'volume' ? undefined
      : title.thing ? (title.thing.available ? { icon: reads ? 'book' as const : 'play' as const, label: `${reads ? 'Read' : 'Play'} ${title.name}`, onclick: () => void (reads ? plays.read(title.thing!) : plays.music(title.thing!)) } : undefined)
      : !title.away && can.play && title.item && title.kind !== 'collection' && title.kind !== 'series' && title.kind !== 'season' ? { icon: 'play' as const, label: `Play ${title.name}`, onclick: () => void plays.media(title.id) }
      : title.away && request ? { icon: 'download' as const, label: `Request ${title.name}`, onclick: request } : undefined}
    <Card name={title.name} size={large ? 'large' : 'card'} logo={told?.logo} art={large && title.item ? picturesOf(title.item, true, 'large') : wide ? title.wides : title.talls} icon={iconOf(title.kind)} {shape} caption={as && !lies ? places.caption(as, caption) : caption} {line} {leads}
      badges={[...badgesOf(now).map((badge) => ({ ...badge, menu: picking ? undefined : behind[badge.id] })), ...(here && !picking ? [{ id: 'here', icon: 'eye' as const, bare: true, label: 'Shown at the top' }] : [])]}
      corners={here && !picking ? { ...corners, 'top-right': ['here'] } : corners} action={picking ? undefined : action} menu={picking ? undefined : menu} picked={picking ? picked : undefined} href={title.href} {place} {onpoint} onclick={go} />
  {/snippet}
{#if title.thing}<CatalogueMenu thing={title.thing} {onpick} children={card} />{:else}<TitleMenu {title} {now} {can} {onpick} children={card} />{/if}
