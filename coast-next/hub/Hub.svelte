<!-- The whole hub: who you are and switching, what is going on, and Activity behind the bell that breaks off from the pill, and Settings behind the button in the corner of the foot. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Dock, Edge, Frame, Hero, Icon, Card, Page, screen, Section, Stack, Surface, Text } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import type { History } from '../activity/history.svelte';
  import { from } from '../for-you/media';
  import { untrack } from 'svelte';
  import { Hub, type HubPlace } from './sidebar.svelte';
  import HubPill from './HubPill.svelte';
  import HubRail from './HubRail.svelte';
  import HubSide from './HubSide.svelte';
  import { start } from './people';

  let { page, open = true, switching = false, at, start: first }: {
    /** Another page behind it. */
    page?: Snippet;
    open?: boolean;
    /** Starts with the switcher open. */
    switching?: boolean;
    /** Starts with this page of the hub open. */
    at?: HubPlace;
    /** What stands top left, in place of the search. It can make something happen. */
    start?: Snippet<[History]>;
  } = $props();
  const hub = new Hub();
  untrack(() => { hub.open = open; hub.who = switching; hub.place = at; });
  $effect(() => () => hub.stop());
  const rail = $derived(!!hub.settings.now.rail && !screen.phone);
  const titles = $derived(from(start[hub.me]));
</script>

{#snippet lead()}<Hero titles={[{ id: titles[0].name, name: titles[0].name, art: titles[0].wide }]} />{/snippet}
{#snippet content()}
  {#if page}{@render page()}{:else}<Page hero={lead}>
    <Section title="Progress">{#each titles.slice(4) as title (title.id)}<Card shape="wide" art={title.wide} name={title.name} />{/each}</Section>
    <Section title="New to you">{#each titles.slice(1) as title (title.id)}<Card art={title.tall} name={title.name} />{/each}</Section>
  </Page>{/if}
{/snippet}

{#snippet bar()}
  <Dock at="top" leave={hub.rest} shown={!hub.over}>{#snippet start()}{#if first}{@render first(hub.history)}{:else}<Surface material="glass" shape="round"><Icon name="search" /><Text quiet>Search</Text></Surface>{/if}{/snippet}</Dock>
{/snippet}

{#snippet blur()}<Edge at="right" shade shown={hub.open} {rail} />{/snippet}

{#snippet side()}<HubRail {hub} there={rail} /><HubSide {hub} />{/snippet}
{#snippet pill()}<HubPill {hub} upright={rail} />{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} />
<FrameRate />
