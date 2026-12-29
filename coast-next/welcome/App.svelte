<!-- Welcome back: the sidebar opens with a greeting, and Skip leads to the sidebar as it always is. The page beside it stands in for For You. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Card, Dock, Edge, Frame, Hero, Page, Picker, Section, Swap, screen, type SidePage } from '../../coastal';
  import { opens } from '../card/opens';
  import { from } from '../for-you/media';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { Hub } from '../hub/sidebar.svelte';
  import type { Away } from './list';
  import Backstage from './new/Backstage.svelte';
  import Behind from './new/Behind.svelte';
  import Yours from './new/Page.svelte';
  import Side from './Side.svelte';
  import { Welcome } from './welcome.svelte';

  const hub = new Hub(), welcome = new Welcome(hub), titles = from(0);
  // Nothing comes in by itself here, so only the briefing speaks.
  hub.history.stop();
  // The page stays in use beside the sidebar, so the choices at its foot take one press.
  hub.along = 'welcome';
  /** What the page shows: a title someone pressed, or everything. */
  let title = $state<string>();
  opens.title = (id) => hub.shows?.(id);
  hub.shows = (id) => { title = id; scrollTo({ top: 0 }); if (screen.narrow) hub.open = false; };
  $effect(() => () => { hub.stop(); welcome.end(); });

  // Anything else the sidebar opens leaves the page it was on.
  $effect(() => { if (hub.place || !hub.open || hub.who) untrack(() => welcome.into()); });

  // `#week` or `#quiet` is how long you were away, `#skipped` is past the greeting.
  const read = () => { const at = location.hash.slice(1); if (['day', 'week', 'quiet'].includes(at)) welcome.away = at as Away; welcome.show(); if (at === 'skipped') welcome.skip(); };
  $effect(() => untrack(read));
</script>

<svelte:window onhashchange={read} />

{#snippet content()}<Swap id={title ?? 'home'} what={{ title }}>{#snippet children({ title })}
  {@const shown = titles.find(({ id }) => id === title)}
  <Page aside={hub.open}>
    {#snippet hero()}<Hero titles={[shown ?? titles[0]].map(({ id, name, wide }) => ({ id, name, art: wide }))}>{#snippet actions()}<Button material="clear" icon="play" label="Play" onclick={() => {}} />{/snippet}</Hero>{/snippet}
    <Section title={shown ? 'More like this' : 'Continue'} aside={hub.open}>{#each titles.filter(({ id }) => id !== shown?.id) as { id, name, wide } (id)}<Card shape="wide" caption {name} art={wide} onclick={() => hub.shows?.(id)} />{/each}</Section>
    <Section title="New to you" aside={hub.open}>{#each titles.toReversed() as { id, name, tall } (id)}<Card caption {name} art={tall} onclick={() => hub.shows?.(id)} />{/each}</Section>
  </Page>
{/snippet}</Swap>{/snippet}

{#snippet choices()}
  <Picker icon="calendar" label="Away for" options={[{ value: 'day', label: 'A day' }, { value: 'week', label: 'A week' }, { value: 'quiet', label: 'A quiet day' }]} bind:value={() => welcome.away, (away) => welcome.start(away as Away)} />
  <Picker icon="user" label="Seen by" options={[{ value: 'morgan', label: 'The owner' }, { value: 'june', label: 'A member' }]} bind:value={() => (hub.admin ? 'morgan' : 'june'), (who) => { hub.me = String(who); welcome.start(); }} />
  <Cell icon="replay" label="Start over" onclick={() => welcome.start()} />
{/snippet}
{#snippet bar()}<Dock at="top" shown={!hub.over}>{#snippet start()}{#if title}<Button bare icon="left" label="Back to For You" onclick={() => { title = undefined; }} />{/if}{/snippet}</Dock><Dock at="bottom"><Button icon="sliders" label="Try it" menu={choices} /></Dock>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open} /><Behind art={titles.find(({ id }) => id === welcome.art)?.tall} shown={hub.open && welcome.greets && !hub.place && !hub.who} deep={welcome.deep} />{/snippet}
{#snippet brief()}<Side {welcome} {hub} />{/snippet}
{#snippet mine(_: boolean, page: SidePage)}<Yours id={page.id} {welcome} {hub} />{/snippet}
{#snippet behind()}<Backstage {welcome} {hub} />{/snippet}
{#snippet side()}<HubSide {hub} backstage={behind} also={{ page: welcome.page ? { ...welcome.page, content: mine } : undefined, out: welcome.out }} instead={{ rows: brief }} foot={{ shown: welcome.greets, content: past }} />{/snippet}
{#snippet past()}<Button label="Skip" onclick={welcome.skip} />{/snippet}
{#snippet pill()}<HubPill {hub} />{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} />
