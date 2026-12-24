<!-- The whole hub: who you are and switching, what is going on, and Activity and Settings behind the buttons that break off from the pill. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Bar, Button, Cell, Cells, Edge, Frame, Hero, Icon, Media, Page, Pill, Rows, Section, Side, Stack, Surface, Swap, Switcher, Text, Timeline, since, type SidePage } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import { from } from '../for-you/media';
  import { untrack } from 'svelte';
  import { History } from '../activity/history.svelte';
  import { Going } from '../hub-rows/going.svelte';
  import { Settings } from '../settings/list.svelte';
  import Mini from '../settings/Mini.svelte';
  import { people, start, statuses, unlock } from './people';

  let { page, open = true, switching = false, at, start: first }: {
    /** Another page behind it. */
    page?: Snippet;
    open?: boolean;
    /** Starts with the switcher open. */
    switching?: boolean;
    /** Starts with this page of the hub open. */
    at?: 'settings' | 'activity';
    /** What stands top left, in place of the search. It can make something happen. */
    start?: Snippet<[History]>;
  } = $props();
  let hub = $state(untrack(() => open)), who = $state(untrack(() => switching)), me = $state('morgan'), status = $state('online');
  // The page the hub is on, when it is not on its own rows.
  let place = $state(untrack(() => at));
  const settings = new Settings();
  const managed = $derived(people.find((person) => person.id === me)?.line === 'Managed');
  // The room the pill takes at rest, and with its buttons, for what stands left of it in other layers.
  let rest = $state(0), room = $state(0), over = $state(false);
  const titles = $derived(from(start[me]));
  const flip = () => { hub = !hub; if (!hub) { who = false; place = undefined; } };
  const go = (to: typeof place) => { place = place === to ? undefined : to; who = false; };
  const back = () => { place = undefined; };
  const none = () => {};

  const going = new Going(), rows = $derived(going.notes(me, () => { me = 'backstage'; }));
  const history = new History();
  $effect(() => () => history.stop());
  let looked = $state(history.now - 60 * 60_000), feed: Timeline | undefined = $state(), ahead: number | undefined = $state();
  const news = $derived(since(history.moments, looked)), count = $derived(news + history.waiting);
  const pages: Record<'settings' | 'activity', SidePage> = {
    settings: { id: 'settings', title: 'Settings', href: '#all-settings', content: set },
    activity: { id: 'activity', title: 'Activity', href: '#all-activity', content: told },
  };
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && hub) (place ? back : flip)(); }} />

{#snippet lead()}<Hero art={titles[0].wide}><Stack gap="nest"><Text as="h1" role="hero">{titles[0].name}</Text></Stack></Hero>{/snippet}
{#snippet content()}
  {#if page}{@render page()}{:else}<Page hero={lead}>
    <Section title="Carry on">{#each titles.slice(4) as title (title.id)}<Media shape="wide" art={title.wide} name={title.name} />{/each}</Section>
    <Section title="New to you">{#each titles.slice(1) as title (title.id)}<Media art={title.tall} name={title.name} />{/each}</Section>
  </Page>{/if}
{/snippet}

{#snippet bar()}
  <Bar leave={rest} shown={!over}>{#snippet start()}{#if first}{@render first(history)}{:else}<Surface material="glass" shape="round"><Icon name="search" /><Text quiet>Search</Text></Surface>{/if}{/snippet}</Bar>
{/snippet}

{#snippet blur()}<Edge at="right" shade shown={hub} />{/snippet}

{#snippet set()}<Mini {settings} {managed} />{/snippet}

{#snippet told(here: boolean)}<Timeline bind:this={feed} label="Activity" moments={history.moments} now={history.now} bind:looked bind:ahead shown={here && hub} />{/snippet}

{#snippet side()}
  <Side label="Your hub" open={hub} covered={who} page={place && pages[place]} leave={room} onback={back} footed={place === 'activity' && ahead !== undefined}>
    {#snippet foot()}<Button icon="down" label={ahead ? `${ahead} new` : 'Now'} onclick={() => feed?.forward()} />{/snippet}
    {#snippet header()}
      <Switcher {people} bind:value={me} bind:open={who} {unlock} bind:status statuses={me === 'backstage' ? undefined : statuses} leave={room}>
        <Cells>
          <Cell icon="friends" label="Manage profiles" opens onclick={none} />
          <Cell icon="logout" label="Log out" onclick={none} />
        </Cells>
      </Switcher>
    {/snippet}
    <Rows label="What’s going on" notes={rows} />
  </Side>
{/snippet}

{#snippet pill()}
  <Pill notes={history.notes} onleave={history.leave} label={count ? `Your hub, ${count} new` : 'Your hub'} pressed={hub} onclick={flip} bind:width={rest} bind:reach={room} bind:over>
    {#snippet beside()}
      <Button bare icon="bell" label={count ? `Activity, ${count} new` : 'Activity'} news={count > 0} connected={!hub} pressed={place === 'activity'} onclick={() => go('activity')} />
      <Button bare icon="settings" label="Settings" connected={!hub} pressed={place === 'settings'} onclick={() => go('settings')} />
    {/snippet}
    <Surface shape="circle" /><Swap fit what={hub || !count ? undefined : count}>{#snippet children(count)}<Text counts>{count}</Text>{/snippet}</Swap><Swap fit what={hub ? 'close' : 'left'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap>
  </Pill>
{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} />
<FrameRate />
