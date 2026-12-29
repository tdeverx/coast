<!-- The calendar: every day from here on, a week beside each other and the next one under it, for as long as someone scrolls. On a small screen only the days with something on. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Empty, Lazy, Page, Section, Waiting, Week, screen } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { Known } from '../card/known.svelte';
  import Title from '../card/Title.svelte';
  import { aheadOf } from './ahead.svelte';
  import { cardOn, dayAt, monthIn, only } from './dates';
  import { kinds, type Of } from '../narrow';
  import { keptOn, narrows } from '../narrows.svelte';
  import { useBar } from '../search/bar.svelte';
  import NoneLike from './NoneLike.svelte';
  import Nothing from './Nothing.svelte';
  let { known }: { known?: Known } = $props();
  const bar = useBar();
  const set = untrack(() => keptOn<{ kind: Of }>('calendar', page.data.user?.id ?? '', { kind: '' })), of = $derived(set.said.kind);
  narrows(() => ({ settings: [{ key: 'kind', label: 'Kind', icon: 'film', value: set.said.kind, choices: kinds, set: set.set('kind') }], clear: set.clear }));
  const revision = $derived(contentRevisionKey(page.data, ['tracking'])), ahead = $derived.by(() => { const of = revision; return untrack(() => aheadOf(of)); });
  $effect(() => { const mine = ahead; untrack(() => { if (!mine.known) void mine.more(); }); });
  /** by hand: how many weeks come at once. It has no end, whether anything is known that far or not */
  const MORE = 8;
  let many = $state(MORE);
  const days = $derived(only(ahead.days, of));
  /** A small screen leaves out what is free, so there it ends with the last thing anyone knows of. */
  const few = $derived(screen.narrow), weeks = $derived(few ? (of ? ahead.weeks.filter((week) => [...days.keys()].some((day) => Math.floor(day / 7) === week)) : ahead.weeks) : Array.from({ length: Math.max(1, Math.min(many, ahead.known)) }, (_, week) => week));
  /** Never more than one step past what is known, or it would ask itself for more until the answer comes. */
  const further = () => { if (!ahead.over && (few || many + MORE > ahead.known)) void ahead.more(); if (!few) many = Math.min(many, ahead.known) + MORE; };
  $effect(() => known?.show([...days.values()].flat().map(({ id }) => id)));
  const artOn = (day: number, span: number) => Array.from({ length: span }, (_, i) => days.get(day + i) ?? []).flat().find(({ art }) => art)?.art;
  /** On a small screen a month begins with the first week in it that is there. */
  const monthOf = (week: number) => {
    if (!few) return monthIn(ahead.first, week);
    const at = weeks.indexOf(week), own = (week: number) => dayAt(ahead.first, [...days.keys()].filter((day) => Math.floor(day / 7) === week).sort((a, b) => a - b)[0] ?? week * 7), date = own(week);
    return at > 0 && own(weeks[at - 1]!).getMonth() === date.getMonth() ? undefined : { name: date.toLocaleDateString('en-GB', { month: 'long' }), day: week * 7 };
  };
  const daysOf = (week: number) => Array.from({ length: 7 }, (_, i) => { const day = week * 7 + i, date = dayAt(ahead.first, day), all = days.get(day); return { id: String(day), name: day === 0 ? 'Today' : day === 1 ? 'Tomorrow' : date.toLocaleDateString('en-GB', { weekday: few ? 'short' : 'long' }), number: date.getDate(), art: all?.find(({ art }) => art)?.art, free: !all?.length }; });
  /** The week at the top of the screen. The page has no title: the search says its month. Today's for the first week, and further on the one it ends in, which is also where a month's name stands. */
  let at = $state(0);
  const month = $derived.by(() => { const date = dayAt(ahead.first, at && at * 7 + 6); return date.toLocaleDateString('en-GB', { month: 'long', ...(date.getFullYear() !== ahead.first.getFullYear() && { year: 'numeric' }) }); });
  $effect(() => { bar.spot = month; });
  const none = $derived(few && ahead.over && !of && !weeks.length);
</script>

{#snippet nothing()}<Nothing id="calendar" name="Nothing coming up" story="What you follow shows here on the day it comes out." />{/snippet}
{#snippet waiting()}<Waiting shape="wide" caption />{/snippet}
{#snippet unlike()}<NoneLike onclear={set.clear} />{/snippet}
{#snippet away()}<Empty sky="fog" title="This didn’t load" line="Coast did not answer."><Button material="clear" icon="retry" label="Try again" busy={ahead.busy} onclick={ahead.more} /></Empty>{/snippet}

<Page hero={none ? nothing : undefined}>
  {#if !none}
    <Section title="Calendar" alone list="whole" instead={ahead.failed && !ahead.known ? away : !ahead.known ? waiting : few && of && ahead.over && !weeks.length ? unlike : undefined}>
      {#key ahead}<Lazy label="Weeks" gap="section" items={weeks} key={String} kind={(week) => (monthOf(week) ? 'month' : 'week')} heights={ahead.heights.days} onend={further} onat={(week) => (at = Number(week))}>{#snippet children(week)}
        {@const begins = week === weeks[0] ? undefined : monthOf(week)}
        <Week month={begins?.name} art={begins && artOn(begins.day, 31)} days={daysOf(week)}>{#snippet children(day)}{#each days.get(Number(day)) ?? [] as out (out.id)}<Title wide caption still title={cardOn(out)} {known} />{/each}{/snippet}</Week>
      {/snippet}</Lazy>{/key}
    </Section>
  {/if}
</Page>
