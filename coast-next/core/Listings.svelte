<!-- What is upcoming, from edge to edge: what happens on a line of its own, then every channel. The other way to see home. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { ComponentProps } from 'svelte';
  import { Card, Guide, Page } from '../../coastal';
  import Title from '../card/Title.svelte';
  import * as pool from '../row-styles/pool';
  import { useCore } from './core.svelte';
  import { channels, DAY_LONG, GUIDE, guideArt, say, today } from './data';
  import { eventsOf } from './events';
  let { own, onown }: { /** A line of someone's own, over all others. Its `id`s begin with `own`. */ own?: ComponentProps<typeof Guide>['channels'][number]; onown?: (id: string) => void } = $props();
  const core = useCore(), events = eventsOf(GUIDE);
  const kind = $derived(core.kindNow);
  const weekday = (day: number) => say(today + day, { weekday: 'short' }), dayOf = (at: number) => Math.floor(at / DAY_LONG);
  /** An hour of another day than today says which that is. */
  const clock = (minutes: number) => { const at = ((minutes % DAY_LONG) + DAY_LONG) % DAY_LONG, day = dayOf(minutes); return !at ? say(today + day, { weekday: 'long', day: 'numeric' }) : `${day === dayOf(now) ? '' : `${weekday(day)} `}${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`; };
  const clockNow = () => { const now = new Date(); return now.getHours() * 60 + now.getMinutes(); };
  let now = $state(clockNow());
  /** A day back and a day on, from one full hour to another. */
  const begun = untrack(() => Math.floor(now / 60) * 60), start = begun - DAY_LONG, ends = begun + DAY_LONG + 60;
  const word = (at: number) => { const day = dayOf(at); return day === 1 ? 'Tomorrow' : say(today + day, { weekday: 'long' }); };
  type One = { id: string; name: string; line: string; art: string; at: number; minutes: number };
  /** What is on in these hours, and after them each thing once by its day, no more than two a day. */
  const parted = (all: One[], most = 2) => {
    const had = new Set<string>(), many = new Map<number, number>(), later = all.filter(({ at, name }) => { const day = dayOf(at); if (at < ends || had.has(name) || (many.get(day) ?? 0) >= most) return false; had.add(name); many.set(day, (many.get(day) ?? 0) + 1); return true; });
    return { all: all.filter(({ at, minutes }) => at + minutes > start && at < ends), later: later.map(({ line, at, ...one }) => ({ ...one, line: `${word(at)}, ${line.charAt(0).toLowerCase()}${line.slice(1)}` })) };
  };
  const all = $derived([...(own ? [own] : []), { name: 'Events', ...parted(events, 3) }, ...channels.map(({ name, all }) => ({ name, href: `#studio-${encodeURIComponent(name)}`, ...parted(all.filter(({ title }) => !kind || title.kind === kind).map(({ id, title, line, at, minutes }) => ({ id, name: title.name, line, art: guideArt(title), at, minutes }))) }))]);
  let guideAt = $state<ReturnType<typeof Guide>>();
  core.toNow = () => guideAt?.show(now - 15); // by hand: a quarter of an hour of what has just been
  $effect(() => { const timer = setInterval(() => (now = clockNow()), 10_000); return () => clearInterval(timer); });
</script>

{#snippet guide()}<Guide whole bind:this={guideAt} channels={all} {start} {ends} {now} says={clock} waits={({ line, at }) => `Next, ${at < ends ? clock(at) : line?.split(',')[0]}`} onat={(from, to) => { core.day = from < ends ? today + Math.floor(from / DAY_LONG) : Infinity; core.away = now < from || now > to; }}>{#snippet children(slot, picture)}{@const event = events.find(({ id }) => id === slot.id)}{#if slot.id.startsWith('own')}<Card shape="wide" name={slot.name} {picture} action={onown && { icon: 'play', label: 'Put it on', onclick: () => onown(slot.id) }} onclick={() => onown?.(slot.id)} />{:else if event?.work}{@const { work } = event}<Title kind={work.kind} title={{ id: work.id, name: work.name, tall: work.art, wide: work.wide ?? work.art, line: event.line, facts: {} }} wide more={{ picture }} onopen={() => core.openWork(work.kind, work.id)} />{:else}<Title title={pool.card(pool.one(event?.title ?? slot.id.slice(slot.id.lastIndexOf(' ') + 1)))} wide more={{ picture }} />{/if}{/snippet}</Guide>{/snippet}

<Page hero={guide} />
