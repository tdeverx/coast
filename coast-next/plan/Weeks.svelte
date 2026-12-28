<!-- The movie's picture cut into the evenings ahead: days down, times across. A press on a piece picks that moment and shows its part of the picture. One is the time, several let everyone choose. It goes on to earlier and later times by scrolling across, and to more days at its foot. Asked, only what is offered is left, and everyone's face lands on what they can make. A concept. -->
<script lang="ts">
  import { Cell, Cells, Heads, Shade, Text } from '../../coastal';
  import type { Attachment } from 'svelte/attachments';
  import { clock, movie, wide } from '../spruce/data';
  import { ahead, clocked, faceOf, keyOf, type Plan, type Slot } from './plan.svelte';
  let { plan, as, wish }: { plan: Plan; /** Whoever is asked, who says here which they can make. */ as?: string; /** Whoever would rather have another time, which they pick here. */ wish?: string } = $props();
  const week = 7, all = Array.from({ length: 31 }, (_, i) => 9 * 60 + i * 30), art = $derived(wide(plan.titles[0] ?? movie)), asked = $derived(plan.asked && !wish);
  let shown = $state(week);
  const picked = $derived(wish ? (plan.wish ? [plan.wish] : []) : plan.picked), has = (slot: Slot) => picked.some((one) => keyOf(one) === keyOf(slot)), can = (slot: Slot) => (wish ? [] : plan.votes[keyOf(slot)] ?? []);
  const rows = $derived(asked ? ahead.filter(({ day }) => picked.some((one) => one.day === day)) : ahead.slice(0, Math.max(shown, week * Math.ceil(((picked.at(-1)?.day ?? 0) + 1) / week))));
  const columns = $derived(asked ? all.filter((at) => picked.some((one) => one.at === at)) : all);
  const best = (slot: Slot) => (as ? can(slot).includes(as) : !!plan.best && keyOf(plan.best) === keyOf(slot));
  /** Starts at the evening, or in the afternoon for a whole night. */
  const starts: Attachment<HTMLElement> = (node) => { const at = (wish ? plan.at : picked[0]?.at) ?? (plan.titles.length > 1 ? 16 * 60 : 19 * 60 + 30), to = node.querySelector<HTMLElement>(`[data-at="${at}"]`); if (to) node.scrollLeft = to.offsetLeft; };
  const press = (slot: Slot) => { if (wish) plan.wish = has(slot) ? undefined : { name: wish, ...slot }; else if (as) plan.vote(slot, as); else if (asked) plan.settle(slot); else plan.picks(slot); };
</script>

<div class="when">
  <div class="week" role="group" aria-label="When">
    <div class="days"><span></span>{#each rows as { day, short, date } (day)}<span class="day"><Text>{day === 0 ? 'Tonight' : short}</Text>{#if day}<Text role="small" quiet>{date}</Text>{/if}</span>{/each}</div>
    <div class="times" class:few={asked} style:--columns={columns.length} {@attach starts}>
      {#each columns as at (at)}<span class="top" data-at={at}><Text role="small" quiet counts>{clock(at)}</Text></span>{/each}
      {#each rows as { day }, y (day)}{#each columns as at, x (at)}{@const slot = { day, at }}{@const on = has(slot)}
        <button type="button" class="piece" class:best={asked && best(slot)} class:after={asked} class:gone={asked && !on} data-corner aria-pressed={as ? best(slot) : on} aria-label={`${clocked(slot)}${can(slot).length ? `, ${can(slot).join(', ')}` : ''}`} style:--x={x} style:--y={y} disabled={asked && !on} onclick={() => press(slot)}>
          {#if on}<span class="art"><img src={art} alt="" draggable="false" /></span>{/if}
          {#if can(slot).length}<span class="who"><Shade /><Heads faces={can(slot).slice(0, 3).map(faceOf)} small /></span>{/if}
        </button>
      {/each}{/each}
    </div>
  </div>
  {#if !asked && rows.length < ahead.length}<Cells><Cell icon="down" label="More days" onclick={() => (shown = Math.min(ahead.length, rows.length + week))} /></Cells>{/if}
</div>

<style>
  .when { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); }
  /* The days stay, and the times go past beside them. A piece of the next time shows that there is more. */
  .week { --days: calc(var(--size-control) + var(--space-gap)); --wide: calc((var(--size-panel) - var(--days) - 3 * var(--space-nest)) / 3.5); --side: var(--size-control); display: grid; grid-template-columns: var(--days) minmax(0, 1fr); gap: var(--space-nest); }
  .days, .times { display: grid; gap: var(--space-nest); align-content: start; grid-auto-rows: var(--side); grid-template-rows: calc(var(--space-gap) + var(--space-nest)); }
  .times { position: relative; grid-template-columns: repeat(var(--columns), var(--wide)); overflow: auto hidden; scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior-x: contain; }
  .times.few { grid-template-columns: repeat(var(--columns), minmax(var(--wide), 1fr)); }
  .top { display: grid; place-items: center; scroll-snap-align: start; }
  .day { display: grid; align-content: center; }
  .piece { --corner: var(--space-gap); position: relative; padding: 0; border: 0; overflow: hidden; background: var(--fill-quiet); cursor: pointer; transition: opacity var(--motion); }
  .piece:hover { background: color-mix(in srgb, var(--ink) calc(var(--opacity-quiet) + var(--opacity-hover)), transparent); }
  .piece.after { opacity: var(--opacity-shade); }
  .piece.after.best { opacity: 1; }
  .piece.gone { visibility: hidden; }
  .art { position: absolute; inset: 0; }
  /* One picture over every three times and seven days, each showing the part it stands on. */
  .art img { --at: mod(var(--x), 3); --down: mod(var(--y), 7); position: absolute; top: calc(var(--down) * -1 * (var(--side) + var(--space-nest))); left: calc(var(--at) * -1 * (100% + var(--space-nest))); width: calc(300% + 2 * var(--space-nest)); height: calc(7 * (var(--side) + var(--space-nest))); max-width: none; object-fit: cover; }
  .who { position: absolute; inset: 0; display: grid; place-items: center; }
  .who > :global(.shade) { position: absolute; inset: 0; }
  .who > :global(.heads) { position: relative; }
</style>
