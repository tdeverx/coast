<script lang="ts">
 import { onDestroy } from 'svelte';
 import Button from '#lib/ui/components/Button.svelte';
 import {useClient,reportFailure} from '#lib/ui/client-context.js';
 import {navigateMedia} from '#lib/ui/media-navigation.js';
 import {message} from '#lib/ui/client.js';
 type Version={id?:string;externalId?:string;title:string;label:string;platforms:string[];detail?:string};
 let {id,selected,versions,sources}:{id:string;selected:string;versions:Version[];sources:{id:string;name:string}[]}=$props();
 const {api,change,preview}=useClient();
 let remote=$state<Version[]>([]),busy=$state(false),failure=$state('');
 let alive=true,featureRequest:AbortController|undefined;
 onDestroy(()=>{alive=false;featureRequest?.abort();});
 const choices=$derived([...versions,...remote.filter(item=>!versions.some(local=>local.id===item.id||local.externalId&&local.externalId===item.externalId))]);
 $effect(()=>{
  const key=id,source=sources[0]?.id;
  remote=[];
  if(preview||!source)return;
  const controller=new AbortController();
  void api<{items:Version[]}>(`games/${key}/versions?instanceId=${source}`,undefined,'GET',{signal:controller.signal})
   .then(data=>{if(!controller.signal.aborted)remote=data.items;}).catch(()=>{});
  return()=>controller.abort();
 });
 async function features(){
  const key=id,source=sources[0]?.id;
  if(preview||!source)return;
  featureRequest?.abort();const controller=new AbortController();featureRequest=controller;
  try{const result=await api<{items:Version[]}>(`games/${key}/versions?instanceId=${source}&features=true`,undefined,'GET',{signal:controller.signal});if(!controller.signal.aborted&&alive&&id===key&&sources[0]?.id===source)remote=result.items;}catch{/* Existing versions remain usable without optional descriptions. */}
 }
 async function choose(version:Version){
  if(preview||busy)return;
  busy=true;failure='';
  const key=id,source=sources[0]?.id;
  try{
   const chosen=version.id??(await change<{id:string}>('games/import',{instanceId:source,externalId:version.externalId})).id;
   if(alive&&id===key)await navigateMedia(`/games/${key}?version=${chosen}`,{reset:false});
  }catch(error){failure=message(error);}finally{if(alive)busy=false;}
 }
 reportFailure(()=>failure);
</script>
{#if choices.length>1||sources.length}
 <Button menu panel label="Version" icon="library" disabled={busy} onopen={()=>void features()}>
  {#each choices as version(version.id??version.externalId)}
   <Button item selection="radio" checked={version.id===selected} disabled={busy} onclick={()=>choose(version)}>
    <span class="menu-row-copy"><span>{version.label}</span><small>{version.detail??version.platforms.join(' · ')}</small></span>
   </Button>
  {/each}
 </Button>
{/if}
