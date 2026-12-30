<!-- What Coast does by itself right now, since when and how far, with what failed on top, and then what comes next. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Cell, Cells, Rows, type IconName } from 'coastal';
  import type { Running } from './running.svelte';
  import { comes, rowsOf } from './runs';
  let { running, onopen }: { running: Running; onopen: (address: string) => void } = $props();
  const { works } = $derived(running), { view, stage } = $derived(works);
  $effect(() => untrack(() => works.watch(running.look)));
  const open = (id: string) => onopen(`automations/${id}`), rows = $derived(view ? rowsOf(view, open) : []);
</script>

{#if rows.length}<Rows named label="Running now" notes={rows} />
{:else}<Cells title="Running now">{#if stage === 'failed'}<Cell icon="retry" label="Try again" line="Coast did not answer" onclick={() => void works.load()} />{:else}<Cell icon="moon" label={!view ? 'Looking' : view.developer ? 'Nothing starts by itself in developer mode' : 'Nothing'} busy={!view} />{/if}</Cells>{/if}
{#if view?.next.length || view?.waiting}<Cells title="Next">
  {#each view.next as { id, name, icon, at } (id)}<Cell icon={icon as IconName} label={name} value={comes(at, view.now)} opens onclick={() => open(id)} />{/each}
  {#if view.waiting}<Cell icon="hourglass" label="Waiting for a time or an answer" value={`${view.waiting}`} opens onclick={() => onopen('automations')} />{/if}
</Cells>{/if}
