<script lang="ts">
  import { untrack } from 'svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import SettingsEditor from '#lib/settings/redesign/SettingsEditor.svelte';
  import AnalyticsDashboard from '#lib/analytics/Dashboard.svelte';
  import CollectionPolicy from '#lib/analytics/CollectionPolicy.svelte';
  import ReportView from '#lib/analytics/ReportView.svelte';
  import { analyticsPreview } from './demo/analytics.js';
  import SeasonalEffectsSettings from '#lib/settings/SeasonalEffectsSettings.svelte';
  import { defaultSeasonalPreferences } from '#lib/seasonal/preferences.js';
  import { useClient } from '#lib/ui/client-context.js';
  import SettingsGroup from '#lib/settings/SettingsGroup.svelte';
  import SettingsField from '#lib/settings/SettingsField.svelte';
  import SettingsChoice from '#lib/settings/SettingsChoice.svelte';
  import SettingsSwitch from '#lib/settings/SettingsSwitch.svelte';
  import { quickAccessHome, settingsTarget } from '#lib/settings/navigation.js';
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
  const collectionPolicy = { enabled: false, retentionDays: 90 };
  let target = $state(untrack(() => name === 'settings.analytics'
    ? (['administrator','requests'].includes(scenario) ? '/settings/library-insights' : '/settings/insights')
      + (scenario === 'requests' ? '?report=requests' : scenario === 'title' ? '?report=title&workId='+id : '')
    : settingsPreviewHref(scenario)));
  const data = $derived(settingsPreviewData(target));
  const { feedback } = useClient();
  let seasonal = $state(defaultSeasonalPreferences());
  let region = $state('GB');
  const regions = [{ id: 'GB', label: 'United Kingdom' }, { id: 'US', label: 'United States' }];
  const servers = [{id,name:'Home',authorityId:id}];
  const config = {experimentalMusic:true,experimentalGaming:true,experimentalBooks:true,experimentalComics:true,experimentalParties:true,experimentalPlanning:true,allowPlaybackSharing:false,enableRequests:true};
  function relaySettingsLink(event: MouseEvent) {
    const link = (event.target as Element).closest('a');
    if (!link) return;
    const requested = settingsTarget(link.href,new URL(window.location.href));
    if (!requested || requested.profiles) {
      if (target.startsWith(quickAccessHome)) event.preventDefault();
      return;
    }
    event.preventDefault();
    target = requested.href;
  }
</script>
<!-- svelte-ignore a11y_click_events_have_key_events,a11y_no_static_element_interactions (Delegates keyboard-generated clicks on links as well.) -->
<div class="settings-example" onclickcapture={relaySettingsLink}>
  {#if name === 'settings.analytics'}
    <div class="dashboard-example">
      {#if scenario === 'sparse' || scenario === 'unavailable' || scenario === 'loading'}
        <ReportView overview data={scenario === 'loading' ? undefined : analyticsPreview(null, scenario, false)} loading={scenario === 'loading'} link={() => '/settings/insights'}/>
      {:else}
        <AnalyticsDashboard admin={target.startsWith('/settings/library-insights')} url={new URL(target,'https://preview.invalid')}
          onback={href => target=href} onnavigate={href => target=href}/>
      {/if}
    </div>
  {:else if name === 'settings.sidebar'}
    <Button onclick={()=>{target=settingsPreviewHref(scenario);open=true;}}>{scenario === 'quick-access' ? 'Open Quick access' : 'Open settings'}</Button>
    <SettingsEditor {data} {target} {open} {collectionPolicy} onclose={()=>open=false} onsection={href=>target=href} />
  {:else if name === 'settings.controls'}
    {#if scenario==='field'}
      <SettingsField label="Profile name" hint="Shown on your Coast profile."><input value="Alex" /></SettingsField>
    {:else if scenario==='choice'}
      <SettingsChoice label="Region" icon="discover" options={regions} bind:value={region} hint="Used for age certificates and regional metadata." />
    {:else if scenario==='switch'}
      <SettingsSwitch label="Liquid glass" icon="layers" descriptionBelow bind:checked={useGlass}
        description="Use glass effects where supported." />
    {:else if scenario === 'seasonal-effects'}
      <SeasonalEffectsSettings value={seasonal} onchange={value => seasonal = value} onreset={() => feedback.notify('Preview buildup cleared.')} />
    {:else if scenario === 'collection-policy'}
      <CollectionPolicy policy={collectionPolicy} />
    {:else}
      <SettingsGroup label="Display" icon="layers">
        <SettingsSwitch label="Liquid glass" icon="layers" descriptionBelow bind:checked={useGlass}
          description="Use glass effects where supported." />
      </SettingsGroup>
    {/if}
  {:else if name === 'admin.invites'}
    <InlineInvites view={scenario==='defaults'?'defaults':'invites'} {servers}/>
  {:else if name === 'admin.member'}
    <InlineMember userId={scenario==='account'?id:undefined} selection={[id]} onclose={()=>{}} onchange={()=>{}}/>
  {:else if name === 'admin.permissions'}
    <Permissions account={{id,username:'Alex',role:'user',settings:{}}} {config}/>
  {:else if name === 'admin.demand'}<Demand query=""/>
  {:else if name === 'account.invites'}<MemberInvites/>
  {/if}
</div>
<style>
  .settings-example {width:min(100%,48rem);}
  .dashboard-example { height:min(72dvh,44rem); }
</style>
