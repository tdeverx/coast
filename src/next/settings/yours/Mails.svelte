<!-- Which emails someone gets. Nothing stands here on a server that sends none. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Cell, Cells } from 'coastal';
  import type { EmailState } from '#lib/emails/model.js';
  import { api } from '#lib/ui/client.js';
  import Lines from '../Lines.svelte';
  import type { Sets } from '../sets';
  let { settings, onconfirm }: { settings: Sets; /** Leads to where they confirm their address. */ onconfirm: () => void } = $props();
  let now = $state.raw<EmailState['state']>('none');
  onMount(() => { void api<EmailState>('notifications/emails', undefined, 'GET').then(({ state }) => { now = state; }, () => { /* Then it stays away until the next time. */ }); });
</script>

{#if now === 'ready'}<Lines of="emails" {settings} />
{:else if now === 'confirm'}<Cells title="By email"><Cell icon="mail" label="Confirm your email address" line="Then you can choose what you get" opens onclick={onconfirm} /></Cells>{/if}
