<!-- The number of a streak and what it counts. While one of its times is pointed at, which one that is and what was watched. -->
<script lang="ts">
  import { Heads, Swap, Text } from '../../coastal';
  import type { Take } from './streak';
  let { streak, grown, lit, lift, at = 'start', small = false }: Pick<Take, 'streak' | 'grown' | 'lit' | 'lift'> & {
    at?: 'start' | 'middle';
    /** Where the number has less room. */
    small?: boolean;
  } = $props();
  const one = $derived(lift > 0.1 && lit !== undefined ? streak.times[lit] : undefined);
</script>

<div class="said" data-at={at}>
  <Text role={small ? 'long' : 'hero'} counts>{one ? lit! + 1 : Math.min(streak.times.length, Math.round(grown))}</Text>
  <div class="under">{#if streak.faces && !one}<Heads faces={streak.faces} small />{/if}<Text role="small" lines={1}>{one?.name ?? streak.name}</Text></div>
</div>

<style>
  .said { display: grid; gap: var(--space-tight); min-width: 0; pointer-events: none; }
  .under { display: flex; align-items: center; gap: var(--space-tight); min-width: 0; }
  [data-at='middle'] { justify-items: center; text-align: center; }
</style>
