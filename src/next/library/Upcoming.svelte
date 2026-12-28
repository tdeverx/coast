<!--
  What is upcoming, from edge to edge and both ways: what happens on a line of its own, then every network. The other way to see home.
  Events are the parties someone goes to and what they follow that comes out on a day: a movie, an album, a book, a game. What starts on a network stands on the line of that.
  It goes from a week ago to a week from now, and only the days someone looks at are asked for.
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
  import { DAY, Days, WEEK } from '../upcoming/days.svelte';
  import { aheadOf } from './ahead.svelte';
  import { api } from '#lib/ui/client.js';
  import type { Coming, ComingAnswer } from '#lib/recommendations/your-rows.js';
  import { byDay, cardOn, dayAt, morningOf } from './dates';
  import Nothing from './Nothing.svelte';
  let { known }: { known?: Known } = $props();
  const bar = useBar();
  const revision = $derived(contentRevisionKey(page.data, ['tracking'])), ahead = $derived.by(() => { const of = revision; return untrack(() => aheadOf(of)); });
  $effect(() => { const mine = ahead; untrack(() => { if (!mine.known) void mine.more(); }); });
  const days = untrack(() => new Days(ahead.first));
  $effect(() => { void days.load(0); return () => days.stop(); });
  /** What you follow that came out in the week before, asked for once someone goes back. */
  let past = $state.raw<Coming[]>([]), asked = false;
  const back = async () => {
    if (asked) return;
    asked = true;
    try { past = (await api<ComingAnswer>(`for-you/coming?${new URLSearchParams({ from: morningOf(ahead.first, -WEEK).toISOString(), to: morningOf(ahead.first, 0).toISOString() })}`, undefined, 'GET')).coming; } catch { /* The days are there without it. */ }
  };

  /** by hand: when what comes out on a day stands on the line, each for this long, so no two are on at once */
  const OUT = 9 * 60, LONG = 120;
  const parties = $derived(planning.going().filter(({ startsAt }) => startsAt));
  /** What you follow that has a day and no network. */
  const out = $derived([...[...byDay(past, dayAt(ahead.first, -WEEK))].flatMap(([day, all]) => (day < WEEK ? [[day - WEEK, all] as const] : [])), ...[...ahead.days].filter(([day]) => day <= WEEK)].flatMap(([day, all]) => all.filter(({ item }) => item.kind !== 'episode').map((one, i) => ({ one, at: day * DAY + (one.hour ?? OUT + i * LONG) }))));
  const events = $derived<Slot[]>([
    ...out.map(({ one, at }) => ({ id: one.id, name: one.name, line: one.line, art: one.art, at, minutes: LONG })),
    ...parties.map((party) => ({ id: `party ${party.id}`, name: party.name ?? party.titles[0]?.title ?? 'Watch party', line: 'Watch party', art: party.titles[0] ? picturesOf(party.titles[0], true)[0] ?? '' : '', at: Math.round((new Date(party.startsAt!).getTime() - ahead.first.getTime()) / 60000), minutes: LONG })),
  ].filter(({ at }) => at >= -WEEK * DAY && at < (WEEK + 1) * DAY).sort((a, b) => a.at - b.at));
  const channels = $derived([...(events.length ? [{ name: 'Events', all: events }] : []), ...days.channels]);
  $effect(() => known?.show([...days.items.keys()]));

  const minuteNow = () => Math.round((Date.now() - ahead.first.getTime()) / 60000);
  let now = $state(untrack(minuteNow));
  $effect(() => { const timer = setInterval(() => (now = minuteNow()), 10_000); return () => clearInterval(timer); });
  /** Midnight says which day begins. */
  const says = (minutes: number) => (minutes % DAY ? clock(((minutes % DAY) + DAY) % DAY) : new Date(ahead.first.getFullYear(), ahead.first.getMonth(), ahead.first.getDate() + minutes / DAY).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric' }));
  let guide = $state<ReturnType<typeof Guide>>();
  /** The first thing that is still on or comes after now. */
  const next = $derived(Math.min(...channels.flatMap(({ all }) => all.filter(({ at, minutes }) => at + minutes > now).map(({ at }) => at))));
  /** by hand: a little less than a screen shows. An evening with nothing in it opens where the next thing begins, not on a black page. */
  const SOON = 180;
  const opens = $derived((Number.isFinite(next) ? Math.max(now, next - SOON < now ? now : next) : now) - 15);
  /** The first day in view, in minutes. */
  let looks = $state(0);
  /** When something begins. What comes out on a day has no hour, so there it is only the day. */
  const waits = ({ id, at }: Slot, from: number) => {
    const event = out.find(({ one }) => one.id === id)?.one, hour = !event || event.hour !== undefined;
    // Only from the day someone looks at: what is not known before that changes nothing about what comes next.
    if (!event && days.items.has(id) && !days.knows(Math.max(from, looks), at)) return;
    const day = Math.floor(at / DAY) - Math.floor(now / DAY);
    return `Next, ${hour && at - now < DAY ? clock(at) : day === 0 ? 'today' : day === 1 ? 'tomorrow' : new Date(ahead.first.getFullYear(), ahead.first.getMonth(), ahead.first.getDate() + Math.floor(at / DAY)).toLocaleDateString('en-GB', { weekday: 'long' })}`;
  };
  /** What is in view, so the days there and the one after are asked for, and what you follow as far as that. */
  const seen = (from: number, to: number) => {
    bar.away = now < from || now > to; looks = Math.floor(from / DAY) * DAY;
    if (from < 0) void back();
    for (let day = Math.floor(from / DAY); day <= Math.floor(to / DAY) + 1; day++) void days.load(day);
  };
  /** Whether it stood where it opens once. That is known when every day up to the next thing is. */
  let placed = false;
  $effect(() => {
    if (placed) return;
    if (Number.isFinite(next) && Math.floor(next / DAY) < days.missing || days.missing > WEEK) { if (guide) void tick().then(() => { placed = true; untrack(() => guide?.show(opens, false)); }); }
    else void days.load(days.missing);
  });
  // by hand: a quarter of an hour of what has just been
  $effect(() => { bar.now = () => guide?.show(now - 15); });
  const none = $derived(!channels.length && days.missing > WEEK && ahead.known > 0);
</script>

{#snippet nothing()}<Nothing id="upcoming" name="Nothing coming up" story="What is on, and what you follow, shows here before it comes out." />{/snippet}
{#snippet all()}{#if channels.length}<Guide whole bind:this={guide} {channels} start={-WEEK * DAY} ends={(WEEK + 1) * DAY} {now} {says} {waits} onat={seen} onopen={(href) => void goto(href)}>{#snippet children(slot, picture)}
  {@const item = days.items.get(slot.id)}{@const one = item ? undefined : out.find(({ one }) => one.id === slot.id)?.one}
  {#if item}<Title title={shownOf(item, true)} wide still {picture} {known} />
  {:else if one}<Title title={cardOn(one)} wide still {picture} {known} />
  {:else}<Card shape="wide" name={slot.name} line={slot.line} {picture} onclick={() => planning.see(slot.id.slice(6))} />{/if}
{/snippet}</Guide>{/if}{/snippet}

<Page hero={none ? nothing : all} />
