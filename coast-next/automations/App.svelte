<!-- The Automations tab of the server settings, and for a member what the sidebar has of it. The buttons top left choose who looks and whether the server can run them, and are not part of it. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Dock, Button, Card, Edge, Frame, Page, Section, Segmented, Stack, Swap, screen } from '../../coastal';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { from } from '../for-you/media';
  import One from './One.svelte';
  import Overview from './Overview.svelte';
  import Standing from './Standing.svelte';

  const titles = from(5);
  const hub = new Hub(), { automations, queue } = hub.running, asked = new URLSearchParams(location.search);
  untrack(() => { hub.open = false; });
  $effect(() => () => hub.stop());
  let who = $state(asked.has('member') ? 'member' : asked.has('admin') ? 'admin' : 'owner'), at: string | undefined = $state(asked.get('open') ?? undefined);
  const go = (to?: string) => { if (to !== at) history.pushState(to ?? '', ''); at = to; scrollTo({ top: 0, behavior: 'instant' }); };
  /** The Automations row of Backstage in the sidebar leads to all of them. */
  const link = (event: MouseEvent) => { if (event.target instanceof Element && event.target.closest('a[href="#backstage/automations"]')) { event.preventDefault(); go(); if (screen.narrow) hub.open = false; } };
  /** Whoever looks is someone in the hub too. Rowan is the admin, and the member after that is taken away. */
  $effect(() => { const now = who; untrack(() => {
    hub.running.people.one('rowan')!.role = now === 'member' ? 'member' : 'admin';
    hub.me = now === 'owner' ? 'morgan' : 'rowan';
    if (now === 'member') hub.into([asked.has('requests') ? 'requests' : 'automations']); else hub.open = false;
  }); });
  hub.opens = go;
  const one = $derived(at ? automations.one(at) : undefined), member = $derived(who === 'member' ? 'rowan' : undefined);
  $effect(() => { hub.along = member && one?.id; });
</script>

<svelte:window onclick={link} onpopstate={({ state }) => (at = (state ?? asked.get('open')) || undefined)} />

{#snippet content()}<Swap by="push" id={`${!!member} ${one?.id}`} what={{ one, member }}>{#snippet children({ one, member })}
  {#if one}<One {hub} {one} {automations} who={member} onback={() => go()} onopen={go} />
  {:else if member}<Page><Section title="New to you">{#each titles as title (title.id)}<Card art={title.tall} name={title.name} />{/each}</Section></Page>
  {:else}<Page><Section title="Automations" list><Overview {automations} onopen={go} /></Section><Standing {automations} {queue} /></Page>{/if}
{/snippet}</Swap>{/snippet}

{#snippet bar()}
  <Dock at="top" leave={hub.rest} shown={!hub.over}>{#snippet start()}
    <Stack across>
      {#if hub.corner}<Stack>{@render hub.corner()}{@render hub.below?.()}</Stack>
      {:else}<Segmented label="Who is looking" options={[{ value: 'owner', label: 'Owner' }, { value: 'admin', label: 'Admin' }, { value: 'member', label: 'Member' }]} bind:value={who} />
        <Button bare icon="server" label="The server can run them" pressed={automations.runs} onclick={() => (automations.runs = !automations.runs)} />{/if}
    </Stack>
  {/snippet}</Dock>
{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open && !hub.canvas} />{/snippet}
{#snippet side()}<HubSide {hub} />{/snippet}
{#snippet pill()}<HubPill {hub} />{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} />
