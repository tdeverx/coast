<!-- The steps something takes until it is there, on one line down: who did what and when. The line is filled as far as it is. -->
<script module lang="ts">
  import type { IconName } from './Icon.svelte';
  export type Step = { name: string; /** Who, when or how much, under the name. */ line?: string; icon: IconName };
</script>
<script lang="ts">
  import { useMotion } from '../materials/linked.svelte';
  import Icon from './Icon.svelte';
  import Text from './Text.svelte';
  let { steps, at, label }: {
    steps: Step[];
    /** How far it is, in steps: 2.5 is halfway from the third to the fourth. */
    at: number;
    /** What a screen reader calls them together. */
    label: string;
  } = $props();
  const { follow } = useMotion(), now = $derived(Math.min(steps.length - 1, Math.floor(at)));
</script>

<ol aria-label={label}>
  {#each steps as { name, line, icon }, i (i)}
    <li aria-current={now === i ? 'step' : undefined} {@attach follow('--full', () => Math.min(1, Math.max(0, at - i)), 'push', '')} {@attach follow('--here', () => (at >= i ? 1 : 0), 'push', '')}>
      <span class="dot"><Icon name={icon} /></span>
      <span class="words"><Text role={now === i ? 'title' : 'body'} quiet={i > now}>{name}</Text>{#if line}<Text quiet counts>{line}</Text>{/if}</span>
    </li>
  {/each}
</ol>

<style>
  ol { list-style: none; margin: 0; padding: 0; }
  /* How much of the line after it is filled, and whether it was reached. by hand: as high as two controls, so there is a line to fill between the words */
  li { --full: 0; --here: 0; position: relative; display: flex; gap: var(--space-gap); min-height: calc(2 * var(--size-control)); }
  li:last-child { min-height: 0; }
  li:not(:last-child)::before { content: ''; position: absolute; left: calc(var(--size-control) / 2 - var(--space-tight) / 2); top: calc(var(--size-control) + var(--space-tight)); bottom: var(--space-tight); width: var(--space-tight); border-radius: var(--radius-round); background: linear-gradient(var(--ink), var(--ink)) no-repeat top / 100% calc(var(--full) * 100%), var(--fill-quiet); }
  .dot { flex: none; display: grid; place-items: center; width: var(--size-control); height: var(--size-control); border-radius: var(--radius-round); background: color-mix(in srgb, var(--ink) calc(var(--here) * 100%), var(--fill-quiet)); color: color-mix(in srgb, var(--canvas) calc(var(--here) * 100%), var(--ink)); }
  /* The first line of the words stands level with the icon. */
  .words { display: grid; align-content: start; gap: var(--space-tight); min-width: 0; padding-top: calc((var(--size-control) - 1lh) / 2); font: var(--text-body); }
</style>
