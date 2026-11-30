<script lang="ts">
  import { invalidate } from '$app/navigation';
  import { useClient } from '#lib/ui/client-context.js';
  import { message } from '#lib/ui/client.js';
  import Button from '#lib/ui/components/Button.svelte';
  import SettingsSwitch from '#lib/settings/SettingsSwitch.svelte';
  import SettingsField from '#lib/settings/SettingsField.svelte';
  import SettingsGroup from '#lib/settings/SettingsGroup.svelte';

  type Policy = { enabled: boolean; retentionDays: number };
  let { policy }: { policy: Policy } = $props();
  const { api, preview } = useClient();
  let current = $derived(policy);
  let retention = $derived<number | undefined>(current.retentionDays);
  let busy = $state(false), error = $state('');
  async function save(changes: Partial<Policy>) {
    if (busy) return;
    busy = true; error = '';
    try {
      current = await api<Policy>('analytics/policy', changes, 'PATCH');
      if (!preview) {
        try { localStorage.setItem('coast-analytics-policy-update', String(Date.now())); } catch { /* Storage may be unavailable in private sessions. */ }
        await invalidate('coast:session');
      }
    } catch (cause) { error = message(cause); }
    finally { busy = false; }
  }
</script>
<SettingsGroup inline label="Local analytics">
  <SettingsSwitch label="Collect detailed activity" icon="history" descriptionBelow checked={current.enabled} disabled={busy}
    description="Record discovery, submitted searches and playback detail on this Coast installation. Administrators can inspect activity by profile."
    onchange={next => save({enabled: next})} />
  <form class="retention" onsubmit={event => { event.preventDefault(); if (retention) void save({retentionDays: retention}); }}>
    <SettingsField label="Detailed history (days)" hint="After this period, searches and individual journeys expire. Daily summaries and saved media history remain. Backups follow their own retention policy.">
      {#snippet children(help)}<input type="number" aria-describedby={help} bind:value={retention} required min="1" max="3650" step="1" disabled={busy}/>{/snippet}
    </SettingsField>
    {#if retention !== current.retentionDays}<Button type="submit" disabled={busy}>Save retention</Button>{/if}
  </form>
  {#if error}<p class="settings-field-help" role="alert">{error}</p>{/if}
</SettingsGroup>
<style>.retention { display:grid; gap:var(--auth-gap); justify-items:stretch; }</style>
