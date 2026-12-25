<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { open: false, label: 'Search', about: 'Results', hint: 'Search', query: '' }, more: [{ title: 'before', all: { 'Where you started': { before: undefined }, 'Further in': { before: 'For You' } } }] };
</script>
<script lang="ts">
  import { Dock, Frame, Search, Tiles, type TileContent } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import { tiles } from '../tiles';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const found = $derived(Object.values(tiles).filter(({ label }) => label.toLowerCase().includes(options.query.toLowerCase())));
  const leave = () => { change('open', false); change('query', ''); };
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet bar()}<Dock at="top">{#snippet middle(room)}
  <Search {...options} {room} list={options.query ? found : undefined} view="found" onopen={() => change('open', true)} onclose={leave} ontype={(text) => change('query', text)} onback={leave} onreturn={() => change('before', undefined)} onkeydown={(event) => { if (event.key === 'Escape') leave(); }}>
    {#snippet children(list: TileContent[], now: boolean)}<Tiles tiles={list} {now} empty="Nothing called that" onpick={leave} />{/snippet}
  </Search>
{/snippet}</Dock>{/snippet}
<Frame {content} {bar} />
