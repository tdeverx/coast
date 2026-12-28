<!--
  What is upcoming, from edge to edge and both ways: what happens on a line of its own, then every network. The other way to see home.
  Events are the parties someone goes to and what they follow that comes out on a day: a movie, an album, a book, a game. What starts on a network stands on the line of that.
  Only the days someone looks at are asked for.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Card, Guide, Page } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { Known } from '../card/known.svelte';
  import Title from '../card/Title.svelte';
  import type { Slot } from '../for-you/cards';
  import { clock } from '../for-you/cards';
  import { picturesOf } from '../pictures';
  import { planning } from '../planning/opening';
  import { useBar } from '../search/bar.svelte';
  import { shownOf } from '../titles';
  import { DAY, Days } from '../upcoming/days.svelte';
  import { aheadOf } from './ahead.svelte';
  import { cardOn } from './dates';
  import Nothing from './Nothing.svelte';
  let { known }: { known?: Known } = $props();
  const bar = useBar();
  const revision = $derived(contentRevisionKey(page.data, ['tracking'])), ahead = $derived.by(() => { const of = revision; return untrack(() => aheadOf(of)); });
  $effect(() => { const mine = ahead; untrack(() => { if (!mine.known) void mine.more(); }); });
  const days = untrack(() => new Days(ahead.first));
  $effect(() => { void days.load(0); return () => days.stop(); });

  /** by hand: when what comes out on a day stands on the line, each for this long, so no two are on at once */
  const OUT = 9 * 60, LONG = 120;
  const parties = $derived(planning.going().filter(({ startsAt }) => startsAt));
  /** What you follow that has a day and no network. */
  const out = $derived([...ahead.days].flatMap(([day, all]) => all.filter(({ item }) => item.kind !== 'episode').map((one, i) => ({ one, at: day * DAY + (one.hour ?? OUT + i * LONG) }))));
  const events = $derived<Slot[]>([
    ...out.map(({ one, at }) => ({ id: one.id, name: one.name, line: one.line, art: one.art, at, minutes: LONG })),
    ...parties.map((party) => ({ id: `party ${party.id}`, name: party.name ?? party.titles[0]?.title ?? 'Watch party', line: 'Watch party', art: party.titles[0] ? picturesOf(party.titles[0], true)[0] ?? '' : '', at: Math.round((new Date(party.startsAt!).getTime() - ahead.first.getTime()) / 60000), minutes: LONG })),
  ].filter(({ at }) => at >= 0).sort((a, b) => a.at - b.at));
  const channels = $derived([...(events.length ? [{ name: 'Events', all: events }] : []), ...days.channels]);
  $effect(() => known?.show([...days.items.keys()]));

  const minuteNow = () => Math.round((Date.now() - ahead.first.getTime()) / 60000);
  let now = $state(untrack(minuteNow));
  $effect(() => { const timer = setInterval(() => (now = minuteNow()), 10_000); return () => clearInterval(timer); });
  /** Midnight says which day begins. */
  const says = (minutes: number) => (minutes % DAY ? clock(minutes) : new Date(ahead.first.getFullYear(), ahead.first.getMonth(), ahead.first.getDate() + minutes / DAY).toLocaleDateString('en-GB', { weekday: 'long' }));
  let guide = $state<ReturnType<typeof Guide>>();
  /** What is in view, so the days there and the one after are asked for, and what you follow as far as that. */
  const seen = (from: number, to: number) => {
    bar.away = now < from || now > to;
    // by hand: beside the channels within half an hour before now, which is where it opens
    if (from <= now && from >= now - 30) placed = true;
    for (let day = Math.max(0, Math.floor(from / DAY)); day <= Math.floor(to / DAY) + 1; day++) void days.load(day);
    if (!ahead.over && Math.floor(to / DAY / 7) + 1 >= ahead.known) void ahead.more();
  };
  /** Whether it stood at now once, or tomorrow is there and it went as far as it can. The guide is only as long as what is loaded, so with the first day alone it may not reach as far as now. */
  let placed = false;
  $effect(() => { void channels; if (!placed) void tick().then(() => { if (!placed) untrack(() => { guide?.show(now - 15, false); if (days.known > 1 || days.over) placed = true; }); }); });
  // by hand: a quarter of an hour of what has just been
  $effect(() => { bar.now = () => guide?.show(now - 15); });
  const none = $derived(!channels.length && days.known > 0 && ahead.over && days.over);
</script>

{#snippet nothing()}<Nothing id="upcoming" name="Nothing coming up" story="What is on, and what you follow, shows here before it comes out." />{/snippet}
{#snippet all()}{#if channels.length}<Guide whole step={30} bind:this={guide} {channels} start={0} {now} {says} onat={seen} onopen={(href) => void goto(href)}>{#snippet children(slot, picture)}
  {@const item = days.items.get(slot.id)}{@const one = item ? undefined : out.find(({ one }) => one.id === slot.id)?.one}
  {#if item}<Title title={shownOf(item, true)} wide still {picture} {known} />
  {:else if one}<Title title={cardOn(one)} wide still {picture} {known} />
  {:else}<Card shape="wide" name={slot.name} line={slot.line} {picture} onclick={() => planning.see(slot.id.slice(6))} />{/if}
{/snippet}</Guide>{/if}{/snippet}

<Page hero={none ? nothing : all} />
