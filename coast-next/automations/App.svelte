<!-- The Automations tab of the server settings, and what it looks like for someone who asks for things. The buttons top left choose who looks and whether the server can run them, and are not part of it. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Bar, Button, Edge, Frame, Segmented, Stack, Swap } from '../../coastal';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { Automations } from './automations.svelte';
  import Mine from './Mine.svelte';
  import One from './One.svelte';
  import Overview from './Overview.svelte';
  import { Queue } from './queue.svelte';

  const hub = new Hub(), automations = new Automations(), queue = new Queue(), asked = new URLSearchParams(location.search);
  untrack(() => { hub.open = false; });
  $effect(() => () => hub.stop());
  let who = $state(asked.has('member') ? 'member' : 'admin'), at: string | undefined = $state(asked.get('open') ?? undefined);
  const go = (to?: string) => { at = to; scrollTo({ top: 0, behavior: 'instant' }); };
  const one = $derived(at ? automations.one(at) : undefined);
</script>

{#snippet admin()}<Swap by="push" id={one?.id ?? 'all'} what={{ one }}>{#snippet children({ one })}{#if one}<One {one} {automations} onback={() => go()} onopen={go} />{:else}<Overview {automations} {queue} onopen={go} />{/if}{/snippet}</Swap>{/snippet}
{#snippet content()}<Swap what={who}>{#snippet children(who)}{#if who === 'admin'}{@render admin()}{:else}<Mine who="rowan" {queue} {automations} />{/if}{/snippet}</Swap>{/snippet}

{#snippet bar()}
  <Bar leave={hub.rest} shown={!hub.over}>{#snippet start()}
    <Stack across>
      {#if one && who === 'admin'}<Button bare icon="left" label="All automations" onclick={() => go()} />
      {:else}<Segmented label="Who is looking" options={[{ value: 'admin', label: 'Admin' }, { value: 'member', label: 'Member' }]} bind:value={who} />
        <Button bare icon="server" label="The server can run them" pressed={automations.runs} onclick={() => (automations.runs = !automations.runs)} />{/if}
    </Stack>
  {/snippet}</Bar>
{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}
{#snippet side()}<HubSide {hub} />{/snippet}
{#snippet pill()}<HubPill {hub} />{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} />
