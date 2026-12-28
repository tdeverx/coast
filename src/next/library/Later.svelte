<!-- Later: one for tonight on top, then what was kept by how long it takes, what is on its way, what is not out yet and what is not here. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, Empty, Hero, Page, Rank, Section, Waiting, type Featured, screen as device } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { api } from '#lib/ui/client.js';
  import type { LaterAnswer } from '#lib/screen-pages.js';
  import { long } from '../card/badges';
  import { growing } from '../card/growing.svelte';
  import type { Known } from '../card/known.svelte';
  import { canOf } from '../card/menu/can';
  import Title from '../card/Title.svelte';
  import { some } from '../for-you/cards';
  import Own from '../for-you/Own.svelte';
  import { told } from '../notes/told';
  import { plays } from '../plays.svelte';
  import Marks from '../title/Marks.svelte';
  import { heroOf, shownOf } from '../titles';
  import { Befores } from './befores.svelte';
  import { Cards } from './cards.svelte';
  import { laterOf, type Kept } from './later';
  import Nothing from './Nothing.svelte';
  import { requestAll } from './request-all';
  let { known, screen = true, children, bare = false }: {
    known?: Known;
    /** There are movies or shows at all. */
    screen?: boolean;
    /** What was kept of the other types. */
    children?: Snippet;
    /** Those have nothing either. */
    bare?: boolean;
  } = $props();
  const revision = $derived(contentRevisionKey(page.data, ['tracking'])), can = $derived(canOf(page.data));
  const cards = new Cards(), befores = new Befores();
  let all = $state.raw<LaterAnswer>(), failed = $state(false), order = $state.raw<string[]>([]);
  const parts = $derived(laterOf(all?.titles ?? [])), kinds = $derived(new Map(all?.titles.map(({ id, kind }) => [id, kind])));
  const load = async (signal?: AbortSignal) => {
    failed = false;
    try {
      const answer = await api<LaterAnswer>('lists/later', undefined, 'GET', { signal });
      all = answer;
      // The same order for the whole visit. What was kept meanwhile comes last.
      const here = answer.titles.filter((one) => one.here).map(({ id }) => id), had = order.filter((id) => here.includes(id));
      order = [...had, ...some(here.filter((id) => !had.includes(id)), here.length)];
      cards.want(order.slice(0, AHEAD));
    } catch { if (!signal?.aborted) failed = true; }
  };
  $effect(() => { revision; if (!screen) return; const gone = new AbortController(); untrack(() => void load(gone.signal)); return () => gone.abort(); });
  $effect(() => { revision; if (screen) return untrack(() => befores.load()); });
  $effect(() => () => cards.stop());

  /** by hand: how many are ready to be the one for tonight, and how many of a row are there before someone goes on */
  const AHEAD = 6, FIRST = 20;
  let at = $state(0);
  const pick = $derived(cards.of(order.length ? [order[at % order.length]!] : [])[0]);
  const another = () => { at += 1; cards.want(Array.from({ length: Math.min(AHEAD, order.length) }, (_, i) => order[(at + i) % order.length]!)); };

  let many = $state<Record<string, number>>({});
  const rows = $derived([
    { id: 'movies', name: 'A movie, by how long you have', all: parts.movies }, { id: 'shows', name: 'One episode, by how long you have', all: parts.shows },
    { id: 'coming', name: 'On its way', all: parts.coming }, { id: 'soon', name: 'Not out yet', all: parts.soon }, { id: 'away', name: 'Not in your library', all: parts.away },
  ].filter(({ all }) => all.length));
  const shown = (id: string, all: Kept[]) => all.slice(0, many[id] ?? FIRST), ids = (all: Kept[]) => all.map(({ id }) => id);
  $effect(() => { const need = rows.flatMap(({ id, all }) => ids(shown(id, all))); untrack(() => cards.want(need)); });
  $effect(() => known?.show(rows.flatMap(({ id, all }) => ids(shown(id, all)))));
  const none = $derived((!screen || (!!all && !all.titles.length && befores.known && !befores.lines.length)) && bare);

  let asking = $state(false), done = $state.raw<string[]>([]);
  const missing = $derived(parts.away.filter(({ id }) => !done.includes(id)));
  const ask = async () => {
    asking = true;
    const { asked, full } = await requestAll(missing.map(({ id }) => ({ id, series: kinds.get(id) === 'show' })), (id) => { done = [...done, id]; });
    asking = false;
    told.say(asked ? { icon: 'check', title: `Requested ${asked} ${asked === 1 ? 'title' : 'titles'}`, line: full ? 'No requests left for now' : 'They come here once they are in' } : { icon: 'close', title: 'Nothing could be requested', line: full ? 'No requests left for now' : 'Try one from its own menu' });
  };
</script>

{#snippet actions(it: Featured)}
  {#if can.play}<Button material="clear" icon="play" label="Play" onclick={() => void plays.media(it.id)} />{/if}
  {#if order.length > 1}<Button bare={device.narrow} material="clear" icon="shuffle" label="Another one" onclick={another} />{/if}
  <!-- A small screen has no room for this one too. There the picture itself opens it. -->
  {#if !device.narrow}<Button bare material="none" icon="info" label="Learn more" onclick={() => void goto(`/media/${it.id}`)} />{/if}
  {#if pick}<Marks item={pick} />{/if}
{/snippet}
{#snippet hero()}
  {#if none}<Nothing id="later" name="Nothing kept yet" story="Keep something for later and it waits here." />
  {:else if pick}<Hero titles={[heroOf(pick)]} covered={growing.busy} onopen={({ id }) => void goto(`/media/${id}`)} {actions} />
  {:else}<Hero titles={[{ id: 'later', name: 'One for tonight', loading: true }]}>{#snippet actions()}<Waiting as="buttons" />{/snippet}</Hero>{/if}
{/snippet}
{#snippet every()}<Button icon="download" label={`Request all ${missing.length}`} busy={asking} pressed={!missing.length} whenOn={{ icon: 'check', label: 'Requested' }} onclick={() => void ask()} />{/snippet}
{#snippet waiting()}<Waiting caption />{/snippet}
{#snippet away()}<Empty sky="fog" title="This didn’t load" line="Coast did not answer."><Button material="clear" icon="retry" label="Try again" onclick={() => void load()} /></Empty>{/snippet}
{#snippet row({ id, name, all }: { id: string; name: string; all: Kept[] })}
  {@const near = shown(id, all)}
  <Section title={name} steps end={id === 'away' && can.request ? every : undefined} instead={cards.of(ids(near.slice(0, 1))).length || cards.has(ids(near)) ? undefined : cards.failed ? away : waiting} onend={near.length < all.length && cards.has(ids(near)) ? () => (many[id] = near.length + FIRST) : undefined}>
    {#each near as kept (kept.id)}{@const item = cards.of([kept.id])[0]}{#if item}
      {#snippet card()}{@const title = shownOf(item)}<Title caption title={{ ...title, line: kept.line ?? (item.runtimeMinutes && (id === 'movies' || id === 'shows') ? long(item.runtimeMinutes) : title.line) }} {known} />{/snippet}
      {#if kept.mark}<Rank {...kept.mark} art={shownOf(item).wide}>{@render card()}</Rank>{:else}{@render card()}{/if}
    {/if}{/each}
  </Section>
{/snippet}

<Page hero={none || order.length || (screen && !all && !failed) ? hero : undefined}>
  {#if !none}
    {#if screen && !all}<Section title="Kept for later" instead={failed ? away : waiting}>{#snippet children()}{/snippet}</Section>{/if}
    {#each rows.filter(({ id }) => id === 'movies' || id === 'shows') as one (one.id)}{@render row(one)}{/each}
    {#each befores.lines as line (line.key)}<Own {line} {known} onretry={() => void line.load()} />{/each}
    {#each rows.filter(({ id }) => id !== 'movies' && id !== 'shows') as one (one.id)}{@render row(one)}{/each}
    {@render children?.()}
  {/if}
</Page>
