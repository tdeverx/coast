<script lang="ts">
  import {gameGallery} from '#lib/media/gallery.js';
  import {page} from '$app/state';
  import {navigateMedia} from '#lib/ui/media-navigation.js';
  import { message } from '#lib/ui/client.js';
  import {useClient, reportFailure } from '#lib/ui/client-context.js';
  import MediaDetails from '#lib/ui/components/MediaDetails.svelte';
  import type {DetailRowsModel} from '#lib/ui/pages/detail-rows.js';
  import { gameHero, gameFacts } from '#lib/games/presentation.js';
  import Button from '#lib/ui/components/Button.svelte';
  import { overviewPanels } from '#lib/ui/insights/overview.js';
  import {gameEnrichmentPanels,gameCommunityPanels} from './insight-panels';
  import {type GameInsights} from './enrichment';
  import {createResource,uniqueItems} from '#lib/ui/resource.svelte.js';
  import {onDestroy,untrack} from 'svelte';
  import ExtraRows from './ExtraRows.svelte';
  let { data,detailHref }: {detailHref:string;data:{item:import('#lib/games/presentation.js').GameMetadata&{externalId:string};instanceId:string}} = $props();
  const {api,change,preview}=useClient();
  const detailUrl=$derived(new URL(detailHref,page.url.href));
  const section=$derived(detailUrl.searchParams.get('section'));
  const href=$derived(`/games/igdb/${data.instanceId}/${data.item.externalId}`);
  const enrichment=createResource<GameInsights>({facts:{},credits:[],related:[],reviews:[],failures:[]});
  const reviews=createResource<import('#lib/providers/steam/reviews.server.js').SteamReviews>({items:[]});
  let reviewsActive=$state(false),reviewsStarted=$state(false);
  let active=$state(false),insight=$state(untrack(()=>detailUrl.searchParams.get('insight')==='community'?'community':'overview'));
  async function load(){if(!preview)await enrichment.load(signal=>api(`games/igdb/${data.item.externalId}/insights?instanceId=${data.instanceId}`,undefined,'GET',{signal}));}
  function activate(){if(active)return;active=true;void load();}
  $effect(()=>{data.item.externalId;data.instanceId;untrack(()=>{enrichment.replace({facts:{},credits:[],related:[],reviews:[],failures:[]});reviews.replace({items:[]});reviewsStarted=false;if(active)void load();if(reviewsActive)void loadReviews();});return ()=>{enrichment.cancel();reviews.cancel();};});
  onDestroy(enrichment.dispose);onDestroy(reviews.dispose);
  async function loadReviews(){const cursor=reviewsStarted?reviews.data.cursor:'*';if(cursor&&!preview){const result=await reviews.load(signal=>api(`games/igdb/${data.item.externalId}/reviews?`+new URLSearchParams({instanceId:data.instanceId,cursor}),undefined,'GET',{signal}),{merge:(old,next)=>({...next,summary:next.summary??old.summary,items:uniqueItems([...old.items,...next.items],item=>item.id)})});if(result)reviewsStarted=true;}}
  function activateReviews(){if(reviewsActive)return;reviewsActive=true;void loadReviews();}
  $effect(()=>{if(insight==='community'&&active)untrack(activateReviews);});
  const facts=$derived({...data.item.catalogueFacts,...enrichment.data.facts});
  const overview = $derived([...overviewPanels(data.item.overview,gameFacts({...data.item,catalogueFacts:facts})),...gameEnrichmentPanels(facts)]);
  const rowHref=(section:string)=>`${href}?section=${section}`;
  let busy = $state(false),
    failure = $state('');
  async function add() {
    busy = true;
    failure = '';
    try {
      const game = await change<{ id: string }>('games/import', {
        instanceId: data.instanceId,
        externalId: data.item.externalId,
      });
      if(!preview)await navigateMedia(`/games/${game.id}`);
    } catch (cause) {
      failure = message(cause);
    } finally {
      busy = false;
    }
  }
  const model=$derived<DetailRowsModel>({
    credits:{selection:'cast',groups:[{value:'cast',label:'Cast',people:enrichment.data.credits,busy:enrichment.busy}],activate:activate,hideEmpty:true,href:rowHref('credits')},
    insights:{selection:insight,select:value=>insight=value,activate,tabs:[{value:'overview',label:'Overview',panels:overview},{value:'community',label:'Community',panels:gameCommunityPanels(facts,reviews.data.summary),busy:enrichment.busy||reviews.busy,confirmed:enrichment.ready}],href:`${rowHref('insights')}&insight=${insight}`},
    reviews:{selection:'steam',options:[{value:'steam',label:'Steam'}],activate:activateReviews,items:reviews.data.items.map(review=>({...review,source:'Steam'})),busy:reviews.busy,more:reviews.data.cursor?loadReviews:undefined,errors:reviews.error?[{title:'Reviews',message:reviews.error,retry:loadReviews}]:[],href:rowHref('reviews')},
  });
  reportFailure(()=>failure);
</script>

<svelte:head><title>{data.item.title} · Games · Coast</title></svelte:head>
<MediaDetails {detailHref} gallery={gameGallery(data.item.catalogueFacts??{},data.item.title)} view={{hero:!section,item:gameHero({...data.item,id:data.item.externalId,catalogueFacts:facts},href,false)}} {model} {section}>
  <ExtraRows data={enrichment.data} busy={enrichment.busy} ready={enrichment.ready} error={enrichment.error} {activate} retry={load} href={rowHref} {section} relationship={detailUrl.searchParams.get('relationship')}/>
  {#snippet heroActions()}
    <Button size="hero" icon="plus" disabled={busy} onclick={add}
      >{busy ? 'Adding…' : 'Add game'}</Button
    >
  {/snippet}

</MediaDetails>
