<!-- A month that fills in as you live it. Days behind you are covered by what you had on. Days ahead hold
     small covers standing in their corner, waiting. -->
<script lang="ts">
  import { fade } from 'svelte/transition'; import { useMoves, reduced } from '../../../../system/feel'; import { scrubbing, type Scrub } from '../scrub.svelte'; import { apart, monday, sameDay, type CalendarDay } from './days';
  let { days, today, scrub, way = 1, room = 88, label, said }: { days: CalendarDay[]; today: Date; scrub: Scrub; way?: number; room?: number; label: string; said: (i: number) => string } = $props();
  const moves = useMoves(); let width = $state(700); const fit = (n: number) => slim ? 1 : n > 3 ? 2 : 3; const lead = $derived(monday(days[0].date)), rows = $derived(Math.ceil((lead + days.length) / 7)), h = $derived(width < 500 ? width / 7 * 1.12 : room), slim = $derived(width < 500), at = $derived(scrub.at), letters = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const find = (x: number, y: number) => { const k = Math.floor(y / h) * 7 + Math.min(6, Math.max(0, Math.floor(x / (width / 7)))) - lead; return k < 0 || k >= days.length || y < 0 ? null : k; };
</script>
<div class="month">
  <div class="names" aria-hidden="true">{#each letters as l}<span>{slim ? l[0] : l}</span>{/each}</div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="plot" bind:clientWidth={width} style:height={`${rows * h}px`} role="slider" tabindex="0" aria-label={label} aria-valuemin="1" aria-valuemax={days.length} aria-valuenow={(at ?? 0) + 1} aria-valuetext={said(at ?? 0)} {@attach scrubbing({ scrub, count: () => days.length, find, step: (f, k) => f + ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[k] ?? 0) })}>
    {#key +days[0].date}<div class="sheet" in:moves.arrive={{ x: 46 * way, y: 0 }} out:fade={{ duration: reduced() ? 0 : 120 }}>
      {#each days as d, i (i)}{@const k = i + lead}{@const gone = apart(d.date, today) < 0}{@const now = sameDay(d.date, today)}{@const plan = d.entries.find(e => e.faces?.length)}
        <span class="day" class:gone class:now class:lit={at === i} class:off={!d.entries.length} style:left={`${k % 7 / 7 * 100}%`} style:top={`${Math.floor(k / 7) * h}px`} style:height={`${h}px`}><span class="cell">
          {#if gone}{#each d.entries.slice(0, 3) as e, j}<img class="lived" src={e.art} alt="" draggable="false" style:filter={e.look} style:flex={j ? '0 0 15%' : '1 1 0'} />{/each}
          {:else}<span class="ahead">{#each d.entries.slice(0, fit(d.entries.length)) as e}<img src={e.art} alt="" draggable="false" style:filter={e.look} />{/each}</span>{#if plan && !slim}<span class="with">{#each plan.faces!.slice(0, 2) as f}<img src={f} alt="" />{/each}</span>{/if}{/if}
          <b>{d.date.getDate()}</b>{#if !gone && d.entries.length > fit(d.entries.length)}<em>+{d.entries.length - fit(d.entries.length)}</em>{/if}
        </span></span>{/each}
    </div>{/key}
  </div>
</div>
<style>
  .names { display: grid; grid-template-columns: repeat(7, 1fr); height: 28px; color: var(--chart-quiet); } .names span { padding-left: 10px; line-height: 20px; } .sheet { position: absolute; inset: 0; } .day { position: absolute; width: calc(100% / 7); padding: 3px; pointer-events: none; }
  .cell { position: relative; display: flex; gap: 2px; width: 100%; height: 100%; border-radius: 12px; overflow: hidden; background: rgb(255 255 255 / .045); box-shadow: inset 0 0 0 1px rgb(255 255 255 / .07); transition: transform var(--move), box-shadow .16s; } .off .cell { background: rgb(255 255 255 / .02); } .lit .cell { box-shadow: 0 0 0 2px #fff, 0 8px 20px rgb(0 0 0 / .5); transform: scale(1.04); } .lit { z-index: 2; }
  .lived { min-width: 0; height: 100%; object-fit: cover; } .gone:not(.off) .cell::after { content: ''; position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(155deg, rgb(0 0 0 / .5), transparent 42%); box-shadow: inset 0 0 0 1px rgb(255 255 255 / .14); }
  b { position: absolute; z-index: 1; left: 5px; top: 5px; min-width: 24px; height: 24px; padding-inline: 4px; display: grid; place-items: center; border-radius: 99px; font: 800 13px/1 var(--chart-family); color: #fff; } .off b { color: rgb(255 255 255 / .5); } .now b { background: #fff; color: #0c0f16; }
  .ahead { position: absolute; left: 8px; bottom: 8px; display: flex; gap: 4px; } .ahead img { width: 27px; height: 36px; border-radius: 5px; object-fit: cover; box-shadow: var(--chart-art-edge), 0 3px 8px rgb(0 0 0 / .5); } .with { position: absolute; right: 7px; top: 6px; display: flex; } .with img { width: 22px; height: 22px; border-radius: 50%; box-shadow: 0 0 0 2px #161922; } .with img + img { margin-left: -7px; } em { position: absolute; right: 8px; bottom: 9px; font: 700 12px/16px var(--chart-family); color: var(--chart-quiet); }
  @container (max-width: 560px) { .names span { padding: 0; text-align: center; } .day { padding: 1.500px; } .cell { border-radius: 9px; } b { left: 2px; top: 2px; min-width: 20px; height: 20px; font-size: 12px; } .ahead { left: auto; right: 4px; bottom: 4px; } .ahead img { width: 20px; height: 26px; border-radius: 4px; } em { left: 5px; right: auto; bottom: 5px; font-size: 11px; } }
</style>
