<!-- The eleven colours as dots. How they are laid out is up to the idea. -->
<script lang="ts">
  import type { Tint } from '../../coastal';
  import { colourOf, said, tintNames } from './shared';
  let { value, onpick, lay = 'wrap', size = 'control' }: { value?: Tint; onpick: (tint: Tint) => void; lay?: 'wrap' | 'row' | 'ring' | 'column'; size?: 'control' | 'small' } = $props();
</script>

<div class="dots" data-lay={lay} data-size={size} role="radiogroup" aria-label="Colour">
  {#each tintNames as tint, i (tint)}
    <button type="button" role="radio" aria-checked={value === tint} aria-label={said(tint)} title={said(tint)} style:--at={i / tintNames.length} style:--colour={colourOf(tint)} onclick={() => onpick(tint)}></button>
  {/each}
</div>

<style>
  .dots { --dot: calc(var(--size-control) - 2 * var(--space-nest)); display: flex; flex-wrap: wrap; gap: var(--space-nest); pointer-events: auto; }
  [data-size='small'] { --dot: var(--size-icon); }
  [data-lay='row'] { flex-wrap: nowrap; justify-content: space-between; gap: 0; }
  [data-lay='column'] { flex-direction: column; flex-wrap: nowrap; }
  [data-lay='ring'] { position: absolute; inset: 0; display: block; pointer-events: none; }
  [data-lay='ring'] button { position: absolute; left: 50%; top: 50%; margin: calc(var(--dot) / -2); translate: calc(sin(var(--at) * 1turn) * var(--far, 45cqw)) calc(cos(var(--at) * 1turn) * var(--far, 45cqw) * -1); pointer-events: auto; }
  button { width: var(--dot); height: var(--dot); flex: none; padding: 0; border: 0; border-radius: var(--radius-round); background: var(--colour); box-shadow: inset 0 0 0 var(--size-line) color-mix(in srgb, var(--ink) var(--opacity-hover), transparent); cursor: pointer; outline-offset: var(--size-line); }
  button[aria-checked='true'] { outline: var(--size-line) solid var(--ink); }
  button:focus-visible { outline: var(--size-line) solid var(--accent); }
</style>
