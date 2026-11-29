<script lang="ts">
  import { experimentalFeatures, featureDefinitions, type Feature } from '#lib/features.js';
  import SettingsSwitch from './SettingsSwitch.svelte';

  let {experimental,allowed,enabled,unavailable,onallow,ontoggle,include}:{
    experimental:boolean;
    allowed:(key:Feature)=>boolean;
    enabled:(key:Feature)=>boolean;
    unavailable?:(key:Feature)=>string|undefined;
    onallow:(key:Feature,value:boolean)=>void;
    ontoggle:(key:Feature,value:boolean)=>void;
    include?:readonly Feature[];
  }=$props();
</script>

{#each featureDefinitions.filter(([key]) => (!include || include.includes(key)) && experimentalFeatures.includes(key) === experimental) as [key,label,description] (key)}
  {@const blocked=unavailable?.(key)}
  <div class="permission-rows">
    <SettingsSwitch label={`Allow ${label}`} description={blocked ?? description} descriptionBelow
      checked={allowed(key) && !blocked} disabled={!!blocked} onchange={value=>onallow(key,value)} />
    {#if allowed(key) && !blocked}
      <SettingsSwitch label={`Enable ${label}`} descriptionBelow checked={enabled(key)} onchange={value=>ontoggle(key,value)} />
    {/if}
  </div>
{/each}

<style>
  .permission-rows { display:grid; gap:var(--auth-action-gap); }
</style>
