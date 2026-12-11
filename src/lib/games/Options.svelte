<script lang="ts">
 import {onDestroy} from 'svelte';
 import Button from '#lib/ui/components/Button.svelte';
 import {useClient,reportFailure} from '#lib/ui/client-context.js';
 import {createResource} from '#lib/ui/resource.svelte.js';
 import Versions from './Versions.svelte';
 type Detail=Awaited<ReturnType<typeof import('#lib/core/games/service.server.js').gameDetails>>;
 let {workId,gameId,platform,onplatform}:{workId:string;gameId?:string;platform?:string;onplatform:(value:string,releaseDate?:string|null)=>void}=$props();
 const {api,preview}=useClient();
 const resource=createResource<Detail|null>(null);
 $effect(()=>{const id=workId,version=gameId;if(!preview)void resource.load(signal=>api(`games/${id}${version?`?version=${version}`:''}`,undefined,'GET',{signal}));});
 onDestroy(resource.dispose);
 reportFailure(()=>resource.error);
</script>
{#if resource.data}
 {@const data=resource.data}
 <Versions id={data.id} selected={data.selectedVersionId} sources={[]} versions={data.versions.map(version=>({id:version.id,title:version.title,label:version.variantKind==='playtest'?'Playtest':version.catalogueFacts.editionTitle??(version.id===data.id?'Original':version.title),platforms:version.platforms}))}/>
 {#if data.selectedVersion.platforms.length>1}
  <Button menu panel label="Platform" icon="gamepad">
   {#each data.selectedVersion.platforms as choice(choice)}
    <Button item selection="radio" checked={choice===(platform??data.selectedVersion.platforms[0])} onclick={()=>onplatform(choice,data.catalogueFacts.releaseDates?.find(release=>release.platform===choice)?.date??data.selectedVersion.releaseDate??data.releaseDate)}>{choice}</Button>
   {/each}
  </Button>
 {/if}
{:else if resource.busy}<div class="menu-label" role="status">Loading game options…</div>{/if}
