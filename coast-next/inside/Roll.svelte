<!-- A drum of lines: what is in the middle is chosen, the rest turns away over the top and the bottom. A concept: the kit has no piece for choosing one of very many. -->
<script lang="ts">
  import { Text } from '../../coastal';
  import { held, near, type Turn } from './turn.svelte';
  let { label, turn, lines, wide = false }: { label: string; turn: Turn; lines: { key: string; text: string; number?: number; quiet?: boolean }[]; /** Takes what room there is, its words at the start. */ wide?: boolean } = $props();
</script>

<div class="drum" class:wide role="listbox" aria-label={label} tabindex="-1" {@attach held({ y: turn })}>
  {#each near(lines, turn.at, 5) as { one, i } (one.key)}
    <button type="button" role="option" tabindex="-1" aria-selected={i === turn.at} onclick={() => turn.go(i)} {@attach turn.place(i, (off, node) => { const far = Math.abs(off); node.style.transform = `translateY(-50%) rotateX(${(-off * 17).toFixed(2)}deg)`; node.style.opacity = Math.max(0, 1 - far * 0.24 - (one.quiet ? 0.2 : 0)).toFixed(3); })}>
      {#if one.number !== undefined}<span class="number"><Text role="title" quiet counts>{one.number}</Text></span>{/if}<Text role="title" lines={1}>{one.text}</Text>
    </button>
  {/each}
</div>

<style>
  .drum { position: relative; flex: none; width: var(--size-dial); height: calc(7 * var(--size-control)); perspective: 900px; transform-style: preserve-3d; touch-action: none; cursor: grab; outline: none; overflow: hidden; mask-image: linear-gradient(transparent, black 30%, black 70%, transparent); } /* by hand: seven lines on a drum, seen from as far as an arm is long */
  .wide { flex: 1; min-width: 0; }
  button { position: absolute; inset: 50% 0 auto; display: flex; align-items: center; gap: var(--space-gap); height: var(--size-control); padding: 0 var(--space-gap); border: 0; background: none; color: inherit; text-align: start; cursor: pointer; transform-origin: 50% 50% -150px; backface-visibility: hidden; }
  .number { flex: none; min-width: var(--space-edge); text-align: end; }
</style>
