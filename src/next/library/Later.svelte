<!-- Later: one for tonight on top, then what was kept by how long it takes, what is on its way, what is not out yet and what is not here. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, Hero, Page, Rank, Section, Waiting, type Featured, screen as device } from 'coastal';
  import Trouble from '../Trouble.svelte';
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
  import { isOf, kinds as both, type Of } from '../narrow';
  import { keptOn, narrows } from '../narrows.svelte';
  import { told } from '../notes/told';
  import { plays } from '../plays.svelte';
  import Top from '../page/Top.svelte';
  import { heroOf, shownOf } from '../titles';
  import { changed } from '../card/menu/changed.svelte';
  import { whileEmpty } from '../empty.svelte';
  import { Befores } from './befores.svelte';
  import { Cards } from './cards.svelte';
  import { laterOf, type Kept } from './later';
  import NoneLike from './NoneLike.svelte';
  import Nothing from './Nothing.svelte';
  import { requestAll } from './request-all';
  import { many } from '../when';
  let { known, screen = true, children, bare = false }: {
    known?: Known;
    /** There are movies or shows at all. */
    screen?: boolean;
    /** What was kept of the other types. */
    children?: Snippet;
    /** Those have nothing either. */
    bare?: boolean;
  } = $props();
  const set = untrack(() => keptOn<{ kind: Of; order: 'long' | 'title' }>('later', page.data.user?.id ?? '', { kind: '', order: 'long' })), of = $derived(set.said.kind), named = $derived(set.said.order === 'title');
  narrows(() => (screen ? { settings: [
    { key: 'kind', label: 'Kind', icon: 'film', value: of, choices: both, set: set.set('kind') },
    { key: 'order', label: 'Order', icon: 'sliders', value: set.said.order, choices: [{ value: 'long', label: 'By length' }, { value: 'title', label: 'A to Z' }], set: set.set('order'), order: true },
  ], clear: set.clear } : undefined));
  const revision = $derived(contentRevisionKey(page.data, ['tracking'])), can = $derived(canOf(page.data));
  const cards = new Cards(), befores = new Befores();
  let all = $state.raw<LaterAnswer>(), failed = $state(false), order = $state.raw<string[]>([]);
  const parts = $derived(laterOf((all?.titles ?? []).filter(({ kind }) => isOf(kind, of)), undefined, named)), kinds = $derived(new Map(all?.titles.map(({ id, kind }) => [id, kind])));
  const load = async (signal?: AbortSignal) => {
    failed = false;
    try {
      const answer = await api<LaterAnswer>('lists/later', undefined, 'GET', { signal });
      all = answer;
      // The same order for the whole visit. What was kept meanwhile comes last.
      const here = answer.titles.filter((one) => one.here).map(({ id }) => id), had = order.filter((id) => here.includes(id));
      order = [...had, ...some(here.filter((id) => !had.includes(id)), here.length)];
    } catch { if (!signal?.aborted) failed = true; }
  };
  $effect(() => { revision; if (!screen) return; const gone = new AbortController(); untrack(() => void load(gone.signal)); return () => gone.abort(); });
  $effect(() => { revision; if (screen && can.all) return untrack(() => befores.load()); });
  $effect(() => () => cards.stop());

  /** by hand: how many are ready to be the one for tonight, and how many of a row are there before someone goes on */
  const AHEAD = 6, FIRST = 20;
  let at = $state(0);
  const fit = $derived(of ? order.filter((id) => kinds.get(id) === of) : order);
  const pick = $derived(cards.of(fit.length ? [fit[at % fit.length]!] : [])[0]);
  $effect(() => { const near = fit.slice(0, AHEAD); untrack(() => cards.want(near)); });
  whileEmpty(() => screen && !none && (all ? !!fit.length && !pick && !cards.failed : !failed));
  const another = () => { at += 1; cards.want(Array.from({ length: Math.min(AHEAD, fit.length) }, (_, i) => fit[(at + i) % fit.length]!)); };

  let upTo = $state<Record<string, number>>({});
  const rows = $derived([
    { id: 'movies', name: named ? 'Movies' : 'A movie, by how long you have', all: parts.movies }, { id: 'shows', name: named ? 'Shows' : 'One episode, by how long you have', all: parts.shows },
    { id: 'coming', name: 'On its way', all: parts.coming }, { id: 'soon', name: 'Not out yet', all: parts.soon }, { id: 'away', name: 'Not in your library', all: parts.away },
  ].filter(({ all }) => all.length));
  const shown = (id: string, all: Kept[]) => all.slice(0, upTo[id] ?? FIRST), ids = (all: Kept[]) => all.map(({ id }) => id);
  $effect(() => { const need = rows.flatMap(({ id, all }) => ids(shown(id, all))); untrack(() => cards.want(need)); });
  $effect(() => known?.show(rows.flatMap(({ id, all }) => ids(shown(id, all)))));
  const none = $derived((!screen || (!!all && !all.titles.length && (befores.known || !can.all) && !befores.lines.length)) && bare);

  const lines = $derived(befores.lines.filter(({ all }) => !of || (all?.next && isOf(all.next.kind, of))));

  let asking = $state(false), done = $state.raw<string[]>([]);
  const missing = $derived(parts.away.filter(({ id }) => !done.includes(id)));
  const ask = async () => {
    asking = true;
    const { asked, full } = await requestAll(missing.map(({ id }) => ({ id, series: kinds.get(id) === 'show' })), (id) => { done = [...done, id]; });
    asking = false;
    told.say(asked ? { icon: 'check', title: `Requested ${many(asked, 'title')}`, line: full ? 'No requests left for now' : 'They come here once they are in' } : { icon: 'close', title: 'Nothing could be requested', line: full ? 'No requests left for now' : 'Try one from its own menu' });
  };
</script>

{#snippet actions(it: Featured)}
  <!-- A small screen has no room to say that it opens too. There the picture itself does it. -->
  {#if pick}{@const title = shownOf(pick)}<Top acts={{ title, facts: { ...title.facts, ...changed.of(title.id) }, main: [...(can.play ? [{ icon: 'play' as const, label: 'Play', onclick: () => void plays.media(it.id) }] : []), ...(fit.length > 1 ? [{ icon: 'shuffle' as const, label: 'Another one', bare: true, onclick: another }] : [])], more: device.narrow ? [] : [{ icon: 'info', label: 'Learn more', onclick: () => void goto(title.href) }] }} />{/if}
{/snippet}
{#snippet hero()}
  {#if none}<Nothing id="later" name="Nothing kept yet" story="Keep something for later and it waits here." />
  {:else if pick}<Hero titles={[heroOf(pick, {}, can.all)]} covered={growing.busy} onopen={({ id }) => void goto(`/media/${id}`)} {actions} />
  {:else}<Hero titles={[{ id: 'later', name: 'One for tonight', loading: true }]}>{#snippet actions()}<Waiting as="buttons" />{/snippet}</Hero>{/if}
{/snippet}
{#snippet every()}<Button icon="download" label={`Request all ${missing.length}`} busy={asking} pressed={!missing.length} whenOn={{ icon: 'check', label: 'Requested' }} onclick={() => void ask()} />{/snippet}
{#snippet waiting()}<Waiting caption />{/snippet}
{#snippet unlike()}<NoneLike onclear={set.clear} />{/snippet}
{#snippet away()}<Trouble onretry={() => void load()} />{/snippet}
{#snippet row({ id, name, all }: { id: string; name: string; all: Kept[] })}
  {@const near = shown(id, all)}
  <Section title={name} end={id === 'away' && can.request ? every : undefined} instead={cards.of(ids(near.slice(0, 1))).length || cards.has(ids(near)) ? undefined : cards.failed ? away : waiting} onend={near.length < all.length && cards.has(ids(near)) ? () => (upTo[id] = near.length + FIRST) : undefined}>
    {#each near as kept (kept.id)}{@const item = cards.of([kept.id])[0]}{#if item}
      {#snippet card()}{@const title = shownOf(item)}<Title caption title={{ ...title, line: kept.line ?? (item.runtimeMinutes && (id === 'movies' || id === 'shows') ? long(item.runtimeMinutes) : title.line) }} {known} />{/snippet}
      {#if kept.mark}<Rank {...kept.mark} art={shownOf(item).wide}>{@render card()}</Rank>{:else}{@render card()}{/if}
    {/if}{/each}
  </Section>
{/snippet}

<Page hero={none || fit.length || (screen && !all && !failed) ? hero : undefined}>
  {#if !none}
    {#if screen && !all}<Section title="Kept for later" instead={failed ? away : waiting}>{#snippet children()}{/snippet}</Section>{/if}
    {#each rows.filter(({ id }) => id === 'movies' || id === 'shows') as one (one.id)}{@render row(one)}{/each}
    {#each lines as line (line.key)}<Own {line} {known} onretry={() => void line.load()} />{/each}
    {#each rows.filter(({ id }) => id !== 'movies' && id !== 'shows') as one (one.id)}{@render row(one)}{/each}
    {#if !of}{@render children?.()}{:else if all && !rows.length && !lines.length}<Section title={of === 'movie' ? 'Movies' : 'Shows'} instead={unlike}>{#snippet children()}{/snippet}</Section>{/if}
  {/if}
</Page>
