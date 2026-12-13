<script lang="ts">
  import { page } from '$app/state';
  import { onDestroy, untrack,type Snippet } from 'svelte';
  import type { MediaView } from '#lib/ui/types.js';
  import type { CastMember } from '#lib/providers/contracts.js';
  import type { MediaInsights } from '#lib/media/details.js';
  import type { ProfilePeriod } from '#lib/profile/period.js';
  import { useClient } from '#lib/ui/client-context.js';
  import { createResource, uniqueItems } from '#lib/ui/resource.svelte.js';
  import { creditRoles } from '#lib/media/credits.js';
  import { createCastSelection } from '#lib/ui/shelves/cast.svelte.js';
  import {overviewPanels} from '#lib/ui/insights/overview.js';
  import { mediaOverviewPanels } from '#lib/ui/insights/media.js';
  import MediaActivity from '#lib/ui/components/MediaActivity.svelte';
  import { communityPanels } from '#lib/ui/insights/community.js';

  import type {DetailRowsModel} from '#lib/ui/pages/detail-rows.js';
  import type {MediaCardPresentation} from '#lib/ui/types.js';
  const { api, preview } = useClient();
  import { reportFailure } from '#lib/ui/client-context.js';

  let {
    item,
    members = [],
    seasons = [],
    cast = [],
    invitation=false,section,detailHref,children,
  }: {
    invitation?:boolean;section?: string | null;detailHref?:string;children:Snippet<[DetailRowsModel]>;
    item: MediaView;
    members?: MediaView[];
    seasons?: MediaView[];
    cast?: CastMember[];
  } = $props();
  const canLoadPrivate = $derived(!invitation && (preview || !!page.data.user));
  const detailUrl=$derived(detailHref?new URL(detailHref,page.url.href):page.url);
  type Source = 'tmdb' | 'trakt';
  const sources: Source[] = ['tmdb', 'trakt'];
  const options = [
    { value: 'all', label: 'All' },
    { value: 'tmdb', label: 'TMDB' },
    { value: 'trakt', label: 'Trakt' },
  ];
  let selection = $state(
      untrack(() =>
        ['overview', 'activity', 'community'].includes(detailUrl.searchParams.get('insight') ?? '')
          ? detailUrl.searchParams.get('insight')!
          : 'overview'
      )
    ),
    communitySource = $state(untrack(() => detailUrl.searchParams.get('source') ?? 'all')),
    reviewSource = $state(untrack(() => detailUrl.searchParams.get('source') ?? 'all')),
    period = $state<ProfilePeriod>(
      untrack(() => {
        const value = detailUrl.searchParams.get('period');
        return value === 'month' || value === 'year' ? value : 'all';
      })
    );
  const createResources = () => ({
    tmdb: createResource<MediaInsights | null>(null),
    trakt: createResource<MediaInsights | null>(null),
  });
  let resources = $state.raw(createResources());
  let insightsActive = $state(false), reviewsActive = $state(false), creditsActive = $state(false);
  const contextKey = $derived(JSON.stringify([item.id, invitation, page.data.user?.id ?? '']));
  let previousContext = untrack(() => contextKey);
  $effect(() => {
    const key = contextKey;
    untrack(() => {
      if (key === previousContext) return;
      previousContext = key;
      sources.forEach(source => resources[source].dispose());
      resources = createResources();
    });
  });
  const data = $derived({ tmdb: resources.tmdb.data, trakt: resources.trakt.data });
  const busy = $derived({
    tmdb: (canLoadPrivate || invitation) && (resources.tmdb.busy || (!resources.tmdb.ready && !resources.tmdb.error)),
    trakt: (canLoadPrivate || invitation) && (resources.trakt.busy || (!resources.trakt.ready && !resources.trakt.error)),
  });
  const errors = $derived({ tmdb: resources.tmdb.error, trakt: resources.trakt.error });
  reportFailure(()=>({text:errors.tmdb?`TMDB details for ${item.title} could not load. The saved title is still available.`:undefined,retry:()=>load('tmdb')}));
  reportFailure(()=>({text:errors.trakt?`Trakt details for ${item.title} could not load. The saved title is still available.`:undefined,retry:()=>load('trakt')}));
  const community = $derived(
    sources.filter((s) => communitySource === 'all' || s === communitySource)
  );
  const reviews = $derived(sources.filter((s) => reviewSource === 'all' || s === reviewSource));
  const reviewOptions = $derived(options.map(option => ({
    ...option,
    disabled: sources.filter(source => option.value === 'all' || source === option.value)
      .every(source => resources[source].ready && !data[source]?.reviews.length && (data[source]?.pages ?? 1) <= 1),
  })));
  const more = $derived(reviews.filter((s) => data[s] && data[s]!.page < data[s]!.pages));
  const neededSources = $derived.by(() => {
    const needed = new Set<Source>();
    if (!canLoadPrivate && !invitation) return [];
    if ((!section || section === 'insights') && insightsActive) {
      if (selection === 'overview') needed.add('tmdb');
      else if (selection === 'community') community.forEach(source => needed.add(source));
    }
    if ((!section || section === 'reviews') && reviewsActive) reviews.forEach(source => needed.add(source));
    // TMDB owns crew even when the cast was already hydrated with the page.
    if ((!section || section === 'credits') && creditsActive) needed.add('tmdb');
    return [...needed];
  });
  $effect(() => {
    const needed = neededSources, current = resources;
    untrack(() => sources.forEach(source => {
      const resource = current[source];
      if (!needed.includes(source)) resource.cancel();
      else if (!resource.ready && !resource.busy && !resource.error) void load(source);
    }));
  });
  async function load(source: Source, page = 1) {
    if (!canLoadPrivate && !invitation) return;
    const query = `source=${source}&page=${page}`;
    await resources[source].load(async signal => {
      if (!invitation) return api<MediaInsights | null>(`media/${item.id}/insights?${query}`, undefined, 'GET', {signal});
      const grant = encodeURIComponent(item.id.slice('invitation:'.length));
      const response = await fetch(`/api/share/insights/${grant}?${query}`, {signal});
      if (!response.ok) return null;
      return await response.json() as MediaInsights | null;
    }, {
      merge: (previous, next) => next && previous && page > 1
        ? { ...next, reviews: uniqueItems([...previous.reviews, ...next.reviews], review => review.id) }
        : next,
    });
  }
  onDestroy(() => sources.forEach(source => resources[source].dispose()));
  const credits = createCastSelection(() => ({
    url:detailUrl,people: cast,
    crew: data.tmdb?.crew ?? [],
    busy: busy.tmdb,
    layout: section ? 'grid' : 'row',
    href: !invitation && !section ? `/media/${item.id}?section=credits` : undefined,
  }));


  const people=(entries:CastMember[]):MediaCardPresentation[]=>entries.map(person=>{const roles=creditRoles(person.character);return {
    id:String(person.id),kind:'person',title:person.name,href:invitation ? '' : `/people/${person.id}`,
    entryId:invitation ? `cast:${person.id}` : undefined,poster:person.portrait,
    captionSubtitle:roles.preview+(roles.remaining?` · +${roles.remaining} roles`:'')+(roles.voice?' · Voice':''),
  };});
  const model=$derived<DetailRowsModel>({
    insights:{selection,select:value=>selection=value,activate:()=>insightsActive=true,
      href:invitation ? undefined : `/media/${item.id}?section=insights&insight=${selection}&source=${communitySource}&period=${period}`,
      tabs:[
        {value:'overview',label:'Overview',panels:[...overviewPanels(item.overview,data.tmdb?.facts??[]).map(panel=>panel.title==='Details'&&data.tmdb?.url?{...panel,footerLink:{href:data.tmdb.url,label:'View on TMDB ↗',external:true}}:panel),...(invitation ? [] : mediaOverviewPanels(item,members,seasons))]},
        ...(invitation ? [] : [{value:'activity',label:'Your activity',content:activity,filters:[{label:'Activity period',value:period,options:[{value:'all',label:'All time'},{value:'month',label:'Last 30 days'},{value:'year',label:'Last 365 days'}],change:(value:string)=>period=value as ProfilePeriod}]}]),
        {value:'community',label:'Community',panels:community.flatMap(source=>data[source]?communityPanels(data[source]!).map(panel=>invitation?{...panel,footerLink:undefined}:panel):[]),busy:community.some(source=>busy[source]),confirmed:community.every(source=>resources[source].ready),filters:[{label:'Community source',value:communitySource,options,change:value=>communitySource=value}]},
      ]},
    credits:{selection:credits.selection,select:value=>credits.selection=value,href:credits.href,activate:()=>creditsActive=true,hideEmpty:credits.selection==='cast'&&!data.tmdb?.crew.length,groups:[
      {value:'cast',label:'Cast',people:people(cast)},{value:'crew',label:'Crew',people:people(data.tmdb?.crew??[]),busy:busy.tmdb},
    ]},
    reviews:{selection:reviewSource,select:value=>reviewSource=value,options:reviewOptions,activate:()=>reviewsActive=true,href:invitation ? undefined : `/media/${item.id}?section=reviews&source=${reviewSource}`,
      items:reviews.flatMap(source=>(data[source]?.reviews??[]).map(review=>({...review,source:data[source]!.source}))),busy:reviews.some(source=>busy[source]),errors:[],
      more:more.length?()=>Promise.all(more.map(source=>load(source,data[source]!.page+1))):undefined},
  });
</script>
{#snippet activity()}{#if canLoadPrivate}<MediaActivity mediaId={item.id} {period} />{/if}{/snippet}
{@render children(model)}
