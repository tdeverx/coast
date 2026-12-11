<script lang="ts">
 import {onDestroy,untrack} from 'svelte';
 import {page} from '$app/state';
 import MediaCard from '#lib/ui/components/MediaCard.svelte';
 import Shelf from '#lib/ui/components/Shelf.svelte';
 import SegmentedControl from '#lib/ui/components/SegmentedControl.svelte';
 import {detailHref} from '#lib/ui/pages/detail-rows.js';
 import {useClient} from '#lib/ui/client-context.js';
 import {createResource} from '#lib/ui/resource.svelte.js';
 import {uniqueGallery,galleryTypeLabels,type GalleryAsset,type GalleryData} from './gallery';
 import ArtworkMenu from './ArtworkMenu.svelte';
 import {artworkTypes} from '#lib/artwork.js';
 import {gameLogoUrl} from '#lib/games/artwork.js';
 let {items=[],workId,title,href,full=false,type=null,artworkType=null,mediaKind='screen'}:{items?:GalleryAsset[];workId?:string;title:string;href?:string;full?:boolean;type?:string|null;artworkType?:string|null;mediaKind?:'screen'|'game'|'music'|'reading'}=$props();
 const {api}=useClient();
 let resource=$state.raw(createResource<GalleryData>({items:[],targets:[]}));
 let selection=$state(untrack(()=>type==='images'?'images':'video'));
 let category=$state(untrack(()=>artworkType??'all')),limit=$state(60),active=$state(false);
 $effect(()=>{selection=type==='images'?'images':'video';category=artworkType??'all';});
 const contextKey=$derived(`${workId??''}:${page.data.user?.id??''}`);
 let previousContext=untrack(()=>contextKey);
 $effect(()=>{const key=contextKey;untrack(()=>{if(key===previousContext)return;previousContext=key;resource.dispose();resource=createResource<GalleryData>({items:[],targets:[]});if(active)void load();});});
 $effect(()=>{selection;category;untrack(()=>limit=60);});
 onDestroy(()=>resource.dispose());
 function load(){if(workId&&page.data.user)return resource.load(signal=>api(`media/${workId}/gallery`,undefined,'GET',{signal}));}
 function activate(){if(active)return;active=true;void load();}
 const all=$derived(uniqueGallery([...items,...resource.data.items]).sort((a,b)=>Number(b.kind==='video')-Number(a.kind==='video')));
 const types=$derived([...new Set(all.filter(item=>item.kind==='image').map(item=>item.artworkType))]);
 const filtered=$derived(all.filter(item=>((selection==='video')===(item.kind==='video'))&&(category==='all'||item.artworkType===category)));
 const filters=$derived(types.length>1?[{label:'Artwork',icon:'image' as const,value:category,options:[{value:'all',label:'All artwork'},...types.map(value=>({value,label:galleryTypeLabels[value]}))],change:(value:string)=>category=value}]:[]);
 const shape=$derived(category==='primary'?'poster':'fanart');
 const visible=$derived(filtered.slice(0,limit));
 const cards=$derived(visible.map(asset=>{const image=asset.artworkType==='logo'?gameLogoUrl(asset.image)!:asset.image;return {id:asset.id,kind:'game' as const,title:asset.label,href:asset.url,poster:image,artwork:{[asset.artworkType]:image}};}));
</script>
{#snippet segments(layeredGlass=false)}
 <SegmentedControl label={`${title} media selection`} {layeredGlass} value={selection} options={[{value:'video',label:'Videos',disabled:(!workId||resource.ready)&&!all.some(item=>item.kind==='video')},{value:'images',label:'Images',disabled:(!workId||resource.ready)&&!all.some(item=>item.kind==='image')}]} onchange={value=>{selection=value;category='all';}}/>
{/snippet}
{#snippet empty()}<p class="quiet">{resource.busy?'Loading media…':'No media matches these filters.'}</p>{/snippet}
{#if all.length||workId||full}
 <Shelf title="Media" {shape} {mediaKind} items={cards} artworkOptions={false} itemCount={filtered.length} {segments} {empty} resetKey={`${selection}:${category}`}
  filterGroups={selection==='images'?filters:[]} filterReset={selection==='images'?{disabled:category==='all',run:()=>category='all'}:undefined} onactivate={activate}
  layout={full?'grid':'row'} href={!full&&href?detailHref(href,{type:selection,artworkType:category==='all'?undefined:category}):undefined}
  hasMore={filtered.length>limit} onend={()=>limit+=60} error={resource.error} retry={load} busy={resource.busy&&!filtered.length}
  hideEmpty={false} enrichSocial={false} availability={false}>
  {#snippet children(style)}
   {#if !filtered.length}{@render empty()}{/if}
   {#each visible as asset,index(asset.id)}
    <MediaCard item={cards[index]}
     {...style} {shape} artworkStyle="primary" artworkContain={artworkTypes[asset.artworkType].contain} personalise={false} showCaption={false}
     showArtworkMenu={!!workId&&!!page.data.user} showFriends={false} metric="none" primaryActionIcon={asset.kind==='video'?'play':'image'}>
     {#snippet cornerMenu()}{#if workId}<ArtworkMenu {asset} {workId} targets={resource.data.targets}/>{/if}{/snippet}
    </MediaCard>
   {/each}
  {/snippet}
 </Shelf>
{/if}
