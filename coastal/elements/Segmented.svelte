<!--
  One of a few, side by side, on one piece of glass. Hold the chosen one and clear glass comes up, slides along and colours what it passes over.
-->
<script lang="ts">
  import { useJelly } from '../materials/jelly.svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import Text from './Text.svelte';
  let { label, options, value = $bindable() }: {
    /** For a screen reader. */
    label: string;
    options: { value: string; label: string; icon?: IconName; disabled?: boolean }[];
    value: string;
  } = $props();
  const id = $props.id();
  let track = $state<HTMLDivElement>();
  const at = $derived(options.findIndex((option) => option.value === value));
  const pick = (index: number) => { const next = options[index]; if (next && !next.disabled) value = next.value; };
  const jelly = useJelly({ track: () => track, choices: (node) => [...node.querySelectorAll('button')], at: () => at, pick });

  function key(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
    const open = options.flatMap((option, index) => (option.disabled ? [] : [index]));
    const next = step ? open[(open.indexOf(at) + step + open.length) % open.length] : event.key === 'Home' ? open[0] : event.key === 'End' ? open.at(-1) : undefined;
    if (next === undefined) return;
    event.preventDefault();
    pick(next);
    track?.querySelectorAll('button')[next]?.focus();
  }
</script>

<!-- `data-lg-segmented` tells the glass that what is written here is recoloured by what passes over it. -->
<div class="track" data-body role="radiogroup" aria-label={label} tabindex="-1" data-lg-segmented bind:this={track} onkeydown={key}>
  {#each options as option, index (option.value)}
    <button type="button" id="{id}-{index}" role="radio" data-lg-segment data-selected={index === at ? '' : undefined} aria-checked={index === at} disabled={option.disabled}
      tabindex={index === Math.max(0, at) ? 0 : -1} onclick={() => { if (!jelly.done()) pick(index); }}>
      {#if option.icon}<Icon name={option.icon} />{/if}<Text>{option.label}</Text>
    </button>
  {/each}
</div>

<style>
  .track {
    --lg-segment-selected-color: var(--highlight);
    position: relative;
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    width: 100%;
    height: var(--outer-height, var(--size-control));
    padding: var(--space-tight);
    border-radius: var(--radius-round);
    pointer-events: auto;
    user-select: none;
    -webkit-user-select: none;
  }
  button { position: relative; display: flex; justify-content: center; align-items: center; gap: var(--space-nest); min-width: 0; min-height: 0; margin: 0; padding: 0; border: 0; border-radius: var(--radius-round); background: none; color: inherit; font: inherit; cursor: pointer; }
  /* All of them step back. The glass, or the rule at the end without it, gives the chosen one its ink. */
  button { color: var(--muted); }
  button:disabled { cursor: default; }
  .track:global([data-lg-fallback]) { background: var(--fill-shade); }
  .track:global([data-lg-fallback]) button[data-selected] { background: var(--fill-quiet); color: var(--highlight); }
</style>
