<script lang="ts">
 import {page} from '$app/state';
 import {workFriendFilters} from '#lib/social/model.js';
 import {canShowTaste,detailActivity,detailTaste} from '../pages/detail';
 import type {Snippet} from 'svelte';
 import MediaPage from './MediaPage.svelte';
 import Shelf from './Shelf.svelte';
 import MediaDetailRows from './MediaDetailRows.svelte';
 import type {DetailPage,DetailRow} from '../pages/detail';
 import type {DetailRowsModel} from '../pages/detail-rows';
 import {artworkColour} from '../artwork-colour';
 import TasteMatch from '#lib/profile/TasteMatch.svelte';
 import Gallery from '#lib/media/Gallery.svelte';
 import {cardGallery,type GalleryAsset} from '#lib/media/gallery.js';
 let {view,model,section,detailHref,gallery=[],galleryWorkId,artwork=[],before=[],after=[],intro,hierarchy,heroActions:actions,children:content}:{view:DetailPage;model?:DetailRowsModel;section?:string|null;detailHref?:string;gallery?:GalleryAsset[];galleryWorkId?:string;artwork?:(string|null|undefined)[];before?:DetailRow[];after?:DetailRow[];intro?:Snippet;hierarchy?:Snippet;heroActions?:Snippet;children?:Snippet}=$props();
 const activity=$derived(detailActivity(view.item));
 const destination=$derived(new URL(detailHref??(view.item&&'href' in view.item?view.item.href:`/media/${view.item?.id}`),page.url.href));
 const selectedSection=$derived(section??destination.searchParams.get('section'));
 const workId=$derived(view.item&&'workId' in view.item?view.item.workId: view.item&&/^[0-9a-f-]{36}$/.test(view.item.id)?view.item.id:undefined);
 const mediaHref=$derived.by(()=>{const url=new URL(destination);url.searchParams.set('section','media');return url.pathname+url.search;});
 const mediaKind=$derived(view.item?.kind==='game'?'game':view.item?.kind==='book'||view.item?.kind==='comic'?'reading':view.item?.kind==='album'||view.item?.kind==='track'||view.item?.kind==='artist'?'music':'screen');
 const tasteTarget=$derived(page.data.user && !selectedSection && canShowTaste(view.item,page.data.capabilities) ? detailTaste(view.item) : undefined);
 const activityHref=$derived.by(()=>{const url=new URL(destination);url.searchParams.set('section','activity');return url.pathname+url.search;});
 const colours=$derived([...new Set([...artwork,view.item?.backdrop,view.item?.artwork?.backdrop,view.item?.poster,view.item?.artwork?.primary,
  ...(view.parents??[]).flatMap(parent=>[parent.backdrop,parent.poster]),view.item?.artwork?.thumb,view.item?.artwork?.banner].filter((url):url is string=>!!url))]);
 // A standalone media page supplies its sampled background beneath the atmosphere.
 // The popup presentation stays independent of the underlying page.
 function sceneChanged(node: HTMLElement) {
   if (!node.matches('#main-content > *')) return;
   node.dataset.seasonalPresentation = '';
   const notify = () => window.dispatchEvent(new Event('coast:seasonal-scene'));
   queueMicrotask(notify);
   return {destroy() {queueMicrotask(notify);}};
 }
</script>
<div class="detail-presentation" use:sceneChanged use:artworkColour={colours}>
<MediaPage {...view} hero={selectedSection?false:view.hero??true} links={selectedSection?[]:view.links} heroAlignment={view.heroAlignment??'left'} details heroActions={actions}>
 {#snippet children()}
 {#if selectedSection!=='media'}
 {@render intro?.()}
 {@render hierarchy?.()}
 {#if tasteTarget&&page.data.user}
  {#key `${page.data.user.id}:${tasteTarget.group??'title'}:${tasteTarget.workId}`}<TasteMatch {...tasteTarget} kind={view.item?.kind} rating={view.item?.rating}/>{/key}
 {/if}
 {#each before as row(row.key)}<Shelf {...row.shelf} />{/each}
 {#if model&&selectedSection!=='activity'}<MediaDetailRows {model} section={selectedSection}/>{/if}
 {/if}
 {#if view.item&&(!selectedSection||selectedSection==='media')}
 <Gallery items={[...cardGallery(view.item),...gallery]} workId={galleryWorkId??workId} title={view.item.title} href={mediaHref} full={selectedSection==='media'} type={destination.searchParams.get('type')} artworkType={destination.searchParams.get('artworkType')} {mediaKind}/>
 {/if}
 {#if selectedSection!=='media'}
 {#each after as row(row.key)}<Shelf {...row.shelf} />{/each}
 {@render content?.()}
 {/if}
 {#if activity&&page.data.user&&page.data.capabilities?.social!==false&&(!selectedSection||selectedSection==='activity')}
  <Shelf source={{type:'social',title:'Activity',...activity,relationship:workFriendFilters.find(value=>value===destination.searchParams.get('relationship'))??'all',relationshipKind:activity.category==='reading'&&view.item?.kind==='collection'?'comic':view.item?.kind,href:activityHref,layout:selectedSection?'grid':'row'}} availability={false} enrichSocial={false} hideEmpty={false}/>
 {/if}
 {/snippet}
</MediaPage>
</div>
