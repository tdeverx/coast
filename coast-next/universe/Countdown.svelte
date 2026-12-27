<!-- 7. What is coming next, and how to be ready for it: how much time there is a week, and which evening each title falls on. -->
<script lang="ts">
  import { Cell, Cells, Hero, Page, Section, Slider, Stack, Stop, Stops, Switch, Text, type Featured } from '../../coastal';
  import Does from './Does.svelte';
  import Titled from './Titled.svelte';
  import { day, daysTo, hours, longOf, plural, reason, spell, today, type Verse } from './universe.svelte';
  let { verse }: { verse: Verse } = $props();
  let shown = $state(0), week = $state(4), all = $state(false);
  const coming = $derived(verse.coming), big = $derived(coming[Math.min(shown, coming.length - 1)]!);
  /** The route that ends in it, or else what matters most of the same story. */
  const short = $derived(verse.routes.find(({ list }) => list.at(-1) === big)?.list ?? verse.u.titles.filter(({ strand, weight }) => strand === big.strand && weight === 'essential'));
  const list = $derived((all ? verse.u.titles.filter(({ strand }) => strand === big.strand || verse.main[0]!.id === strand) : short).filter((title) => title !== big && title.out < big.out && !verse.seen.has(title.id)));
  /** The day each of them is done, with so many hours every week. */
  const plan = $derived(list.map((title, i) => ({ title, done: new Date(+new Date(today) + (longOf(list.slice(0, i + 1)) / week) * 7 * 864e5).toISOString().slice(0, 10) })));
  const ready = $derived(plan.at(-1)?.done), late = $derived(!!ready && ready > big.out);
  const date = (when: string) => day(when, { day: 'numeric', month: 'short' });
</script>

{#snippet actions({ id }: Featured)}<Does {verse} title={coming.find((title) => title.id === id) ?? big} />{/snippet}
{#snippet hero()}<Hero bind:shown titles={coming.map((title) => verse.featured(title, { path: day(title.out, { day: 'numeric', month: 'long', year: 'numeric' }), note: `In ${plural(daysTo(title.out), 'day')}` }))} {actions} />{/snippet}

<Page {hero}>
  <Section title={!list.length ? 'You are ready' : late ? 'Not in time at this pace' : `Ready on ${day(ready!, { day: 'numeric', month: 'long' })}`} list>
    <Cells>
      <Cell label="Every week" value={`${plural(week, 'hour')}`}><Slider min={1} max={20} bind:value={week} says={(value) => plural(value, 'hour')} /></Cell>
      <Cell label="All of it" line={all ? 'Everything in the story' : 'Only what you need'}><Switch bind:on={all} /></Cell>
    </Cells>
    <Stack gap="tight"><Text>{plural(list.length, 'title')}, {spell(longOf(list))}</Text><Text quiet>{spell(Math.max(0, week * Math.floor(daysTo(big.out) / 7) - longOf(list)))} to spare</Text></Stack>
  </Section>
  <Stops label="The way there" at="none">
    {#each plan as { title, done } (title.id)}<Stop id={title.id} says={date(done)}><Stack across="wrap"><Titled {verse} {title} shape="wide" /><Stack gap="tight"><Text quiet>{spell(hours(title))}</Text><Text as="p" role="read" long>{reason(title)}</Text></Stack></Stack></Stop>{/each}
    <Stop id={big.id} says={date(big.out)}><Titled {verse} title={big} size="large" /></Stop>
  </Stops>
</Page>
