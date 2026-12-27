<!-- The last weeks as one line of days. Days in a row are one long pill of what was watched, and where one was missed the pill splits. Nothing is counted down or lost. Today has a place that is still open. -->
<script lang="ts">
  import { Icon, Swap, Text } from './kit';
  type Day = { id: string; day: string; name: string; line: string; art?: string };
  let { days, onopen }: { days: Day[]; onopen: (id: string) => void } = $props();
  let on = $state<number>(), watched = $state(false);
  const last = $derived(days.length - 1), has = (i: number) => (i === last ? watched : !!days[i]?.art);
  const runs = $derived(days.reduce<number[][]>((all, _, i) => { if (has(i)) { if (i && has(i - 1) && all.length) all.at(-1)!.push(i); else all.push([i]); } else all.push([i]); return all; }, []));
  const shown = $derived(on ?? last), one = $derived(days[shown]!), row = $derived(runs.find((run) => run.includes(shown))!);
</script>
<div class="links" role="presentation" onpointerleave={() => (on = undefined)}>
  <div class="line">{#each runs as run (run[0])}<div class="run" class:gap={!has(run[0]!)} style:--many={run.length} style:flex-grow={run.length + (run.includes(shown) && has(shown) ? 2.4 : 0)}>{#each run as i (i)}
    <button class:on={shown === i} class:open={i === last && !watched} class:none={!has(i) && i !== last} aria-label="{days[i]!.day}, {days[i]!.name}" onpointerenter={() => (on = i)} onfocus={() => (on = i)} onclick={() => { if (i === last && !watched) watched = true; else if (has(i)) onopen(days[i]!.id); }}>{#if has(i)}<img src={days[i]!.art} alt="" draggable="false" />{:else if i === last}<Icon name="plus" />{/if}</button>{/each}</div>{/each}</div>
  <Swap id="{shown} {watched}" what={{ name: has(shown) ? one.name : shown === last ? 'Today is still open' : 'A day off', line: has(shown) ? `${one.day}${row.length > 1 ? `, one of ${row.length} days in a row` : ''}` : one.day }}>{#snippet children({ name, line })}<Text>{name}</Text><Text role="small" quiet>{line}</Text>{/snippet}</Swap>
</div>
<style>
  .links { display: grid; gap: var(--space-gap); width: calc(100vw - var(--space-edge) - max(var(--space-edge), var(--end, 0px))); }
  .line { display: flex; gap: var(--space-nest); height: calc(var(--size-card) * .62); }
  .run { flex: var(--many) 1 0; min-width: 0; display: flex; gap: 2px; overflow: hidden; border-radius: var(--radius-round); transition: flex-grow 420ms cubic-bezier(.2,.8,.2,1); }
  .gap { flex: 0 0 var(--space-gap) !important; align-items: center; overflow: visible; } .gap:last-child { flex-basis: calc(var(--size-card) * .62) !important; }
  button { position: relative; flex: 1 1 0; min-width: 0; height: 100%; padding: 0; border: 0; background: none; color: var(--ink); overflow: hidden; cursor: pointer; transition: flex-grow 420ms cubic-bezier(.2,.8,.2,1); }
  .run:not(.gap) .on { flex-grow: 3.4; } .none { height: var(--space-gap); border-radius: 50%; background: var(--fill-quiet); cursor: default; } .none.on { background: var(--ink); }
  .open { display: grid; place-items: center; border-radius: var(--radius-round); border: var(--size-line) dashed color-mix(in srgb, var(--ink) var(--opacity-line), transparent); } .open:hover { border-color: var(--ink); }
  img { position: absolute; top: 0; left: 50%; translate: -50% 0; height: 100%; width: calc(var(--size-card) * .62 * 2.4); max-width: none; object-fit: cover; }
  @media (max-width: 700px) { .run:not(.gap) .on { flex-grow: 5; } .gap { flex-basis: 6px !important; } .none { height: 6px; } }
</style>
