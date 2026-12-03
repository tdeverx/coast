<script lang="ts">
  import { featureDefinitions, featureGranted, featurePreferenceEnabled, type Feature, type FeatureChoices, type FeatureConfiguration, type FeaturePermissions } from '#lib/features.js';
  import { canViewAnalytics } from '#lib/analytics/access.js';
  import type { UserSettings } from '#lib/server/db/schema.js';
  import MemberFeatureRows from './MemberFeatureRows.svelte';
  import SettingsGroup from '#lib/settings/SettingsGroup.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import { message } from '#lib/ui/client.js';
  import { useClient } from '#lib/ui/client-context.js';
  const { change, feedback } = useClient('current-viewer');

  type Snapshot = { permissions: FeaturePermissions; preferences: FeatureChoices };
  let { account, config }: {
    account: {id: string; username: string; role: string; libraryOnly?: boolean; settings: UserSettings}; config: FeatureConfiguration;
  } = $props();
  let pending = $state(false);
  let error = $state('');
  let snapshot = $state<Snapshot>();
  let permissions = $state<FeaturePermissions>({});
  let preferences = $state<FeatureChoices>({});
  const dirty = $derived(Object.keys(permissions).length > 0 || Object.keys(preferences).length > 0);
  const endpoint = $derived(`admin/users/${account.id}/features`);
  const available = $derived(featureDefinitions.map(([key]) => key).filter(key =>
    key !== 'analyticsDashboard' || canViewAnalytics({role: account.role, access: {libraryOnly: account.libraryOnly}})));

  function granted(key: Feature) {
    return featureGranted(config, key, snapshot?.permissions ?? account.settings.featurePermissions ?? {},
      account.role === 'admin' || account.settings.allowPlaybackSharing === true);
  }

  function selected(key: Feature) {
    const choices = snapshot?.preferences ?? account.settings.features;
    return choices?.[key] ?? (granted(key) && featurePreferenceEnabled(key));
  }

  function setPermission(key: Feature, allowed: boolean) {
    if (allowed === granted(key)) delete permissions[key];
    else permissions[key] = allowed;
  }

  function setPreference(key: Feature, enabled: boolean) {
    if (enabled === selected(key)) delete preferences[key];
    else preferences[key] = enabled;
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (pending || !dirty) return;
    pending = true;
    error = '';
    try {
      snapshot = await change<Snapshot>(endpoint, { permissions: $state.snapshot(permissions), preferences: $state.snapshot(preferences) }, 'PATCH');
      permissions = {};
      preferences = {};
      feedback.notify('Feature permissions saved.');
    } catch (cause) { error = message(cause); }
    finally { pending = false; }
  }
</script>

<form class="permission-editor" onsubmit={save}>
  <p class="settings-field-help">Allow gives {account.username} access to a feature. Enable sets their current choice in Settings.</p>
  {#if error}<p class="settings-field-help" role="alert">{error}</p>{/if}
  <fieldset disabled={pending} class="permission-editor">
    {#each [false, true] as experimental}
      <SettingsGroup label={experimental ? 'Experimental features' : 'Features'} inline>
        <MemberFeatureRows {experimental} include={available} allowed={key=>permissions[key]??granted(key)} enabled={key=>preferences[key]??selected(key)}
          onallow={setPermission} ontoggle={setPreference} />
      </SettingsGroup>
    {/each}
  </fieldset>
  <Button size="segment" type="submit" disabled={pending || !dirty}>Save feature permissions</Button>
</form>

<style>
  .permission-editor { display: grid; gap: var(--auth-gap); min-inline-size: 0; }
  fieldset { border: 0; padding: 0; }
</style>
