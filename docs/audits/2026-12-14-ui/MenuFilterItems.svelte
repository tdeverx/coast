<script lang="ts">
  import {filterSections,filterGroupIcon,type FilterGroup} from '#lib/ui/controls/filters.js';
  import MenuFieldBranch from './MenuFieldBranch.svelte';
  import ChoiceGroup from './ChoiceGroup.svelte';
  import FieldItem from './FieldItem.svelte';
  const {groups,inline=false}:{groups:FilterGroup[];inline?:boolean}=$props();
  const sections=$derived(filterSections(groups));
</script>

{#each sections as section, sectionIndex}
  {#if sectionIndex}<div class="menu-divider" role="separator"></div>{/if}
  {#each section as group,index (group.label)}
    {#if group.presentation==='checkbox'}
      {@const checked=group.value===group.options[1]?.value}
      <FieldItem label={group.label} icon={group.icon??filterGroupIcon(group.label)} note={checked?'On':undefined}
        choice={{selected:checked,menu:{kind:'checkbox',keepOpen:true},onselect:()=>group.change(group.options[checked?0:1].value)}}/>
    {:else if inline}
      {#if index}<div class="menu-divider" role="separator"></div>{/if}
      <ChoiceGroup label={group.label} value={group.value} options={group.options} change={value=>{if(value!==null)group.change(value);}}/>
    {:else}
      <MenuFieldBranch label={group.label} icon={group.icon??filterGroupIcon(group.label)}
        note={group.options.find(option=>option.value===group.value)?.label??group.value}>
        <ChoiceGroup label={group.label} value={group.value} options={group.options} hideLabel change={value=>{if(value!==null)group.change(value);}}/>
      </MenuFieldBranch>
    {/if}
  {/each}
{/each}
