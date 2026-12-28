<!-- The one page Backstage has: the canvas of an automation. Everything else about it stands in the sidebar. Only for an admin, which whoever draws it sees to. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Empty, Page, Section, Swap, Waiting } from 'coastal';
  import { useHub } from '../hub/hub.svelte';
  import { runningOf } from '../settings/backstage/running.svelte';
  import Steps from './Steps.svelte';
  let { id, onback }: { id: string; /** Out of it. */ onback: () => void } = $props();
  const hub = useHub(), running = runningOf(hub), { kept } = running;
  $effect(() => untrack(() => running.look(kept)));
  $effect(() => kept.watch());
  const at = $derived.by(() => { if (kept.stage !== 'ready') return { id: kept.stage as string }; const one = kept.one(id); return { id: `one ${id}`, one }; });
</script>

{#snippet waiting()}<Waiting as="tiles" />{/snippet}
{#snippet closed()}<Empty sky="fog" title="Not open to you" line="The owner decides which parts of the server an admin sees." />{/snippet}
{#snippet failed()}<Empty sky="fog" title="Automations can’t be reached" line="Coast did not answer. Try again in a moment."><Button material="clear" icon="retry" label="Try again" onclick={() => void kept.load()} /></Empty>{/snippet}
{#snippet gone()}<Empty sky="clear" title="Not here any more" line="Someone may have deleted it."><Button material="clear" icon="sparkle" label="All automations" onclick={() => hub.see('automations')} /></Empty>{/snippet}

<Swap by="push" id={at.id} what={at}>{#snippet children(at)}
  {#if at.one}<Steps one={at.one} {kept} {onback} />{:else}<Page><Section title="Automation" list instead={{ loading: waiting, closed, failed }[at.id] ?? gone}>{''}</Section></Page>{/if}
{/snippet}</Swap>
