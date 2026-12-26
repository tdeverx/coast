<!-- The colours to choose from: round beads, one band, or round a wheel. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Icon, type Tint } from '../../coastal';
  import { tints } from '../../coastal/plain';
  let { as, value, middle, onchange }: { /** What stands in the wheel. */ middle?: Snippet<[name: string]>; as: 'beads' | 'band' | 'wheel'; value: Tint; onchange: (to: Tint) => void } = $props();
  const all = Object.keys(tints) as Tint[], called = (name: string) => name[0]!.toUpperCase() + name.slice(1);
  const colour = (name: Tint) => (tints[name].startsWith('--') ? `var(${tints[name]})` : tints[name]);
</script>

<div class={as} role="radiogroup" aria-label="Colour">
  {#each all as name, i (name)}<button type="button" role="radio" aria-checked={name === value} aria-label={called(name)} title={called(name)} class:light={name === 'light' || name === 'amber' || name === 'green' || name === 'teal' || name === 'lavender'} style:--colour={colour(name)} style:--turn={`${(i / all.length) * 360}deg`} onclick={() => onchange(name)}>{#if name === value && as !== 'wheel'}<Icon name="check" />{/if}</button>{/each}
  {#if as === 'wheel'}<span class="middle">{@render middle?.(called(value))}</span>{/if}
</div>

<style>
  button { --colour: var(--ink); --turn: 0deg; display: grid; place-items: center; padding: 0; border: 0; color: var(--ink); background: var(--colour); cursor: pointer; pointer-events: auto; }
  .light { color: var(--canvas); }
  .beads { display: flex; flex-wrap: wrap; gap: var(--space-nest); }
  .beads button { width: var(--size-control); height: var(--size-control); border-radius: 50%; }
  .band { display: flex; height: var(--height-row); border-radius: var(--radius); corner-shape: superellipse(1.4); overflow: hidden; }
  .band button { flex: 1; min-width: 0; transition: flex-grow var(--motion); }
  .band [aria-checked='true'] { flex-grow: 3; }
  .wheel { position: relative; width: calc(2 * var(--size-dial)); aspect-ratio: 1; }
  .wheel button { position: absolute; inset: calc(50% - var(--space-gap)); width: calc(2 * var(--space-gap)); height: calc(2 * var(--space-gap)); border-radius: 50%; transform: rotate(var(--turn)) translateY(calc(-0.87 * var(--size-dial))); transition: scale var(--motion); }
  .wheel [aria-checked='true'] { width: var(--size-control); height: var(--size-control); inset: calc(50% - var(--size-control) / 2); }
  .middle { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; }
</style>
