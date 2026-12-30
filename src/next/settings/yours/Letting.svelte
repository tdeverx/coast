<!-- Lets another device in that shows a code. Whoever scanned it comes here with the code, and it can be typed too. It says which device it is first: nobody should let one in they don't have in front of them. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Stack } from 'coastal';
  import { spaced } from '#lib/auth/sign-in.js';
  import type { lookScan } from '#lib/server/auth/scan.server.js';
  import { api, message } from '#lib/ui/client.js';
  import { told } from '../../notes/told';
  import { pictured } from './safe';
  import { safe } from './safety.svelte';
  type Found = Awaited<ReturnType<typeof lookScan>>;
  let typed = $state(''), found = $state.raw<Found>(), busy = $state<'look' | 'yes' | 'no'>(), wrong = $state('');
  const close = () => { safe.lets = undefined; };
  const clean = () => { typed = wrong = ''; found = undefined; busy = undefined; };
  async function does(what: NonNullable<typeof busy>, run: () => Promise<unknown>) {
    if (busy) return;
    busy = what; wrong = '';
    try { await run(); } catch (cause) { if (!safe.unproved(cause, () => { safe.lets = { code: typed }; })) { wrong = message(cause); found = undefined; } } finally { busy = undefined; }
  }
  const look = () => does('look', async () => { found = await api<Found>('security/scan', { code: typed }); });
  $effect(() => { const code = safe.lets?.code; if (code) untrack(() => { clean(); typed = code; void look(); }); });
  const yes = () => {
    const { code, name } = found!;
    // Who they are is asked in a dialog of its own, so this one steps aside.
    if (busy) return;
    close();
    safe.sure('scan', name, async () => { await safe.send('scan/yes', { code }); told.say({ icon: 'check', tone: 'success', title: `${name} is signed in` }); });
  };
  const no = () => does('no', async () => { await api('security/scan/no', { code: found!.code }); close(); });
  const send = () => { if (found) yes(); else if (typed.trim()) void look(); };
</script>

<Dialog bind:open={() => !!safe.lets, (open) => { if (!open) close(); }} busy={!!busy} title={found ? 'Sign this device in?' : 'Let another device in'}
  message={found ? 'Only if it’s yours and in front of you, showing this code. It gets into your whole account.' : 'On the other device, press Use another device where you sign in. Then type the code it shows here.'} onsend={send} onclose={clean}>
  {#if found}<Cells material="fill" label="The device">
    <Cell icon={pictured[found.kind]} label={found.name} line={found.address ? `From ${found.address}` : undefined} />
    <Cell icon="key" label="Code" value={spaced(found.code)} />
  </Cells>
  {:else}<Stack><Cells material="fill" disabled={!!busy} state={wrong ? 'wrong' : undefined} message={wrong || undefined}><Cell icon="key" label="Code"><Field autocomplete="off" placeholder="8 letters and numbers" length={12} first bind:value={typed} /></Cell></Cells></Stack>{/if}
  {#snippet actions()}
    {#if found}<Button label="Not mine" busy={busy === 'no'} onclick={no} /><Button tinted submit label="Sign it in" />
    {:else}<Button label="Cancel" disabled={!!busy} onclick={close} /><Button tinted submit label="Next" disabled={!typed.trim()} busy={busy === 'look'} />{/if}
  {/snippet}
</Dialog>
