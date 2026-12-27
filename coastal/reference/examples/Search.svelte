<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { open: false, label: 'Search', about: 'Results', hint: 'Search', query: '' } };
</script>
<script lang="ts">
  import { Cell, Dock, Fold, Frame, Search, Stack, Tiles, type TileContent } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import { tiles } from '../tiles';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const found = $derived(Object.values(tiles).filter(({ label }) => label.toLowerCase().includes(options.query.toLowerCase())));
  let paged = $state(false);
  const leave = () => { change('open', false); change('query', ''); };
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet bar()}<Dock at="top">{#snippet beside(room)}
  <Search {...options} {room} over={paged} list={options.query ? found : undefined} view="found" onopen={() => change('open', true)} onclose={leave} ontype={(text) => change('query', text)} onback={leave} onkeydown={(event) => { if (event.key === 'Escape') leave(); }}>
    {#snippet start(taken, into)}<Fold icon="menu" label="Pages" bind:open={paged} {taken} {into}>{#snippet children(leave)}<Stack gap="tight"><Cell icon="film" label="Watch" onclick={leave} /><Cell icon="book" label="Read" onclick={leave} /></Stack>{/snippet}</Fold>{/snippet}
    {#snippet children(list: TileContent[], now: boolean)}<Tiles tiles={list} {now} empty="Nothing called that" onpick={leave} />{/snippet}
  </Search>
{/snippet}</Dock>{/snippet}
<Frame {content} {bar} />
