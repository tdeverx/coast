<!-- Two who do not agree, leaning towards each other. Behind each are the others who think so too, and a press on one brings the next to the front. -->
<script lang="ts">
  import { Avatar, Blurred, Text } from './kit';
  import Stars from './Stars.svelte';
  import type { Review } from '../rows/said';
  let { loved, less }: { loved: Review[]; less: Review[] } = $props();
  let at = $state([0, 0]);
</script>
{#snippet side(all: Review[], which: 0 | 1, name: string)}<div class="side" data-which={which}>
  <button aria-label="The next one" onclick={() => (at[which] = at[which]! + 1)}>{#each all as one, i (one.name)}{@const deep = (((i - at[which]!) % all.length) + all.length) % all.length}<span class="sheet" data-corner class:last={deep === all.length - 1} style:--deep={deep} style:z-index={all.length - deep}><Blurred art={one.art} /><span class="shade"></span><span class="words"><Text role="long">{one.best}</Text></span><span class="by"><Avatar name={one.name} art={one.face} /><span class="who"><Text>{one.name}</Text></span><Stars value={one.value} /></span></span>{/each}</button>
  <Text quiet>{name}</Text>
</div>{/snippet}
<div class="versus">{@render side(loved, 0, `${loved.length * 9 + 4} loved it`)}{@render side(less, 1, `${less.length * 3} did not`)}</div>
<style>
  .versus { display: flex; justify-content: center; gap: var(--space-gap); width: calc(100vw - var(--space-edge) - max(var(--space-edge), var(--end, 0px))); padding-block: var(--space-edge); perspective: 1400px; }
  .side { flex: 1; max-width: calc(1.45 * var(--size-panel)); min-width: 0; display: grid; gap: var(--space-gap); justify-items: center; }
  button { position: relative; width: 100%; height: calc(var(--size-card) * 1.2); padding: 0; border: 0; background: none; color: var(--ink); text-align: start; cursor: pointer; transform-style: preserve-3d; transition: transform 500ms cubic-bezier(.2,.8,.2,1); }
  [data-which='0'] button { transform: rotateY(9deg) rotate(-1.2deg); --way: -1; } [data-which='1'] button { transform: rotateY(-9deg) rotate(1.2deg); --way: 1; }
  .side:hover button { transform: none; }
  .sheet { --corner: var(--radius); --side: var(--size-card); position: absolute; inset: 0; isolation: isolate; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; padding: var(--space-edge); transform: translate(calc(var(--deep) * var(--way) * 16px), calc(var(--deep) * -7px)) rotate(calc(var(--deep) * var(--way) * 1.6deg)) scale(calc(1 - var(--deep) * 0.03)); transition: transform 520ms cubic-bezier(.2,.8,.2,1); }
  .sheet .words, .sheet .by { opacity: calc(1 - var(--deep)); transition: opacity var(--motion); }
  .shade { position: absolute; inset: 0; background: var(--canvas); opacity: calc(0.4 + min(var(--deep), 3) * 0.14); transition: opacity var(--motion); }
  .words, .by { position: relative; } .by { display: flex; align-items: center; gap: var(--space-nest); } .who { flex: 1; }
  @media (max-width: 700px) { .versus { flex-direction: column; align-items: stretch; } .side { flex: none; } }
</style>
