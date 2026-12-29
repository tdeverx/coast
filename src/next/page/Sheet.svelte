<!--
  The one page of rows. For You, Discover, a genre, a studio, someone, a movie, a book, a record or a game: all of them are this page, with something else at the top
  and other rows in it. `fill` says what: each kind has its own, which asks for what it needs. Nothing in here knows which of them it is.
-->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { SvelteMap, SvelteSet } from 'svelte/reactivity';
  import { page } from '$app/state';
  import { Hero, Lazy, Page, Waiting, type Featured } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { Known } from '../card/known.svelte';
  import { canOf } from '../card/menu/can';
  import { useAlong } from '../foot.svelte';
  import { useBar } from '../search/bar.svelte';
  import { earlyActs, earlyHero } from './early';
  import { cardAt } from './kept';
  import Row from './Row.svelte';
  import { asking, loads, there, type Fill, type Spec } from './sheet';
  import Top from './Top.svelte';
  let { fill, onname }: { fill: Fill; /** Hears what the page is about, for the name of the tab. */ onname?: (name: string) => void } = $props();
  const may = $derived<Partial<NonNullable<typeof page.data.capabilities>>>(page.data.capabilities ?? {}), can = $derived(canOf(page.data)), me = $derived(page.data.user?.id ?? ''), revision = $derived(contentRevisionKey(page.data, ['tracking']));
  // As plain answers: the session check every minute brings new data that says the same, and nothing is asked for again because of it.
  const personal = $derived(!!may.personalisation), social = $derived(!!may.social), taste = $derived(!!page.data.experimentalCardTasteScores && !!page.data.tastePublication);
  const known = new Known(() => ({ friends: social, taste, scope: contentRevisionKey(page.data, ['social']) }));
  const socialRevision = $derived(contentRevisionKey(page.data, ['social', 'tracking']));
  $effect(() => known.stop);
  const going = new AbortController();
  onDestroy(() => going.abort());
  let whole = $state<Page>();
  let turn = $state(0);
  const drawn: Record<string, Row | undefined> = $state({});
  const sheet = untrack(() => fill({
    get socialRevision() { return socialRevision; },
    known, gone: going.signal, up: () => whole?.top(), show: (key, at) => drawn[key]?.show(at),
    get can() { return can; }, get me() { return me; }, get personal() { return personal; }, get taste() { return taste; }, get social() { return social; }, get revision() { return revision; },
  }));

  // The search says where this lives, and the shell takes that back once the page goes.
  const bar: ReturnType<typeof useBar> | undefined = useBar();
  $effect(() => { const { lives } = sheet; if (bar && lives) untrack(() => { bar.kind = lives; }); });
  $effect(() => { const { person } = sheet; if (bar && person) untrack(() => { bar.person = person; }); });
  $effect(() => { const { name } = sheet; if (name) untrack(() => onname?.(name)); });
  useAlong(() => sheet.along?.());

  /** What has come near, and whether a row that asks for itself has something. A row that was let in once stays. */
  const near = new SvelteSet<string>(), filled = new SvelteMap<string, boolean>(), asked = new SvelteSet<string>(), open = new SvelteSet<string>();
  const ask = (one?: Spec) => { const going = one?.ask?.(); if (one && going) { open.add(one.key); void going.catch(() => {}).then(() => open.delete(one.key)); } };
  $effect.pre(() => {
    const now = asking(sheet.rows, (key) => near.has(key), (key) => filled.get(key), (key) => open.has(key)), rows = sheet.rows;
    untrack(() => { for (const key of now) if (!asked.has(key)) { asked.add(key); ask(rows.find((one) => one.key === key)); } });
  });
  const rows = $derived(sheet.rows.filter((one) => there(one) && (!loads(one) || asked.has(one.key))));
  /** What the card said that someone came by, until Coast has answered. */
  const card = untrack(() => cardAt(page.url.pathname)), early = $derived(sheet.waits?.stage === 'loading' ? card : undefined), top = $derived(early ? [earlyHero(early)] : sheet.waits ? undefined : sheet.top);
  const lost = $derived(sheet.waits && sheet.waits.stage !== 'loading' ? sheet.waits : undefined);
</script>

{#snippet actions({ id }: Featured)}<Top acts={early ? earlyActs(early, { can }) : sheet.acts?.(id) ?? {}} />{/snippet}
{#snippet hero()}
  {#if lost}
    <Hero full titles={[{ id: lost.stage, name: lost.stage === 'gone' ? `This ${lost.what} isn’t here` : 'This page can’t be reached', story: lost.stage === 'gone' ? 'It may have been removed, or the link is not right.' : 'Coast did not answer. Try again in a moment.', sky: 'dusk' }]}>
      {#snippet actions()}<Top acts={{ main: [...(lost.stage === 'failed' ? [{ icon: 'retry' as const, label: 'Try again', onclick: lost.again }] : []), { icon: 'home', label: 'For You', href: '/for-you' }] }} />{/snippet}
    </Hero>
  {:else if !top}<Hero full={!sheet.rows.length} titles={[{ id: 'loading', name: '', sky: 'dusk' }]}>{#snippet actions()}<Waiting as="buttons" />{/snippet}</Hero>
  {:else}<Hero full={!early && !rows.length} titles={top} covered={sheet.covered} hold={sheet.hold} bind:shown={() => turn, (at) => { turn = at; sheet.onturn?.(at); }} {actions} />{/if}
{/snippet}

{#snippet draw(one: Spec)}<Row {one} {known} bind:this={drawn[one.key]} onnear={() => near.add(one.key)} onfilled={(is) => filled.set(one.key, is)} />{/snippet}
<Page hero={sheet.waits || top?.length ? hero : undefined} bind:this={whole}>
  {#if sheet.onend && !lost}
    <Lazy label={sheet.name ?? 'Rows'} gap="section" items={rows} key={one => one.key} kind={one => one.as === 'together' ? one.piece.as : one.as} onend={sheet.onend} children={draw} />
  {:else}
    {#each lost ? [] : rows as one (one.key)}{@render draw(one)}{/each}
  {/if}
</Page>
