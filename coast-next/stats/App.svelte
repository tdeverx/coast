<!-- For You with the widgets as the left half of the sidebar, and the pages they lead to: Stats and Calendar. The segments top left go round between them. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, Cell, Cells, Dock, Edge, Frame, Link, Page, Rows, Scroll, Section, Segmented, Stack, Swap, screen } from '../../coastal';
  import type { Beside as Shown } from '../../coastal/studio';
  import { Wall } from '../../coastal/charts';
  import { from } from '../for-you/media';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { Hub } from '../hub/sidebar.svelte';
  import Calendar from './Calendar.svelte';
  import Chart from './Chart.svelte';
  import Detail from './Detail.svelte';
  import { catalogue, Stats, type Full, type Id, type View } from './stats.svelte';
  import { table } from './tables';

  const hub = new Hub(), stats = new Stats(hub, () => screen.narrow);
  $effect(() => () => hub.stop());
  const places = [{ value: 'home', label: 'For You' }, { value: 'stats', label: 'Stats' }, { value: 'calendar', label: 'Calendar' }];
  let words = $state(false);
  const choosing = $derived(stats.beside?.kind === 'widgets');

  /** The address says where someone is, so every title that leads to a page is a real link. */
  const read = () => {
    const [page, view] = location.hash.slice(1).split('/');
    if (page && !['home', 'stats', 'calendar'].includes(page)) return;
    if (view) stats.view = view as View;
    if ((page || 'home') === stats.page) return;
    stats.page = (page || 'home') as Full; stats.look = stats.hand = undefined;
    if (screen.narrow) hub.open = false;
    scrollTo({ top: 0, behavior: 'instant' });
  };
  untrack(read);
  const go = (page: string) => { location.hash = page; };

  /** What is chosen on the page stands in the sidebar. */
  const link: Partial<Record<string, string>> = { month: '#calendar/month', plan: '#calendar/week', day: '#calendar/day', sheet: '#calendar/day' };
  $effect(() => {
    const now = stats.beside;
    if (!now) return untrack(() => { hub.beside = undefined; });
    const id = now.kind === 'widget' ? now.id : now.kind;
    const beside: Shown & { href?: string } = { id, title: now.kind === 'widget' ? catalogue[now.id].name : now.kind === 'day' ? 'Calendar' : 'Widgets', href: now.kind === 'widgets' ? undefined : link[id] ?? '#stats', content: detail, gone: () => { stats.beside = undefined; stats.hand = undefined; } };
    untrack(() => { hub.beside = beside; });
  });
  // On For You nothing on the page is in use while a widget's detail is open, so the sidebar closes as it always does.
  $effect(() => { hub.own = stats.page === 'home'; });
  $effect(() => { if (!hub.open) untrack(() => { stats.look = undefined; }); });
</script>

<svelte:window onhashchange={read} />

{#snippet detail(_: boolean, page: { id: string })}<Detail {stats} what={page.id} />{/snippet}
{#snippet reading()}<Button bare icon="list" label="Read it instead" pressed={words} onclick={() => (words = !words)} />{/snippet}

{#snippet content()}<Swap id={stats.page} what={{ page: stats.page }}>{#snippet children({ page })}
  {#if page === 'stats'}<Page aside={hub.open}><Section title="Stats" list="whole" end={reading}><Swap id={words ? 'words' : 'charts'} what={{ words }}>{#snippet children({ words })}
    {#if words}<Stack across="columns">{#each stats.whole as { id } (id)}<Cells title={catalogue[id as Id].name}><Scroll label={catalogue[id as Id].name}>{#each table(id as Id, stats.finish) as { label, line, value, art } (label + line)}<Cell {label} {line} {value} {art} />{/each}</Scroll></Cells>{/each}</Stack>
    {:else}<Wall label="Stats" roomy still bind:items={stats.whole}>{#snippet children(item)}<Chart {stats} id={item.id as Id} large />{/snippet}</Wall>{/if}
  {/snippet}</Swap></Section></Page>
  {:else if page === 'calendar'}<Calendar {stats} />
  {:else}<Page><Section title="Carry on">{#each from(0).slice(0, 8) as title (title.id)}<Card shape="wide" art={title.wide} name={title.name} />{/each}</Section><Section title="New to you">{#each from(5) as title (title.id)}<Card art={title.tall} name={title.name} />{/each}</Section></Page>{/if}
{/snippet}</Swap>{/snippet}

{#snippet bar()}<Dock at="top" leave={hub.rest} shown={!hub.over}>{#snippet start()}<Segmented label="Where" options={places} bind:value={() => stats.page, go} />{/snippet}</Dock>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open && !hub.canvas} further={stats.halved && stats.reach === 'further'} />{/snippet}
<!-- On a phone the new ones come before everything, while they are being looked at. Joining something from them then also adds its row below them, not above, so nothing moves away from the finger. -->
{#snippet rows()}<Stack>
  {#if stats.inside && stats.fresh.length}<Wall label="New widgets" title="New" still items={stats.fresh}>{#snippet children(item)}<Chart {stats} id={item.id as Id} />{/snippet}</Wall>{/if}
  <Rows label="What’s going on" notes={[...hub.pinned, ...hub.rows]} />
  {#if stats.inside}
    <Stack gap="nest"><Stack across spread><Link label="Your stats" href="#stats" /><Link label="Calendar" href="#calendar" /></Stack><Wall label="Widgets" still items={stats.few}>{#snippet children(item)}<Chart {stats} id={item.id as Id} small={!item.tall && item.wide < 200} />{/snippet}</Wall></Stack>
  {/if}
  {#if hub.settings.now.social}<Rows named label="Friends" notes={hub.friends.rows} />{/if}
</Stack>{/snippet}
<!-- The left half: every widget someone chose, and under them the way to choose. -->
{#snippet half()}<Stack>
  {#if stats.fresh.length}<Wall label="New widgets" title="New" bind:items={stats.fresh} editing={choosing}>{#snippet children(item)}<Chart {stats} id={item.id as Id} />{/snippet}</Wall>{/if}
  <Wall label="Widgets" title={stats.fresh.length ? 'Earlier' : undefined} bind:items={stats.wall} editing={choosing}>{#snippet children(item)}<Chart {stats} id={item.id as Id} small={!item.tall && item.wide < 200} />{/snippet}</Wall>
  <Stack across spread><Button material="none" icon="sliders" label="Choose widgets" pressed={choosing} onclick={() => (stats.beside = choosing ? undefined : { kind: 'widgets' })} /></Stack>
</Stack>{/snippet}
{#snippet side()}<HubSide {hub} instead={{ rows }} {half} halved={stats.halved} />{/snippet}
{#snippet more(connected: boolean | number)}{#if stats.can}<Button bare icon="layers" label="Widgets" {connected} pressed={stats.on} onclick={() => (stats.on = !stats.on)} />{/if}{/snippet}
{#snippet pill()}<HubPill {hub} {more} />{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} />
