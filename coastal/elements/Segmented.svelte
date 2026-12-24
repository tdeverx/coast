<!-- One of a few, side by side. The mark slides to the one you pick. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { useSpring } from '../materials/spring';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  let { label, options, value = $bindable() }: {
    /** For a screen reader. */
    label: string;
    options: { value: string; label: string }[];
    value: string;
  } = $props();
  const at = $derived(Math.max(0, options.findIndex((option) => option.value === value)));
  let track = $state<HTMLDivElement>();
  const mark = useSpring('push', untrack(() => at), paint);
  function paint() {
    track?.style.setProperty('--at', mark.value.toFixed(4));
    track?.style.setProperty('--count', String(options.length));
  }
  $effect(() => {
    void [track, options];
    const to = at;
    untrack(() => { paint(); if (mark.value !== to) mark.to(to); });
  });
  $effect(() => () => mark.stop());
  function key(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (at + step + options.length) % options.length;
    value = options[next].value;
    track?.querySelectorAll<HTMLElement>('button')[next]?.focus();
  }
</script>

<Surface shape="round" nest>
  <div class="track" role="radiogroup" aria-label={label} tabindex="-1" bind:this={track} onkeydown={key}>
    <div class="mark"></div>
    {#each options as option (option.value)}
      <button type="button" role="radio" aria-checked={option.value === value} tabindex={option.value === value ? 0 : -1} onclick={() => (value = option.value)}><Text quiet={option.value !== value}>{option.label}</Text></button>
    {/each}
  </div>
</Surface>

<style>
  .track { --at: 0; --count: 1; position: relative; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); width: 100%; height: var(--outer-height, var(--size-control)); }
  .mark { position: absolute; inset-block: 0; left: 0; width: calc(100% / var(--count)); translate: calc(var(--at) * 100%); border-radius: var(--radius-round); background: var(--fill-quiet); }
  button { position: relative; padding: 0; border: 0; border-radius: var(--radius-round); background: none; font: inherit; text-align: center; cursor: pointer; }
</style>
