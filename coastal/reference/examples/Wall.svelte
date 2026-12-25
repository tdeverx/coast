<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true };
</script>
<script lang="ts">
  import { Bars, Clock, Month, Record, Wall, Widget, Year, type WallItem } from '../../charts';
  import { bars, days, hours, tracks, year } from '../made-up-days';
  import { saltglass, sun } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let items = $state.raw<WallItem[]>([{ id: 'week', wide: 380, tall: true }, { id: 'clock', wide: 290 }, { id: 'year', wide: 420 }, { id: 'record', wide: 330, tall: true }, { id: 'month', wide: 460, tall: true }]);
</script>

<Wall {...options} label="Widgets" bind:items>{#snippet children({ id })}
  {#if id === 'week'}<Widget name="This week" says="9h 40m" note="this week"><Bars {bars} /></Widget>
  {:else if id === 'clock'}<Widget round name="When you watch" says="9 PM" note="busiest hour"><Clock {hours} art={saltglass.tall} /></Widget>
  {:else if id === 'year'}<Widget name="A year" says="612h" note="this year"><Year values={year} first={new Date(2026, 0, 1)} today={349} /></Widget>
  {:else if id === 'record'}<Widget round bare name="An album" says="286 plays" note="in all"><Record {tracks} art={sun.tall} /></Widget>
  {:else}<Widget name="December" says="December" note="22 days with something on"><Month {days} /></Widget>{/if}
{/snippet}</Wall>
