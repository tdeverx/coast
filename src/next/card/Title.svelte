<!-- A title as Coast shows it anywhere: its card, with what is known about it, in the corners someone picked. What can be done with it comes with its menu. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Card } from 'coastal';
  import { plays } from '../plays.svelte';
  import type { Shown } from '../titles';
  import { facesOf } from '../titles';
  import type { Snippet } from 'svelte';
  import { badgesOf, type BadgeId, type Kind } from './badges';
  import type { Known } from './known.svelte';
  import { canOf } from './menu/can';
  import { changed } from './menu/changed.svelte';
  import CatalogueMenu from './menu/CatalogueMenu.svelte';
  import TitleMenu from './menu/TitleMenu.svelte';
  import { places } from './places.svelte';
  let { title, wide: lies = false, caption = false, guide = false, known }: {
    title: Shown;
    /** Its wide picture, whatever it is. */
    wide?: boolean;
    caption?: boolean;
    /** Among all the parts of one thing, where what you have seen is worth knowing whichever badges you picked. */
    guide?: boolean;
    /** Which friends were there, and how well it fits. */
    known?: Known;
  } = $props();
  const kind = $derived(title.kind);
  /** The kind whose look and badges it has. */
  const as = $derived<Kind | undefined>(kind === 'film' || kind === 'series' || kind === 'episode' || kind === 'album' ? kind : kind === 'season' ? 'series' : kind === 'collection' ? 'film' : kind === 'track' || kind === 'artist' ? 'album' : undefined);
  // A row of wide pictures stays one, whatever shape you picked for the rest.
  const shape = $derived(lies ? 'wide' : as ? places.shape(as) : 'poster'), wide = $derived(shape !== 'poster');
  // What its menu changed since comes over what the row said.
  const now = $derived({ ...title.facts, ...changed.of(title.id), friends: facesOf(known?.social[title.id]), match: known?.matches[title.id] });
  const can = $derived(canOf(page.data));
  const go = (event: MouseEvent) => { if (!event.metaKey && !event.ctrlKey) { event.preventDefault(); void goto(title.href); } };
  const corners = $derived.by(() => {
    const set = places.now[as ?? 'film'], placed = Object.values(set).some((ids) => ids?.includes('watched'));
    return guide && !placed ? { ...set, 'top-left': [...(set['top-left'] ?? []), 'watched'] } : set;
  });
</script>

{#snippet card(menu: Snippet | undefined, behind: Partial<Record<BadgeId, Snippet>>, request: (() => void) | undefined)}
    <!-- The one thing to do right here: play it, or ask for it when it is not there. Someone who only looks has neither. -->
    {@const action = !menu ? undefined : !title.away && can.play && title.item && title.kind !== 'collection' && title.kind !== 'series' && title.kind !== 'season' ? { icon: 'play' as const, label: `Play ${title.name}`, onclick: () => void plays.media(title.id) }
      : title.away && request ? { icon: 'download' as const, label: `Request ${title.name}`, onclick: request } : undefined}
    <Card name={title.name} art={(wide ? title.wide : title.tall) || undefined} {shape} caption={as && !lies ? places.caption(as, caption) : caption} line={title.line}
      badges={badgesOf(now).map((badge) => ({ ...badge, menu: behind[badge.id] }))} {corners} {action} {menu} href={title.href} onclick={go} />
  {/snippet}
{#if title.thing}<CatalogueMenu thing={title.thing} children={card} />{:else}<TitleMenu {title} {now} {can} children={card} />{/if}
