<!-- The Automations tab of the server settings, and what it looks like for someone who asks for things. The buttons top left choose who looks and whether the server can run them, and are not part of it. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Bar, Button, Edge, Frame, Page, Section, Segmented, Stack, Swap } from '../../coastal';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import Mine from './Mine.svelte';
  import One from './One.svelte';
  import Overview from './Overview.svelte';
  import Standing from './Standing.svelte';

  const hub = new Hub(), { automations, queue } = hub.running, asked = new URLSearchParams(location.search);
  untrack(() => { hub.open = false; });
  $effect(() => () => hub.stop());
  let who = $state(asked.has('member') ? 'member' : asked.has('admin') ? 'admin' : 'owner'), at: string | undefined = $state(asked.get('open') ?? undefined);
  const go = (to?: string) => { at = to; scrollTo({ top: 0, behavior: 'instant' }); };
  $effect(() => { if (who !== 'member') automations.as = who as 'owner' | 'admin'; });
  const one = $derived(at ? automations.one(at) : undefined), member = $derived(who === 'member' ? 'rowan' : undefined);
</script>

{#snippet content()}<Swap by="push" id={`${!!member} ${one?.id}`} what={{ one, member }}>{#snippet children({ one, member })}
  {#if one}<One {hub} {one} {automations} who={member} onback={() => go()} onopen={go} />
  {:else if member}<Mine who={member} {queue} {automations} onopen={go} />
  {:else}<Page><Section title="Automations" list><Overview {automations} onopen={go} /></Section><Standing {automations} {queue} /></Page>{/if}
{/snippet}</Swap>{/snippet}

{#snippet bar()}
  <Bar leave={hub.rest} shown={!hub.over}>{#snippet start()}
    <Stack across>
      {#if one}<Button bare icon="left" label="Back" onclick={() => go()} />
      {:else}<Segmented label="Who is looking" options={[{ value: 'owner', label: 'Owner' }, { value: 'admin', label: 'Admin' }, { value: 'member', label: 'Member' }]} bind:value={who} />
        <Button bare icon="server" label="The server can run them" pressed={automations.runs} onclick={() => (automations.runs = !automations.runs)} />{/if}
    </Stack>
  {/snippet}</Bar>
{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}
{#snippet side()}<HubSide {hub} />{/snippet}
{#snippet pill()}<HubPill {hub} />{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} />
