<!--
  Steps under each other with a line from each to the next, on a sheet that goes on sideways. Where a step has several ways on, they stand side by side and each goes its own way.
  The steps find their own places, so nobody has to tidy up and every distance stays the same.
-->
<script lang="ts" generics="T extends FlowStep">
  import { untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import Text from '../elements/Text.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import { together } from '../materials/together';
  import type { FlowPlace, FlowStep, FlowWay } from './flow';
  let { label, steps, lit, add, children }: {
    /** For a screen reader. */
    label: string;
    /** From the top down. After one with `ways` nothing follows, what comes next stands in those. */
    steps: T[];
    /** What something passed on its way, by the ids of steps and by `step/way`. Those lines are bright. See `passed`. */
    lit?: ReadonlySet<string>;
    /** `Cell`s for what can come in at a place. Every line then gets a plus that opens them. */
    add?: Snippet<[place: FlowPlace]>;
    /** Draws a step, one panel wide. */
    children: Snippet<[step: T]>;
  } = $props();
  const { arrive } = useMotion();
  let there = false;
  $effect(() => { there = true; });
  /** The first step stands in the middle, and what is looked at stays put when the sheet gets wider. */
  const middle: Attachment<HTMLElement> = (view) => {
    let wide = 0;
    const read = () => {
      const now = view.scrollWidth;
      if (now === wide) return;
      view.scrollLeft += wide ? (now - wide) / 2 : (now - view.clientWidth) / 2;
      wide = now;
    };
    const leave = together(view, read), stop = resized(read, view.firstElementChild as HTMLElement);
    return () => { leave(); stop(); };
  };
  const is = (id: string) => !!lit?.has(id);
  /** Whether the line from the middle to the way that was taken runs over this half of another. */
  const over = (step: T, half: number) => {
    const taken = step.ways!.findIndex((way) => is(`${step.id}/${way.id}`)), middle = (step.ways!.length - 1) / 2;
    return taken >= 0 && half > Math.min(taken, middle) && half < Math.max(taken, middle);
  };
</script>

{#snippet join(place: FlowPlace, on: boolean, name?: string, last = false)}
  <div class="join">
    {#if !place.way}<span class="line" class:on></span>{/if}
    {#if add}{#snippet menu()}{@render add(place)}{/snippet}<Button size="small" bare={!name} icon="plus" label={name ?? 'Add a step here'} {menu} />{:else if name}<div class="name"><Text role="small" quiet={!on}>{name}</Text></div>{/if}
    {#if !last}<span class="line" class:on></span>{/if}
  </div>
{/snippet}

{#snippet column(steps: T[], from?: { step: T; way: FlowWay })}
  {#if from && (add || steps.length || from.way.label)}{@render join({ after: from.step.id, way: from.way.id }, is(`${from.step.id}/${from.way.id}`), from.way.label, !steps.length)}{/if}
  {#each steps as step, i (step.id)}
    <div class="step" role="listitem" {@attach arrive(() => untrack(() => there))}>{@render children(step)}</div>
    {#if step.ways?.length}
      <span class="line" class:on={step.ways.some((way) => is(`${step.id}/${way.id}`))}></span>
      <div class="ways">{#each step.ways as way, i (way.id)}<div class="way" role="list" aria-label={way.label}>
        <div class="turn" class:on={is(`${step.id}/${way.id}`)}><span class:over={over(step, i - 0.25)}></span><span class:over={over(step, i + 0.25)}></span></div>
        {@render column(way.steps as T[], { step, way })}
      </div>{/each}</div>
    {:else if i < steps.length - 1 || add}{@render join({ after: step.id }, i < steps.length - 1 && is(step.id) && is(steps[i + 1].id), undefined, i === steps.length - 1)}{/if}
  {/each}
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_tabindex (it scrolls, so the keyboard has to reach it) -->
<div class="view" role="group" aria-label={label} tabindex="0" {@attach middle}><div class="sheet" role="list">{@render column(steps)}</div></div>

<style>
  /* What scrolls cuts off what stands out of it, so there is room for glass that lifts. It takes no space. */
  .view { margin-block: calc(-1 * var(--space-gap)); margin-inline: calc(-1 * var(--space-edge)); padding-block: var(--space-gap); overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none; pointer-events: auto; }
  /* Glass draws a little past itself. That is cut off here, or there would be something to scroll to. */
  .sheet { box-sizing: border-box; width: max-content; min-width: 100%; padding-inline: var(--space-edge); overflow-x: clip; }
  .sheet, .way { display: flex; flex-direction: column; align-items: center; }
  .step { width: min(var(--size-panel), calc(100vw - 2 * var(--space-edge))); }
  .join { display: flex; flex-direction: column; align-items: center; }
  .name { padding-block: var(--space-tight); }
  .line, .turn { --wire: color-mix(in srgb, var(--ink) var(--opacity-off), transparent); }
  .on { --wire: var(--ink); }
  .turn > span { --across: color-mix(in srgb, var(--ink) var(--opacity-off), transparent); }
  .turn > .over { --across: var(--ink); }
  .line { width: var(--size-line); height: var(--space-gap); background: var(--wire); transition: background var(--motion); }
  .ways { display: flex; align-items: start; gap: var(--space-gap); }
  /* From the line above to the middle of this way: across half the gap on either side, and down at the ends with a corner. */
  .turn { display: grid; grid-template-columns: 1fr 1fr; align-self: stretch; height: var(--space-gap); margin-inline: calc(var(--space-gap) / -2); }
  .turn > span { --corner: var(--space-gap); box-sizing: border-box; border: 0 solid var(--wire); border-block-start: var(--size-line) solid var(--across); }
  .way:first-child > .turn > :first-child, .way:last-child > .turn > :last-child { border-block-start-width: 0; }
  .turn > :first-child { margin-inline-end: calc(var(--size-line) / -2); border-inline-end-width: var(--size-line); }
  .turn > :last-child { margin-inline-start: calc(var(--size-line) / -2); }
  .way:first-child > .turn > :first-child { border-inline-end-width: 0; }
  .way:first-child > .turn > :last-child { border-inline-start-width: var(--size-line); border-start-start-radius: var(--corner); }
  .way:last-child > .turn > :first-child { border-start-end-radius: var(--corner); }
</style>
