<!--
  A picture cut into the days ahead: days down, times across. A press on a piece picks that moment, and shows its part of the picture.
  The days stay where they are, and the times go past beside them.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { useAnswer } from '../materials/answer.svelte';
  import Shade from '../materials/Shade.svelte';
  import Heads from './Heads.svelte';
  import type { Face } from './note';
  import Text from './Text.svelte';
  let { label, days, times, art, picked, onpick, from, only = false, past, lit, faces = {} }: {
    /** What a screen reader calls all of it. */
    label: string;
    /** From top to bottom. `line` is under its name, like the date. `says` is how it is said together with a time, when that is not its name. */
    days: { id: string; label: string; line?: string; says?: string }[];
    /** From left to right. */
    times: { id: string; label: string }[];
    /** The picture it is cut from. */
    art?: string;
    /** The moments that are picked, each as the `id` of its day, a space, and that of its time. */
    picked: string[];
    /** Hears which one is pressed. */
    onpick?: (moment: string) => void;
    /** The time it starts at. What comes before is there to scroll back to. */
    from?: string;
    /** Which moments are over, so they can't be picked any more. Their pieces are not there. */
    past?: (moment: string) => boolean;
    /** Only the moments that are picked are left, to choose from. */
    only?: boolean;
    /** Of those, the ones that count. The others step back. */
    lit?: string[];
    /** Who can make it, by moment. They stand on its piece. */
    faces?: Record<string, Face[]>;
  } = $props();
  const answers = new Map<string, ReturnType<typeof useAnswer>>();
  const answerOf = (moment: string) => { let one = answers.get(moment); if (!one) answers.set(moment, (one = useAnswer(() => true, () => false))); return one; };
  const has = (moment: string) => picked.includes(moment);
  const rows = $derived(only ? days.filter((day) => times.some((time) => has(`${day.id} ${time.id}`))) : days);
  const columns = $derived(only ? times.filter((time) => days.some((day) => has(`${day.id} ${time.id}`))) : times);
  /** Numbers for its CSS. */
  const given = (all: Record<`--${string}`, number>): Attachment<HTMLElement> => (node) => { for (const [name, value] of Object.entries(all)) node.style.setProperty(name, String(value)); };
  const starts: Attachment<HTMLElement> = (node) => { const to = from === undefined ? undefined : node.querySelector<HTMLElement>(`[data-time="${CSS.escape(from)}"]`); if (to) node.scrollLeft = to.offsetLeft; };
</script>

<div class="week" role="group" aria-label={label}>
  <div class="days"><span></span>{#each rows as { id, label, line } (id)}<span class="day"><Text lines={1}>{label}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}</span>{/each}</div>
  <div class="times" class:only {@attach given({ '--columns': columns.length })} {@attach starts}>
    {#each columns as { id, label } (id)}<span class="top" data-time={id}><Text role="small" quiet counts>{label}</Text></span>{/each}
    {#each rows as day, y (day.id)}{#each columns as time, x (time.id)}{@const moment = `${day.id} ${time.id}`}{@const on = has(moment)}{@const who = faces[moment] ?? []}{@const answer = answerOf(moment)}{@const gone = only ? !on : !on && !!past?.(moment)}
      <button type="button" class="piece" class:gone data-corner aria-pressed={only ? !!lit?.includes(moment) : on} aria-label={[`${day.says ?? day.label}, ${time.label}`, ...who.map(({ name }) => name)].join(', ')} data-answer={answer.steps} {@attach answer.watch} {@attach given({ '--x': x, '--y': y })} disabled={gone} onclick={() => onpick?.(moment)}>
        {#if on && art}<span class="art"><img src={art} alt="" draggable="false" /></span>{/if}
        {#if only && !lit?.includes(moment)}<span class="back"></span>{/if}<span class="tint" data-tint></span>
        {#if who.length}<span class="who"><Shade /><Heads faces={who.slice(0, 3)} small /></span>{/if}
      </button>
    {/each}{/each}
  </div>
</div>

<style>
  /* A part of the next time shows that there is more. by hand: three and a half of them */
  .week { --day: calc(var(--size-control) + var(--space-gap)); --wide: calc((var(--size-panel) - var(--day) - 3 * var(--space-nest)) / 3.5); --side: var(--size-control); display: grid; grid-template-columns: var(--day) minmax(0, 1fr); gap: var(--space-nest); }
  .days, .times { display: grid; gap: var(--space-nest); align-content: start; grid-template-rows: calc(var(--space-gap) + var(--space-nest)); grid-auto-rows: var(--side); }
  .times { --columns: 1; position: relative; grid-template-columns: repeat(var(--columns), var(--wide)); overflow: auto hidden; scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior-x: contain; }
  .only { grid-template-columns: repeat(var(--columns), minmax(var(--wide), 1fr)); }
  .top { display: grid; place-items: center; scroll-snap-align: start; }
  .day { display: grid; align-content: center; }
  .piece { --x: 0; --y: 0; --corner: var(--space-gap); position: relative; padding: 0; border: 0; overflow: hidden; background: var(--fill-quiet); cursor: pointer; }
  .back { background: var(--fill-shade); }
  .gone { visibility: hidden; }
  .art, .who, .back, .tint { position: absolute; inset: 0; }
  /* by hand: one picture over every three times and seven days, and each piece shows the part it stands on */
  .art img { --at: mod(var(--x), 3); --down: mod(var(--y), 7); position: absolute; top: calc(var(--down) * -1 * (var(--side) + var(--space-nest))); left: calc(var(--at) * -1 * (100% + var(--space-nest))); width: calc(100% * 3 + 2 * var(--space-nest)); height: calc(7 * (var(--side) + var(--space-nest))); max-width: none; object-fit: cover; }
  .who { display: grid; place-items: center; }
  .who > :global(.shade) { position: absolute; inset: 0; }
  .who > :global(.heads) { position: relative; }
</style>
