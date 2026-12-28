<!-- One genre: a title of it on top, and all movies and shows of it on the grid of the library. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Hero, Page, Waiting, type Featured } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { growing } from '../card/growing.svelte';
  import { Known } from '../card/known.svelte';
  import { canOf } from '../card/menu/can';
  import Grid, { type Part } from '../library/Grid.svelte';
  import { lengths, orders, seens } from '../library/sentence';
  import { genreOf } from '../library/shelf.svelte';
  import { factsOf } from '../lists/words';
  import { isWide, picturesOf } from '../pictures';
  import { plays } from '../plays.svelte';
  let { name }: { name: string } = $props();
  const may = $derived(page.data.capabilities), can = $derived(canOf(page.data));
  const known = new Known(() => ({ friends: !!may.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);
  const shelf = untrack(() => genreOf(name, page.data.user?.id ?? '')), { cards } = shelf, revision = $derived(contentRevisionKey(page.data, ['tracking']));
  $effect(() => { void revision; untrack(() => void shelf.load()); });
  const titles = $derived(shelf.all?.titles ?? []), none = $derived(!!shelf.all && !titles.length), away = $derived(shelf.failed && !shelf.all);
  /** What stands on top is the best of it. by hand: as many as it takes to find one with a wide picture */
  const fronts = $derived([...titles].sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0) || b.added.localeCompare(a.added)).slice(0, 12).map(({ id }) => id));
  $effect(() => { if (fronts.length) cards.want(fronts); });
  const front = $derived.by(() => { const all = cards.of(fronts); return all.find(isWide) ?? (cards.has(fronts) ? all[0] : undefined); });
  const top = $derived<Featured | undefined>(front && { id: `genre-${name}`, name: shelf.all?.genres.find((one) => one.toLowerCase() === name.toLowerCase()) ?? name, art: picturesOf(front, true, 'whole'), facts: factsOf(titles.length, titles.filter(({ seen }) => seen === 2).length) });
  const any = () => { const fresh = titles.filter(({ seen }) => seen !== 2), from = fresh.length ? fresh : titles, one = from[Math.floor(Math.random() * from.length)]; if (one) void plays.media(one.id); };
  const sentence: Part[] = [{ key: 'part', choices: [{ value: '', label: 'Movies and shows' }, { value: 'movie', label: 'Movies' }, { value: 'show', label: 'Shows' }] }, { key: 'seen', choices: seens }, { key: 'long', choices: lengths('movie') }, { key: 'order', choices: orders }];
</script>

{#snippet actions()}{#if can.play}<Button material="clear" icon="shuffle" label="Surprise me" onclick={any} />{/if}{/snippet}
{#snippet hero()}
  {#if away}<Hero full titles={[{ id: 'genre-away', name: 'This didn’t load', story: 'Coast did not answer.', sky: 'fog' }]}>{#snippet actions()}<Button material="clear" icon="retry" label="Try again" onclick={() => void shelf.load()} />{/snippet}</Hero>
  {:else if none}<Hero full titles={[{ id: 'genre-none', name, story: 'Nothing in your library is called that.', sky: 'clear' }]}>{#snippet actions()}<Button material="clear" icon="layers" label="All genres" href="/genres" />{/snippet}</Hero>
  {:else if top}<Hero titles={[top]} covered={growing.busy} {actions} />
  {:else}<Hero titles={[{ id: `genre-${name}`, name, loading: true }]}>{#snippet actions()}<Waiting as="buttons" />{/snippet}</Hero>{/if}
{/snippet}

<Page {hero}>{#if !none && !away}<Grid {shelf} {name} {sentence} all="Show all of it" {known} />{/if}</Page>
