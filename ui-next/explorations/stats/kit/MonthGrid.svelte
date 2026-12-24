<!-- A month. A day you lived is full of what you had on; a day still to come has it waiting inside. -->
<script lang="ts" module>
  export type Cell = { day: number; date: Date; art?: string; look?: string; more?: number; when: 'past' | 'today' | 'ahead'; faces?: string[]; name?: string };
</script>
<script lang="ts">
  import { fade } from 'svelte/transition'; import { reduced } from '../../../system/feel';
  let { days, on = null, roomy = false, over = null }: { days: Cell[]; on?: number | null; roomy?: boolean; over?: number | null } = $props();
  const lead = $derived((days[0].date.getDay() + 6) % 7), rows = $derived(Math.ceil((lead + days.length) / 7));
</script>
<div class="month" class:roomy style:--rows={rows}>{#key +days[0].date}<div class="sheet" in:fade={{ duration: reduced() ? 0 : 220 }}>
  {#each Array(lead) as _, i}<span class="none" style:--i={i}></span>{/each}
  {#each days as d (d.day)}<span class="day" data-day={d.day} data-night={d.when === 'past' ? undefined : d.day} data-when={d.when} class:on={on === d.day} class:over={over === d.day} class:has={!!d.art}>
    {#if d.art}<img src={d.art} alt="" draggable="false" style:filter={d.look} />{/if}<b>{d.date.getDate()}</b>
    {#if roomy && d.when !== 'past' && d.name}<span class="name">{d.name}</span>{/if}{#if roomy && d.faces?.length}<span class="faces">{#each d.faces.slice(0, 3) as f}<img src={f} alt="" />{/each}</span>{:else if roomy && d.more}<em>+{d.more}</em>{/if}</span>{/each}
  {#each Array(rows * 7 - lead - days.length) as _}<span class="none"></span>{/each}
</div>{/key}</div>
<style>
  .month { position: absolute; inset: 0; } .sheet { position: absolute; inset: 0; display: grid; grid-template: repeat(var(--rows), minmax(0, 1fr)) / repeat(7, minmax(0, 1fr)); gap: 3px; }
  .day { position: relative; min-width: 0; border-radius: 8px; background: rgb(255 255 255 / .045); overflow: hidden; transition: background .2s, scale var(--move); } .day > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: all var(--move); } [data-when=past].has::after { content: ''; position: absolute; inset: 0; background: radial-gradient(circle at 18px 16px, rgb(0 0 0 / .55), transparent 34px); }
  [data-when=today] > img, [data-when=ahead] > img { inset: auto 5px 5px auto; width: 38%; height: 62%; border-radius: 5px; box-shadow: var(--art-edge), 0 3px 8px rgb(0 0 0 / .5); }
  b { position: absolute; z-index: 1; left: 5px; top: 4px; min-width: 20px; height: 20px; padding-inline: 3px; box-sizing: border-box; display: grid; place-items: center; border-radius: 99px; font: 750 12px/1 var(--font-sans); color: #fff; } .day:not(.has) b { color: rgb(255 255 255 / .62); } .day[data-when=today] b { background: #fff; color: #0b0d13; }
  .on, .over { z-index: 2; box-shadow: 0 0 0 2px #fff, 0 8px 20px rgb(0 0 0 / .5); } .over { background: rgb(255 255 255 / .2); scale: 1.03; }
  .roomy .sheet { gap: 6px; } .roomy .day { border-radius: 16px; } .roomy b { left: 10px; top: 9px; min-width: 26px; height: 26px; font-size: 15px; } .roomy :is([data-when=today], [data-when=ahead]) > img { inset: 10px 10px auto auto; width: auto; height: calc(100% - 44px); aspect-ratio: 2/3; border-radius: 8px; } .name { position: absolute; inset: auto 12px 9px; font: 650 13px/18px var(--font-sans); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .faces { position: absolute; left: 11px; top: 42px; display: flex; } .faces img { width: 22px; height: 22px; border-radius: 50%; box-shadow: 0 0 0 2px #12151d; } .faces img + img { margin-left: -7px; } em { position: absolute; left: 13px; top: 42px; font: 700 12px/16px var(--font-sans); color: rgb(255 255 255 / .7); }
  @container (max-width: 700px) { .roomy .sheet { gap: 3px; } .roomy .day { border-radius: 8px; } .roomy b { left: 4px; top: 4px; min-width: 22px; height: 22px; font-size: 13px; } .name, .faces, em { display: none; } .roomy :is([data-when=today], [data-when=ahead]) > img { inset: auto 5px 5px auto; height: 52%; } }
</style>
