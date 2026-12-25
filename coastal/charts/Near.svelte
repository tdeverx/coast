<!-- You in the middle, and everyone as far away as your tastes are apart. -->
<script lang="ts">
  import Avatar from '../elements/Avatar.svelte';
  import type { Face } from '../elements/note';
  import { onCircle } from './data';
  let { me, people, on }: {
    me: Face;
    /** How much of your taste each shares, from 0 to 100. */
    people: (Face & { match: number })[];
    on?: number;
  } = $props();
  const apart = $derived(people.map(({ match }) => 100 - match)), nearest = $derived(Math.min(...apart)), far = $derived(Math.max(1, Math.max(...apart) - nearest));
  // by hand: in a box of 100: the first seat a little past the top, the nearest 28 from the middle and the furthest 41, faces from 21 across down to 14
  const seats = $derived(people.map((_, i) => { const away = (apart[i] - nearest) / far; return { ...onCircle(0.08 + i / people.length, 28 + away * 13), size: 0.21 - away * 0.07 }; }));
</script>

<span class="near">
  <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="28" /><circle cx="50" cy="50" r="41" /></svg>
  <span class="me"><Avatar name={me.name} art={me.art} size="fill" /></span>
  {#each people as person, i (person.name)}<span class="one" class:on={on === i} class:back={on !== undefined && on !== i} data-i={i} style:--x={seats[i].x} style:--y={seats[i].y} style:--size={seats[i].size}><Avatar name={person.name} art={person.art} size="fill" /></span>{/each}
</span>

<style>
  .near, svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  svg { fill: none; stroke: var(--fill-quiet); stroke-width: 0.6; }
  /* by hand: the middle of that box of 100, which is what a seat is counted in */
  .me, .one { --size: 0.28; --x: 50; --y: 50; position: absolute; left: calc(var(--x) * 100cqw / 100); top: calc(var(--y) * 100cqh / 100); width: calc(var(--size) * 100cqw); height: calc(var(--size) * 100cqw); translate: calc(100% / -2) calc(100% / -2); border-radius: var(--radius-round); }
  .one::after { content: ''; position: absolute; inset: 0; border-radius: inherit; background: transparent; transition: background var(--motion); }
  .back::after { background: var(--fill-shade); }
  .on { outline: var(--size-line) solid var(--ink); }
</style>
