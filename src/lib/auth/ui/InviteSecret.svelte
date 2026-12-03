<script lang="ts">
  import {invitePath} from '#lib/auth/invites.js';
  import {actionFeedback} from '#lib/ui/action-feedback.svelte.js';
  import SettingsField from '#lib/settings/SettingsField.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  let {codes}:{codes:string[]}=$props();
  async function copy(value:string,label:string){
    try {await navigator.clipboard.writeText(value);actionFeedback.notify(label+' copied.');}
    catch {actionFeedback.failure('Could not access the clipboard. Select the code or link to copy it.');}
  }
</script>

{#snippet issuedValue(label: string, value: string)}
  <div class="issued-value">
    <SettingsField {label}><input readonly {value} onfocus={event=>event.currentTarget.select()} /></SettingsField>
    <Button size="icon" emphasis="subtle" icon="copy" label={`Copy ${label.toLowerCase()}`} title={`Copy ${label.toLowerCase()}`}
      onclick={()=>copy(value,label)} />
  </div>
{/snippet}

{#if codes.length}
  <div class="stack">
    <p class="settings-field-help">Copy these now. Coast only shows them once.</p>
    {#each codes as code (code)}
      {@const link=typeof location==='undefined'?invitePath(code):location.origin+invitePath(code)}
      {@render issuedValue('Invite code', code)}
      {@render issuedValue('Invite link', link)}
    {/each}
  </div>
{/if}

<style>
  .issued-value {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--auth-action-gap);
  }
</style>
