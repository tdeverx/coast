<!-- Confirm it's you: comes before anything that decides who gets in. Every way in someone has works here too. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Field, Stack, Swap } from '../../coastal';
  import Code from './Code.svelte';
  import type { Security } from './security.svelte';
  let { safe }: { safe: Security } = $props();
  let word = $state(''), sent = $state(false), busy = $state(false);
  const mails = $derived(safe.reaches);
  const no = () => { safe.asks = undefined; };
  const clean = () => { word = ''; sent = busy = false; };
  /** The browser asks for the finger or the face itself. */
  const touch = () => { busy = true; setTimeout(() => { busy = false; safe.proved(); }, 900); };
</script>

<Dialog bind:open={() => !!safe.asks, (open) => { if (!open) no(); }} {busy} title="Confirm it’s you" message="After this, Coast won’t ask again for ten minutes." onsend={() => { if (safe.password && word && !sent) safe.proved(); }} onclose={clean}>
  <Stack>
    {#if safe.password && !sent}<Cells material="fill" disabled={busy}><Cell icon="key" label="Password"><Field kind="password" autocomplete="current-password" first bind:value={word} /></Cell></Cells>{/if}
    <Cells material="fill" disabled={busy}>
      {#if safe.passkeys.length}<Cell icon="fingerprint" label="Use a passkey" {busy} onclick={touch} />{/if}
      {#if mails}<Swap id={sent ? 'code' : 'send'} what={{ sent }}>{#snippet children(now)}{#if now.sent}<Code message={`Sent to ${safe.email}`} onright={safe.proved} />{:else}<Cell icon="mail" label="Email me a code" onclick={() => (sent = true)} />{/if}{/snippet}</Swap>{/if}
    </Cells>
  </Stack>
  {#snippet actions()}<Button label="Cancel" disabled={busy} onclick={no} />{#if safe.password && !sent}<Button tinted submit label="Confirm" disabled={!word || busy} />{/if}{/snippet}
</Dialog>
