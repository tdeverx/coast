<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true };
</script>
<script lang="ts">
  import { Cell, Lineup } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let all = $state(titles.slice(0, 3).map(({ name, wide }, i) => ({ id: name, name, art: wide, minutes: [164, 96, 118][i]!, head: ['19:00', '21:59', '23:50'][i]! })));
  const move = (id: string, by: number) => { const from = all.findIndex((one) => one.id === id), to = from + by; if (to >= 0 && to < all.length) all.splice(to, 0, ...all.splice(from, 1)); };
</script>

{#snippet breaks()}{#each ['No break', '5 min break', '15 min break', '30 min break'] as label (label)}<Cell {label} pressed={label === '15 min break'} />{/each}{/snippet}
<Lineup between={{ label: '15 min break', menu: breaks }} {all} onmove={move} onout={(id) => (all = all.filter((one) => one.id !== id))} {...options} />
