<!-- The People tab of the server settings. The buttons top left choose whether the owner or an admin looks, and are not part of it. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Dock, Edge, Empty, Frame, Page, Section, Segmented, Stack, Swap } from '../../coastal';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { levelOf } from './access';
  import As from './As.svelte';
  import Everyone from './Everyone.svelte';
  import Group from './Group.svelte';
  import Overview from './Overview.svelte';
  import Person from './Person.svelte';

  const hub = new Hub(), people = hub.running.people, asked = new URLSearchParams(location.search);
  untrack(() => { hub.open = false; });
  $effect(() => () => hub.stop());
  /** Where it is, the deepest last: someone or a group, and then Coast as they see it. */
  let path = $state.raw<string[]>(asked.get('open')?.split('/') ?? []);
  const go = (to: string[]) => { path = to; scrollTo({ top: 0, behavior: 'instant' }); };
  const back = () => go(path.slice(0, -1));
  const who = $derived(people.one(path[0])), group = $derived(people.group(path[0]));
  const admin = $derived(people.all.find(({ role }) => role === 'admin')), owner = $derived(people.all.find(({ role }) => role === 'owner')!);
  const looks = $derived([{ value: owner.id, label: 'Owner' }, ...(admin ? [{ value: admin.id, label: 'Admin' }] : [])]);
</script>

{#snippet content()}<Swap by="push" id={path.join('/') || 'all'} what={{ who, group, as: path[1] === 'as' }}>{#snippet children({ who, group, as })}
  {#if who && as}<As {who} {people} />
  {:else if who}<Person {who} {people} onback={back} onas={() => go([who.id, 'as'])} ongroup={(id) => go([id])} />
  {:else if group}<Group {group} {people} onback={back} onopen={(id) => go([id])} />
  {:else}<Page><Section title="People" list instead={levelOf(people.me, 'people') === 'hidden' ? hidden : undefined}><Overview {people} onopen={(id) => go([id])} /></Section>{#if levelOf(people.me, 'people') !== 'hidden'}<Everyone {people} onopen={(id) => go([id])} />{/if}</Page>{/if}
{/snippet}</Swap>{/snippet}

{#snippet hidden()}<Empty sky="fog" title="Not open to you" line="The owner decides which parts of the server an admin sees." />{/snippet}
{#snippet bar()}
  <Dock at="top" leave={hub.rest} shown={!hub.over}>{#snippet start()}
    <Stack across>
      {#if path.length}<Button bare icon="left" label="Back" onclick={back} />
      {:else}<Segmented label="Who is looking" options={looks} bind:value={people.you} />{/if}
    </Stack>
  {/snippet}</Dock>
{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}
{#snippet side()}<HubSide {hub} />{/snippet}
{#snippet pill()}<HubPill {hub} />{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} />
