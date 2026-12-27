<!-- What else may use your account, each with a key of its own. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Field, Picker, Stack } from '../../../coastal';
  import { apiScopeLabels, apiScopes } from '../../../src/lib/public-api';
  import type { Settings } from '../list.svelte';
  import Lines from '../Lines.svelte';
  import { another, type Mine } from '../mine.svelte';
  let { mine, settings }: { mine: Mine; settings: Settings } = $props();
  let open = $state(false), name = $state(''), until = $state('30 days'), may = $state<string[]>([]), key = $state('');
  const start = () => { name = key = ''; may = ['library:read', 'progress:read']; until = '30 days'; open = true; };
  const ends = ['7 days', '30 days', '90 days', '365 days'].map((value) => ({ value, label: value }));
  const good = $derived(!!name.trim() && !!may.length);
  const send = () => { if (!good || key) return; mine.tokens.push({ id: another('token'), name, may, until: `for ${until}` }); key = 'coast_7Hq2mVx9'; };
</script>

<Stack>
  <Lines of="apps" {settings}>
    {#each mine.tokens as one (one.id)}
      {#snippet menu()}<Cell icon="trash" label="Take its key" danger onclick={() => { mine.tokens = mine.tokens.filter(({ id }) => id !== one.id); }} />{/snippet}
      <Cell icon="layers" label={one.name} line={`${one.may.length} of ${apiScopes.length} things, ${one.until}`} disabled={!settings.now.api} {menu} />
    {/each}
    <Cell icon="plus" label="Let an app in" opens disabled={!settings.now.api} onclick={start} />
  </Lines>
</Stack>

<Dialog bind:open title="Let an app in" onsend={send}>
  <Cells material="fill">
    {#if key}<Cell icon="key" label="Key"><Field readonly value={key} state="info" message="You only see it now." /></Cell>
    {:else}
      <Cell icon="user" label="Name"><Field required bind:value={name} /></Cell>
      <Picker icon="shield" label="It may" options={apiScopes.map((value) => ({ value, label: apiScopeLabels[value] }))} all="Everything" empty="Nothing" bind:value={may} />
      <Picker icon="clock" label="For" options={ends} bind:value={until} />
    {/if}
  </Cells>
  {#snippet actions()}{#if key}<Button tinted label="Done" onclick={() => (open = false)} />{:else}<Button label="Cancel" onclick={() => (open = false)} /><Button tinted submit label="Add" disabled={!good} />{/if}{/snippet}
</Dialog>
