<!-- The way into the new interface, in its own look: a button of its kit. It makes the same choice as New interface in Settings → Features. -->
<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity';
  import { Apart, Button } from 'coastal/apart';
  import { reportFailure, useClient } from '#lib/ui/client-context.js';
  const { api } = useClient();
  // Where it stands beside the navigation at the foot of the screen, there is only room for its icon.
  const narrow = new MediaQuery('max-width: 767px');
  let busy = $state(false), failed = $state('');
  reportFailure(() => failed);
  /** A fresh page, so nothing of this one is left running. The server sends it on to the new interface. */
  async function go() {
    busy = true;
    failed = '';
    try { await api('settings', { features: { newInterface: true } }); location.reload(); }
    catch { failed = 'The new Coast could not be opened. Please try again.'; busy = false; }
  }
</script>

<Apart><Button bare={narrow.current} {busy} icon="sparkle" label="New Coast" onclick={go} /></Apart>
