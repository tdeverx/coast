<!-- All that comes, two ways: as rows that begin with what you follow, or as a guide from edge to edge. -->
<script lang="ts">
  import { Channels, Page, Rank, Section, Swap } from '../../coastal';
  import Title from '../card/Title.svelte';
  import * as pool from '../row-styles/pool';
  import Row from '../row-styles/Row.svelte';
  import { useCore } from './core.svelte';
  import { channels, dateOf, DAY_LONG, GUIDE, outOn, say, today } from './data';
  const core = useCore();
  const kind = $derived(core.kindNow);
  const clock = (minutes: number) => { const at = minutes % DAY_LONG; return !at ? say(today + minutes / DAY_LONG, { weekday: 'long' }) : `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`; };
  /** What you follow in the next weeks, by its day. */
  const follows = $derived(Array.from({ length: 21 }, (_, i) => outOn(today + i, kind)).flat().slice(0, 18));
  const near = (day: number) => (day === today ? 'Today' : day === today + 1 ? 'Tomorrow' : say(day, day < today + 7 ? { weekday: 'long' } : { month: 'long' }));
  const all = $derived(channels.map(({ name, all }) => ({ name, all: all.filter(({ title }) => !kind || title.kind === kind).map(({ id, title, line, at, minutes }) => ({ id, name: title.name, line, art: pool.wideOf(title), at, minutes })) })));
  const clockNow = () => { const now = new Date(); return now.getHours() * 60 + now.getMinutes(); };
  let channelsAt = $state<ReturnType<typeof Channels>>();
  core.toNow = () => channelsAt?.show(now - 30); // by hand: half an hour of what has just been
  let now = $state(clockNow());
  $effect(() => { const timer = setInterval(() => (now = clockNow()), 10_000); return () => clearInterval(timer); });
</script>

{#snippet guide()}<Channels bind:this={channelsAt} label="Guide" channels={all} long={GUIDE * DAY_LONG} {now} says={clock} onat={(from, to) => { core.day = today + Math.floor(from / DAY_LONG); core.away = now < from || now > to; }} onpick={(id) => core.open(id.slice(id.lastIndexOf(' ') + 1))} />{/snippet}

<Swap id={core.coming} what={core.coming}>{#snippet children(coming)}
  {#if coming === 'guide'}<Page hero={guide} />
  {:else}<Page>
    <Section title="What you follow" steps shown={kind}>{#each follows as { id, title, line, day }, i (id)}
      {#snippet it()}<Title title={pool.card(title, line)} caption />{/snippet}
      {#if follows[i - 1]?.day === day}{@render it()}{:else}<Rank place={dateOf(day).getUTCDate()} label={near(day)} art={pool.wideOf(title)}>{@render it()}</Rank>{/if}
    {/each}</Section>
    <Row of="tickets" look="planned" on="upcoming" />
    <Row of="cutout" look="before" on="upcoming" />
    <Row of="large" look="worth" on="for-you" />
    <Row of="cutout" look="season" on="upcoming" />
    <Row of="cards" look="larger" on="for-you" />
  </Page>{/if}
{/snippet}</Swap>
