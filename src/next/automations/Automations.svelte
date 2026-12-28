<!-- The Automations tab of Backstage: everything Coast does by itself, one of them as a page, and what waits because of it. Only for an admin, which whoever draws it sees to. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { Button, Empty, Page, Section, Swap, Waiting } from 'coastal';
  import { Kept } from './kept.svelte';
  import One from './One.svelte';
  import Overview from './Overview.svelte';
  import Standing from './Standing.svelte';
  let { path, onpath, end }: {
    /** What follows `automations` in Backstage: nothing, or the one that is open. */
    path: string[]; onpath: (to: string[]) => void;
    /** Stands beside the title of the first page, like the tabs of Backstage. */
    end?: Snippet;
  } = $props();
  const kept = new Kept();
  $effect(() => untrack(() => void kept.load()));
  // What waits and when things run changes by itself.
  $effect(() => { const timer = setInterval(() => { if (!document.hidden && kept.stage === 'ready') void kept.load(true); }, 30_000); return () => clearInterval(timer); });

  const at = $derived.by(() => {
    if (kept.stage !== 'ready') return { id: kept.stage };
    if (!path[0]) return { id: 'all' };
    const one = kept.one(path[0]);
    return { id: `one ${path[0]}`, one, gone: !one };
  });
  const open = (id?: string) => { if (id) onpath([id]); };
</script>

{#snippet waiting()}<Waiting as="tiles" />{/snippet}
{#snippet closed()}<Empty sky="fog" title="Not open to you" line="The owner decides which parts of the server an admin sees." />{/snippet}
{#snippet failed()}<Empty sky="fog" title="Automations can’t be reached" line="Coast did not answer. Try again in a moment."><Button material="clear" icon="refresh" label="Try again" onclick={() => void kept.load()} /></Empty>{/snippet}
{#snippet gone()}<Empty sky="clear" title="Not here any more" line="Someone may have deleted it."><Button material="clear" icon="sparkle" label="All automations" onclick={() => onpath([])} /></Empty>{/snippet}

<Swap by="push" id={at.id} what={at}>{#snippet children(at)}
  {#if at.one}<One one={at.one} {kept} onopen={open} onback={() => onpath([])} />{:else}<Page>
    {#if at.id === 'loading' || at.id === 'closed' || at.id === 'failed'}<Section title="Automations" list {end} alone={!!end} instead={at.id === 'loading' ? waiting : at.id === 'closed' ? closed : failed}>{''}</Section>
    {:else if at.gone}<Section title="Automations" list instead={gone}>{''}</Section>
    {:else}
      <Section title="Automations" list {end} alone={!!end}><Overview {kept} onopen={open} /></Section>
      <Standing {kept} />
    {/if}
  </Page>{/if}
{/snippet}</Swap>
