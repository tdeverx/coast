<script lang="ts">
  import ControlChoice from './ControlChoice.svelte';
  import type {VariantGroup} from './item-controls';
  let {groups,value,onchange}: {groups:VariantGroup[];value:string;onchange:(id:string)=>void}=$props();
  const group=$derived(groups.find(item=>item.options.some(option=>option.id===value))??groups[0]);
  const switches:Record<string,string>={'normal,empty':'Empty','normal,error':'Show error'};
</script>
{#if groups.length>1}<ControlChoice label="Preview" options={groups} value={group.id}
  onchange={id=>onchange(groups.find(item=>item.id===id)!.options[0].id)}/>{/if}
<ControlChoice label={group.id==='Media type'?'Media type':'Variant'} options={group.options} {value} {onchange}
  switchLabel={switches[group.options.map(option=>option.id).join(',')]}/>
