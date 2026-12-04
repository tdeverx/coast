<script lang="ts">

  import {onDestroy,untrack} from 'svelte';
  import {createResource} from '#lib/ui/resource.svelte.js';
  import {reportImportFailure, useClient} from '#lib/ui/client-context.js';
  const dynamicImport=createResource<typeof import('#lib/recommendations/DynamicFeed.svelte').default|undefined>(undefined);
  const DynamicFeed=$derived(dynamicImport.data);
  import {recommendationSectionSource} from '#lib/recommendations/section.js';
  import { page } from '$app/state';
  import Heading from '#lib/ui/components/Heading.svelte';
  import MediaHero from '#lib/ui/components/MediaHero.svelte';
  import MainPageSkeleton from '#lib/ui/pages/MainPageSkeleton.svelte';
  import Shelf from '#lib/ui/components/Shelf.svelte';
  import {actionCategories,actionHref} from '#lib/actions.js';
  import {surfaceEnabled} from '#lib/experimental.js';
  import Button from '#lib/ui/components/Button.svelte';
  import type { PageData } from './$types';
  let { data }: { data:Pick<PageData,'action'|'overview'|'activityFilters'> } = $props();
  const category=$derived(actionCategories[data.action]);
  const progressCategory=$derived(data.action==='watch'?'screen':data.action==='play'?'game':'reading');
  const enabled=$derived(surfaceEnabled({...page.data,features:page.data.capabilities},data.action));
  const {preview} = useClient();
  const section = $derived(preview ? null : page.url.searchParams.get('section'));
  const recommendation = $derived(recommendationSectionSource(page.url,category,'personal'));
  const dynamicWanted=$derived(!!page.data.user&&page.data.capabilities?.personalisation&&!section);
  function loadDynamic(){if(dynamicWanted&&!dynamicImport.busy)return dynamicImport.load(async()=> (await import('#lib/recommendations/DynamicFeed.svelte')).default);}
  $effect(()=>{const viewer=page.data.user?.id;if(!viewer||!dynamicWanted)return;untrack(()=>{if(!dynamicImport.data)void loadDynamic();});return()=>dynamicImport.cancel();});
  onDestroy(()=>dynamicImport.dispose());
  reportImportFailure(()=>dynamicWanted&&dynamicImport.error?'Recommendations could not load. Reload the page to try again.':'');
</script>

<svelte:head><title>For You · Coast</title></svelte:head>
{#await data.overview}
  <MainPageSkeleton title="For You" hero />
{:then overview}
{#if overview}
{#if overview.heroes.length && !section}<MediaHero items={overview.heroes} next={overview.heroNext} context="home" />{/if}
<div class="content" class:page={!overview.heroes.length || !!section} style="padding-bottom:90px">
  {#key `${data.action}:${page.data.user?.id}`}
  {#if enabled}
  {#if section}
    <Button href={actionHref('/for-you',data.action)} emphasis="subtle" icon="left">For You</Button>
    {#if section==='recent'||section==='requests'&&data.action==='watch'}
      <Shelf source={{type:'library-feed',feature:section,action:data.action,layout:'grid',kind:page.url.searchParams.get('kind')??undefined,state:page.url.searchParams.get('state')??undefined}} hideEmpty={false}/>
    {:else if recommendation}
      {#key `${section}:${page.url.searchParams.get('kind')}:${page.url.searchParams.get('genre')}:${page.url.searchParams.get('variant')}:${page.url.searchParams.get('seed')}`}
        <Shelf source={recommendation} />
      {/key}
    {:else if section === 'popular'}
      <Shelf source={{type:'social',surface:'popular',layout:'grid',category}} />
    {:else}
      <Shelf source={{type:'social',layout:'grid',category,mediums:true,...data.activityFilters}} />
    {/if}
  {:else}
    {#if !overview.heroes.length}<Heading variant="page" title="For You" />{/if}
    {#if data.action!=='listen'}
      <Shelf source={{type:'progress-experiment',category:progressCategory}} hideEmpty={false}/>
    {:else}
      <Shelf source={{type:'library',surface:'listen',title:'Music library',rows:1,initialSelection:'album',initialScope:'all',entitySegments:true,kindControl:false}} />
    {/if}
    {#if data.action==='watch'&&page.data.capabilities.requests&&page.data.capabilities.screen}<Shelf source={{type:'library-feed',feature:'requests'}} hideEmpty={false}/>{/if}
    <Shelf source={{type:'library-feed',feature:'recent',action:data.action}} hideEmpty={false}/>
    {#if page.data.capabilities.social}<Shelf source={{type:'progress',surface:'recommendations',category,actionScoped:true}} />{/if}
    {#if data.action==='listen'}<Shelf source={{type:'progress',surface:'watchlist',category,actionScoped:true}}/><Shelf source={{type:'progress',surface:'favourites',category,actionScoped:true}}/>{/if}
    {#if data.action!=='listen'&&page.data.experiments.planning}<Shelf source={{type:'recommendation',feature:'upcoming',category}} />{/if}
    {#if page.data.capabilities.social}<Shelf source={{type:'social',category,mediums:true,audience:'all'}} />{/if}
    {#if page.data.capabilities?.personalisation&&DynamicFeed}<DynamicFeed {category} />{/if}
  {/if}
  {/if}
  {/key}
</div>
{:else}
  <MainPageSkeleton title="For You" failed />
{/if}
{:catch}
  <MainPageSkeleton title="For You" failed />
{/await}
