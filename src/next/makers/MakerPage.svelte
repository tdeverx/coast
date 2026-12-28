<!-- A network or a studio. Discover: what it made stands behind its name, then this week, the newest, the best and every decade. Library: everything of it on the grid, what is in the library first, for as long as there is more. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Cell, Guide, Hero, Page, Rank, Section, Text } from 'coastal';
  import type { MakerAnswer, MakerKind, MakerPart } from '#lib/media/makers.js';
  import type { TonightAnswer } from '#lib/recommendations/your-rows.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { Known } from '../card/known.svelte';
  import { narrows } from '../narrows.svelte';
  import Title from '../card/Title.svelte';
  import { clock, minuteOf } from '../for-you/cards';
  import ListOf from '../library/ListOf.svelte';
  import { picturesOf } from '../pictures';
  import { shownOf } from '../titles';
  import { Asked } from './asked.svelte';
  import Lost from './Lost.svelte';
  import { daysOf, everythingOf, ofYear, parts, said, week } from './makers';
  let { kind, name, whole = false }: { kind: MakerKind; name: string; /** All of it on the grid, in place of the rows. */ whole?: boolean } = $props();
  const may = $derived(page.data.capabilities);
  const known = new Known(() => ({ friends: !!may.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);
  const asked = $derived.by(() => { const path = `makers/${kind}?${new URLSearchParams({ name })}`; return untrack(() => new Asked<MakerAnswer>(path)); });
  const airing = $derived.by(() => { const path = `makers/networks/airing?${new URLSearchParams({ name, ...week() })}`; return kind === 'networks' ? untrack(() => new Asked<TonightAnswer>(path)) : undefined; });
  $effect(() => { const mine = asked, on = airing; untrack(() => { void mine.load(); void on?.load(); }); return () => { mine.stop(); on?.stop(); }; });
  let which = $state<MakerPart>('here');
  narrows(() => (whole ? { settings: [{ key: 'which', label: 'Which', icon: 'layers', value: which, choices: parts, plain: 'here', set: (to) => { which = to as MakerPart; } }], clear: () => { which = 'here'; } } : undefined));
  const it = $derived(asked.answer), list = $derived(everythingOf(kind, name, which)), wall = $derived((it?.wall ?? []).flatMap((cover) => picturesOf(cover, false).slice(0, 1)));
  const days = $derived(daysOf(airing?.answer?.airing ?? [])), on = $derived(new Map(airing?.answer?.airing.map(({ item }) => [item.id, item]))), all = $derived(days.flatMap((one) => one.all)), start = $derived(Math.floor(Math.min(...all.map(({ at }) => at)) / 30) * 30);
  const now = $derived.by(() => { const today = minuteOf(new Date()), first = days.find(({ name }) => name === 'Today'); return first?.all.find(({ at, minutes }) => at <= today && at + minutes > today); });
  const kinds = $derived(kind === 'networks' ? ['Network', 'shows'] : ['Studio', 'movies']);
  $effect(() => known.show([...(it?.newest ?? []), ...(it?.best ?? []), ...(it?.decades.flatMap(({ items }) => items) ?? [])].map(({ id }) => id)));
</script>

{#snippet more()}{#each it?.links ?? [] as { label, href } (href)}<Cell icon="link" {label} {href} away />{/each}{/snippet}
{#snippet actions()}{#if it?.links.length}<Button material="clear" icon="more" label="More" menu={more} />{/if}{/snippet}
{#snippet hero()}
  {#if it}<Hero {actions} titles={[{ id: `${kind} ${name}`, name, wall: wall.length ? wall : undefined, facts: [kinds[0]!, it.from, it.total && `${it.total} ${kinds[1]}`].filter((fact): fact is string => !!fact), story: it.story, note: now ? `Now on: ${now.name}` : it.here ? `${it.here} in your library` : undefined }]} />
  {:else}<Lost stage={asked.stage === 'ready' ? 'loading' : asked.stage} what={kinds[0]!.toLowerCase()} onretry={() => asked.load()} />{/if}
{/snippet}

{#if whole}<Page><ListOf {list} whole alone {known} none={which === 'here' ? 'None of it is in your library' : which === 'away' ? 'You have all of it' : 'Nothing is known of it'} /></Page>
{:else}<Page {hero}>
  {#if it}
    {#if all.length}<Section title="This week"><Guide channels={days} {start} says={clock}>{#snippet children(slot, picture)}{@const item = on.get(slot.id)}{#if item}<Title title={shownOf(item, true)} wide still {picture} {known} />{/if}{/snippet}</Guide></Section>{/if}
    {#if it.newest.length}<Section title="Newest" size="large" steps>{#each it.newest as one (one.id)}<Title title={shownOf(one)} large {known} />{/each}</Section>{/if}
    {#if it.best.length}<Section title={`Best of ${name}`} steps>{#each it.best as one, i (one.id)}<Rank place={i + 1} art={picturesOf(one, true)[0]}><Title title={shownOf(one)} still {known} /></Rank>{/each}</Section>{/if}
    {#if it.decades.length}<Section title="Through the years" steps>{#each it.decades as { from, items } (from)}{#each items as one, i (one.id)}{#snippet card()}<Title title={ofYear(one)} caption {known} />{/snippet}{#if i}{@render card()}{:else}<Rank place={said(from)} art={picturesOf(one, true)[0]}>{@render card()}</Rank>{/if}{/each}{/each}</Section>{/if}
    {#if it.story}<Section title="About" list><Text as="p" role="read">{it.story}</Text></Section>{/if}
  {/if}
</Page>{/if}
