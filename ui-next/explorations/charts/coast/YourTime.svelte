<script lang="ts">
  import Card from './Card.svelte'; import Covers from './Covers.svelte'; import Columns from '../kit/Columns.svelte'; import Keys from '../kit/Keys.svelte'; import { Scrub } from '../kit/scrub.svelte'; import { minutes } from '../kit/scale'; import Icon from '../../../components/internal/Icon.svelte';
  import { media, type Amount } from './media'; import { sum, timeLevels, topTitles, year } from './data';
  let { amount = 'normal', start = 'week' }: { amount?: Amount; start?: string } = $props();
  const rows = $derived(year(amount)), levels = $derived(timeLevels(rows)), scrub = new Scrub();
  // svelte-ignore state_referenced_locally
  let range = $state(start), only = $state<string | null>(null);
  const level = $derived(levels.find(l => l.id === range)!), pick = $derived(only === null ? null : media.findIndex(m => m.id === only));
  const column = $derived(scrub.at === null ? null : level.columns[scrub.at]);
  const parts = $derived(column ? column.parts : media.map((_, i) => level.columns.reduce((a, c) => a + c.parts[i], 0)));
  const total = $derived(pick === null ? sum(parts) : parts[pick]);
  const said = { week: 'This week', month: 'Last 30 days', year: 'This year' } as Record<string, string>;
  const empty = $derived(amount === 'none' ? 'Play, read or listen to something and it shows up here' : undefined);
  const table = $derived({ head: ['', ...media.map(m => m.name), 'Total'], rows: level.columns.map(c => [c.name, ...c.parts.map(p => p ? minutes(p) : '0'), minutes(sum(c.parts))]) });
</script>
<Card title="Your time" value={minutes(total)} note={`${column?.name ?? said[range]}${pick === null ? '' : `, ${media[pick].name.toLowerCase()} only`}`} {empty} {table} ranges={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }]} bind:range onrange={() => scrub.clear()}>
  {#snippet lead()}<Covers ids={topTitles(scrub.at === null ? level.rows.flat() : level.rows[scrub.at])} />{/snippet}
  <Columns {levels} level={range} colours={media.map(m => m.colour)} only={pick} {scrub} label="Your time by day" />
  {#snippet foot()}<Keys items={[...media]} values={parts} format={minutes} bind:only>{#snippet icon(m)}<Icon name={m.icon} />{/snippet}</Keys>{/snippet}
</Card>
