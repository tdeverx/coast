<script lang="ts">
  import SettingsChoice from './SettingsChoice.svelte';
  import SettingsGroup from './SettingsGroup.svelte';
  import SettingsField from './SettingsField.svelte';
  import { jellyfinPreferenceFlags, subtitleModes, type JellyfinConfiguration } from '#lib/auth/jellyfin-preset.js';

  let { configuration, onchange, managed=false }: {
    configuration:JellyfinConfiguration; onchange:(value:JellyfinConfiguration)=>void; managed?:boolean;
  } = $props();
  const preferenceFlags=Object.entries(jellyfinPreferenceFlags) as [keyof typeof jellyfinPreferenceFlags,string][];
  const configurationLists=[['GroupedFolders','Grouped library IDs'],['OrderedViews','Library display order (IDs)'],
    ['LatestItemsExcludes','Exclude library IDs from Latest'],['MyMediaExcludes','Exclude library IDs from My Media']] as const;
  const configurationText=[['AudioLanguagePreference','Preferred audio language'],['SubtitleLanguagePreference','Preferred subtitle language'],
    ['CastReceiverId','Cast receiver ID']] as const;
  const inheritedSwitches = [{ id: '', label: 'Use default' }, { id: 'true', label: 'On' }, { id: 'false', label: 'Off' }];
  const subtitleOptions = [{ id: '', label: 'Use default' },
    ...subtitleModes.map(id => ({ id, label: id === 'OnlyForced' ? 'Only forced' : id }))] as const;
  const list=(value:string)=>value.split(',').map(item=>item.trim()).filter(Boolean);
  const checkboxValue=(value:string)=>value===''?undefined:value==='true';
  function setConfiguration<K extends keyof JellyfinConfiguration>(key:K,value:JellyfinConfiguration[K]) {
    const next={...configuration};
    if (value===undefined) delete next[key];
    else next[key]=value;
    onchange(next);
  }
</script>

<SettingsGroup label={managed?'Jellyfin preferences':'Jellyfin starting preferences'} icon="sliders">
  {#each preferenceFlags.filter(([key])=>!managed || key!=='EnableLocalPassword') as [key,label] (key)}
    <SettingsChoice {label} value={String(configuration[key]??'')} options={inheritedSwitches}
      onchange={value=>setConfiguration(key,checkboxValue(value))} />
  {/each}
  {#each configurationText as [key,label] (key)}
    <SettingsField label={label} stacked><input maxlength="200" value={configuration[key]??''}
      oninput={event=>setConfiguration(key,event.currentTarget.value||null)} /></SettingsField>
  {/each}
  <SettingsChoice label="Subtitle mode" icon="subtitles" value={configuration.SubtitleMode??''} options={subtitleOptions}
    onchange={value=>setConfiguration('SubtitleMode',value||undefined)} />
  {#each configurationLists as [key,label] (key)}
    <SettingsField label={label} stacked><input value={configuration[key]?.join(', ')??''} onchange={event=>setConfiguration(key,list(event.currentTarget.value))} /></SettingsField>
  {/each}
</SettingsGroup>
