<script lang="ts">
  import { untrack } from 'svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import SettingsEditor from '#lib/settings/redesign/SettingsEditor.svelte';
  import SettingsGroup from '#lib/settings/SettingsGroup.svelte';
  import SettingsField from '#lib/settings/SettingsField.svelte';
  import SettingsChoice from '#lib/settings/SettingsChoice.svelte';
  import SettingsSwitch from '#lib/settings/SettingsSwitch.svelte';
  import { settingsTarget } from '#lib/settings/navigation.js';
  import { settingsPreviewData, settingsPreviewHref } from './demo/settings';
  import InlineInvites from '#lib/settings/redesign/AdminInviteSettings.svelte';
  import InlineMember from '#lib/settings/redesign/AccountAccessControls.svelte';
  import MemberInvites from '#lib/auth/ui/MemberInvites.svelte';
  import Permissions from '#lib/settings/MemberFeaturePermissions.svelte';
  import Demand from '#lib/settings/AdminDemand.svelte';
  import { id } from './demo/fixtures';
  let {name,scenario}: {name:string;scenario:string} = $props();
  let open = $state(false);
  let useGlass = $state(true);
  let target = $state(untrack(() => settingsPreviewHref(scenario)));
  const data = $derived(settingsPreviewData(target));
  let region = $state('GB');
  const regions = [{ id: 'GB', label: 'United Kingdom' }, { id: 'US', label: 'United States' }];
  const sources = [{id,name:'Home'}];
  const config = {experimentalMusic:true,experimentalGaming:true,experimentalBooks:true,experimentalComics:true,experimentalParties:true,experimentalPlanning:true,allowPlaybackSharing:false,enableRequests:true};
  function relaySettingsLink(event: MouseEvent) {
    const link = (event.target as Element).closest('a');
    if (!link) return;
    const requested = settingsTarget(link.href,new URL(window.location.href));
    if (!requested || requested.profiles) return;
    event.preventDefault();
    target = requested.href;
  }
</script>
<!-- svelte-ignore a11y_click_events_have_key_events,a11y_no_static_element_interactions (Delegates keyboard-generated clicks on links as well.) -->
<div class="settings-example" onclickcapture={relaySettingsLink}>
  {#if name === 'settings.sidebar'}
    <Button onclick={()=>{target=settingsPreviewHref(scenario);open=true;}}>Open settings</Button>
    <SettingsEditor {data} {target} {open} onclose={()=>open=false} onsection={href=>target=href} />
  {:else if name === 'settings.controls'}
    {#if scenario==='field'}
      <SettingsField label="Profile name" hint="Shown on your Coast profile."><input value="Alex" /></SettingsField>
    {:else if scenario==='choice'}
      <SettingsChoice label="Region" icon="discover" options={regions} bind:value={region} hint="Used for age certificates and regional metadata." />
    {:else if scenario==='switch'}
      <SettingsSwitch label="Liquid glass" icon="layers" descriptionBelow bind:checked={useGlass}
        description="Use glass effects where supported." />
    {:else}
      <SettingsGroup label="Display" icon="layers">
        <SettingsSwitch label="Liquid glass" icon="layers" descriptionBelow bind:checked={useGlass}
          description="Use glass effects where supported." />
      </SettingsGroup>
    {/if}
  {:else if name === 'admin.invites'}
    <InlineInvites view={scenario==='defaults'?'defaults':'invites'} connections={sources}/>
  {:else if name === 'admin.member'}
    <InlineMember userId={scenario==='account'?id:undefined} selection={[id]} onclose={()=>{}} onchange={()=>{}}/>
  {:else if name === 'admin.permissions'}
    <Permissions account={{id,username:'Alex',role:'user',settings:{}}} {config}/>
  {:else if name === 'admin.demand'}<Demand query=""/>
  {:else if name === 'account.invites'}<MemberInvites/>
  {/if}
</div>
<style>.settings-example {width:min(100%,48rem);}</style>
