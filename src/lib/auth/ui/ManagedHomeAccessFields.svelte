<script lang="ts">
  import { homeProfileFeatures,type Feature } from '#lib/features.js';
  import type { HomeAccessScope, ManagedProfileAccess } from '#lib/auth/home-profile.js';
  import SettingsGroup from '#lib/settings/SettingsGroup.svelte';
  import SettingsField from '#lib/settings/SettingsField.svelte';
  import SettingsSwitch from '#lib/settings/SettingsSwitch.svelte';
  import SettingsChoice from '#lib/settings/SettingsChoice.svelte';
  import MemberDefaultsFields from '#lib/settings/MemberDefaultsFields.svelte';
  import MemberAccessWindows from '#lib/settings/MemberAccessWindows.svelte';
  import MemberFeatureRows from '#lib/settings/MemberFeatureRows.svelte';
  import JellyfinPreferenceFields from '#lib/settings/JellyfinPreferenceFields.svelte';
  import GlassSeparator from '#lib/auth/ui/GlassSeparator.svelte';
  import { homeJellyfinInheritedFlags,homeJellyfinOptionalFlags,syncPlayOptions,unratedItems } from '#lib/auth/jellyfin-preset.js';

  let {access=$bindable(),scope,admin=false}:{access:ManagedProfileAccess;scope?:HomeAccessScope;admin?:boolean}=$props();
  const playbackKeys = Object.keys(homeJellyfinInheritedFlags) as (keyof typeof homeJellyfinInheritedFlags)[];
  const permissionKeys = Object.keys(homeJellyfinOptionalFlags) as (keyof typeof homeJellyfinOptionalFlags)[];
  const identifierLists = [
    ['EnabledDevices','Allowed device IDs'],['EnabledChannels','Allowed Live TV channel IDs'],['BlockedChannels','Blocked Live TV channel IDs'],
  ] as const;
  const videoChoices=[{id:'inherit',label:'Inherit owner'}, {id:'off',label:'Off'}];
  const parseTags=(value:string)=>value.split(',').map(tag=>tag.trim()).filter(Boolean);
  function allows(key:Feature) { return access.permissions[key] ?? (key==='screen' || key==='playback'); }
  function eligibility(key:Feature) {
    if (scope && !scope.features[key]) return 'Unavailable to the owner';
  }
  function localDate(value:string|null|undefined) {
    if (!value) return '';
    const date=new Date(value);
    return new Date(date.getTime()-date.getTimezoneOffset()*60_000).toISOString().slice(0,16);
  }
</script>

<SettingsGroup label="Membership" icon="user">
  <SettingsField label="Membership expiry" hint={scope?.expiresAt ? 'Expiry is limited by the owner’s membership.' : 'Leave blank to follow the owner’s membership.'}>
    <input type="datetime-local" value={localDate(access.expiresAt)} max={localDate(scope?.expiresAt) || undefined}
      onchange={event=>access.expiresAt=event.currentTarget.value ? new Date(event.currentTarget.value).toISOString() : null} />
  </SettingsField>
  <SettingsSwitch label="Suspend profile" icon="shield" checked={access.suspended} disabled={access.adminSuspended && !admin}
    descriptionBelow description={access.adminSuspended&&!admin ? 'A Coast administrator suspended this profile.' : 'Close active Coast sessions and prevent sign-in.'}
    onchange={checked=>access.suspended=checked} />
</SettingsGroup>

<SettingsGroup label="Jellyfin playback" icon="play">
  {#each playbackKeys as key (key)}
    <SettingsChoice label={homeJellyfinInheritedFlags[key]}
      disabled={key==='EnableVideoPlaybackTranscoding' && scope?.allowTranscoding===false}
      value={access.jellyfin[key]===false?'off':'inherit'} options={videoChoices}
      onchange={value=>access.jellyfin[key]=value==='off'?false:undefined} />
  {/each}
  <SettingsSwitch label="Force transcoding for remote sources" descriptionBelow checked={access.jellyfin.ForceRemoteSourceTranscoding}
    onchange={checked=>access.jellyfin.ForceRemoteSourceTranscoding=checked} />
  <SettingsField label="Remote bitrate limit (Mbps)" hint={scope?.sharedBitrateMbps ? `This profile uses part of the owner’s ${scope.sharedBitrateMbps} Mbps shared budget. Leave blank to use its full share.` : 'Leave blank to use the owner’s shared budget.'}>
    <input type="number" min="0.1" max={scope?.maxBitrateMbps ?? 1000} step="0.1" placeholder="Inherit owner"
      value={access.jellyfin.RemoteClientBitrateLimit ? access.jellyfin.RemoteClientBitrateLimit/1_000_000 : ''}
      oninput={event=>access.jellyfin.RemoteClientBitrateLimit=event.currentTarget.value ? Math.round(event.currentTarget.valueAsNumber*1_000_000) : undefined} />
  </SettingsField>
</SettingsGroup>

<SettingsGroup label="Jellyfin family restrictions" icon="shield">
  <SettingsField label="Allowed tags" hint="Separate tags with commas." stacked>
    <input value={access.jellyfin.AllowedTags?.join(', ')??''} onchange={event=>access.jellyfin.AllowedTags=parseTags(event.currentTarget.value)} />
  </SettingsField>
  <SettingsField label="Blocked tags" hint="Separate tags with commas." stacked>
    <input value={access.jellyfin.BlockedTags?.join(', ')??''} onchange={event=>access.jellyfin.BlockedTags=parseTags(event.currentTarget.value)} />
  </SettingsField>
  <SettingsField label="Jellyfin parental rating score" hint="Leave blank to inherit the owner’s score.">
    <input type="number" min="0" max="1000" placeholder="Inherit owner" value={access.jellyfin.MaxParentalRating??''}
      onchange={event=>access.jellyfin.MaxParentalRating=event.currentTarget.value?event.currentTarget.valueAsNumber:null} />
  </SettingsField>
  <SettingsField label="Jellyfin parental subrating score">
    <input type="number" min="0" max="1000" placeholder="Inherit owner" value={access.jellyfin.MaxParentalSubRating??''}
      onchange={event=>access.jellyfin.MaxParentalSubRating=event.currentTarget.value?event.currentTarget.valueAsNumber:null} />
  </SettingsField>
  {#each unratedItems as kind (kind)}
    <SettingsSwitch descriptionBelow label={'Block unrated '+(kind==='Movie'?'films':kind==='Series'?'shows':kind.replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase())} checked={access.jellyfin.BlockUnratedItems?.includes(kind)??false}
      onchange={checked=>access.jellyfin.BlockUnratedItems=checked
        ? [...new Set([...access.jellyfin.BlockUnratedItems??[],kind])]
        : access.jellyfin.BlockUnratedItems?.filter(item=>item!==kind)} />
  {/each}
  <MemberAccessWindows bind:windows={access.jellyfin.AccessSchedules} bind:timeZone={access.jellyfinTimeZone} />
</SettingsGroup>

<SettingsGroup label="Jellyfin permissions" icon="jellyfin"
  description="Jellyfin applies the owner’s limits. Coast manages sign-in, administrator access, deletion and public sharing for this account.">
  {#each permissionKeys as key (key)}
    <SettingsSwitch label={homeJellyfinOptionalFlags[key]} descriptionBelow checked={access.jellyfin[key]}
      onchange={checked=>access.jellyfin[key]=checked} />
  {/each}
  <SettingsChoice label="Jellyfin sign-in visibility" icon="user" value={access.jellyfin.IsHidden===false?'visible':'hidden'}
    options={[{id:'hidden',label:'Hidden'},{id:'visible',label:'Visible if owner permits'}]}
    onchange={value=>access.jellyfin.IsHidden=value==='hidden'} />
  <SettingsChoice label="SyncPlay access" icon="party" value={access.jellyfin.SyncPlayAccess??'None'}
    options={[{id:syncPlayOptions[0],label:'Off'},{id:syncPlayOptions[1],label:'Join groups'},{id:syncPlayOptions[2],label:'Create and join groups'}]}
    onchange={value=>access.jellyfin.SyncPlayAccess=value} />
</SettingsGroup>

<SettingsGroup label="Jellyfin devices and channels" icon="server">
  <SettingsChoice label="Devices" value={access.jellyfin.EnableAllDevices===false?'selected':'inherit'}
    options={[{id:'inherit',label:'Inherit owner'},{id:'selected',label:'Only listed devices'}]}
    onchange={value=>access.jellyfin.EnableAllDevices=value==='selected'?false:undefined} />
  <SettingsChoice label="Live TV channels" value={access.jellyfin.EnableAllChannels===false?'selected':'inherit'}
    options={[{id:'inherit',label:'Inherit owner'},{id:'selected',label:'Only listed channels'}]}
    onchange={value=>access.jellyfin.EnableAllChannels=value==='selected'?false:undefined} />
  {#each identifierLists as [key,label] (key)}
    {#if key==='BlockedChannels' || (key==='EnabledDevices' ? access.jellyfin.EnableAllDevices===false : access.jellyfin.EnableAllChannels===false)}
      <SettingsField {label} hint={key==='EnabledDevices'?'Separate IDs with commas. Coast is included.':'Separate IDs with commas.'}>
        <input value={access.jellyfin[key]?.join(', ')??''} onchange={event=>access.jellyfin[key]=parseTags(event.currentTarget.value)} />
      </SettingsField>
    {/if}
  {/each}
  <SettingsField label="Maximum Jellyfin sessions" hint="Leave blank to inherit the owner’s limit.">
    <input type="number" min="1" placeholder="Inherit owner" value={access.jellyfin.MaxActiveSessions??''}
      onchange={event=>access.jellyfin.MaxActiveSessions=event.currentTarget.value?event.currentTarget.valueAsNumber:undefined} />
  </SettingsField>
  <SettingsField label="Failed sign-ins before lockout" hint="Leave blank to inherit the owner’s limit.">
    <input type="number" min="1" placeholder="Inherit owner" value={access.jellyfin.LoginAttemptsBeforeLockout??''}
      onchange={event=>access.jellyfin.LoginAttemptsBeforeLockout=event.currentTarget.value?event.currentTarget.valueAsNumber:undefined} />
  </SettingsField>
</SettingsGroup>

<JellyfinPreferenceFields managed configuration={access.jellyfinConfiguration??{}}
  onchange={value=>access.jellyfinConfiguration=value} />
<GlassSeparator />

{#each [false,true] as experimental}
  <SettingsGroup label={experimental?'Experimental features':'Coast permissions'}
    description={experimental?undefined:'Media requests use this profile’s Jellyfin identity in Seerr and stay within the owner’s request permissions and quota.'} icon={experimental?'sparkle':'shield'}>
    <MemberFeatureRows {experimental} include={homeProfileFeatures} allowed={allows} enabled={key=>access.preferences[key]??allows(key)} unavailable={eligibility}
      onallow={(key,value)=>{access.permissions[key]=value;if(!value)access.preferences[key]=false;}}
      ontoggle={(key,value)=>access.preferences[key]=value} />
  </SettingsGroup>
{/each}

<MemberDefaultsFields bind:preferences={access.defaults} allowAudience={false} />
