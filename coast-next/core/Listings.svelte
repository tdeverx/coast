<!-- What is upcoming, from edge to edge: what happens on a line of its own, then every channel. The other way to see home. -->
<script lang="ts">
  import { Guide, Page } from '../../coastal';
  import Title from '../card/Title.svelte';
  import * as pool from '../row-styles/pool';
  import { useCore } from './core.svelte';
  import { channels, DAY_LONG, GUIDE, guideArt, say, today } from './data';
  import { eventsOf } from './events';
  import { takes } from './takes';
  const core = useCore(), events = eventsOf(GUIDE);
  const kind = $derived(core.kindNow);
  const uncut = $derived(takes[core.take]);
  const clock = (minutes: number) => { const at = minutes % DAY_LONG; return !at ? say(today + minutes / DAY_LONG, { weekday: 'long' }) : `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`; };
  const all = $derived([{ name: 'Events', all: events }, ...channels.map(({ name, all }) => ({ name, ...(uncut && { href: `#studio-${encodeURIComponent(name)}` }), all: all.filter(({ title }) => !kind || title.kind === kind).map(({ id, title, line, at, minutes }) => ({ id, name: title.name, line, art: guideArt(title), at, minutes })) }))]);
  const clockNow = () => { const now = new Date(); return now.getHours() * 60 + now.getMinutes(); };
  let guideAt = $state<ReturnType<typeof Guide>>();
  core.toNow = () => guideAt?.show(now - 15); // by hand: a quarter of an hour of what has just been
  let now = $state(clockNow());
  $effect(() => { const timer = setInterval(() => (now = clockNow()), 10_000); return () => clearInterval(timer); });
</script>

{#snippet guide()}{#key uncut}<Guide whole {uncut} step={30} bind:this={guideAt} channels={all} start={0} {now} says={clock} waits={({ at }) => (Math.floor(at / DAY_LONG) > Math.floor(now / DAY_LONG) ? `Next, ${say(today + Math.floor(at / DAY_LONG), { weekday: 'long' })}` : `Next, ${clock(at)}`)} onat={(from, to) => { core.day = today + Math.floor(from / DAY_LONG); core.away = now < from || now > to; }}>{#snippet children(slot, picture)}{@const event = events.find(({ id }) => id === slot.id)}{#if event?.work}{@const { work } = event}<Title kind={work.kind} title={{ id: work.id, name: work.name, tall: work.art, wide: work.wide ?? work.art, line: event.line, facts: {} }} wide more={{ picture }} onopen={() => core.openWork(work.kind, work.id)} />{:else}<Title title={pool.card(pool.one(event?.title ?? slot.id.slice(slot.id.lastIndexOf(' ') + 1)))} wide more={{ picture }} />{/if}{/snippet}</Guide>{/key}{/snippet}

<Page hero={guide} />
