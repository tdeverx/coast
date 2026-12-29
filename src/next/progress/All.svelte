<!--
  All of each part of the progress row, as a grid that goes on until its end. It opens on the part the row was on, and leaves the row on the one someone went to.
  The title and the segments are `Section`'s, in one place, so they can move without the rest.
-->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, Empty, Page, Section, Segmented, Waiting } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { ProgressExperimentContent } from '#lib/progress-experiment.js';
  import { Known } from '../card/known.svelte';
  import { canOf } from '../card/menu/can';
  import Title from '../card/Title.svelte';
  import NoneLike from '../library/NoneLike.svelte';
  import Nothing from '../library/Nothing.svelte';
  import { showing } from '../library/pages.svelte';
  import { keptOn, narrows } from '../narrows.svelte';
  import { Row } from '../rows.svelte';
  import { shownOf } from '../titles';
  import { filterOf, partsFor, settingsOf, watching } from './parts.svelte';
  import { alone, atEpisode, hrefOf, keyOf, lies, named, ordersOf, partOf, partsOf, pathOf, viewOf, viewsOf, type Order, type Type, type View } from './views';
  let { type = 'all' }: { /** All that is watched, or one of the types with a page of their own. */ type?: Type } = $props();
  const me = untrack(() => page.data.user?.id ?? ''), may = $derived(page.data.capabilities);
  const known = new Known(() => ({ friends: !!may.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);
  const revision = $derived(contentRevisionKey(page.data, ['tracking', 'social']));

  const own = untrack(() => alone(type)), views = untrack(() => viewsOf(false, type, canOf(page.data).keep)), parts = untrack(() => partsFor(me, type)), set = watching(me), sorted = keptOn<{ order: Order }>(untrack(() => hrefOf(type)), me, { order: 'last' });
  untrack(() => { const view = named(page.url.searchParams.get('view')); if (view && views.includes(view)) parts.view = view; });
  // A link may name a part. From then on the segments say which, so coming back finds the last one and not that.
  onMount(() => { if (page.url.searchParams.has('view')) void goto(hrefOf(type), { replace: true, reset: false }); });
  const filter = $derived(own ? { type, here: false } : filterOf(set)), order = $derived(sorted.said.order), some = $derived(!own && (filter.here || filter.type !== 'all'));
  const clear = () => { if (!own) set.clear(); sorted.clear(); };
  narrows(() => (none ? undefined : { settings: [...(own ? [] : settingsOf(set)), { key: 'order', label: 'Order', icon: 'sliders', value: order, choices: ordersOf(parts.view, type), set: sorted.set('order'), order: true }], clear }));

  const shown = $derived(`${keyOf(parts.view, filter)} ${order}`);
  const list = $derived.by(() => { const view = parts.view, of = filter, by = order; return { id: `progress ${shown}`, name: 'Progress', path: (page: number) => pathOf(view, of, { page: String(page), ...(by !== 'last' && { order: by }) }) }; });
  const all = showing(() => list, () => revision), pages = $derived(all.pages);

  // The row has said already which parts are filled, for whoever comes from there.
  const row = new Row<ProgressExperimentContent>();
  $effect(() => { const now = revision; untrack(() => { if (parts.counted !== now) void count(now); }); });
  $effect(() => row.stop);
  async function count(now: string) {
    await row.load(pathOf(parts.view, { type: own ? type : 'all', here: false }, { page: '1', preview: 'true', segments: 'true' }), true);
    const filled = row.answer?.availableViews?.map(viewOf);
    if (!filled || now !== revision) return;
    parts.count(filled, now);
    const first = views.find((view) => filled.includes(view));
    if (first && !filled.includes(parts.view)) parts.view = first;
  }
  const none = $derived(parts.filled?.length === 0);
  $effect(() => known.show(pages.items.map(({ id }) => id)));
</script>

{#snippet segments()}<Segmented label="Progress" options={partsOf(views, parts.filled, parts.view)} bind:value={() => parts.view, (value) => (parts.view = value as View)} />{/snippet}
{#snippet waiting()}<Waiting shape={lies(parts.view, type) ? 'wide' : 'poster'} caption />{/snippet}
{#snippet away()}<Empty caption sky="fog" title="This didn’t load" line="Nothing of yours is lost."><Button material="clear" icon="retry" label="Try again" busy={pages.busy} onclick={pages.again} /></Empty>{/snippet}
{#snippet nothing()}{#if some}<NoneLike onclear={set.clear} />{:else}<Empty caption sky="clear" title="Nothing here now" />{/if}{/snippet}
{#snippet hero()}<Nothing id="progress" name="Nothing here yet" story="Play, keep or like something and it shows here." />{/snippet}

<Page hero={none ? hero : undefined}>
  {#if !none}
    <Section title="Progress" end={segments} list="cards" {shown} instead={pages.items.length ? undefined : pages.failed ? away : pages.known ? nothing : waiting} onend={pages.left ? pages.more : undefined}>{#snippet children(which)}
      {@const part = partOf(which)}
      {#each all.of(`progress ${which}`) as item (item.id)}<Title title={shownOf(item, atEpisode(part))} wide={lies(part, type)} caption {known} />{/each}
    {/snippet}</Section>
  {/if}
</Page>
