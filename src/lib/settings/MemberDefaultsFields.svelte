<script lang="ts">
  import SettingsChoice from './SettingsChoice.svelte';
  import SettingsSwitch from './SettingsSwitch.svelte';
  import SettingsGroup from './SettingsGroup.svelte';
  import SettingsField from './SettingsField.svelte';
  import { audiences } from '#lib/social/model.js';
  import type { MemberPreferences } from '#lib/auth/invites.js';
  let {preferences=$bindable(),allowAudience=true}:{preferences:MemberPreferences;allowAudience?:boolean}=$props();
  const audienceOptions = [{ id: '', label: 'Use Coast default' },
    ...audiences.map(id => ({ id, label: id[0].toUpperCase() + id.slice(1) }))] as const;
  const list=(value:string)=>value.split(',').map(item=>item.trim()).filter(Boolean);
</script>

<SettingsGroup label="Starting preferences" icon="sliders">
  <SettingsChoice label="Theme" icon="layers" value={preferences.theme??''}
    options={[{ id: '', label: 'Use Coast default' }, { id: 'system', label: 'System' }, { id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }]}
    onchange={value=>preferences.theme=value||undefined} />
  <SettingsSwitch descriptionBelow label="Prefer original titles" bind:checked={preferences.originalTitles} />
  <SettingsChoice label="Notifications" icon="bell" value={preferences.notificationLevel??''}
    options={[{ id: '', label: 'Use Coast default' }, { id: 'normal', label: 'Normal' }, { id: 'persistent', label: 'Persistent' }]}
    onchange={value=>preferences.notificationLevel=value||undefined} />
  {#if allowAudience}<SettingsChoice label="Profile audience" icon="shield" value={preferences.social?.audience??''}
    options={audienceOptions} onchange={audience=>preferences.social=audience?{audience}:undefined} />{/if}
  <SettingsField label="Preferred subtitle languages" hint="Language codes in preference order, separated by commas.">
    {#snippet children(help)}
      <input aria-describedby={help} value={preferences.subtitleLanguages?.join(', ')??''}
        onchange={event=>preferences.subtitleLanguages=list(event.currentTarget.value)} />
    {/snippet}
  </SettingsField>
  <SettingsSwitch descriptionBelow label="Always show subtitles" bind:checked={preferences.subtitlesAlways} />
  <SettingsSwitch descriptionBelow label="Prompt for subtitles when available" bind:checked={preferences.subtitlePrompt} />
</SettingsGroup>
