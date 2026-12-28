<!-- One list someone made: what it is on top, and then all of it, on the grid of the library or in chapters. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Hero, Page, Waiting, type Featured } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { growing } from '../card/growing.svelte';
  import type { Known } from '../card/known.svelte';
  import { canOf } from '../card/menu/can';
  import Grid, { type Part } from '../library/Grid.svelte';
  import { kinds, lengths, orders, placed, seens } from '../library/sentence';
  import { listOf } from '../library/shelf.svelte';
  import { isWide, picturesOf } from '../pictures';
  import { plays } from '../plays.svelte';
  import Chapters from './Chapters.svelte';
  import { making } from './making.svelte';
  import { factsOf } from './words';
  let { id, known, onname }: { id: string; known?: Known; onname?: (name: string) => void } = $props();
  const shelf = untrack(() => listOf(id, page.data.user?.id ?? '')), { cards } = shelf, can = $derived(canOf(page.data)), revision = $derived(contentRevisionKey(page.data, ['tracking']));
  $effect(() => { void revision; untrack(() => void shelf.load()); });
  const list = $derived(shelf.all?.list), order = $derived([...(shelf.all?.titles ?? [])].sort((a, b) => a.place! - b.place!)), none = $derived(!!list && !order.length);
  $effect(() => { if (list) onname?.(list.name); });

  /** by hand: as many as it takes to find one with a wide picture */
  const fronts = $derived(order.slice(0, 12).map(({ id }) => id));
  $effect(() => { if (fronts.length) cards.want(fronts); });
  const front = $derived.by(() => { const all = cards.of(fronts); return all.find(isWide) ?? (cards.has(fronts) ? all[0] : undefined); });
  const top = $derived<Featured | undefined>(list && (front || cards.has(fronts)) ? { id: list.id, name: list.name, art: front && picturesOf(front, true, 'whole'), story: list.description, facts: factsOf(list.many, list.seen) } : undefined);

  const able = $derived(order.filter(({ here }) => here)), next = $derived(able.find(({ seen }) => seen !== 2) ?? able[0]);
  const play = () => { if (list?.playlist) void plays.sequence({ kind: 'playlist', id }); else if (next) void plays.media(next.work!); };
  const any = () => { const one = able[Math.floor(Math.random() * able.length)]; if (one) void plays.media(one.work!); };
  const there = $derived(kinds.filter(({ value }) => order.some(({ kind }) => kind === value)));
  const sentence = $derived<Part[]>([
    ...(there.length > 1 ? [{ key: 'part' as const, choices: [{ value: '', label: 'Everything' }, ...there] }, 'in it with'] : []), { key: 'genre', choices: [{ value: '', label: there.length > 1 ? 'any genre' : 'Everything' }, ...(shelf.all?.genres ?? []).map((genre) => ({ value: genre, label: genre }))] },
    ...(there.length > 1 ? [] : ['in it']), { key: 'seen', choices: seens }, { key: 'long', choices: lengths('movie') }, { key: 'order', choices: [placed, ...orders] }]);
</script>

{#snippet edit()}<Button bare material="none" icon="sliders" label="Change this list" onclick={() => void making.edit(id)} />{/snippet}
{#snippet actions()}
  {#if can.play && next}<Button material="clear" icon="play" label="Play" onclick={play} /><Button bare material="none" icon="shuffle" label="Play any of these" onclick={any} />{/if}
  {@render edit()}
{/snippet}
{#snippet hero()}
  {#if shelf.failed && !list}<Hero full titles={[shelf.gone ? { id: 'list-gone', name: 'This list isn’t here', story: 'It was deleted, or it is somebody else’s.', sky: 'night' } : { id: 'list-away', name: 'This didn’t load', story: 'Coast did not answer.', sky: 'fog' }]}>{#snippet actions()}{#if shelf.gone}<Button material="clear" icon="list" label="Your lists" href="/lists?view=all" />{:else}<Button material="clear" icon="retry" label="Try again" onclick={() => void shelf.load()} />{/if}{/snippet}</Hero>
  {:else if none}<Hero full titles={[{ id, name: list!.name, story: 'Nothing in it yet.', sky: 'clear' }]}>{#snippet actions()}<Button material="clear" icon="plus" label="Put something in" onclick={() => void making.edit(id)} />{/snippet}</Hero>
  {:else if top}<Hero titles={[top]} covered={growing.busy} {actions} />
  {:else}<Hero titles={[{ id, name: list?.name ?? 'Your list', loading: true }]}>{#snippet actions()}<Waiting as="buttons" />{/snippet}</Hero>{/if}
{/snippet}

<Page {hero}>
  {#if list && !none}{#if list.layout === 'chapters'}<Chapters {shelf} {known} />{:else}<Grid {shelf} name={list.name} {sentence} all="Show all of it" {known} />{/if}{/if}
</Page>
