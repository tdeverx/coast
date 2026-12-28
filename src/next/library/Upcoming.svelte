<!-- Upcoming: the parties someone goes to, then all that comes, a guide for every week that has something, for as far as anyone knows. Between the weeks stands what there is to watch before something is out or back. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Empty, Guide, Lazy, Page, Section, Waiting, screen } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { Known } from '../card/known.svelte';
  import Title from '../card/Title.svelte';
  import { clock } from '../for-you/cards';
  import Own from '../for-you/Own.svelte';
  import type { Line } from '../for-you/visit.svelte';
  import { aheadOf } from './ahead.svelte';
  import { Befores } from './befores.svelte';
  import { guideOf, only, weekName } from './dates';
  import { isOf, kinds, type Of } from '../narrow';
  import { keptOn, narrows } from '../narrows.svelte';
  import { planning } from '../planning/opening';
  import NoneLike from './NoneLike.svelte';
  import Nothing from './Nothing.svelte';
  import Parties from './Parties.svelte';
  let { known }: { known?: Known } = $props();
  const set = untrack(() => keptOn<{ kind: Of }>('upcoming', page.data.user?.id ?? '', { kind: '' })), of = $derived(set.said.kind);
  narrows(() => ({ settings: [{ key: 'kind', label: 'Kind', icon: 'film', value: set.said.kind, choices: kinds, set: set.set('kind') }], clear: set.clear }));
  const revision = $derived(contentRevisionKey(page.data, ['tracking'])), ahead = $derived.by(() => { const of = revision; return untrack(() => aheadOf(of)); });
  $effect(() => { const mine = ahead; untrack(() => { if (!mine.known) void mine.more(); }); });
  const befores = new Befores();
  $effect(() => { revision; return untrack(() => befores.load()); });
  const days = $derived(only(ahead.days, of)), weeks = $derived(of ? ahead.weeks.filter((week) => [...days.keys()].some((day) => Math.floor(day / 7) === week)) : ahead.weeks);
  type Part = { key: string; week: number; line?: undefined } | { key: string; line: Line };
  // One after each of the first weeks, and what is left of them at the end.
  const parts = $derived.by<Part[]>(() => {
    const lines = befores.lines.filter(({ all }) => !of || (all?.next && isOf(all.next.kind, of)));
    return [...weeks.flatMap((week, i): Part[] => [{ key: `week ${week}`, week }, ...(lines[i] ? [{ key: lines[i].key, line: lines[i] }] : [])]), ...(ahead.over ? lines.slice(weeks.length).map((line) => ({ key: line.key, line })) : [])];
  });
  $effect(() => known?.show(weeks.flatMap((week) => guideOf(days, week, ahead.first).cards.map(({ id }) => id))));
  const parties = $derived(planning.going());
  const none = $derived(ahead.over && befores.known && !of && !parts.length && !parties.length);
</script>

{#snippet nothing()}<Nothing id="upcoming" name="Nothing coming up" story="What you follow shows here before it comes out." />{/snippet}
{#snippet waiting()}<Waiting shape="wide" caption />{/snippet}
{#snippet unlike()}<NoneLike onclear={set.clear} />{/snippet}
{#snippet away()}<Empty sky="fog" title="This didn’t load" line="Coast did not answer."><Button material="clear" icon="retry" label="Try again" busy={ahead.busy} onclick={ahead.more} /></Empty>{/snippet}

<Page hero={none ? nothing : undefined}>
  {#if !none}
    {#if parties.length}<Parties {parties} />{/if}
    {#key ahead}<Lazy label="Weeks" gap="section" items={parts} key={({ key }) => key} kind={({ line }) => (line ? 'before' : 'week')} heights={ahead.heights.weeks} onend={() => void ahead.more()}>{#snippet children(part)}
      {#if part.line}<Own line={part.line} {known} onretry={() => void part.line.load()} />
      {:else}
        {@const { channels, start, cards } = guideOf(days, part.week, ahead.first)}
        <Section title={weekName(ahead.first, part.week)} steps>
          <!-- An hour is too wide for it to say anything on a phone, so each says its own day and time there. -->
          {#if screen.phone}{#each cards as title (title.id)}<Title wide caption still {title} {known} />{/each}
          {:else}<Guide {channels} {start} says={clock}>{#snippet children(slot, picture)}{@const title = cards.find(({ id }) => id === slot.id)}{#if title}<Title {title} wide still {picture} {known} />{/if}{/snippet}</Guide>{/if}
        </Section>
      {/if}
    {/snippet}</Lazy>{/key}
    {#if ahead.failed || !ahead.over}<Section title={weeks.length ? 'Later on' : 'Your week'} instead={ahead.failed ? away : waiting}>{#snippet children()}{/snippet}</Section>
    {:else if of && !parts.length}<Section title={of === 'movie' ? 'Movies' : 'Shows'} instead={unlike}>{#snippet children()}{/snippet}</Section>{/if}
  {/if}
</Page>
