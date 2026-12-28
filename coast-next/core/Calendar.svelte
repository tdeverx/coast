<!-- The calendar and all that comes, as one page: the calendar from edge to edge on top, and rows under it. -->
<script lang="ts">
  import { Days, Guide, Page, Rank, Section, screen, Swap } from '../../coastal';
  import Title from '../card/Title.svelte';
  import * as pool from '../row-styles/pool';
  import Row from '../row-styles/Row.svelte';
  import { useCore } from './core.svelte';
  import { dateOf, eveningOf, mondayOf, outOn, say, today } from './data';
  const core = useCore();
  const kind = $derived(core.kindNow);
  const clock = (minutes: number) => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  const start = $derived(core.span === 'week' ? mondayOf(core.day) : mondayOf(core.month.first));
  const many = $derived(core.span === 'week' ? 7 : Math.ceil((core.month.first + core.month.many - start) / 7) * 7);
  const days = $derived(Array.from({ length: many }, (_, i) => {
    const day = start + i, inside = core.span === 'week' || (day >= core.month.first && day < core.month.first + core.month.many);
    return { id: String(day), name: say(day, { weekday: 'short' }), number: dateOf(day).getUTCDate(), says: say(day, { weekday: 'long', day: 'numeric', month: 'long' }), today: day === today, aside: !inside, on: outOn(day, kind).map(({ id, title, line, at }) => ({ id, name: title.name, line: `${line}, ${clock(at)}`, wide: pool.wideOf(title), tall: pool.tallOf(title) })) };
  }));
  const idOf = (id: string) => id.slice(id.lastIndexOf(' ') + 1);
  /** What you follow from here on, by its day. */
  const follows = $derived.by(() => { const from = Math.max(today, core.days.from), to = Math.max(from + 14, core.days.from + core.days.many); return Array.from({ length: to - from }, (_, i) => outOn(from + i, kind)).flat().slice(0, 18); });
  const near = (day: number) => (day === today ? 'Today' : day === today + 1 ? 'Tomorrow' : say(day, day < today + 7 ? { weekday: 'long' } : { month: 'long' }));
  const evening = $derived(eveningOf(core.day).map(({ name, all }) => ({ name, all: all.filter(({ title }) => !kind || title.kind === kind).map(({ id, title, line, at }) => ({ id, name: title.name, line, art: pool.wideOf(title), at, minutes: 60 })) })).filter(({ all }) => all.length));
</script>

{#snippet hero()}
  <Swap id={`${core.span} ${start}`} what={{ days, label: core.near }}>{#snippet children({ days, label })}<Days {label} {days} onday={(id) => core.spans('day', Number(id))} onopen={(id) => core.open(idOf(id))} />{/snippet}</Swap>
{/snippet}

<Page hero={core.span === 'day' ? undefined : hero}>
  {#if core.span === 'day'}
    <Section title="On {core.near}" alone shown={String(core.day)}>
      <!-- An hour is too wide for it to say anything on a phone, so each says its own time there. -->
      {#if screen.phone}{#each evening.flatMap(({ name, all }) => all.map((one) => ({ ...one, name }))).sort((a, b) => a.at - b.at) as { id, name, at } (id)}<Title wide caption title={pool.card(pool.one(idOf(id)), `${clock(at)}, ${name}`)} />{/each}
      {:else}<Guide channels={evening} start={19 * 60} now={core.day === today ? 20 * 60 + 22 : undefined} says={clock}>{#snippet children(slot, picture)}<Title title={pool.card(pool.one(idOf(slot.id)))} wide more={{ picture }} />{/snippet}</Guide>{/if}
    </Section>
  {/if}
  <Section title="What you follow" steps shown={`${core.days.from} ${kind}`}>{#each follows as { id, title, line, day }, i (id)}
    {#snippet it()}<Title title={pool.card(title, line)} caption />{/snippet}
    {#if follows[i - 1]?.day === day}{@render it()}{:else}<Rank place={dateOf(day).getUTCDate()} label={near(day)} art={pool.wideOf(title)}>{@render it()}</Rank>{/if}
  {/each}</Section>
  <Row of="tickets" look="planned" on="upcoming" />
  <Row of="cutout" look="before" on="upcoming" />
  <Row of="large" look="worth" on="for-you" />
  <Row of="cutout" look="season" on="upcoming" />
  <Row of="cards" look="larger" on="for-you" />
</Page>
