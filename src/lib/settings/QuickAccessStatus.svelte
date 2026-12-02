<script lang="ts">
  import ServiceDisclosure from '#lib/auth/ui/ServiceDisclosure.svelte';
  import { activityStatus, preferenceLabels, statusLabels, statusPreferences, type StatusPreference } from '#lib/social/status.js';
  import { chooseStatus, sharePresence, userStatus } from '#lib/social/status.svelte.js';
  import { useClient } from '#lib/ui/client-context.js';
  import Icon from '#lib/ui/components/Icon.svelte';
  import SettingsSwitch from './SettingsSwitch.svelte';

  const { preview } = useClient();
  const disclosureId = $props.id();
  let expanded = $state(false);
  let sample = $state<typeof userStatus>({
    preference: 'automatic', status: 'online', sharePresence: true, busy: false, error: '',
  });
  const status = $derived(preview ? sample : userStatus);
  const label = $derived(status.preference === 'automatic' ? statusLabels[status.status] : preferenceLabels[status.preference]);
  let sharing = $derived(status.sharePresence);

  function select(preference: StatusPreference) {
    if (preview) {
      const now = Date.now();
      sample.preference = preference;
      sample.status = activityStatus(preference, now, now, now);
    } else {
      void chooseStatus(preference);
    }
  }

  async function toggleSharing(enabled: boolean) {
    if (preview) sample.sharePresence = enabled;
    else await sharePresence(enabled);
    sharing = status.sharePresence;
  }
</script>

<div>
  <button type="button" class="menu-row" aria-expanded={expanded} aria-controls={disclosureId} onclick={() => expanded = !expanded}>
    <Icon name="broadcast" size={16} />
    <span class="status-label">Activity status</span>
    <span class="menu-row-note">{label}</span>
    <span class="menu-chevron" class:expanded aria-hidden="true"><Icon name="right" size={16} /></span>
  </button>
  <ServiceDisclosure id={disclosureId} {expanded} liveBackdrop>
    {#each statusPreferences as preference (preference)}
      <button type="button" class="menu-row" aria-pressed={status.preference === preference} disabled={status.busy}
        onclick={() => select(preference)}>
        <span class="status-choice" aria-hidden="true">
          <span class="status-dot" data-status={preference === 'automatic' ? 'online' : preference === 'invisible' ? 'offline' : preference}></span>
        </span>
        <span>{preference === 'automatic' ? 'Automatic' : preferenceLabels[preference]}</span>
        {#if status.preference === preference}
          <span class="menu-chevron" aria-hidden="true"><Icon name="check" size={16} /></span>
        {/if}
      </button>
    {/each}
    <SettingsSwitch label="Share activity" icon="share" bind:checked={sharing} disabled={status.busy} onchange={toggleSharing} />
  </ServiceDisclosure>
</div>

<style>
  .status-choice { display: grid; place-items: center; inline-size: var(--menu-icon-size); flex: none; }
  .status-label { flex: 1; min-inline-size: 0; }
  .menu-row-note + .menu-chevron { margin-inline-start: 0; transition: transform var(--motion) var(--ease); }
  .menu-chevron.expanded { transform: rotate(90deg); }
  @media (prefers-reduced-motion: reduce) { .menu-chevron { transition: none; } }
</style>
