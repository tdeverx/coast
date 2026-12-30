<!-- The accounts you have elsewhere, and what to do when one says something else than Coast. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Cell, Cells, Rows, Stack, type NoteContent } from 'coastal';
  import Again from '../../Again.svelte';
  import { goto } from '$app/navigation';
  import { api } from '#lib/ui/client.js';
  import { displayLabel } from '#lib/ui/labels.js';
  import { asker } from '../../ask.svelte';
  import type { Sets } from '../sets';
  import type { Yours } from '../yours.svelte';
  import Lines from '../Lines.svelte';
  import { Accounts } from './accounts.svelte';
  import Elsewhere from './Elsewhere.svelte';
  import { differs, entryOf, isOn, placeOf, winners, type Differs } from './service';
  let { settings, path, onopen }: {
    settings: Yours;
    /** What comes after `services`: nothing for the list, or which account. */
    path: string[];
    onopen: (id: string) => void;
  } = $props();
  const accounts = new Accounts(), entry = $derived(entryOf(accounts.all, path[0]));
  /** What came over when this account was new can still be looked at, and tried again. */
  let first = $state(false);
  onMount(() => {
    void accounts.read();
    void api<{ initialImports?: boolean }>(`settings/sidebar?target=${encodeURIComponent('/settings/connections')}`, undefined, 'GET').then(({ initialImports }) => { first = !!initialImports; }, () => {});
    return accounts.stop;
  });
  const chosen = (one: string) => (accounts.ready ? winners(accounts.providers, one) : [...winners([]), ...(['manual', 'coast'].includes(one) ? [] : [{ value: one, label: 'Looking' }])]);
  /** Your own settings, with the accounts that are really connected to choose from. */
  const own: Sets = { value: (one) => settings.value(one), set: (one, value) => settings.set(one, value), off: (one) => settings.off(one), changed: (one) => settings.changed(one), back: (one) => settings.back(one), of: (all) => settings.of(all),
    options: (one) => (one.id === 'winner' ? chosen(String(settings.value(one))) : settings.options(one)) };

  const theirs = (one: Differs) => { const on = displayLabel(one.source); asker.now = { title: `Do what ${on} says everywhere?`, message: `This changes ${one.title} in Coast and on every other service you connected.`, yes: `Use ${on}`, danger: true, run: () => void accounts.settle(one, 'accepted') }; };
  const notes = $derived<NoteContent[]>(accounts.differs.map((one) => ({ id: one.id, title: one.title, icon: 'refresh', line: differs(one), open: () => void goto(placeOf(one)), actions: [{ text: 'Keep what Coast says', icon: 'check', run: () => void accounts.settle(one, 'ignored') }, { text: displayLabel(one.source), run: () => theirs(one) }] })));
</script>

{#if path.length && entry}{#key entry.login.id}<Elsewhere {entry} {accounts} />{/key}
{:else if path.length}<Stack><Cells title="Your accounts"><Cell icon="link" label={accounts.ready ? 'This account is no longer there' : 'Looking'} busy={accounts.busy && !accounts.ready} />{#if accounts.failed}{@render again()}{/if}</Cells></Stack>
{:else}
  <Stack>
    <Cells title="Your accounts" state={accounts.failed ? 'wrong' : undefined} message={accounts.failed || (accounts.ready && !accounts.all.length ? 'The server is not connected to anything yet.' : undefined)}>
      {#each accounts.all as { id, service, login } (login.id)}<Cell icon={service.icon} label={login.name} line={service.for} long value={isOn(login) ? 'Connected' : undefined} opens onclick={() => onopen(id)} />
      {:else}{#if !accounts.failed}<Cell icon="link" label={accounts.ready ? 'None yet' : 'Looking'} busy={!accounts.ready} />{/if}{/each}
      {#if accounts.failed}{@render again()}{/if}
      {#if first}<Cell icon="download" label="What came over at first" href="/onboarding?step=imports&view=background" />{/if}
    </Cells>
    <Lines of="differs" settings={own} />
    <Rows label="What they do not agree on" {notes} />
  </Stack>
{/if}

{#snippet again()}<Again busy={accounts.busy} onretry={() => void accounts.read()} />{/snippet}
