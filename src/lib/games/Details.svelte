<script lang="ts">
  import Versions from './Versions.svelte';
  import {gameGallery} from '#lib/media/gallery.js';
  import { goto, afterNavigate } from '$app/navigation';
  import { navigateMedia } from '#lib/ui/media-navigation.js';
  import { page } from '$app/state';
  import {setContext,onDestroy} from 'svelte';
  import { untrack } from 'svelte';
  import { message } from '#lib/ui/client.js';
  import { displayLabel } from '#lib/ui/labels.js';
  import MediaDetails from '#lib/ui/components/MediaDetails.svelte';
  import { gameHero, gameFacts, gameMinutes } from '#lib/games/presentation.js';
  import Button from '#lib/ui/components/Button.svelte';
  import { overviewPanels } from '#lib/ui/insights/overview.js';
  import {gameEnrichmentPanels,gameCommunityPanels} from './insight-panels';
  import {createResource,uniqueItems} from '#lib/ui/resource.svelte.js';
  import type {GameInsights,GameAchievements} from './enrichment';
  import Shelf from '#lib/ui/components/Shelf.svelte';
  import SegmentedControl from '#lib/ui/components/SegmentedControl.svelte';
  import ExtraRows from './ExtraRows.svelte';
  import AchievementCard from './AchievementCard.svelte';
  import type {DetailRowsModel} from '#lib/ui/pages/detail-rows.js';
  import DetailCard from '#lib/ui/components/DetailCard.svelte';
  import MetricGrid from '#lib/ui/components/MetricGrid.svelte';
  import ChartView from '#lib/ui/charts/ChartView.svelte';
  import { targetModel } from '#lib/ui/charts/insights.js';

  import WorkMenu from '#lib/ui/components/WorkMenu.svelte';
  import { gameCard } from '#lib/games/presentation.js';
  import { useClient, reportFailure } from '#lib/ui/client-context.js';

  let { data, modal = false, detailHref }: {
    modal?: boolean;
    detailHref?: string;
    data: {
      item: Awaited<ReturnType<typeof import('#lib/core/games/service.server.js').gameDetails>>;
      playthrough:
        Awaited<ReturnType<typeof import('#lib/core/games/service.server.js').playthroughSummary>> |
        null;
      sources: Awaited<ReturnType<typeof import('#lib/providers/instances.server.js').listProviders>>
     }
   } = $props();

  const detailUrl = $derived(modal
    ? new URL(detailHref ?? `/games/${data.item.id}`, page.url.href)
    : page.url);

  const { api,change, preview } = useClient();
  let enrichment=$state.raw(createResource<GameInsights>({facts:{},credits:[],related:[],reviews:[],failures:[]}));
  let reviewsMore=$state.raw(createResource<import('#lib/providers/steam/reviews.server.js').SteamReviews>({items:[],summary:{positive:0,negative:0,total:0}}));
  let achievements=$state.raw(createResource<GameAchievements>({items:[],page:1,pages:1,total:0}));
  let achievementsActive=$state(false),achievementState=$state('all'),reviewsActive=$state(false),reviewsStarted=$state(false);
  let enrichmentActive=$state(false);
  async function loadEnrichment(){
    if(!preview&&page.data.user)await enrichment.load(signal=>api<GameInsights>(`games/${data.item.id}/insights?version=${data.item.selectedVersionId}`,undefined,'GET',{signal}));
  }
  function activateEnrichment(){if(enrichmentActive)return;enrichmentActive=true;void loadEnrichment();}
  const contextKey=$derived(`${data.item.id}:${data.item.selectedVersionId}:${page.data.user?.id??''}`);
  let previousContext=untrack(()=>contextKey);
  $effect(()=>{
    const key=contextKey;
    untrack(()=>{
      if(key===previousContext)return;
      previousContext=key;
      enrichment.dispose();reviewsMore.dispose();achievements.dispose();
      enrichment=createResource<GameInsights>({facts:{},credits:[],related:[],reviews:[],failures:[]});
      reviewsMore=createResource<import('#lib/providers/steam/reviews.server.js').SteamReviews>({items:[],summary:{positive:0,negative:0,total:0}});
      achievements=createResource<GameAchievements>({items:[],page:1,pages:1,total:0});
      reviewsStarted=false;
      if(enrichmentActive)void loadEnrichment();
      if(achievementsActive)void loadAchievements();
      if(reviewsActive)void loadReviews();
    });
  });
  onDestroy(()=>{enrichment.dispose();reviewsMore.dispose();achievements.dispose();});
  const reviewCursor=$derived(reviewsMore.data.cursor);
  async function loadReviews(){const cursor=reviewsStarted?reviewCursor:'*';if(cursor&&!preview){const result=await reviewsMore.load(signal=>api(`games/${data.item.id}/reviews?`+new URLSearchParams({version:data.item.selectedVersionId,cursor}),undefined,'GET',{signal}),{merge:(old,next)=>({...next,summary:next.summary??old.summary,items:uniqueItems([...old.items,...next.items],item=>item.id)})});if(result)reviewsStarted=true;}}
  function activateReviews(){if(reviewsActive)return;reviewsActive=true;void loadReviews();}
  async function loadAchievements(pageNumber=1){if(!preview&&page.data.user)await achievements.load(signal=>api(`games/${data.item.id}/achievements?`+new URLSearchParams({version:data.item.selectedVersionId,page:String(pageNumber),state:achievementState}),undefined,'GET',{signal}));}
  function activateAchievements(){if(achievementsActive)return;achievementsActive=true;void loadAchievements();}
  const facts=$derived({...data.item.catalogueFacts,...enrichment.data.facts});

  setContext('profile-read-only', () => !page.data.user);

  let selectedPlatform=$state('');
  const platformScope=$derived(`${data.item.selectedVersionId}:${data.playthrough?.id??''}`);
  $effect(()=>{platformScope;selectedPlatform=untrack(()=>data.playthrough?.platform??data.item.selectedVersion.platforms[0]??'');});
  const section = $derived(detailUrl.searchParams.get('section'));
  let insight = $state(untrack(() => ['progress','community'].includes(detailUrl.searchParams.get('insight')??'') ? detailUrl.searchParams.get('insight')! : 'overview'));
  $effect(()=>{if(insight==='community'&&enrichmentActive)untrack(activateReviews);});

  const rowHref = (name: string) => `/games/${data.item.id}?${new URLSearchParams({
    section: name,
    version:data.item.selectedVersionId,
    ...data.playthrough ? { playthrough: data.playthrough.id } : {}
  })}`;

  const presentation = $derived({...data.item,
    platforms:selectedPlatform?[selectedPlatform]:data.item.selectedVersion.platforms,
    releaseDate:data.item.catalogueFacts.releaseDates?.find(release=>release.platform===selectedPlatform)?.date??data.item.selectedVersion.releaseDate??data.item.releaseDate,
  });
  const overview = $derived([
    ...overviewPanels(data.item.overview, gameFacts({...presentation,catalogueFacts:facts})),
    ...gameEnrichmentPanels(facts),
    ...data.item.steam.map((account) => ({
      title: `Steam · ${account.username}`,
      description: account.owned
        ? data.item.versions.find(version=>version.id===data.item.selectedVersionId)?.variantKind==='playtest'?'Playtest in Steam library · installation unknown':'Owned on Steam · installation unknown'
        : 'Last imported Steam progress',

      content: {
        kind: 'metrics' as const,
        props: {
          items: [
            {
              label: 'Steam playtime',
              value: gameMinutes(account.minutes_played)
            },

            {
              label: 'Last two weeks',
              value: gameMinutes(account.recent_minutes)
            },

            ...account.achievements_at
              ? [
                {
                  label: 'Achievements',
                  value: `${account.unlocked} / ${account.total}`,
                  detail: `Updated ${new Date(account.achievements_at).toLocaleDateString()}`
                }
              ]
              : []
          ]
        }
      },
      footerText: `Ownership checked ${new Date(account.observed_at).toLocaleDateString()}`
    }))
  ]);

  let busy = $state(false), failure = $state('');
  let menu = $state<WorkMenu>();
  let refreshInstance = $state(untrack(() => data.sources[0]?.id ?? ''));
  const playthrough = $derived(data.playthrough);
  const identity = $derived(data.item.identities.find((item) => item.provider === 'igdb'));
  const loggingAllowed = $derived(!!playthrough && ['planned', 'in-progress'].includes(playthrough.status));
  $effect(() => {
    if (!data.sources.some((source) => source.id === refreshInstance)) refreshInstance = data.sources[0]?.id ?? '';
  });
  async function act(work: () => Promise<unknown>) {
    if (busy) return;
    busy = true; failure = '';
    try { await work(); } catch (cause) { failure = message(cause); } finally { busy = false; }
  }

  afterNavigate(({ shallow }) => {
    if (shallow) return;

    const action = page.url.searchParams.get('action');
    if (!action || !menu) return;
    untrack(() => {
      if (action === 'start') void menu?.gameAction('start');
      else if (action === 'progress' && playthrough) void menu?.gameAction('progress');
      else if (action === 'log' && loggingAllowed) void menu?.gameAction('log');
      const url = new URL(page.url.href);
      url.searchParams.delete('action');
      goto(url, { shallow: true, replace: true, reset: false, state: page.state });
    });
  });

  function selectedUrl(id: string, page = 1) {
    return `/games/${data.item.id}?${new URLSearchParams({
      version:data.item.selectedVersionId,
      playthrough: id,
      page: String(page),
      ...section ? { section } : {},
      insight
    })}`;
  }

  async function refresh() {
    if (preview || !identity || !refreshInstance) return;
    await act(async () => {
      await change('games/import', { instanceId: refreshInstance, externalId: identity.externalId });
    });
  }

  const model = $derived<DetailRowsModel>({
    credits:{selection:'cast',groups:[{value:'cast',label:'Cast',people:enrichment.data.credits,busy:enrichment.busy||!enrichment.ready&&!enrichment.error}],activate:activateEnrichment,hideEmpty:true,href:rowHref('credits')},
    insights: {
      activate:activateEnrichment,
      selection: insight,
      select: (value) => insight = value,
      tabs: [
        { value: 'overview', label: 'Overview', panels: overview },
        ...page.data.user?[{ value: 'progress', label: 'Your progress', content: progress,
          filters:data.item.playthroughs.length>1?[{
            label:'Playthrough',icon:'gamepad' as const,value:playthrough?.id??'',
            options:data.item.playthroughs.map((entry,index)=>({value:entry.id,label:`${entry.repeat?'Replay':'Playthrough'} ${data.item.playthroughs.length-index} · ${entry.platform||'All platforms'} · ${displayLabel(entry.status)}`})),
            change:(value:string)=>{if(!preview)void navigateMedia(selectedUrl(value),{reset:false});},
          }]:[],
        }]:[],
        {value:'community',label:'Community',panels:gameCommunityPanels(facts,reviewsMore.ready?reviewsMore.data.summary:undefined),busy:enrichment.busy||reviewsMore.busy,confirmed:enrichment.ready},
      ],
      href: `${rowHref('insights')}&insight=${insight}`
    },
    reviews:{selection:'steam',options:[{value:'steam',label:'Steam'}],items:reviewsMore.data.items.map(review=>({...review,source:'Steam'})),activate:activateReviews,href:rowHref('reviews'),busy:reviewsMore.busy||!reviewsMore.ready&&!reviewsMore.error,more:reviewCursor?loadReviews:undefined,errors:reviewsMore.error?[{title:'Steam reviews',message:reviewsMore.error,retry:loadReviews}]:[]},
  });

  reportFailure(() => failure);
</script>

{#snippet progress()}
    {#if playthrough}
        <DetailCard title="Completion" description={`${playthrough.repeat ? 'Replay' : 'Current playthrough'} · ${displayLabel(playthrough.status)}`}>
          <ChartView model={targetModel({label:'Game completion',items:[{ label: 'Completion', value: playthrough.progressPercent, total: 100 }]})} compact />
        </DetailCard>
        <DetailCard title="At a glance"><MetricGrid items={[
          { label: 'Time played', value: gameMinutes(playthrough.minutesPlayed) },
          { label: 'Play sessions', value: playthrough.total },
          { label: 'Started', value: playthrough.startedAt ? new Date(playthrough.startedAt).toLocaleDateString() : 'Not started', text: true },
          { label: 'Completed', value: playthrough.completedAt ? new Date(playthrough.completedAt).toLocaleDateString() : 'Unfinished', text: true },
        ]} /></DetailCard>
    {:else}<DetailCard title="Playthrough" description="Not started">
      <p>Track completion and log the time you spend playing.</p>
      {#snippet footer()}
      <Button icon="plus" href={!page.data.user?'/login':undefined} onclick={() => menu?.gameAction('start')}>{page.data.user?'Start playthrough':'Sign in to track'}</Button>
      {/snippet}
    </DetailCard>{/if}
{/snippet}
<svelte:head><title>{data.item.title} · Games · Coast</title></svelte:head>

<MediaDetails
  detailHref={detailHref}
  gallery={gameGallery(data.item.catalogueFacts,data.item.title)}
  galleryWorkId={data.item.selectedVersionId}
  view={{ hero: !section, item: gameHero(presentation) }}
  model={model}
  section={section}
>

  {#if page.data.user&&(!section||section==='achievements')}<Shelf title="Achievements" size="panel" reflectArtwork items={achievements.data.items.map(item=>({id:item.id,entryId:item.id,kind:'game' as const,title:item.name,href:rowHref('achievements')}))} artworkOptions={false} itemCount={achievements.data.items.length}
    layout={section?'grid':'row'} href={!section?rowHref('achievements'):undefined} onactivate={activateAchievements} hideEmpty={achievements.ready&&!achievements.data.total}
    busy={achievements.busy||!achievements.ready&&!achievements.error} error={achievements.error} retry={()=>loadAchievements(achievements.data.page)}
    pageNumber={achievements.data.page} pages={achievements.data.pages} onpage={loadAchievements}
    segments={achievementSegments} styleSegment={achievementState}>
    {#snippet children()}{#each achievements.data.items as achievement(achievement.id)}<AchievementCard {achievement} gameId={data.item.id} onchange={()=>loadAchievements(achievements.data.page)}/>{/each}{/snippet}
  </Shelf>{/if}
  <ExtraRows data={enrichment.data} busy={enrichment.busy||!enrichment.ready&&!enrichment.error} ready={enrichment.ready} error={enrichment.error} activate={activateEnrichment} retry={loadEnrichment} href={rowHref} {section} relationship={detailUrl.searchParams.get('relationship')}/>
  {#if section && !modal}
    <Button
      emphasis="subtle"
      href={`/games/${data.item.id}`}
      icon="left"
    >{data.item.title}</Button>
  {/if}

  {#snippet heroActions()}
    {#if page.data.user}
      {@render gameMenu(true)}
    {:else}
      <Button href="/login" size="hero">Sign in to track</Button>
    {/if}
  {/snippet}
</MediaDetails>
{#snippet achievementSegments(layeredGlass=false)}<SegmentedControl {layeredGlass} label="Achievements selection" value={achievementState} options={(['all','unlocked','locked','hidden'] as const).map(value=>({value,label:value[0].toUpperCase()+value.slice(1),disabled:achievements.ready&&achievements.data.counts?.[value]===0}))} onchange={value=>{achievementState=value;void loadAchievements();}}/>{/snippet}
{#if section && page.data.user}{@render gameMenu()}{/if}
{#snippet gameMenu(hero = false)}
      <WorkMenu
        bind:this={menu}
        item={gameCard(data.item)}
        showTrigger={hero}
        {hero}
        manageActions={gameOptions}
        gameState={{
          gameId:data.item.selectedVersionId,
          releaseDate:presentation.releaseDate,
          platforms: selectedPlatform?[selectedPlatform,...data.item.selectedVersion.platforms.filter(platform=>platform!==selectedPlatform)]:data.item.selectedVersion.platforms,
          playthrough: data.playthrough
        }}
        selectedPlaythrough={playthrough?.id}
        ongamecreated={(id) => preview
          ? Promise.resolve()
          : navigateMedia(selectedUrl(id), { refreshAll: true })}
        refreshGame={identity && data.sources.length ? refresh : undefined}
      />
{/snippet}
<style>

</style>
{#snippet gameOptions()}
 <Versions id={data.item.id} selected={data.item.selectedVersionId} versions={data.item.versions.map(version=>({id:version.id,title:version.title,label:version.variantKind==='playtest'?'Playtest':version.catalogueFacts.editionTitle??(version.id===data.item.id?'Original':version.title),platforms:version.platforms}))} sources={data.sources}/>
 {#if data.item.selectedVersion.platforms.length>1}
  <Button menu panel label="Platform" icon="gamepad">
   {#each data.item.selectedVersion.platforms as platform(platform)}
    <Button item selection="radio" checked={platform===selectedPlatform} onclick={()=>selectedPlatform=platform}>{platform}</Button>
   {/each}
  </Button>
 {/if}
 {#if identity && data.sources.length>1}
  <Button menu label="Metadata source" icon="server">
   {#each data.sources as source(source.id)}
    <Button item selection="radio" checked={source.id===refreshInstance} onclick={()=>refreshInstance=source.id}>{source.name}</Button>
   {/each}
  </Button>
 {/if}
{/snippet}
