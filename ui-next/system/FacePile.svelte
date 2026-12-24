<!-- NEW. Everyone who shares this place, as one small pile with you on top. It is a button and nothing more: what it opens is up to the page. -->
<script lang="ts">
  import Face, { type FacePerson } from './Face.svelte';
  let { people, value, size = 44, open = false, label = 'Switch profile', onclick }: { people: (FacePerson & { id: string })[]; value: string; size?: number; open?: boolean; label?: string; onclick?: (e: MouseEvent) => void } = $props();
  const order = $derived([...people.filter(p => p.id === value), ...people.filter(p => p.id !== value)].slice(0, 3));
</script>
<button type="button" class="pile" class:open aria-label={label} aria-expanded={open} {onclick} style:--s={`${size}px`} style:--n={order.length - 1}>
  {#each order as p, i (p.id)}<span style:--i={i} style:z-index={3 - i} data-face={i ? undefined : ''}><Face person={p} {size} dot={!i} /></span>{/each}
</button>
<style>
  .pile { position: relative; flex: none; width: calc(var(--s) * (1 + var(--n) * .27)); height: var(--s); padding: 0; border: 0; background: none; border-radius: 99px; cursor: pointer; transition: width var(--move); } .open { width: var(--s); }
  span { position: absolute; left: 0; top: 0; border-radius: 50%; box-shadow: 0 0 0 2.5px #0b0e15; transform-origin: 100% 50%; transform: translateX(calc(var(--i) * var(--s) * .27)) scale(calc(1 - var(--i) * .13)); transition: transform var(--move), opacity var(--action-feedback); }
  .open span + span { transform: scale(.7); opacity: 0; }
  @media (hover: hover) { .pile:not(.open):hover span + span { transform: translateX(calc(var(--i) * var(--s) * .27 + 4px)) scale(calc(1 - var(--i) * .13)); } } .pile:active span:first-child { transform: scale(.94); }
</style>
