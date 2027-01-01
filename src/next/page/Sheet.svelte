<!--
  The one page of rows. For You, Discover, a genre, a studio, someone, a movie, a book, a record or a game: all of them are this page, with something else at the top
  and other rows in it. `fill` says what: each kind has its own, which asks for what it needs. Nothing in here knows which of them it is.
-->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { SvelteMap, SvelteSet } from 'svelte/reactivity';
  import { page } from '$app/state';
  import { Hero, Lazy, Page, type Featured } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { growing } from '../card/growing.svelte';
  import { knowing } from '../card/knowing.svelte';
  import { fits } from '../card/known.svelte';
  import { canOf } from '../card/menu/can';
  import { whileEmpty } from '../empty.svelte';
  import { useAlong } from '../foot.svelte';
  import Lost from '../Lost.svelte';
  import { useBar } from '../search/bar.svelte';
  import { earlyActs, earlyHero } from './early';
  import { cardAt } from './kept';
  import { kindAt } from '../places';
  import { taste as said } from '../taste/taste.svelte';
  import { sealedHero } from '../titles';
  import Row from './Row.svelte';
  import { aboutFits, asking, loads, there, topFits, type Fill, type Spec } from './sheet';
  import Top from './Top.svelte';
  let { fill, onname, at = page.url.pathname, card: lies = false, front = true, sealed }: {
    fill: Fill;
    /** Hears what the page is about, for the name of the tab. */
    onname?: (name: string) => void;
    /** Its address, where that is not the one of the page that is there. */
    at?: string;
    /** It is on a card over another page, which says where it lives. */
    card?: boolean;
    /** It is the one someone is at, and not one at the side of that. */
    front?: boolean;
    /** What it is called at the side, where it says nothing of what someone has not seen. */
    sealed?: string;
  } = $props();
  const may = $derived<Partial<NonNullable<typeof page.data.capabilities>>>(page.data.capabilities ?? {}), can = $derived(canOf(page.data)), me = $derived(page.data.user?.id ?? ''), revision = $derived(contentRevisionKey(page.data, ['tracking']));
  // As plain answers: the session check every minute brings new data that says the same, and nothing is asked for again because of it.
  const personal = $derived(can.all && !!may.personalisation), social = $derived(!!may.social), taste = $derived(fits(page.data));
  const known = knowing();
  const socialRevision = $derived(contentRevisionKey(page.data, ['social', 'tracking']));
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
  $effect(() => { const { lives } = sheet; if (bar && lives && !lies) untrack(() => { bar.kind = lives; }); });
  $effect(() => { const { person } = sheet; if (bar && person && !lies) untrack(() => { bar.person = person; }); });
  $effect(() => { const { name } = sheet; if (name && front) untrack(() => onname?.(name)); });
  useAlong(() => sheet.along?.(), () => front);

  // How well it fits whoever looks, for the page of any title there is enough known about.
  const fitting = $derived(taste ? sheet.fits : undefined), score = $derived(fitting && known.matches[fitting]), reason = $derived(fitting && known.whys[fitting] || undefined);
  $effect(() => (fitting ? known.show([fitting]) : undefined));
  /** What it is that fits, for all that says why. */
  const fitted = (name = '') => { if (!fitting) return undefined; const { title } = sheet.acts?.(fitting) ?? {}; return { id: fitting, name: title?.name ?? sheet.name ?? name, kind: title?.kind ?? kindAt(at) ?? 'film', href: at }; };
  const all = $derived(score === undefined || score === '' ? sheet.rows : sheet.rows.map((one) => { const about = one.as === 'about' ? fitted() : undefined; return about ? aboutFits(one, { id: about.id, kind: about.kind, score, onwhy: can.suggest ? () => said.open?.('why', about) : undefined }) : one; }));

  /** What has come near, and whether a row that asks for itself has something. A row that was let in once stays. */
  const near = new SvelteSet<string>(), filled = new SvelteMap<string, boolean>(), asked = new SvelteSet<string>(), open = new SvelteSet<string>();
  const ask = (one?: Spec) => { const going = one?.ask?.(); if (one && going) { open.add(one.key); void going.catch(() => {}).then(() => open.delete(one.key)); } };
  $effect.pre(() => {
    const now = asking(all, (key) => near.has(key), (key) => filled.get(key), (key) => open.has(key)), rows = all;
    untrack(() => { for (const key of now) if (!asked.has(key)) { asked.add(key); ask(rows.find((one) => one.key === key)); } });
  });
  const rows = $derived(all.filter((one) => there(one) && (!loads(one) || asked.has(one.key))));
  /** The same as "Match" inside Manage. */
  const whyOf = ({ name }: Featured) => { const about = fitted(name); if (about) said.open?.('why', about); };
  /** What the card said that someone came by, until Coast has answered. */
  const card = untrack(() => cardAt(at)), early = $derived(sheet.waits?.stage === 'loading' ? card : undefined), told = $derived(early ? [earlyHero(early, { can })] : sheet.waits ? undefined : score === undefined || score === '' ? sheet.top : sheet.top?.map((one) => topFits(one, score, reason, can.suggest ? () => whyOf(one) : undefined)));
  const top = $derived(front || !sealed ? told : told?.map((one) => sealedHero(one, sealed)));
  whileEmpty(() => !lies && sheet.waits?.stage === 'loading' && !early);
  const lost = $derived(sheet.waits && sheet.waits.stage !== 'loading' ? sheet.waits : undefined);
</script>

{#snippet actions({ id }: Featured)}<Top card={lies} acts={early ? earlyActs(early, { can }) : sheet.acts?.(id) ?? {}} match={score === '' ? undefined : score} />{/snippet}
{#snippet hero()}
  {#if lost}
    <Lost stage={lost.stage} what={lost.what} onretry={lost.again} />
  {:else if !top}<Lost stage="loading" full={!sheet.rows.length} />
  {:else}<Hero full={!early && !rows.length} titles={top} covered={sheet.covered || !front} silent={growing.silent} hold={sheet.hold} bind:shown={() => turn, (at) => { turn = at; sheet.onturn?.(at); }} {actions} />{/if}
{/snippet}

{#snippet draw(one: Spec)}<Row {one} {known} bind:this={drawn[one.key]} onnear={() => near.add(one.key)} onfilled={(is) => filled.set(one.key, is)} />{/snippet}
<Page hero={sheet.waits || top?.length ? hero : undefined} bind:this={whole}>
  {#if sheet.onend && !lost}
    <Lazy label={sheet.name ?? 'Rows'} gap="section" items={rows} key={one => one.key} kind={one => one.as === 'together' ? one.piece.as : one.as} onend={sheet.onend} children={draw} />
  {:else}
    {#each lost ? [] : rows as one (one.key)}{@render draw(one)}{/each}
  {/if}
</Page>
