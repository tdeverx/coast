<!-- What else may use your account, each with a key of its own. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Picker, Stack } from 'coastal';
  import Again from '../../Again.svelte';
  import { apiScopeLabels, apiScopes } from '#lib/public-api.js';
  import { createOperation } from '#lib/ui/operation.svelte.js';
  import { told } from '../../notes/told';
  import Lines from '../Lines.svelte';
  import type { Yours } from '../yours.svelte';
  import { copied } from './copied';
  import { keys } from './keys.svelte';
  import { does } from './words';
  let { who, settings }: { who: string; settings: Yours } = $props();
  onMount(() => { void keys.read(who); });
  const allowed = $derived(settings.now('api') === true);
  let open = $state(false), name = $state(''), days = $state('30'), may = $state<string[]>([]), made = $state(''), sending = createOperation();
  /** Nothing of a key stays behind. */
  const forget = () => { name = made = ''; sending.error = ''; };
  const begin = () => { forget(); may = ['catalogue:read']; days = '30'; open = true; };
  const ends = ['7', '30', '90', '365'].map((value) => ({ value, label: `${value} days` })), good = $derived(!!name.trim() && !!may.length);
  const copy = async () => {
    try { await copied(Promise.resolve(made)); told.say({ icon: 'check', tone: 'success', title: 'Key copied' }); }
    catch (cause) { told.say({ icon: 'warning', tone: 'danger', title: 'The key was not copied', line: cause instanceof Error ? cause.message : undefined }); }
  };
  const send = () => { if (good && !made) void sending.run(async () => { made = await keys.make(name.trim(), $state.snapshot(may), Number(days)); }); };
</script>

<Stack>
  <Lines of="apps" {settings}>
    {#each keys.working as one (one.id)}
      {#snippet menu()}<Cell icon="trash" label="Take its key" danger onclick={() => void keys.take(one)} />{/snippet}
      <Cell icon="layers" label={one.name} line={does(one)} busy={keys.taking === one.id} {menu} />
    {/each}
    {#if keys.failed}<Again what="The apps" busy={keys.busy} onretry={() => void keys.read()} />{/if}
    <Cell icon="plus" label="Let an app in" opens disabled={!allowed} onclick={begin} />
  </Lines>
</Stack>

<Dialog bind:open busy={sending.busy} title="Let an app in" message={made ? undefined : 'It gets a key to your account, for only what you pick.'} onsend={send} onclose={forget}>
  <Cells material="fill" disabled={sending.busy} state={sending.error ? 'wrong' : undefined} message={sending.error || undefined}>
    {#if made}<Cell icon="key" label="Key"><Field readonly value={made} state="info" message="You only see it now." /></Cell><Cell icon="copy" label="Copy the key" onclick={() => void copy()} />
    {:else}
      <Cell icon="uppercase" label="Name"><Field required length={60} autocomplete="off" first bind:value={name} /></Cell>
      <Picker icon="shield" label="It may" options={apiScopes.map((value) => ({ value, label: apiScopeLabels[value] }))} all="Everything" empty="Nothing" bind:value={() => may, (value) => { may = value as string[]; }} />
      <Picker icon="clock" label="For" options={ends} bind:value={() => days, (value) => { days = value as string; }} />
    {/if}
  </Cells>
  {#snippet actions()}{#if made}<Button tinted label="Done" onclick={() => (open = false)} />{:else}<Button label="Cancel" disabled={sending.busy} onclick={() => (open = false)} /><Button tinted submit label="Add" disabled={!good} busy={sending.busy} />{/if}{/snippet}
</Dialog>
