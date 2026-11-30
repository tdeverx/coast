<script lang="ts">
  import { onMount } from 'svelte';
  import { featureDefinitions, featureGranted, featurePreferenceEnabled, type Feature, type FeatureChoices, type FeatureConfiguration, type FeaturePermissions } from '#lib/features.js';
  import { canViewAnalytics } from '#lib/analytics/access.js';
  import type { UserSettings } from '#lib/server/db/schema.js';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import MemberFeatureRows from './MemberFeatureRows.svelte';
  import SettingsGroup from '#lib/settings/SettingsGroup.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import Icon from '#lib/ui/components/Icon.svelte';
  import { message } from '#lib/ui/client.js';
  import { useClient } from '#lib/ui/client-context.js';
  const { api, change, feedback } = useClient('current-viewer');

  type Snapshot = { permissions: FeaturePermissions; preferences: FeatureChoices };
  let { account, config, standalone = false }: {
    account: {id: string; username: string; role: string; libraryOnly?: boolean; settings: UserSettings}; config: FeatureConfiguration; standalone?: boolean;
  } = $props();
  let expanded = $state(false);
  let pending = $state(false);
  let error = $state('');
  let snapshot = $state<Snapshot>();
  let permissions = $state<FeaturePermissions>({});
  let preferences = $state<FeatureChoices>({});
  const dirty = $derived(Object.keys(permissions).length > 0 || Object.keys(preferences).length > 0);
  const endpoint = $derived(`admin/users/${account.id}/features`);
  const id = $props.id();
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

  async function toggle() {
    if (pending) return;
    if (expanded) {
      if (dirty && !window.confirm('Discard unsaved feature permissions?')) return;
      permissions = {};
      preferences = {};
      expanded = false;
      return;
    }
    pending = true;
    error = '';
    try {
      snapshot = await api<Snapshot>(endpoint, undefined, 'GET');
      expanded = true;
    } catch (cause) { error = message(cause); }
    finally { pending = false; }
  }

  onMount(() => { if (standalone) void toggle(); });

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

<div class="permission-editor">
  {#if !standalone}<AuthSurface>
    <button type="button" class="menu-row" aria-expanded={expanded} aria-controls={expanded ? id : undefined} disabled={pending} onclick={toggle}>
      <Icon name="shield" size={16} />
      <span class="permission-name">Feature permissions for {account.username}</span>
      <span class="menu-chevron" class:expanded><Icon name="right" size={16} /></span>
    </button>
  </AuthSurface>{/if}
  {#if standalone && pending && !expanded}<p class="settings-field-help" role="status">Loading feature permissions…</p>{/if}
  {#if error}<p class="settings-field-help" role="alert">{error}</p>{/if}
  {#if standalone && !expanded && !pending && error}
    <Button size="segment" onclick={toggle}>Retry</Button>
  {/if}
  {#if expanded}
    <form id={id} class="permission-editor" onsubmit={save}>
      <p class="settings-field-help">Allow gives the member access. Enable turns the feature on for them. They can change it in Settings while they have access.</p>
      <fieldset disabled={pending} class="permission-editor">
        {#each [false, true] as experimental}
          {@const label = experimental ? 'Experimental features' : 'Features'}
          <SettingsGroup {label} icon={experimental ? 'sliders' : 'sparkle'} inline={standalone}>
            {@render permissionRows(experimental)}
          </SettingsGroup>
        {/each}
      </fieldset>
      <Button size="segment" type="submit" disabled={pending || !dirty}>Save feature permissions</Button>
    </form>
  {/if}
</div>

{#snippet permissionRows(experimental: boolean)}
  <MemberFeatureRows {experimental} include={available} allowed={key=>permissions[key]??granted(key)} enabled={key=>preferences[key]??selected(key)}
    onallow={setPermission} ontoggle={setPreference} />
{/snippet}

<style>
  .permission-editor { display: grid; gap: var(--auth-gap); min-inline-size: 0; }
  .permission-name { flex: 1; text-align: start; }
  .menu-chevron.expanded { transform: rotate(90deg); }
  fieldset { border: 0; padding: 0; }
</style>
