<!-- The movie's picture cut into a week of evenings. A press on a piece offers that moment and shows its part of the picture. Asked, everyone's face lands on what they can make. A concept. -->
<script lang="ts">
  import { Heads, Section, Shade, Stack, Text } from '../../coastal';
  import { clock, movie, wide } from '../spruce/data';
  import People from './People.svelte';
  import { days, faceOf, keyOf, type Plan, type Slot } from './plan.svelte';
  let { plan, alone = false, as }: { plan: Plan; /** Without who comes, which is asked elsewhere. */ alone?: boolean; /** Whoever is asked, who says here which they can make. */ as?: string } = $props();
  const rows = days.slice(0, 6), columns = $derived([0, 1, 2].map((by) => (plan.titles.length > 1 ? 16 * 60 : 19 * 60 + 30) + by * 60)), art = $derived(wide(plan.titles[0] ?? movie));
  const has = (slot: Slot) => plan.offers.some((one) => keyOf(one) === keyOf(slot)), can = (slot: Slot) => plan.votes[keyOf(slot)] ?? [];
  const says = (slot: Slot) => `${rows[slot.day]!.label} at ${clock(slot.at)}`;
</script>

<Stack>
  <div class="week" style:--columns={columns.length} style:--rows={rows.length}>
    <span></span>{#each columns as at (at)}<span class="top"><Text role="small" quiet counts>{clock(at)}</Text></span>{/each}
    {#each rows as { day, short, date, label } (day)}
      <span class="day"><Text>{day === 0 ? 'Tonight' : short}</Text>{#if day}<Text role="small" quiet>{date}</Text>{/if}</span>
      {#each columns as at, x (at)}{@const slot = { day, at }}{@const on = has(slot)}
        <button type="button" class="piece" class:best={as ? can(slot).includes(as) : plan.asked && plan.best && keyOf(plan.best) === keyOf(slot)} class:after={plan.asked} data-corner aria-pressed={as ? can(slot).includes(as) : on} aria-label={`${says(slot)}${can(slot).length ? `, ${can(slot).join(', ')}` : ''}`} style:--x={x} style:--y={day} disabled={plan.asked && !on} onclick={() => (as ? plan.vote(slot, as) : plan.asked ? plan.settle(slot) : plan.offer(slot))}>
          <span class="art" class:on><img src={art} alt="" draggable="false" /></span>
          {#if can(slot).length}<span class="who"><Shade /><Heads faces={can(slot).slice(0, 3).map(faceOf)} small /></span>{/if}
        </button>
      {/each}
    {/each}
  </div>
</Stack>
{#if !plan.asked && !alone}<Section title="Who" list="whole"><People {plan} /></Section>{/if}

<style>
  .week { display: grid; grid-template-columns: calc(var(--size-control) + var(--space-gap)) repeat(var(--columns), 1fr); gap: var(--space-nest); align-items: center; }
  .top { text-align: center; }
  .day { display: grid; }
  .piece { --corner: var(--space-gap); --side: calc(var(--size-control) + var(--space-gap)); --wide: calc((var(--size-panel) - var(--size-control) - var(--space-gap) - var(--columns) * var(--space-nest)) / var(--columns)); position: relative; height: var(--side); padding: 0; border: 0; overflow: hidden; background: var(--fill-quiet); cursor: pointer; transition: opacity var(--motion); }
  .piece:hover { background: color-mix(in srgb, var(--ink) calc(var(--opacity-quiet) + var(--opacity-hover)), transparent); }
  .piece.after { opacity: var(--opacity-shade); }
  .piece.after.best { opacity: 1; }
  .art { position: absolute; inset: 0; opacity: 0; transition: opacity var(--motion); }
  .art.on { opacity: 1; }
  /* One picture over all of them, each showing the part it stands on. */
  .art img { position: absolute; top: calc(var(--y) * -1 * (var(--side) + var(--space-nest))); left: calc(var(--x) * -1 * (var(--wide) + var(--space-nest))); width: calc(var(--columns) * (var(--wide) + var(--space-nest))); height: calc(var(--rows) * (var(--side) + var(--space-nest))); max-width: none; object-fit: cover; }
  .who { position: absolute; inset: 0; display: grid; place-items: center; }
  .who > :global(.shade) { position: absolute; inset: 0; }
  .who > :global(.heads) { position: relative; }
</style>
