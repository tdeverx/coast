<!--
  What is upcoming for whoever looks, from edge to edge and both ways: what happens on a line of its own, then each network with a show they follow. The other way to see home.
  Events are the parties someone goes to and what they follow that comes out on a day: a movie, an album, a book, a game. What starts on a network stands on the line of that.
  By the hour it goes from a day ago to a day from now. After that it says what comes without the hours, a whole picture for each with its day.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Card, Guide, Page } from 'coastal';
  import type { Coming } from '#lib/recommendations/your-rows.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { Known } from '../card/known.svelte';
  import { canOf } from '../card/menu/can';
  import Title from '../card/Title.svelte';
  import { whileEmpty } from '../empty.svelte';
  import type { Channel, Slot } from '../for-you/cards';
  import { useHub } from '../hub/hub.svelte';
  import { own } from '../mix/own.svelte';
  import { clock, weekday } from '../when';
  import { picturesOf } from '../pictures';
  import { planning } from '../planning/opening';
  import { useBar } from '../search/bar.svelte';
  import { shownOf } from '../titles';
  import { backOf, Between, DAY, linesOf, networkAt } from '../upcoming/days.svelte';
  import { dayWord, lineOn, outlookOf, type Line } from '../upcoming/outlook';
  import { aheadOf } from './ahead.svelte';
  import { cardOn, dayAt } from './dates';
  import Nothing from './Nothing.svelte';
  import { written } from 'coastal/plain';
  let { known }: { known?: Known } = $props();
  const bar = useBar(), hub = useHub();
  const revision = $derived(contentRevisionKey(page.data, ['tracking'])), ahead = $derived.by(() => { const of = revision; return untrack(() => aheadOf(of)); });
  $effect(() => { const mine = ahead; untrack(() => { if (!mine.known) void mine.more(); }); });
  const first = untrack(() => ahead.first), minuteNow = () => Math.round((Date.now() - first.getTime()) / 60000);
  let now = $state(minuteNow());
  $effect(() => { const timer = setInterval(() => (now = minuteNow()), 10_000); return () => clearInterval(timer); });
  const today = $derived(Math.floor(now / DAY));
  /** A day back and a day on, from one full hour to another, so it stays where it is while someone looks. */
  const begun = untrack(() => Math.floor(now / 60) * 60), start = begun - DAY, ends = begun + DAY + 60;
  const day = new Between(first, start, ends);
  $effect(() => { void revision; untrack(() => void day.load()); return () => day.stop(); });
  /** After a change what was known stays until the answer is there, so the page never empties and loses its place. */
  let had: Coming[] = [];
  const coming = $derived(ahead.known ? (had = ahead.coming) : had);

  /** by hand: a party has the line for this long */
  const LONG = 120;
  const parties = $derived(planning.going().filter(({ startsAt }) => startsAt).map((party) => ({ id: `party ${party.id}`, name: party.name ?? party.titles[0]?.title ?? 'Watch party', line: 'Watch party', art: party.titles[0] ? picturesOf(party.titles[0], true)[0] ?? '' : '', at: Math.round((new Date(party.startsAt!).getTime() - first.getTime()) / 60000), minutes: LONG })).sort((a, b) => a.at - b.at));
  const outlook = $derived(outlookOf(coming, first, today, ends, ({ item, art }) => ('href' in item ? art : backOf(item) ?? art)));
  const outs = $derived(new Map(outlook.flatMap(({ later }) => later.map((one) => [one.id, one] as const))));
  const events = $derived.by(() => {
    const later = parties.filter(({ at }) => at >= ends).map(({ at, ...party }) => { const on = Math.floor(at / DAY); return { ...party, line: lineOn(first, on, today, party.line), day: on }; });
    return { name: 'Events', all: parties.filter(({ at }) => at + LONG > start && at < ends), later: [...later, ...(outlook.find(({ name }) => name === 'Events')?.later ?? [])].sort((a, b) => a.day - b.day) };
  });
  /** When a line has something on again, from the hour it opened in. */
  const soon = (all: Slot[]) => Math.min(Infinity, ...all.filter(({ at, minutes }) => at + minutes > begun).map(({ at }) => at));
  // Their own mix stands first, like a network that only has what they love. While it is off it begins now, and all of it moves along with the clock.
  const mixed = $derived(canOf(page.data).play);
  $effect(() => { void revision; if (mixed) untrack(() => void own.read()); });
  const mine = $derived.by((): (Channel & { later?: undefined })[] => {
    const all = mixed ? own.times.map(({ on, from }): Slot => { const title = shownOf(on.item, true); return { id: `own ${on.key}`, name: title.name, line: title.line, art: backOf(on.item) ?? '', at: Math.floor((from - first.getTime()) / 60000), minutes: on.minutes }; }) : [];
    return all.length ? [{ name: 'Your mix', icon: 'antenna', all }] : [];
  });
  /** What is on soonest first, so the page never opens on empty lines, and what is known later comes in under them. What comes stands on the first line of its network. */
  const channels = $derived.by(() => {
    const on = linesOf(day.airing, first).sort((a, b) => (soon(a.all) === soon(b.all) ? 0 : soon(a.all) - soon(b.all))), rest = new Map<string, Line>(outlook.filter(({ name }) => name !== 'Events').map((line) => [line.name, line]));
    const lines = on.map((line) => { const later = rest.get(line.name)?.later; rest.delete(line.name); return { ...line, later }; });
    return [...mine, ...(events.all.length || events.later.length ? [events] : []), ...lines, ...[...rest.values()].sort((a, b) => Number(b.network) - Number(a.network) || a.name.localeCompare(b.name)).map(({ name, network, later }) => ({ name, href: network ? networkAt(name) : undefined, all: [] as Slot[], later }))];
  });
  const items = $derived(new Map(day.airing.map(({ item }) => [item.id, item])));
  $effect(() => known?.show([...items.keys(), ...[...outs.values()].map(({ out }) => out.id)]));

  /** Midnight says which day begins, and an hour of another day than today says which that is. */
  const says = (minutes: number) => (minutes % DAY ? `${Math.floor(minutes / DAY) === today ? '' : `${weekday(dayAt(first, Math.floor(minutes / DAY)), 'short')} `}${clock(((minutes % DAY) + DAY) % DAY)}` : `${weekday(dayAt(first, minutes / DAY))} ${dayAt(first, minutes / DAY).getDate()}`);
  let guide = $state<ReturnType<typeof Guide>>();
  /** The first thing that is still on or comes after now, or else where the hours end. */
  const next = $derived(Math.min(ends, ...channels.flatMap(({ all }) => all.filter(({ at, minutes }) => at + minutes > now).map(({ at }) => at))));
  /** by hand: as much as a phone shows. An evening with nothing in it opens where the next thing begins, not on a black page. */
  const SOON = 60;
  const opens = $derived(next === ends ? ends : (next - SOON < now ? now : next) - 15);
  /** When something begins. What comes after the hours only has its day. Nobody says it before all of a line is known. Their own mix is on already, so nothing of it waits. */
  const waits = ({ id, at }: Omit<Slot, 'art'>) => {
    if (!day.known || id.startsWith('own ')) return;
    const later = outs.get(id)?.day ?? (id.startsWith('party ') && at >= ends ? events.later.find((one) => one.id === id)?.day : undefined);
    return `Next, ${later === undefined ? says(at) : small(dayWord(first, later, today))}`;
  };
  /** A weekday and a month keep their capital. */
  const small = (word: string) => (word === 'Today' || word === 'Tomorrow' ? word.toLowerCase() : word);
  const last = $derived(ends + Math.max(0, ...channels.map(({ later }) => later?.length ?? 0)) * 60);
  /** Where someone is in it, for the search button. */
  const spotAt = (minutes: number) => { const day = Math.floor(minutes / DAY); return Math.round(minutes) >= ends ? 'Coming up' : day === today ? 'Today' : written(dayAt(first, day), { weekday: 'short', day: 'numeric', month: 'short' }); };
  let reach = $state(0);
  const seen = (from: number, to: number) => { bar.away = now < from || now > to; bar.spot = spotAt(from); reach = to; };
  /** Near the end of what comes it asks what comes after that, also when little comes and nobody can scroll. */
  $effect(() => { if (ahead.known && reach >= last - 60) untrack(() => void ahead.more()); });
  /** Whether it stood where it opens once. With nothing in these hours that is what comes, so that has to be known. */
  let placed = false;
  const ready = $derived(day.known && (next < ends || ahead.known > 0));
  whileEmpty(() => !ready);
  $effect(() => { if (!placed && ready && guide) void tick().then(() => { placed = true; untrack(() => guide?.show(opens, false)); }); });
  // by hand: a quarter of an hour of what has just been
  $effect(() => { bar.now = () => guide?.show(now - 15); });
  const none = $derived(!channels.length && day.known && ahead.known > 0);
</script>

{#snippet nothing()}<Nothing id="upcoming" name="Nothing coming up" story="What you follow shows here before it comes out." />{/snippet}
{#snippet all()}{#if channels.length}<Guide whole bind:this={guide} {channels} {start} {ends} {now} {says} {waits} onat={seen} onopen={(href) => void goto(href)}>{#snippet children(slot, picture)}
  {@const item = items.get(slot.id)}{@const shown = item && shownOf(item, true)}{@const later = item ? undefined : outs.get(slot.id)}
  <!-- Where it stands says when it is on, so its card says no other day. -->
  {#if shown}<Title title={{ ...shown, facts: { ...shown.facts, comes: undefined } }} wide still {picture} {known} />
  {:else if slot.id.startsWith('own ')}{@const on = slot.id === `own ${own.list[0]?.key}`}<Card shape="wide" name={slot.name} line={slot.line} {picture} action={on ? { icon: 'play', label: 'Tune in', onclick: () => void own.tune() } : undefined} onclick={() => (on ? void own.tune() : hub.mix())} />
  {:else if later}<Title title={cardOn(later.out)} wide still {picture} {known} />
  {:else}<Card shape="wide" name={slot.name} line={slot.line} {picture} onclick={() => planning.see(slot.id.slice(6))} />{/if}
{/snippet}</Guide>{/if}{/snippet}

<Page hero={none ? nothing : all} />
