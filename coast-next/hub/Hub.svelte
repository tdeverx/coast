<!-- The whole hub: who you are and switching, what is going on, and Activity and Settings behind the buttons that break off from the pill. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Bar, Edge, Frame, Hero, Icon, Media, Page, Section, Stack, Surface, Text } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import type { History } from '../activity/history.svelte';
  import { from } from '../for-you/media';
  import { untrack } from 'svelte';
  import { Hub, type HubPlace } from './sidebar.svelte';
  import HubPill from './HubPill.svelte';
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
  const titles = $derived(from(start[hub.me]));
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && hub.open) hub.out(); }} />

{#snippet lead()}<Hero art={titles[0].wide}><Stack gap="nest"><Text as="h1" role="hero">{titles[0].name}</Text></Stack></Hero>{/snippet}
{#snippet content()}
  {#if page}{@render page()}{:else}<Page hero={lead}>
    <Section title="Carry on">{#each titles.slice(4) as title (title.id)}<Media shape="wide" art={title.wide} name={title.name} />{/each}</Section>
    <Section title="New to you">{#each titles.slice(1) as title (title.id)}<Media art={title.tall} name={title.name} />{/each}</Section>
  </Page>{/if}
{/snippet}

{#snippet bar()}
  <Bar leave={hub.rest} shown={!hub.over}>{#snippet start()}{#if first}{@render first(hub.history)}{:else}<Surface material="glass" shape="round"><Icon name="search" /><Text quiet>Search</Text></Surface>{/if}{/snippet}</Bar>
{/snippet}

{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}

{#snippet side()}<HubSide {hub} />{/snippet}
{#snippet pill()}<HubPill {hub} />{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} />
<FrameRate />
