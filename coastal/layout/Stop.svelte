<!-- One place on the line of `Stops`: when it is on the left, a dot on the line, and what stands there. The line runs on to the next one by itself. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Dot from '../elements/Dot.svelte';
  import Text from '../elements/Text.svelte';
  import { lay } from './lay';
  import { useStops } from './line.svelte';
  let { id, says, passed = false, by = 'middle', close = false, full = false, joins, from, to = from, rail, meets, children }: {
    /** For `at` of the `Stops`. */
    id: string;
    /** When it is, or was, in a word or two. */
    says?: string;
    /** It is behind you: its stretch of the line is lit and its dot is filled. */
    passed?: boolean;
    /** Where the dot stands: at the middle of what is there, or at its first line, for a name with more under it. */
    by?: 'middle' | 'top';
    /** The next one belongs to it and stands closer. */
    close?: boolean;
    /** Runs to both edges and has no dot: the line runs into it and out again. For the one you are at, as a `Hero`. */
    full?: boolean;
    /** A line of its own that comes in here from the side, in this colour, like another part of the world. What came along it stands in this stop. */
    joins?: string;
    /** Where it begins on the line of the bar at the foot, for a page that goes with one. */
    from?: number;
    /** And where it ends. */
    to?: number;
    /** The `id` of the line it stands on, of the `rails` of the `Stops`. Without one it only stands beside them, like a heading. */
    rail?: string;
    /** The lines that run into it here. */
    meets?: string[];
    children: Snippet;
  } = $props();
  const at = useStops(), here = $derived(at?.() === id);
</script>

<div class="stop" class:full class:close class:joins={!!joins} data-stop={id} data-from={from} data-to={to} data-rail={rail} data-meets={meets?.length ? meets.join(' ') : undefined} data-by={by} data-lit={passed || undefined} aria-current={here ? 'step' : undefined} {@attach lay({ '--joins': joins })}>
  {#if !full}
    <span class="when">{#if says}<Text role="small" quiet counts>{says}</Text>{/if}</span>
    {#if joins}<span class="curve"></span>{:else}<span class="dot"><Dot full={passed || here} /></span>{/if}
  {/if}
  <div class="what">{@render children()}</div>
</div>

<style>
  .stop { --joins: var(--ink); --when: var(--size-control); --line: calc(var(--space-edge) + var(--when) + var(--space-nest) + (var(--space-nest) - var(--size-line)) / 2); --dot: calc((100% - var(--space-section)) / 2); --lit: var(--fill-quiet); position: relative; display: grid; grid-template-columns: var(--when) var(--outer-rail, var(--space-nest)) minmax(0, 1fr); column-gap: var(--space-nest); align-items: center; padding: 0 var(--space-edge) var(--space-section); scroll-margin-top: calc(var(--reach-blur) + var(--space-section)); }
  .close { --dot: calc((100% - var(--space-gap)) / 2); padding-bottom: var(--space-gap); }
  [data-by='top'] { --dot: calc(var(--size-icon) / 2 + var(--space-tight) / 2); align-items: start; }
  [data-lit] { --lit: var(--ink); }
  .when { min-width: 0; text-align: end; white-space: nowrap; }
  [data-by='top'] > :is(.when, .dot) { display: grid; align-content: center; height: calc(var(--size-icon) + var(--space-tight)); }
  .dot { display: grid; }
  /* by hand: a wide card gets no wider than what the line leaves of the screen */
  .what { --outer-card: min(var(--size-card), calc((100vw - 2 * var(--space-edge) - var(--when) - var(--outer-rail, var(--space-nest)) - 2 * var(--space-nest)) / (var(--shape-wide)))); grid-column: 3; min-width: 0; padding-inline-start: var(--space-nest); }
  /* The line itself, in two halves that leave the dot free. */
  .stop:not(.full)::before, .stop:not(.full)::after { content: ''; position: absolute; left: var(--line); width: var(--size-line); background: var(--lit); transition: background var(--motion); }
  .stop::before { top: 0; bottom: calc(100% - var(--dot) + var(--space-nest)); }
  .stop::after { top: calc(var(--dot) + var(--space-nest)); bottom: 0; }
  .stop:first-child::before, .stop:last-child::after { content: none; }
  /* What joins has no dot, so the line passes it and takes up the other one below it. */
  .joins::before { bottom: 0; }
  .joins::after { content: none; }
  .curve { position: absolute; left: var(--line); top: var(--dot); bottom: 0; width: var(--space-gap); border: solid var(--joins); border-width: var(--size-line) 0 0 var(--size-line); border-start-start-radius: var(--radius); }
  .full { grid-template-columns: minmax(0, 1fr); padding: 0 0 var(--space-section); }
  .full > .what { grid-column: 1; padding: 0; }
  .full:not(:last-child)::after { content: ''; position: absolute; left: var(--line); top: calc(100% - var(--space-section)); bottom: 0; width: var(--size-line); background: var(--lit); }
  /* Beside several lines, those are drawn by the `Stops`. */
  :global(.rails) > .stop::before, :global(.rails) > .stop::after, :global(.rails) > .full:not(:last-child)::after { content: none; }
  :global(.rails) > .stop > .dot { visibility: hidden; }
</style>
