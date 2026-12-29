<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true };
</script>
<script lang="ts">
  import { Button, Cell, Lane, Surface } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let all = $state(titles.map(({ id, name, wide }, i) => ({ id, name, art: wide, line: `Episode ${i + 1}` }))), now = $state(titles[2]!.id);
  const add = titles[0]!;
  const move = (id: string, by: number) => { const from = all.findIndex((one) => one.id === id), to = from + by; if (to >= 0 && to < all.length) all.splice(to, 0, ...all.splice(from, 1)); };
</script>

{#snippet does(id: string)}<Cell icon="play" label="Play" onclick={() => (now = id)} /><Cell icon="minus" label="Take out" danger onclick={() => (all = all.filter((one) => one.id !== id))} />{/snippet}
<Surface material="glass" size="panel" shape="pill" nest><Lane label="Queue" all={all.map((one) => (one.id === now ? { ...one, line: 'Playing' } : one))} {now} onpick={(id) => (now = id)} onmove={move} menu={does} onback={() => {}} {...options}><Button bare icon="plus" label="Add" onclick={() => (all = [...all, { id: `${add.id} ${all.length}`, name: add.name, art: add.wide, line: 'Added' }])} /></Lane></Surface>
