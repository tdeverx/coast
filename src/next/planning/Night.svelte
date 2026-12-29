<!-- What is on, one after another, each with when it starts once that is known, and the break between them. -->
<script lang="ts">
  import { Cell, Lineup } from 'coastal';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import { minutesOf } from '#lib/planning/parties.js';
  import { shownOf } from '../titles';
  import { spoken } from './moments';
  import { breakSays } from './planning.svelte';
  import { time } from '../when';
  let { titles, pause, startsAt, onpause, onmove, onout, onopen }: { titles: ShelfItem[]; pause: number; startsAt?: string | null; /** Another length for all of the breaks. */ onpause?: (minutes: number) => void; onmove?: (id: string, by: number) => void; onout?: (id: string) => void; onopen?: (id: string) => void } = $props();
  /** by hand: from none to an hour, closer together where they are short */
  const lengths = [0, 5, 10, 15, 20, 30, 45, 60];
  const all = $derived(titles.map((title, i) => {
    const shown = shownOf(title, true), minutes = minutesOf(title), after = titles.slice(0, i).reduce((sum, one) => sum + minutesOf(one) + pause, 0);
    return { id: title.id, name: shown.name, art: shown.wide || undefined, minutes, head: startsAt ? time(new Date(new Date(startsAt).getTime() + after * 60_000)) : spoken(minutes) };
  }));
</script>

{#snippet breaks()}{#each lengths as minutes (minutes)}<Cell label={breakSays(minutes)} pressed={pause === minutes} onclick={() => onpause?.(minutes)} />{/each}{/snippet}
<Lineup {all} between={{ label: breakSays(pause), menu: onpause && breaks }} {onmove} {onout} {onopen} />
