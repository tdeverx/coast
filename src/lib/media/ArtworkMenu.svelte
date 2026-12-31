<script lang="ts">
 import {page} from '$app/state';
 import {mayTitles} from '#lib/auth/admin-areas.js';
 import Button from '#lib/ui/components/Button.svelte';
 import {useClient,reportFailure} from '#lib/ui/client-context.js';
 import {createMutation} from '#lib/ui/mutation.svelte.js';
 import {useRetention} from '#lib/ui/retention.js';
 import {artworkKeys,artworkTypes,type ArtworkType} from '#lib/artwork.js';
 import type {GalleryAsset,GalleryTarget} from './gallery';
 let {asset,workId,targets}:{asset:GalleryAsset;workId:string;targets:GalleryTarget[]}=$props();
 const {change,feedback}=useClient();
 const mutation=createMutation(async()=>{},feedback.notify,useRetention());
 reportFailure(()=>mutation.error);
 function save(action:'avatar'|'background'|'shared',targetId?:string,slot?:ArtworkType){
  return mutation.run(()=>change(`media/${workId}/gallery`,{assetId:asset.id,action,targetId,slot}),action==='avatar'?'Profile picture updated.':action==='background'?'Profile background updated.':'Artwork updated.');
 }
</script>
<Button item icon={asset.kind==='video'?'play':'image'} href={asset.url}>{asset.kind==='video'?'Open video':'Open image'}</Button>
<Button menu panel label="Profile artwork" icon="user" disabled={mutation.busy}>
 <Button item icon="user" onclick={()=>save('avatar')}>Set as profile picture</Button>
 <Button item icon="image" onclick={()=>save('background')}>Set as profile background</Button>
</Button>
{#if mayTitles(page.data.user)&&targets.length}
 <div class="menu-divider" role="separator"></div>
 <Button menu panel label="Admin" icon="shield" disabled={mutation.busy}>
  {#each targets as target(target.id)}
   <Button menu panel label={target.title} icon="image">
    {#each artworkKeys as slot}
     <Button item icon="image" onclick={()=>save('shared',target.id,slot)}>Set {artworkTypes[slot].label.toLowerCase()}</Button>
    {/each}
   </Button>
  {/each}
 </Button>
{/if}
