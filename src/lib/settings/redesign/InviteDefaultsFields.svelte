<script lang="ts">
  import SettingsChoice from '#lib/settings/SettingsChoice.svelte';
  import SettingsSwitch from '#lib/settings/SettingsSwitch.svelte';
  import JellyfinPreferenceFields from '#lib/settings/JellyfinPreferenceFields.svelte';
  import SettingsGroup from '#lib/settings/SettingsGroup.svelte';
  import SettingsField from '#lib/settings/SettingsField.svelte';
  import type { InviteDefaults, InviteServer, JellyfinSettings } from '#lib/auth/invites.js';
  import { jellyfinHasFamilyLimits, jellyfinPermissionFlags, jellyfinPlaybackFlags, syncPlayOptions, unratedItemLabel, unratedItems, type JellyfinConfiguration } from '#lib/auth/jellyfin-preset.js';
  import MemberDefaultsFields from '#lib/settings/MemberDefaultsFields.svelte';
  import MemberAccessWindows from '#lib/settings/MemberAccessWindows.svelte';
  import { useClient } from '#lib/ui/client-context.js';
  const { api, feedback:actionFeedback } = useClient('current-viewer');
  import { createResource } from '#lib/ui/resource.svelte.js';
  import { onDestroy } from 'svelte';
  import Button from '#lib/ui/components/Button.svelte';

  let {defaults=$bindable(), servers=[], serverId=$bindable(''), accessOnly=false}: {
    defaults:InviteDefaults; servers?:InviteServer[]; serverId?:string; accessOnly?:boolean;
  }=$props();
  const libraries=createResource<{ItemId:string;Name?:string}[]>([]);
  let sourceId=$state('');
  const sourcePreview=createResource<{jellyfin:JellyfinSettings;configuration?:JellyfinConfiguration;folders:string[]}|null>(null);
  const playbackFlags=Object.entries(jellyfinPlaybackFlags) as [keyof typeof jellyfinPlaybackFlags,string][];
  const permissionFlags=Object.entries(jellyfinPermissionFlags) as [keyof typeof jellyfinPermissionFlags,string][];
  const capabilities=[['requests','Requests'],['social','Social features'],['parties','Parties']] as const;
  const policyLists=[['BlockedMediaFolders','Blocked library IDs'],['EnabledDevices','Allowed device IDs'],
    ['EnabledChannels','Allowed Live TV channel IDs'],['BlockedChannels','Blocked Live TV channel IDs'],
    ['EnableContentDeletionFromFolders','Libraries where deletion is allowed (IDs)']] as const;
  const accountTypes = [
    { id: 'coast', label: 'Coast account', icon: 'user' },
    { id: 'managed', label: 'Create a managed Jellyfin account', icon: 'jellyfin' },
    { id: 'choice', label: 'Create or connect a Jellyfin account', icon: 'jellyfin' },
  ] as const;
  const inheritedSwitches = [{ id: '', label: 'Use default' }, { id: 'true', label: 'On' }, { id: 'false', label: 'Off' }];
  const list=(value:string)=>value.split(',').map(item=>item.trim()).filter(Boolean);
  const checkboxValue=(value:string)=>value===''?undefined:value==='true';
  const restricted=$derived(defaults.access.libraryOnly||jellyfinHasFamilyLimits(defaults.jellyfin));
  const missingLibraries = $derived(!defaults.folders.length && !defaults.jellyfin.EnableAllFolders);
  $effect(()=>{
    if(restricted&&defaults.sharingGrant)delete defaults.sharingGrant;
  });
  $effect(()=>{
    const connection=defaults.account!=='coast' && defaults.connectionId;
    libraries.replace([]);
    if(connection)void libraries.load(signal=>api('admin/invites/libraries?connectionId='+connection,undefined,'GET',{signal}));
    return libraries.cancel;
  });
  onDestroy(()=>{libraries.dispose();sourcePreview.dispose();});
  function clearServerSettings() {
    sourcePreview.cancel();
    sourceId='';
    defaults.folders=[];
    defaults.jellyfin={};
    delete defaults.jellyfinConfiguration;
    delete defaults.jellyfinTimeZone;
    delete defaults.serverId;
    delete defaults.connectionId;
  }
  function chooseServer(id:string) {
    if (serverId!==id) clearServerSettings();
    serverId=id;
    defaults.connectionId=servers.find(server=>server.id===id)?.authorityId??undefined;
    defaults.serverId=id||undefined;
  }
  function chooseAccount(account:InviteDefaults['account']) {
    defaults.account=account;
    if(account!=='managed')delete defaults.access.libraryOnly;
    if(account==='coast')clearServerSettings();
    else chooseServer(serverId || (servers.length===1 ? servers[0].id : ''));
  }
  function set<K extends keyof JellyfinSettings>(key:K,value:JellyfinSettings[K]) {
    if(value===undefined)delete defaults.jellyfin[key];
    else defaults.jellyfin[key]=value;
    if(jellyfinHasFamilyLimits(defaults.jellyfin)&&defaults.jellyfin.EnableAllFolders)delete defaults.jellyfin.EnableAllFolders;
  }
  async function preview() {
    const connection=defaults.connectionId;
    if(!connection||sourcePreview.busy)return;
    const draft=defaults;
    const result=await sourcePreview.load(signal=>api('admin/invites/preset-preview?'+new URLSearchParams({connectionId:connection,sourceId}),undefined,'GET',{signal}));
    if(result&&defaults===draft&&defaults.connectionId===connection){
      defaults.jellyfin=result.jellyfin;defaults.jellyfinConfiguration=result.configuration;defaults.folders=result.folders;
      actionFeedback.notify('Jellyfin settings copied to this draft.');
    }else if(sourcePreview.error)actionFeedback.failure(sourcePreview.error);
  }
</script>

{#if !accessOnly}
  <SettingsChoice label="Account type" icon="user" value={defaults.account} options={accountTypes} onchange={chooseAccount} />
  <SettingsField label="Membership length (days)"><input type="number" min="1" max="3650" placeholder="No expiry"
    value={defaults.membershipDays??''} oninput={event=>defaults.membershipDays=event.currentTarget.value?event.currentTarget.valueAsNumber:null} />
  </SettingsField>
{/if}
{@render coastPermissions()}
{#if !accessOnly}<MemberDefaultsFields bind:preferences={defaults.preferences} />{/if}
{#if defaults.account!=='coast'}
  {#if !accessOnly && (servers.length>1 || (servers.length && !servers.some(item=>item.id===serverId)))}
    <SettingsChoice label="Jellyfin server" icon="jellyfin" value={servers.some(item=>item.id===serverId)?serverId:''}
      options={[{ id: '', label: 'Choose a server' }, ...servers.map(({id,name})=>({id,label:name}))]} onchange={chooseServer} />
  {/if}
  {#if !accessOnly && !defaults.connectionId && (!servers.length || serverId)}
    <p class="settings-field-help" role="status">Set up a Jellyfin API key in Integrations or connect the administrator account selected under Jobs.</p>
  {/if}
  {#if defaults.connectionId}
    <SettingsGroup label="Library access" icon="library" description={missingLibraries?'Choose at least one library.':undefined} reveal={missingLibraries}>
      {#if defaults.account==='managed'}
        <SettingsSwitch descriptionBelow label="Library-only access in Coast" bind:checked={defaults.access.libraryOnly}
          onchange={checked=>{if(checked)set('EnableAllFolders',undefined);}} />
      {/if}
      <SettingsSwitch descriptionBelow label="All libraries" checked={defaults.jellyfin.EnableAllFolders===true&&!restricted} disabled={restricted}
        onchange={checked=>{set('EnableAllFolders',checked||undefined);if(checked)defaults.folders=[];}} />
      {#if libraries.busy}<p class="settings-field-help" role="status">Loading libraries…</p>
      {:else if libraries.error}<p class="settings-field-help" role="status">{libraries.error}</p>
      {:else if libraries.ready && !libraries.data.length}<p class="settings-field-help">This server has no libraries.</p>{/if}
      {#each libraries.data as library (library.ItemId)}
        <SettingsSwitch descriptionBelow label={library.Name??library.ItemId}
          checked={defaults.jellyfin.EnableAllFolders===true || defaults.folders.includes(library.ItemId)}
          disabled={defaults.jellyfin.EnableAllFolders&&!restricted} onchange={included=>{
            defaults.folders=included ? [...new Set([...defaults.folders,library.ItemId])] : defaults.folders.filter(id=>id!==library.ItemId);
          }} />
      {/each}
    </SettingsGroup>
    <SettingsGroup label="Jellyfin playback" icon="play">
      {#each playbackFlags as [key,label] (key)}
        {@render policyToggle(key,label)}
      {/each}
      <SettingsField label="Remote bitrate limit (Mbps)"><input type="number" min="0" max="1000" step="0.1" placeholder="Use default"
        value={defaults.jellyfin.RemoteClientBitrateLimit===undefined?'':defaults.jellyfin.RemoteClientBitrateLimit/1000000}
        oninput={event=>set('RemoteClientBitrateLimit',event.currentTarget.value?Math.round(event.currentTarget.valueAsNumber*1000000):undefined)} /></SettingsField>
    </SettingsGroup>
    <SettingsGroup label="Family restrictions" icon="shield">
      <SettingsField label="Maximum parental rating score"><input type="number" min="0" max="1000" value={defaults.jellyfin.MaxParentalRating??''}
        oninput={event=>set('MaxParentalRating',event.currentTarget.value?event.currentTarget.valueAsNumber:null)} /></SettingsField>
      <SettingsField label="Maximum parental subrating score"><input type="number" min="0" max="1000" value={defaults.jellyfin.MaxParentalSubRating??''}
        oninput={event=>set('MaxParentalSubRating',event.currentTarget.value?event.currentTarget.valueAsNumber:null)} /></SettingsField>
      <SettingsField label="Allowed tags (comma-separated)" stacked><input value={defaults.jellyfin.AllowedTags?.join(', ')??''}
        onchange={event=>set('AllowedTags',event.currentTarget.value.split(',').map(tag=>tag.trim()).filter(Boolean))} /></SettingsField>
      <SettingsField label="Blocked tags (comma-separated)" stacked><input value={defaults.jellyfin.BlockedTags?.join(', ')??''}
        onchange={event=>set('BlockedTags',event.currentTarget.value.split(',').map(tag=>tag.trim()).filter(Boolean))} /></SettingsField>
      {#each unratedItems as kind (kind)}
        <SettingsSwitch descriptionBelow label={unratedItemLabel(kind)} checked={defaults.jellyfin.BlockUnratedItems?.includes(kind)}
          onchange={checked=>{
            const values=new Set(defaults.jellyfin.BlockUnratedItems);
            if(checked)values.add(kind);else values.delete(kind);
            set('BlockUnratedItems',[...values]);
          }} />
      {/each}
      <MemberAccessWindows bind:windows={defaults.jellyfin.AccessSchedules} bind:timeZone={defaults.jellyfinTimeZone} />
    </SettingsGroup>
    <SettingsGroup label="Jellyfin permissions" icon="shield">
      {#each permissionFlags as [key,label] (key)}
        {@render policyToggle(key,label)}
      {/each}
      {@render policyToggle('EnableContentDeletion','Allow media deletion in all libraries')}
      <SettingsChoice label="SyncPlay access" icon="party" value={defaults.jellyfin.SyncPlayAccess??''}
        options={[{ id: '', label: 'Use default' }, { id: syncPlayOptions[0], label: 'Disabled' },
          { id: syncPlayOptions[1], label: 'Join groups' }, { id: syncPlayOptions[2], label: 'Create and join groups' }]}
        onchange={value=>set('SyncPlayAccess',value||undefined)} />
    </SettingsGroup>
    <SettingsGroup label="Devices &amp; channels" icon="server">
      {@render policyToggle('EnableAllDevices','Allow all devices')}
      {#if defaults.jellyfin.EnableAllDevices===false}<p>Coast is included alongside the devices you allow.</p>{/if}
      {@render policyToggle('EnableAllChannels','Allow all Live TV channels')}
      {#each policyLists as [key,label] (key)}
        <SettingsField label={label} stacked><input value={defaults.jellyfin[key]?.join(', ')??''}
          onchange={event=>set(key,list(event.currentTarget.value))} /></SettingsField>
      {/each}
    </SettingsGroup>
    <SettingsGroup label="Sign-in limits" icon="shield">
      <SettingsField label="Failed attempts before lockout"><input type="number" min="-1" placeholder="Use default" value={defaults.jellyfin.LoginAttemptsBeforeLockout??''}
        oninput={event=>set('LoginAttemptsBeforeLockout',event.currentTarget.value?event.currentTarget.valueAsNumber:undefined)} /></SettingsField>
      <SettingsField label="Maximum active sessions"><input type="number" min="0" placeholder="Use default" value={defaults.jellyfin.MaxActiveSessions??''}
        oninput={event=>set('MaxActiveSessions',event.currentTarget.value?event.currentTarget.valueAsNumber:undefined)} /></SettingsField>
      <SettingsField label="Jellyfin password reset provider ID" stacked><input maxlength="200" value={defaults.jellyfin.PasswordResetProviderId??''}
        onchange={event=>set('PasswordResetProviderId',event.currentTarget.value.trim()||undefined)} /></SettingsField>
    </SettingsGroup>
    <JellyfinPreferenceFields configuration={defaults.jellyfinConfiguration??{}}
      onchange={value=>defaults.jellyfinConfiguration=value} />
    {#if !accessOnly}
      <SettingsGroup label="Copy from a Jellyfin user" icon="copy" description="Replace this draft’s Jellyfin settings with the user’s libraries, policies and preferences.">
        <SettingsField label="Jellyfin user ID"><input bind:value={sourceId} maxlength="36" /></SettingsField>
        <div class="row"><Button emphasis="subtle" onclick={preview} disabled={!sourceId||sourcePreview.busy}>Copy settings</Button></div>
      </SettingsGroup>
    {/if}
  {/if}
{/if}
{#snippet coastPermissions()}
<SettingsGroup label="Coast permissions" icon="shield">
  <SettingsChoice label="Coast playback sharing" icon="share" disabled={restricted}
    value={defaults.access.sharing===false?'block':defaults.sharingGrant?'grant':''}
    options={[{ id: '', label: 'Use account permission' }, { id: 'grant', label: 'Grant sharing' }, { id: 'block', label: 'Block sharing' }]}
    onchange={choice=>{
      if(choice==='block')defaults.access.sharing=false;
      else delete defaults.access.sharing;
      if(choice==='grant')defaults.sharingGrant=true;
      else delete defaults.sharingGrant;
    }} />
  {#each capabilities as [key,label] (key)}
    <SettingsSwitch descriptionBelow label={`Block ${label.toLowerCase()}`} checked={defaults.access[key]===false || restricted && key!=='social'} disabled={restricted && key!=='social'}
      onchange={checked=>{if(checked)defaults.access[key]=false;else delete defaults.access[key];}} />
  {/each}
</SettingsGroup>
{/snippet}


{#snippet policyToggle(key: keyof typeof jellyfinPlaybackFlags | keyof typeof jellyfinPermissionFlags | 'EnableAllDevices' | 'EnableAllChannels' | 'EnableContentDeletion',label:string)}
  <SettingsChoice {label} value={String(defaults.jellyfin[key]??'')} options={inheritedSwitches}
    onchange={value=>set(key,checkboxValue(value))} />
{/snippet}
