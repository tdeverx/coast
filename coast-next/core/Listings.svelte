<!-- What is on, from edge to edge. The other way to see For You. -->
<script lang="ts">
  import { Guide, Page } from '../../coastal';
  import Title from '../card/Title.svelte';
  import * as pool from '../row-styles/pool';
  import { useCore } from './core.svelte';
  import { channels, DAY_LONG, say, today } from './data';
  const core = useCore();
  const kind = $derived(core.kindNow);
  const clock = (minutes: number) => { const at = minutes % DAY_LONG; return !at ? say(today + minutes / DAY_LONG, { weekday: 'long' }) : `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`; };
  const all = $derived(channels.map(({ name, all }) => ({ name, all: all.filter(({ title }) => !kind || title.kind === kind).map(({ id, title, line, at, minutes }) => ({ id, name: title.name, line, art: pool.wideOf(title), at, minutes })) })));
  const clockNow = () => { const now = new Date(); return now.getHours() * 60 + now.getMinutes(); };
  let guideAt = $state<ReturnType<typeof Guide>>();
  core.toNow = () => guideAt?.show(now - 30); // by hand: half an hour of what has just been
  let now = $state(clockNow());
  $effect(() => { const timer = setInterval(() => (now = clockNow()), 10_000); return () => clearInterval(timer); });
</script>

{#snippet guide()}<Guide whole bind:this={guideAt} channels={all} start={0} {now} says={clock} onat={(from, to) => { core.day = today + Math.floor(from / DAY_LONG); core.away = now < from || now > to; }}>{#snippet children(slot, picture)}<Title title={pool.card(pool.one(slot.id.slice(slot.id.lastIndexOf(' ') + 1)))} wide more={{ picture }} />{/snippet}</Guide>{/snippet}

<Page hero={guide} />
