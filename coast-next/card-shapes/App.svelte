<!-- The Library row of For You in four shapes, by number. `#2` stands one between other rows, `#all` has them under each other. -->
<script lang="ts">
  import { Dock, Frame, Page, Section, Segmented } from '../../coastal';
  import Title from '../card/Title.svelte';
  import { provideCore } from '../core/core.svelte';
  import { providePlays } from '../core/plays.svelte';
  import * as pool from '../row-styles/pool';
  import Row from './Row.svelte';
  import { shapes } from './shapes';
  const core = provideCore();
  providePlays();
  const first = location.hash.slice(1);
  let shape = $state(shapes.some(({ id }) => id === first) ? first : 'all');
  const now = $derived(shapes.find(({ id }) => id === shape));
  $effect(() => { history.replaceState(null, '', `#${shape}`); });
</script>

{#snippet row(name: string, all: typeof pool.screen, wide: boolean)}<Section title={name}>{#each all.slice(0, 10) as one (one.id)}<Title title={pool.card(one, pool.factsOf(one))} kind={one.kind === 'show' ? 'series' : 'film'} caption {wide} picks={core.picks} onopen={() => {}} />{/each}</Section>{/snippet}
{#snippet content()}{#key shape}<Page>
  {#if now}{@render row('Continue', pool.screen.filter(({ wide }) => wide), true)}<Row shape={now} name="Library" />{@render row('Kept for later', pool.movies, false)}
  {:else}{#each shapes as one (one.id)}<Row shape={one} name={one.says} />{/each}{/if}
</Page>{/key}{/snippet}
{#snippet bar()}<Dock at="top">{#snippet start()}<Segmented label="Shape" options={[{ value: 'all', label: 'All four' }, ...shapes.map(({ id, label }) => ({ value: id, label }))]} bind:value={shape} />{/snippet}</Dock>{/snippet}

<Frame {content} {bar} />
