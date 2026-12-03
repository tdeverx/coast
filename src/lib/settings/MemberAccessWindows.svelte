<script lang="ts">
  import SettingsChoice from './SettingsChoice.svelte';
  import SettingsField from './SettingsField.svelte';
  import SettingsGroup from './SettingsGroup.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import { scheduleDays, type JellyfinSettings } from '#lib/auth/jellyfin-preset.js';
  let {windows=$bindable(),timeZone=$bindable()}:{
    windows?:JellyfinSettings['AccessSchedules'];timeZone?:string;
  }=$props();
  const dayOptions = scheduleDays.map(id => ({id,label:id}));
  const schedule = $derived(windows ?? []);
</script>

<SettingsGroup inline label="Access hours">
  {#if schedule.length}
    <SettingsField label="Time zone">
      <input placeholder="Europe/London" maxlength="80" value={timeZone ?? ''}
        oninput={event => timeZone = event.currentTarget.value || undefined} />
    </SettingsField>
  {/if}
  {#each schedule as window, index}
    <SettingsGroup inline label={`Window ${index + 1}`}>
      <SettingsChoice label="Day" icon="calendar" bind:value={window.DayOfWeek} options={dayOptions} />
      <SettingsField label="Start hour"><input type="number" min="0" max="24" step="0.25" bind:value={window.StartHour} /></SettingsField>
      <SettingsField label="End hour"><input type="number" min="0" max="24" step="0.25" bind:value={window.EndHour} /></SettingsField>
      <div class="row">
        <Button emphasis="subtle" onclick={() => windows = schedule.filter((_, i) => i !== index)}>Remove window</Button>
      </div>
    </SettingsGroup>
  {/each}
  <div class="row">
    <Button emphasis="subtle" disabled={schedule.length >= 35}
      onclick={() => windows = [...schedule, { DayOfWeek: 'Everyday', StartHour: 8, EndHour: 20 }]}>Add access window</Button>
  </div>
</SettingsGroup>
