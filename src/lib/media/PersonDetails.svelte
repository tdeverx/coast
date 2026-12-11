<script lang="ts">
  import Shelf from '#lib/ui/components/Shelf.svelte';
  import { page } from '$app/state';
  import Heading from '#lib/ui/components/Heading.svelte';
  import MediaCard from '#lib/ui/components/MediaCard.svelte';
  import TextLink from '#lib/ui/components/TextLink.svelte';
  import MediaDetailRows from '#lib/ui/components/MediaDetailRows.svelte';
  import {personInsightPanels,personStatisticsPanels} from './person-insights';
  import {artworkColour} from '#lib/ui/artwork-colour.js';
  let {data,detailHref}:{data:Awaited<ReturnType<typeof import('#lib/catalogue/details.server.js').personDetailData>>;detailHref:string}=$props();
  const detailUrl=$derived(new URL(detailHref,page.url.href));
  const section = $derived(
    ['all', 'library', 'known', 'insights'].includes(detailUrl.searchParams.get('section') ?? '')
      ? detailUrl.searchParams.get('section')!
      : null
  );
  const insights=$derived(personInsightPanels(data.person));
  const statistics=$derived(personStatisticsPanels(data.statistics));
  let insightTab=$state('overview');
  $effect(()=>{insightTab=detailUrl.searchParams.get('insight')==='statistics'?'statistics':'overview';});
  const insightsHref=$derived.by(()=>{const url=new URL(detailUrl);url.searchParams.set('section','insights');url.searchParams.set('insight',insightTab);return url.pathname+url.search;});
  const links=$derived([...new Map([{label:'TMDB',href:`https://www.themoviedb.org/person/${data.person.id}`},...(data.person.imdbId?[{label:'IMDb',href:`https://www.imdb.com/name/${data.person.imdbId}/`}]:[]),...(data.person.links??[])].map(link=>[link.href,link])).values()]);

</script>

<svelte:head><title>{data.person.name} · Coast</title></svelte:head>
<div class="detail-presentation" use:artworkColour={data.person.portrait?[data.person.portrait]:[]}>
<div class="content page route-content people-page">
  {#if !section}<section class="person-intro" aria-label={data.person.name}>
      <div class="portrait-card"><MediaCard item={{id:`person:${data.person.id}`,kind:'person',title:data.person.name,poster:data.person.portrait,href:null}} shape="circle" showCaption={false} showPrimaryAction={false} showArtworkMenu={false} personalise={false}/></div>
      <div class="bio">
        <Heading variant="page" title={data.person.name} />
        <nav class="person-links" aria-label={`Links for ${data.person.name}`}>{#each links as link(link.href)}<TextLink href={link.href} text={link.label} external/>{/each}</nav>
      </div>
    </section>
  {/if}
  <MediaDetailRows model={{insights:{selection:insightTab,select:value=>insightTab=value,tabs:[{value:'overview',label:'Overview',panels:insights},{value:'statistics',label:'Statistics',panels:statistics}],href:insightsHref}}} {section}/>
  {#key `${data.person.id}:${section}`}
    {#if section&&section!=='insights'}<Shelf source={{ type: 'credits', url:detailUrl, personId: data.person.id, scope: section as 'all' | 'library' | 'known', layout: "grid", title: section === 'all'
          ? 'All credits'
          : section === 'known'
            ? 'Known for'
            : 'In your library' }} />
    {:else if !section}<Shelf source={{ type: 'credits', url:detailUrl, personId: data.person.id, title: "In your library", scope: "library" }} /><Shelf source={{ type: 'credits', url:detailUrl, personId: data.person.id, title: "Known for", scope: "known" }} /><Shelf source={{ type: 'credits', url:detailUrl, personId: data.person.id, title: "All credits" }} />{/if}{/key}
</div>
</div>

<style>
 .people-page{padding-top:72px;padding-bottom:90px;}
 .person-intro{display:grid;grid-template-columns:minmax(0,1fr);gap:24px;justify-items:start;margin:24px 0 40px;}
 .portrait-card{min-width:0;width:clamp(140px,18vw,220px);}
 .bio{min-width:0;max-width:760px;display:grid;gap:20px;}
 .bio :global(.page-heading){margin:0;}
 .person-links{display:flex;flex-wrap:wrap;gap:var(--media-metadata-gap);font-size:var(--text-md);font-weight:var(--weight-semibold);color:rgb(255 255 255 / .9);}
 @media(max-width:640px){.person-intro{grid-template-columns:minmax(0,1fr);gap:24px;margin-top:16px;margin-bottom:32px;}.portrait-card{width:128px;}.bio{gap:18px;}}
</style>
