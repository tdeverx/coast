<!--
  Days that fill the screen from edge to edge, seven beside each other, each a window on what is on. One week of them is as high as the screen, and a month shares that height.
  A day is pressed as a whole, and in a single week so is each thing on it. On a phone a single week stands on its side, a line for every day.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import Shade from '../materials/Shade.svelte';
  import { screen } from '../tokens/screen';
  import Text from './Text.svelte';
  type On = { id: string; name: string; line?: string; wide?: string; tall?: string };
  let { label, days, onday, onopen }: {
    /** What a screen reader calls all of it, like the month. */
    label: string;
    /** Whole weeks of them, in order. `name` is its weekday, `says` how it is said in full. `aside`: it belongs to the month before or after, so it only says its number. `on` is what is on, the one that matters most first. */
    days: { id: string; name: string; number: number; says: string; today?: boolean; aside?: boolean; on: On[] }[];
    /** A day is pressed. */
    onday: (id: string) => void;
    /** One of the things in a single week is pressed. */
    onopen: (id: string) => void;
  } = $props();
  /** by hand: the days of a week */
  const WEEK = 7;
  /** by hand: from here on they share a week's day so many ways that they lie down */
  const LYING = 3;
  const rows = $derived(Math.max(1, Math.ceil(days.length / WEEK))), week = $derived(rows === 1);
  /** by hand: what fits beside each other in a day of a month */
  const most = $derived(screen.phone ? (week ? 2 : 1) : week ? 4 : 2);
  const answers = new Map<string, ReturnType<typeof useAnswer>>();
  const answerOf = (id: string) => { let one = answers.get(id); if (!one) answers.set(id, (one = useAnswer(() => true, () => false))); return one; };
  /** A number for its CSS. */
  const given = (name: `--${string}`, value: () => number): Attachment<HTMLElement> => (node) => { $effect(() => { node.style.setProperty(name, String(value())); }); };
  /** The picture whose shape is nearest to that of its place. */
  const artOf = ({ wide, tall }: On, many: number) => ((week ? !screen.phone && many < LYING : screen.phone || many > 1) ? tall ?? wide : wide ?? tall);
</script>

{#snippet hit(id: string, says: string, onclick: () => void)}{@const answer = answerOf(id)}<button type="button" data-hit data-tint data-answer={answer.steps} {@attach answer.watch} aria-label={says} {onclick}></button>{/snippet}

<div class="days" class:week class:phone={screen.phone} role="group" aria-label={label} {@attach given('--rows', () => rows)}>
  {#each days as { id, name, number, says, today, aside, on }, i (id)}
    <div class="day" data-ink={inkOf(0, aside, true)} class:first={i < WEEK} class:last={i >= days.length - WEEK} class:top={!i} class:end={i === days.length - 1}>
      <div class="on">{#each aside ? [] : on.slice(0, most) as one (one.id)}<div class="one">
        {#if artOf(one, on.length)}<img data-cover="out" src={artOf(one, on.length)} alt="" draggable="false" loading="lazy" />{/if}<span class="dark"><Shade /></span>
        {#if week}{@render hit(one.id, `${one.name}, ${says}`, () => onopen(one.id))}<span class="says"><Text lines={2}>{one.name}</Text>{#if one.line}<Text role="small" quiet lines={1}>{one.line}</Text>{/if}</span>{/if}
      </div>{/each}</div>
      {#if !week || !on.length}{@render hit(id, [says, ...(aside ? [] : on).map(({ name }) => name)].join(', '), () => onday(id))}{/if}
      <span class="head"><Text role="title" counts quiet={!on.length && !today}>{number}</Text>{#if week || i < WEEK || today}<Text role="small" quiet={!today} lines={1}>{today ? 'Today' : name}</Text>{/if}</span>
      {#if !week && !screen.phone && !aside && on.length}<span class="says"><Text role="small" lines={1}>{on[0]!.name}</Text>{#if on.length > 1}<Text role="small" quiet lines={1}>{on.length > 2 ? `and ${on.length - 1} more` : on[1]!.name}</Text>{/if}</span>{/if}
    </div>
  {/each}
</div>

<style>
  /* The controls of the app lie over the first and the last line of it, so those are higher by as much. */
  .days { --rows: 1; --over: calc(var(--space-edge) + var(--size-control)); --foot: calc(var(--space-edge) + var(--size-control)); --each: calc((100svh - var(--over) - var(--foot)) / var(--rows)); display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); grid-auto-rows: var(--each); height: 100svh; }
  .day { position: relative; overflow: hidden; min-width: 0; --inset: var(--space-gap); }
  .phone .day { --inset: var(--space-nest); }
  .days:not(.phone.week) .first { height: calc(var(--each) + var(--over)); }
  .days:not(.phone.week) .last { height: calc(var(--each) + var(--foot)); }
  .days:not(.phone.week) .first.last { height: 100svh; }
  .days { grid-template-rows: calc(var(--each) + var(--over)); }
  .on { position: absolute; inset: 0; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }
  .week .on { grid-auto-flow: row; grid-auto-rows: minmax(0, 1fr); }
  .one { position: relative; overflow: hidden; min-width: 0; }
  .dark { position: absolute; inset: 0; pointer-events: none; }
  .head { position: absolute; inset: var(--inset) auto auto var(--inset); display: flex; align-items: baseline; gap: var(--space-nest); pointer-events: none; }
  .phone .head { gap: var(--space-tight); flex-direction: column; }
  .first .head { top: calc(var(--over) + var(--inset)); }
  .says { position: absolute; inset: auto var(--inset) var(--inset); display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-tight); pointer-events: none; }
  .last > .says, .week:not(.phone) .one:last-child .says { bottom: calc(var(--foot) + var(--inset)); }
  /* On its side: seven lines, each as wide as the screen. */
  /* by hand: the seven days of a week */
  .phone.week { --line: calc(var(--each) / 7); }
  .phone.week { grid-template: calc(var(--line) + var(--over)) repeat(5, var(--line)) calc(var(--line) + var(--foot)) / minmax(0, 1fr); }
  .phone.week .on { grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); grid-auto-rows: auto; }
  .phone.week .head { top: var(--inset); left: var(--space-edge); }
  .phone.week .top .head { top: calc(var(--over) + var(--inset)); }
  .phone.week .says { inset: auto var(--inset) var(--inset) calc(var(--size-control) + var(--space-edge)); }
  .phone.week .one + .one .says { left: var(--inset); }
  .phone.week .end .says { bottom: calc(var(--foot) + var(--inset)); }
</style>
