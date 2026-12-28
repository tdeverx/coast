<!-- What someone is in the middle of, wants to see, finished and dropped: the progress row, with the parts it only has on a profile. -->
<script lang="ts">
  import { Section, Segmented } from '../../coastal';
  import Title from '../card/Title.svelte';
  import type { Yours } from '../card/yours.svelte';
  import { useCore } from '../core/core.svelte';
  import { atEpisode, lies, partsOf, viewsOf, type View } from '../progress/views';
  import * as pool from '../row-styles/pool';
  import type { Someone } from './data';
  let { who }: { who: Someone } = $props();
  const core = useCore(), views = viewsOf(true);
  let view = $state<View>('continue');
  /** by hand: how many of each, so every part has something in it */
  const MANY = 5;
  const facts = (view: View, i: number): Yours => ({ continue: { left: 12 + i * 9 }, next: { queued: true }, paused: { left: 20 + i * 6, paused: true }, later: { saved: true }, finished: { watched: true, rating: 5 - (i % 3) }, dropped: { hidden: true }, favourites: { liked: true } })[view];
  const all = $derived(who.shows.flatMap(({ title }, i) => [title!, who.movies[i]?.title].filter((one) => !!one)).concat(pool.wides(who.name.length * 7, 20)));
  const inside = (view: View) => { const from = views.indexOf(view) * MANY; return [...new Set(all)].slice(from, from + MANY); };
  const lineOf = (view: View, show: boolean, i: number) => (show ? (atEpisode(view) ? `Season ${1 + (i % 3)}, episode ${2 + ((i * 3) % 8)}` : 'Show') : 'Movie');
</script>

{#snippet end()}<Segmented label="Progress" options={partsOf(views, views.map((one) => facts(one, 0)), view)} bind:value={() => view, (to) => { view = to as View; }} />{/snippet}
<Section title="Progress" {end} shown={view}>{#snippet children(shown)}{@const part = shown as View}{#each inside(part) as title, i (title.id)}{@const show = title.kind === 'show'}<Title title={pool.card(title, lineOf(part, show, i), facts(part, i))} kind={!show ? 'film' : lies(part) && atEpisode(part) ? 'episode' : 'series'} wide={lies(part)} caption />{/each}{/snippet}</Section>
