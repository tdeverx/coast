<!-- What people ask for: what needs a yes, and what they looked for and is not there. Who may ask for how much is with People, how it is handled with Automations. -->
<script lang="ts">
  import { Cell, Cells, Rows, Stack } from '../../../coastal';
  import type { Running } from '../running.svelte';
  import { requests } from './waits';
  let { running, disabled = false, sees, onopen }: { running: Running; disabled?: boolean; sees: (area: string) => boolean; onopen: (path: string[]) => void } = $props();
  const notes = $derived(requests(running, !disabled));
</script>

<Stack gap="nest">
  {#if notes.length}<Rows label="Requests that need a yes" {notes} />{:else}<Cells title="Requests"><Cell icon="check" label="Nothing waits" /></Cells>{/if}
</Stack>
<Cells title="Looked for and not here" message="Only from people who share it.">
  {#each running.missed as { id, title, who } (id)}
    {#snippet menu()}<Cell icon="plus" label="Request it" onclick={() => { running.missed = running.missed.filter((one) => one.id !== id); }} /><Cell icon="close" label="Leave it" onclick={() => { running.missed = running.missed.filter((one) => one.id !== id); }} />{/snippet}
    <Cell art={title.wide} label={title.name} value={who === 1 ? '1 person' : `${who} people`} {disabled} {menu} />
  {/each}
  {#if !running.missed.length}<Cell icon="check" label="Nothing" />{/if}
</Cells>
<Cells title="How it works">
  {#if sees('people')}<Cell icon="friends" label="Who may ask for how much" opens onclick={() => onopen(['people'])} />{/if}
  {#if sees('automations')}<Cell icon="sparkle" label="How they are handled" opens onclick={() => onopen(['automations'])} />{/if}
  {#if sees('services')}<Cell icon="ticket" label="Seerr" value={running.services.seerr ? 'Connected' : 'Not connected'} opens onclick={() => onopen(['services', 'seerr'])} />{/if}
</Cells>
