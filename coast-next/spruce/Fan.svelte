<!-- The titles of a collection as a hand of cards, fanned out over the picture on top of its page. The one that is up is the one the words are about. A concept, larger than the approved `Deck`. -->
<script lang="ts">
  import { Card, screen } from '../../coastal';
  import { useMotion } from '../../coastal/materials/linked.svelte';
  import type { Title } from '../search/brain/library';
  let { titles, open = $bindable(), onopen }: { titles: Title[]; open: string; onopen: (id: string) => void } = $props();
  const { follow } = useMotion();
  const middle = $derived((titles.length - 1) / 2);
</script>

<div class="fan" class:narrow={screen.narrow} role="group" aria-label="In this collection">
  {#each titles as one, i (one.id)}{@const is = one.id === open}
    <div class="held" style:--at={i - middle} style:z-index={is ? titles.length : i} {@attach follow('--up', () => (is ? 1 : 0), 'push', '')}>
      <Card name={one.name} art={one.tall ?? undefined} onpoint={(at) => { if (at) open = one.id; }} onclick={() => (is ? onopen(one.id) : (open = one.id))} />
    </div>
  {/each}
</div>

<style>
  .fan { --outer-card: calc(var(--size-hero) * 0.46); position: absolute; inset: auto calc(2 * var(--space-section) + var(--outer-card) * 1.05) calc(var(--outer-card) * 0.4) auto; width: 0; height: var(--outer-card); pointer-events: none; } /* by hand: half as high as the picture, with room for the last card */
  .narrow { --outer-card: calc(var(--size-hero) * 0.34); inset: calc(2 * var(--space-section) + var(--size-control)) 50% auto auto; } /* by hand: over the words on a phone */
  .held { --up: 0; position: absolute; left: 0; bottom: 0; width: max-content; pointer-events: auto; transform-origin: 50% 130%; transform: translateX(-50%) translateX(calc(var(--at) * var(--outer-card) * 0.25)) rotate(calc(var(--at) * 9deg * (1 - 0.4 * var(--up)))) translateY(calc(var(--up) * var(--outer-card) * -0.12)); } /* by hand: a hand of five opens as far as one hand holds */
</style>
