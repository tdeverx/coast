<!-- The six digits out of an email or an app, in a glass of their own, which says how they did. The last one sends them. -->
<script lang="ts">
  import { Cell, Cells, Field } from 'coastal';
  import { message as said } from '#lib/ui/client.js';
  let { message, send }: { message?: string; /** Throws when they are not right. */ send: (digits: string) => Promise<unknown> } = $props();
  // by hand: these codes have six digits everywhere
  const long = 6;
  let digits = $state(''), busy = $state(false), wrong = $state('');
  async function type(text: string) {
    wrong = '';
    const code = text.replace(/\D/g, '');
    if (busy || code.length < long) return;
    busy = true;
    try { await send(code); } catch (cause) { wrong = said(cause); digits = ''; } finally { busy = false; }
  }
</script>

<Cells material="fill" label="Code" state={wrong ? 'wrong' : undefined} message={wrong || message}><Cell icon="key" label="Code"><Field kind="tel" autocomplete="one-time-code" placeholder="6 digits" first readonly={busy} state={busy ? 'busy' : undefined} bind:value={digits} onchange={(text) => void type(text)} /></Cell></Cells>
