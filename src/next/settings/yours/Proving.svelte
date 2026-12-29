<!-- Confirm it's you: comes before anything that decides who gets in. Every way in someone has works here too. -->
<script lang="ts">
  import { page } from '$app/state';
  import { Button, Cell, Cells, Dialog, Field, Stack, Swap } from 'coastal';
  import { api, message } from '#lib/ui/client.js';
  import { shut } from '../../keys';
  import Code from './Code.svelte';
  import { proofs } from './safe';
  import { safe } from './safety.svelte';
  let word = $state(''), token = $state(''), busy = $state(''), wrong = $state('');
  const ways = $derived(safe.view ? proofs(safe.view) : { password: false, passkey: false, email: false }), none = $derived(!ways.password && !ways.passkey && !ways.email);
  const no = () => { safe.asks = undefined; };
  const clean = () => { word = token = busy = wrong = ''; };
  async function does(what: string, run: () => Promise<unknown>) {
    if (busy) return;
    busy = what; wrong = '';
    try { await run(); } catch (cause) { if (!shut(cause)) wrong = message(cause); } finally { busy = ''; }
  }
  const typed = () => does('word', async () => { await safe.send('prove/password', { password: word }); void safe.proved(); });
  const touch = () => does('touch', async () => { await safe.touch(); void safe.proved(); });
  const letter = () => does('letter', async () => { ({ token } = await api<{ token: string }>('security/prove/email', {})); });
</script>

<Dialog bind:open={() => !!safe.asks, (open) => { if (!open) no(); }} busy={!!busy} title="Confirm it’s you" message={none ? 'There is no way to do that here. An admin can give you a password.' : page.data.user?.adminLocked ? 'After this, Backstage is open until you switch profiles.' : 'After this, Coast won’t ask again for ten minutes.'} onsend={() => { if (ways.password && word && !token) void typed(); }} onclose={clean}>
  {#if !none}<Stack>
    <Swap id={token || undefined} what={token || undefined}>{#snippet children(token)}<Code message={`Sent to ${safe.view?.email}`} send={async (code) => { await safe.send('prove/email/code', { token, code }); void safe.proved(); }} />{/snippet}</Swap>
    {#if ways.password && !token}<Cells material="fill" disabled={!!busy} state={wrong ? 'wrong' : undefined} message={wrong || undefined}><Cell icon="key" label="Password"><Field kind="password" autocomplete="current-password" first bind:value={word} /></Cell></Cells>{/if}
    {#if ways.passkey || ways.email}<Cells material="fill" disabled={!!busy} state={wrong && (!ways.password || token) ? 'wrong' : undefined} message={(!ways.password || token) && wrong ? wrong : undefined}>
      {#if ways.passkey}<Cell icon="fingerprint" label="Use a passkey" busy={busy === 'touch'} onclick={touch} />{/if}
      {#if ways.email}<Cell icon={token ? 'retry' : 'mail'} label={token ? 'Send it again' : 'Email me a code'} busy={busy === 'letter'} onclick={letter} />{/if}
    </Cells>{/if}
  </Stack>{/if}
  {#snippet actions()}<Button label={none ? 'Close' : 'Cancel'} disabled={!!busy} onclick={no} />{#if ways.password && !token}<Button tinted submit label="Confirm" disabled={!word} busy={busy === 'word'} />{/if}{/snippet}
</Dialog>
