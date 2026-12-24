<script lang="ts">
  import FieldItem from './FieldItem.svelte';
  import Label from './Label.svelte';

  const {label,value,options,change,defaultOption=false,hideLabel=false}:{
    label:string; value:string|null; options:{value:string; label:string}[];
    change:(value:string|null)=>void; defaultOption?:boolean; hideLabel?:boolean;
  }=$props();
</script>

{#snippet choiceRow(text:string, id:string|null, keepOpen:boolean)}
  {@const selected=value===id}
  <FieldItem label={text} note={selected?'Selected':undefined}
    choice={{selected,menu:{keepOpen},onselect:()=>{if(id===null||id!==value)change(id);}}}/>
{/snippet}

<div class="choice-group" role="group" aria-label={label} data-compact-choices>
  {#if defaultOption}
    {@render choiceRow('Use default',null,false)}
    <div class="menu-divider" role="separator"></div>
  {:else if !hideLabel}
    <div class="menu-label"><Label scale="small" text={label}/></div>
  {/if}
  {#each options as option (option.value)}
    {@render choiceRow(option.label,option.value,defaultOption)}
  {/each}
</div>

<style>
  .choice-group{display:grid;min-inline-size:0;inline-size:min(100%,224px);gap:var(--menu-inset)}
</style>
