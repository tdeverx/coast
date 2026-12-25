<!-- A month. A day that was is full of what you had on, one still to come has it waiting inside. -->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import Heads from '../elements/Heads.svelte';
  import Text from '../elements/Text.svelte';
  import { resized } from '../materials/resized';
  import Shade from '../materials/Shade.svelte';
  import { column, weekday, type ChartDay } from './data';
  let { days, on, over, names = false }: {
    /** All of its days. */
    days: ChartDay[];
    /** The chosen day. */
    on?: number;
    /** Something is held over this one. */
    over?: number;
    /** The days of the week along the top. */
    names?: boolean;
  } = $props();
  /** Room for words in a day, counted in controls. */
  let roomy = $state(false);
  // by hand: seven days across, and a day wider than 2.2 controls has room for a picture and words
  const measure: Attachment<HTMLElement> = (node) => resized(() => { roomy = node.clientWidth / 7 > 2.2 * parseFloat(getComputedStyle(node).getPropertyValue('--size-control')); }, node);
  // by hand: days in a week
  const lead = $derived(column(days[0].date)), rows = $derived(Math.ceil((lead + days.length) / 7));
</script>

<span class="month" class:roomy class:names style:--rows={rows} {@attach measure}>
  <!-- by hand: days in a week -->
  {#if names}{#each days.slice((7 - lead) % 7, ((7 - lead) % 7) + 7) as { date, at } (at)}<span class="name"><Text role="small" quiet>{weekday(date)}</Text></span>{/each}{/if}
  {#if lead}<span style:--lead={lead} class="lead"></span>{/if}
  {#each days as { at, date, when, things } (at)}{@const first = (when === 'today' && things.find(({ wait }) => wait)) || things[0]}{@const full = when === 'past' && !!first}
    <span class="day" class:full class:on={on === at} class:over={over === at} data-corner data-i={at} data-drop={when === 'past' ? undefined : at}>
      {#if first}<span class="art" data-corner={full ? undefined : true}><img src={first.art} alt="" draggable="false" />{#if full}<Shade edge="top" />{/if}</span>{/if}
      <span class="date" class:today={when === 'today'}><Text role="small" quiet={!first && when !== 'today'}>{date.getDate()}</Text></span>
      {#if roomy && !full && first}<span class="says"><Text role="small" lines={1}>{first.name}</Text></span>{#if first.faces}<span class="faces"><Heads small faces={first.faces.slice(0, 3)} /></span>{/if}{/if}
    </span>
  {/each}
</span>

<style>
  /* by hand: the weeks most months have, until the month says how many */
  .month { --rows: 5; --in: var(--space-tight); position: absolute; inset: 0; display: grid; grid-template: repeat(var(--rows), minmax(0, 1fr)) / repeat(7, minmax(0, 1fr)); gap: var(--space-tight); }
  .names { grid-template-rows: auto repeat(var(--rows), minmax(0, 1fr)); }
  .roomy { --in: var(--space-nest); }
  .name { padding: 0 var(--in) var(--space-tight); }
  .lead { --lead: 1; grid-column: span var(--lead); }
  .day { --corner: var(--outer-corner, var(--radius)); --side: var(--size-control); position: relative; min-width: 0; background: var(--fill-quiet); }
  .art { position: absolute; inset: 0; border-radius: inherit; overflow: clip; }
  /* by hand: the cover leaves the room over it to the date */
  .day:not(.full) > .art { inset: auto var(--in) var(--in) auto; height: calc(100% * 0.62); aspect-ratio: var(--shape-poster); --corner: max(var(--space-tight), calc(var(--outer-corner, var(--radius)) - var(--in))); --side: var(--size-control); }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .date { position: absolute; left: var(--in); top: var(--in); display: grid; place-items: center; min-width: var(--size-icon); height: var(--size-icon); border-radius: var(--radius-round); }
  .today { background: var(--ink); color: var(--canvas); }
  /* by hand: the words end before the cover begins */
  .says { position: absolute; inset: auto calc(100% * 0.4) var(--in) var(--space-nest); }
  .faces { position: absolute; left: var(--space-nest); top: calc(2 * var(--in) + var(--size-icon)); }
  .on, .over { outline: var(--size-line) solid var(--ink); }
</style>
