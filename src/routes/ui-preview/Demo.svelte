<script lang="ts">
  import { useMenuPreview } from '#lib/ui/controls/menu-preview.js';
  import { reportFailure } from '#lib/ui/client-context.js';
 import AvatarPicker from '#lib/ui/components/AvatarPicker.svelte';
 import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
 import AccountFields from '#lib/ui/components/AccountFields.svelte';
 import { availabilityControl } from '#lib/ui/controls/actions.js';
  import { tick, untrack } from 'svelte';
  import { page } from '$app/state';
  import type { IconName } from '#lib/ui/components/Icon.svelte';
  import type { MediaCardShape } from '#lib/ui/types.js';
  import { serviceTasks } from '#lib/providers/tasks.js';
  import { providePreviewPlayback } from '#lib/playback/context.svelte.js';
  providePreviewPlayback();
  const menuFixture = useMenuPreview();
  import { id,today,movie,show,episode,items,facts,days,journal,provider,job,music,track,menuPreviewItem,menuPreviewJob } from './demo/fixtures';
  let Avatar = $state<typeof import('#lib/ui/components/Avatar.svelte').default>(null!);
  let ChoiceGroup = $state<typeof import('#lib/ui/components/ChoiceGroup.svelte').default>(null!);
  let InlineField = $state<typeof import('#lib/ui/components/InlineField.svelte').default>(null!);
  let Field = $state<typeof import('#lib/ui/components/Field.svelte').default>(null!);
  let FormActions = $state<typeof import('#lib/ui/components/FormActions.svelte').default>(null!);
  let WorkListActions = $state<typeof import('#lib/ui/components/WorkListActions.svelte').default>(null!);
  let WorkActions = $state<typeof import('#lib/ui/components/WorkActions.svelte').default>(null!);

  let Toast = $state<typeof import('#lib/ui/components/Toast.svelte').default>(null!);
  let SettingsRow = $state<typeof import('#lib/ui/components/SettingsRow.svelte').default>(null!);
  let OperationProgress = $state<typeof import('#lib/ui/components/OperationProgress.svelte').default>(null!);
  let Brand = $state<typeof import('#lib/ui/components/Brand.svelte').default>(null!);
  let Button = $state<typeof import('#lib/ui/components/Button.svelte').default>(null!);
  let CollectionProjectionSettings = $state<typeof import('#lib/ui/components/CollectionProjectionSettings.svelte').default>(null!);
  let ConflictList = $state<typeof import('#lib/ui/components/ConflictList.svelte').default>(null!);
  let ConnectionCard = $state<typeof import('#lib/ui/components/ConnectionCard.svelte').default>(null!);

  let DetailCard = $state<typeof import('#lib/ui/components/DetailCard.svelte').default>(null!);
  let Dialog = $state<typeof import('#lib/ui/components/Dialog.svelte').default>(null!);
  let EmptyState = $state<typeof import('#lib/ui/components/EmptyState.svelte').default>(null!);
  let FactList = $state<typeof import('#lib/ui/components/FactList.svelte').default>(null!);
  let Header = $state<typeof import('#lib/ui/components/Header.svelte').default>(null!);
  let Icon = $state<typeof import('#lib/ui/components/Icon.svelte').default>(null!);
  let IntegrationSettings = $state<typeof import('#lib/ui/components/IntegrationSettings.svelte').default>(null!);
  let JobSchedule = $state<typeof import('#lib/ui/components/JobSchedule.svelte').default>(null!);
  let JobsSettings = $state<typeof import('#lib/ui/components/JobsSettings.svelte').default>(null!);
  let WorkMenu = $state<typeof import('#lib/ui/components/WorkMenu.svelte').default>(null!);
  let MediaActivity = $state<typeof import('#lib/ui/components/MediaActivity.svelte').default>(null!);
  let checked = $state(false);
  let MediaCard = $state<typeof import('#lib/ui/components/MediaCard.svelte').default>(null!);
  let MediaDetailRows = $state<typeof import('#lib/ui/components/MediaDetailRows.svelte').default>(null!);
  let MediaHero = $state<typeof import('#lib/ui/components/MediaHero.svelte').default>(null!);

  let MetadataEditor = $state<typeof import('#lib/ui/components/MetadataEditor.svelte').default>(null!);
  let MetricGrid = $state<typeof import('#lib/ui/components/MetricGrid.svelte').default>(null!);
  let StreamsPanel = $state<typeof import('#lib/ui/components/StreamsPanel.svelte').default>(null!);
  let FriendsPanel = $state<typeof import('#lib/ui/components/FriendsPanel.svelte').default>(null!);
  let ProgressBar = $state<typeof import('#lib/ui/components/ProgressBar.svelte').default>(null!);
  let ProgressiveBlur = $state<typeof import('#lib/ui/components/ProgressiveBlur.svelte').default>(null!);
  import BlurBackdrop from './BlurBackdrop.svelte';
  let ActivityHeader = $state<typeof import('#lib/ui/components/ActivityHeader.svelte').default>(null!);
  let PartyMenu = $state<typeof import('#lib/ui/components/PartyMenu.svelte').default>(null!);
  let PartyCard = $state<typeof import('#lib/ui/components/PartyCard.svelte').default>(null!);
  let IdentityCard = $state<typeof import('#lib/ui/components/IdentityCard.svelte').default>(null!);
  let FriendRoster = $state<typeof import('#lib/ui/components/FriendRoster.svelte').default>(null!);
  let NotificationInbox = $state<typeof import('#lib/ui/components/NotificationInbox.svelte').default>(null!);
  let NotificationToasts = $state<typeof import('#lib/ui/components/NotificationToasts.svelte').default>(null!);
  let Pagination = $state<typeof import('#lib/ui/components/Pagination.svelte').default>(null!);
  let PlaybackTimeline = $state<typeof import('#lib/ui/components/PlaybackTimeline.svelte').default>(null!);
  let ProfileEditor = $state<typeof import('#lib/ui/components/ProfileEditor.svelte').default>(null!);
  let ProfileRecap = $state<typeof import('#lib/ui/components/ProfileRecap.svelte').default>(null!);
  let ProviderAutomation = $state<typeof import('#lib/ui/components/ProviderAutomation.svelte').default>(null!);
  let QueueList = $state<typeof import('#lib/ui/components/QueueList.svelte').default>(null!);
  let TextLink = $state<typeof import('#lib/ui/components/TextLink.svelte').default>(null!);
  let Rating = $state<typeof import('#lib/ui/components/Rating.svelte').default>(null!);
  let RequestDialog = $state<typeof import('#lib/ui/components/RequestDialog.svelte').default>(null!);
  let RowFilter = $state<typeof import('#lib/ui/components/RowFilter.svelte').default>(null!);
  import { browseHeading } from '#lib/ui/headings.js';
  import { mediaTypeOptions } from '#lib/ui/filter-options.js';
  import { mediaOverviewPanels } from '#lib/ui/insights/media.js';
  import { profileActivityPanels, profileBreakdownPanels } from '#lib/ui/insights/profile.js';
  import { overviewPanels } from '#lib/ui/insights/overview.js';
  let Heading = $state<typeof import('#lib/ui/components/Heading.svelte').default>(null!);
  let RowStyleMenu = $state<typeof import('#lib/ui/components/RowStyleMenu.svelte').default>(null!);
  let SegmentedControl = $state<typeof import('#lib/ui/components/SegmentedControl.svelte').default>(null!);
  let Toggle = $state<typeof import('#lib/ui/components/Toggle.svelte').default>(null!);

  let DetailOverlay = $state<typeof import('#lib/ui/components/DetailOverlay.svelte').default>(null!);
  let MediaDetails = $state<typeof import('#lib/ui/components/MediaDetails.svelte').default>(null!);
  let MediaPage = $state<typeof import('#lib/ui/components/MediaPage.svelte').default>(null!);
  import { createMusicPage } from '#lib/ui/pages/music.svelte.js';
  import type { ComponentProps } from 'svelte';
  let RecommendAction = $state<typeof import('#lib/ui/components/RecommendAction.svelte').default>(null!);
  let ReactionActions = $state<typeof import('#lib/ui/components/ReactionActions.svelte').default>(null!);
  let SocialControls = $state<typeof import('#lib/ui/components/SocialControls.svelte').default>(null!);
  let Shelf = $state<typeof import('#lib/ui/components/Shelf.svelte').default>(null!);
  import type { ShelfConfig } from '#lib/ui/shelves/index.js';
  let { name, initialOpen = false, scenario = 'default' }: { name: string; initialOpen?: boolean; scenario?: string } = $props();
  let failure=$state(''),ready=$state(false),open=$state(untrack(() => initialOpen)),available=$state(false),number=$state(1),choice=$state('all'),mediaType=$state('all'),position=$state(1800);
  let styleMenu = $state<ReturnType<typeof RowStyleMenu>>();
  let shelfExample = $state('cards');
  let browseSurface = $state('watch');
  let pageExample = $state('screen');
  const musicPage = createMusicPage(() => ({ item: { ...music, workId: id }, connectionId: id, children: { items: [track], total: 1, nextOffset: null }, failure: '', page: 1, pages: 1 }), () => page.url);
  const pagePresentation = $derived<ComponentProps<typeof MediaPage>>(pageExample === 'music' ? {...musicPage.page,sections:[{key:'insights',title:'Insights',panels:musicPage.model.insights?.tabs[0].panels},...musicPage.rows.map(row=>({key:row.key,title:row.shelf.title??'',source:row.shelf.source}))]} : pageExample === 'collection'
    ? { collection: { items, selection: 'preview' }, context: 'home', sections: [{ key: 'titles', title: 'Your collection', items }] }
    : { details: true, item: movie, sections: [{ key: 'insights', title: 'Overview', panels: mediaOverviewPanels(movie) }, { key: 'related', title: 'Related titles', items }] });
  const shelfExamples: { value: string; label: string; description: string; source?: ShelfConfig }[] = [
    { value: 'cards', label: 'Cards', description: 'One row with local type and availability filters.' },
    { value: 'library', label: 'Library / Collection', description: 'The same shelf with a library source and server-backed filters.', source: { type: 'library', surface: 'watch', collection: true } },
    { value: 'progress', label: 'Progress', description: 'The same shelf with a progress source.', source: { type: 'progress' } },
    { value: 'list', label: 'Ordered list', description: 'The same shelf with list membership and ordering actions.', source: { type: 'list', title: 'Ordered list', view: id } },
    { value: 'credits', label: 'Person credits', description: 'The same shelf with credit filters and role details.', source: { type: 'credits', title: 'Person credits', personId: 1 } },
    { value: 'search', label: 'Search', description: 'The same shelf with search results.', source: { type: 'search', surface: 'watch', query: 'preview', items } },
    { value: 'journal', label: 'Grouped history', description: 'One shelf per activity group, using the same renderer.', source: { type: 'journal', items: journal, today } },
  ];
  const example = $derived(shelfExamples.find(option => option.value === shelfExample)!);
  function openStyleMenu() { styleMenu?.openAt({ x: 24, y: 84 }); }
  const options=[{value:'all',label:'All'},{value:'watching',label:'Watching'},{value:'completed',label:'Completed'}];
  const loaders = import.meta.glob<{default: any}>('/src/lib/ui/components/*.svelte');
  const recipes: Record<string,string[]> = {"PersistentPlayer":[],"SyncedControls":[],"OperationProgress":["OperationProgress","Button"],"SettingsRow":["SettingsRow","Button"],"Toast":["Toast","Button"],"AvatarPicker": ["Avatar", "Button", "Field", "RowFilter"], "AccountFields": ["Field"], "PartyCard": ["PartyCard", "Button", "PlaybackTimeline"], "ActivityHeader": ["ActivityHeader"], "ProgressBar": ["ProgressBar"], "ProgressiveBlur": ["ProgressiveBlur"], "IdentityCard": ["Avatar", "Button", "IdentityCard"], "FriendsPanel": ["Button", "FriendsPanel"], "StreamsPanel": ["Button", "StreamsPanel"], "FriendRoster": ["Button", "FriendRoster"], "NotificationInbox": ["Button", "NotificationInbox"], "RecommendAction": ["Button", "RecommendAction"], "ReactionActions": ["Button", "ReactionActions"], "SocialControls": ["Button", "SocialControls"], "Brand": ["Brand", "Button"], "Button": ["Button"], "CollectionProjectionSettings": ["Button", "CollectionProjectionSettings"], "ConflictList": ["Button", "ConflictList"], "ConnectionCard": ["Button", "ConnectionCard"], "DetailCard": ["Button", "DetailCard", "Shelf"], "Dialog": ["Button", "Dialog"], "EmptyState": ["Button", "EmptyState"], "FactList": ["Button", "FactList"], "Heading": ["Button", "Heading", "RowFilter"], "Header": ["Button", "Header"], "Icon": ["Button", "Icon"], "IntegrationSettings": ["Button", "IntegrationSettings"], "JobSchedule": ["Button", "JobSchedule"], "JobsSettings": ["Button", "JobsSettings"], "WorkMenu": ["Button", "WorkMenu"], "MediaActivity": ["Button", "MediaActivity"], "MediaCard": ["Button", "MediaCard"], "MediaDetailRows": ["Button", "MediaDetailRows"], "MediaDetails":["MediaDetails"],"DetailOverlay":["DetailOverlay","MediaDetails","Button"], "MediaPage": ["Button", "MediaPage", "RowFilter"], "MediaHero": ["Button", "MediaHero"], "MetadataEditor": ["Button", "MetadataEditor"], "MetricGrid": ["Button", "MetricGrid"], "NotificationToasts": ["Button", "NotificationToasts"], "Pagination": ["Button", "Pagination"], "PlaybackTimeline": ["Button", "PlaybackTimeline"], "ProfileEditor": ["Button", "ProfileEditor"], "ProfileRecap": ["Button", "ProfileRecap"], "ProviderAutomation": ["Button", "ProviderAutomation"], "QueueList": ["Button", "QueueList"], "TextLink": ["TextLink"], "Rating": ["Button", "Rating"], "RequestDialog": ["Button", "RequestDialog"], "RowFilter": ["Button", "RowFilter"], "RowStyleMenu": ["Button", "RowStyleMenu"], "SegmentedControl": ["Button", "SegmentedControl"], "Toggle": ["Toggle"], "Shelf": ["Button", "RowFilter", "Shelf"], "Avatar": ["Button", "Avatar"], "ChoiceGroup": ["Button", "ChoiceGroup"], "Field": ["Button", "Field"], "InlineField": ["InlineField"], "FormActions": ["Button", "FormActions"], "WorkActions": ["Button", "WorkActions"], "PartyMenu": ["Button", "PartyMenu"], "WorkListActions": ["Button", "WorkListActions"]};
  $effect(() => {
    const selected = name;
    ready = false;
    failure = '';
    let cancelled = false;
    void Promise.all((recipes[selected] ?? []).map(async component => {
      const module = await loaders[`/src/lib/ui/components/${component}.svelte`]();
      if (cancelled) return;
      switch(component) {
        case 'Avatar': Avatar = module.default; break;
        case 'ChoiceGroup': ChoiceGroup = module.default; break;
        case 'InlineField': InlineField = module.default; break;
        case 'Field': Field = module.default; break;
        case 'FormActions': FormActions = module.default; break;
        case 'WorkActions': WorkActions = module.default; break;
        case 'WorkListActions': WorkListActions = module.default; break;

        case 'Toast': Toast = module.default; break;
        case 'SettingsRow': SettingsRow = module.default; break;
        case 'OperationProgress': OperationProgress = module.default; break;
        case 'Brand': Brand = module.default; break;
        case 'Button': Button = module.default; break;
        case 'CollectionProjectionSettings': CollectionProjectionSettings = module.default; break;
        case 'ConflictList': ConflictList = module.default; break;
        case 'ConnectionCard': ConnectionCard = module.default; break;

        case 'DetailCard': DetailCard = module.default; break;
        case 'Dialog': Dialog = module.default; break;
        case 'EmptyState': EmptyState = module.default; break;
        case 'FactList': FactList = module.default; break;
        case 'Header': Header = module.default; break;
        case 'Icon': Icon = module.default; break;
        case 'IntegrationSettings': IntegrationSettings = module.default; break;
        case 'JobSchedule': JobSchedule = module.default; break;
        case 'JobsSettings': JobsSettings = module.default; break;
        case 'WorkMenu': WorkMenu = module.default; break;
        case 'MediaActivity': MediaActivity = module.default; break;
        case 'MediaCard': MediaCard = module.default; break;
        case 'MediaDetailRows': MediaDetailRows = module.default; break;
        case 'MediaHero': MediaHero = module.default; break;

        case 'MetadataEditor': MetadataEditor = module.default; break;
        case 'MetricGrid': MetricGrid = module.default; break;
        case 'StreamsPanel': StreamsPanel=module.default;break;
        case 'FriendsPanel': FriendsPanel=module.default;break;
        case 'ProgressBar': ProgressBar=module.default;break;
        case 'ProgressiveBlur': ProgressiveBlur=module.default;break;
        case 'ActivityHeader': ActivityHeader=module.default;break;
        case 'PartyMenu': PartyMenu=module.default;break;
        case 'PartyCard': PartyCard=module.default;break;
        case 'IdentityCard': IdentityCard=module.default;break;
        case 'FriendRoster': FriendRoster=module.default;break;
        case 'NotificationInbox': NotificationInbox=module.default;break;
        case 'NotificationToasts': NotificationToasts = module.default; break;
        case 'Pagination': Pagination = module.default; break;
        case 'PlaybackTimeline': PlaybackTimeline = module.default; break;
        case 'ProfileEditor': ProfileEditor = module.default; break;
        case 'ProfileRecap': ProfileRecap = module.default; break;
        case 'ProviderAutomation': ProviderAutomation = module.default; break;
        case 'QueueList': QueueList = module.default; break;
        case 'TextLink': TextLink = module.default; break;
        case 'Rating': Rating = module.default; break;
        case 'RequestDialog': RequestDialog = module.default; break;
        case 'RowFilter': RowFilter = module.default; break;
        case 'Heading': Heading = module.default; break;
        case 'RowStyleMenu': RowStyleMenu = module.default; break;
        case 'SegmentedControl': SegmentedControl = module.default; break;
        case 'Toggle': Toggle = module.default; break;

        case 'DetailOverlay': DetailOverlay = module.default; break;
        case 'MediaDetails': MediaDetails = module.default; break;
        case 'MediaPage': MediaPage = module.default; break;
        case 'RecommendAction': RecommendAction = module.default; break;
        case 'ReactionActions': ReactionActions = module.default; break;
        case 'SocialControls': SocialControls = module.default; break;
        case 'Shelf': Shelf = module.default; break;
      }
    })).then(() => { if(!cancelled) ready = true; }).catch(error => { if(!cancelled) failure = error instanceof Error ? error.message : 'Preview could not load.'; });
    return () => { cancelled = true; };
  });
  $effect(() => {
    if (ready && name === 'RowStyleMenu' && initialOpen) void tick().then(openStyleMenu);
  });
  reportFailure(()=>failure);
</script>

<div class="demo" onsubmitcapture={event => event.preventDefault()} onclickcapture={event => { const link = (event.target as Element).closest('a'); if(link && !link.hasAttribute('data-preview-navigation'))event.preventDefault(); }} class:header-demo={name==='Header'}>
  {#if ready}
    {#if ['StreamsPanel','FriendsPanel','NotificationInbox','Dialog','MetadataEditor','RequestDialog'].includes(name)}
      <Button  onclick={() => open = true}>Open example</Button>
    {/if}
    {#if name==='AvatarPicker'}<AvatarPicker name="Coast" choices={scenario==='connected'?[{id,provider:'jellyfin',name:'Preview Jellyfin'}]:[]} />
    {:else if name==='AccountFields'}<form class="stack"><AccountFields /></form>
    {:else if name==='Avatar'}<Avatar name="Alice" /><Avatar name="Sam" size={48} />
    {:else if name==='ChoiceGroup'}<Button menu label="Choose"><ChoiceGroup label="Status" value={choice} {options} change={value=>choice=value ?? 'all'} /></Button>
    {:else if name==='InlineField'}<AuthSurface><InlineField label="Username" icon="user"><input placeholder="Username" /></InlineField></AuthSurface>
    {:else if name==='Field'}{#if scenario==='select'}<Field label="Language"><select><option>English</option><option>French</option></select></Field>
      {:else if scenario==='file'}<Field label="Profile image"><input type="file" accept="image/*" /></Field>
      {:else if scenario==='range'}<Field label="Vertical position"><input type="range" min="0" max="100" value="50" /></Field>
      {:else if scenario==='checkbox'}<label class="check"><input type="checkbox" checked />Show unavailable titles</label>
      {:else}<Field label="Username" hint={scenario==='invalid'?'Use at least three characters.':'Case insensitive'}><input value={scenario==='invalid'?'ab':'coast'} minlength="3" aria-invalid={scenario==='invalid'} /></Field>{/if}
    {:else if name==='FormActions'}<FormActions cancel={()=>{}}><Button>Save</Button></FormActions>
    {:else if name==='WorkActions'}<Button menu label="Personal actions"><WorkActions section="social" workId={id} /><WorkActions section="relationships" workId={id} controls={[{item:true,icon:'plus',text:'Add to Collection'}]} /></Button>
    {:else if name==='RecommendAction'}<Button menu label="Media actions"><RecommendAction workId={id} /></Button>
    {:else if name==='ReactionActions'}<ReactionActions targetId={id} />
    {:else if name==='SocialControls'}<SocialControls friends={[{username:'Alice',status:'online'},{username:'Sam',status:'away'},{username:'Taylor',status:'busy'}]} total={7} />
    {:else if name==='Brand'}
      <Brand /><Brand compact size={44} />
    {:else if name==='Button'}

      {#if scenario==='menu'}
        <Button menu text="Options" label="Options">
          <Button item icon="heart" {checked} keepOpen onclick={()=>checked=!checked}>Favourite</Button>
          <Button menu label="More options" icon="list"><Button item icon="bookmark">Watchlist</Button></Button>
        </Button>
      {:else if scenario==='navigation'}
        <AuthSurface anchor><Button size="segment" icon="arrowLeft" label="Back"/></AuthSurface>
      {:else}
      <div class="stack">
        <div class="row"><Button disabled={scenario==='disabled'||scenario==='busy'} pressed={scenario==='pressed'}>{scenario==='busy'?'Saving…':'Text'}</Button><Button icon="plus" label="Icon only" /><Button icon="plus">Icon + text</Button><Button emphasis="subtle">Subtle</Button><Button danger>Destructive</Button></div>
        <div class="row"><Button fallback>Blur fallback</Button><Button {...availabilityControl(available,value=>available=value)} /><Button menu text="Action menu" label="Action menu"><Button item icon="heart" checked>Favourite</Button><Button item icon="bookmark">Watchlist</Button><Button menu label="More actions" icon="list"><Button item icon="plus">Add to list</Button><Button item disabled disabledReason="This example is unavailable">Unavailable action</Button></Button><Button item danger icon="close">Remove</Button></Button></div>
      </div>
      {/if}

    {:else if name==='CollectionProjectionSettings'}
      <CollectionProjectionSettings connectionId={id} settings={{collectionProjection:{enabled:false,source:"collected"}}} sources={[{id,name:"Preview server"}]} />
    {:else if name==='ConflictList'}
      <ConflictList conflicts={[{id,mediaId:id,title:movie.title,source:"Jellyfin",action:"watched",value:true,positionSeconds:null,durationSeconds:null,occurredAt:today,reason:"Demo conflicting watch state",localValue:{value:false},remoteValue:{value:true}}]} />
    {:else if name==='ConnectionCard'}
      <ConnectionCard provider={{id,name:provider.name,provider:"jellyfin",configured:true,connection:scenario==='disconnected'?null:{id,username:"preview",status:"connected",settings:{}}}} />
    {:else if name==='DetailCard'}

      <DetailCard title="Detail card" description="Optional description"><p>Existing detail card body.</p>{#snippet footer()}Supporting footer{/snippet}</DetailCard>
      <Shelf title="Media insights" size="panel" panels={mediaOverviewPanels(movie)} />
      <Shelf title="Profile insights" size="panel" panels={[...profileActivityPanels(days,today,'month'),...profileBreakdownPanels([{name:'Drama',count:8,filter:'Drama'}],[{value:4,count:6}],'month')]} />
      <Shelf title="Metadata overview" size="panel" artworkOptions={false} panels={overviewPanels('Demo overview.',facts)} />

    {:else if name==='Dialog'}
      <Dialog bind:open title="Preview dialog"><p>{scenario==='long'?'Existing dialog with scrolling and focus management. '.repeat(60):'Existing dialog with scrolling and focus management.'}</p><Button onclick={()=>open=false}>Close</Button></Dialog>
    {:else if name==='EmptyState'}
      <EmptyState title="Nothing here yet" description="Items will appear here when you add them." />
    {:else if name==='FactList'}
      <FactList items={facts} />
    {:else if name==='Heading'}

      <Heading variant="page" title="Page heading" description="Optional description for this page." />
      <Heading title="Row heading" href="#" selection={{label:'Example selection',value:'all',options:[{value:'all',label:'All'},{value:'saved',label:'Saved'}],change:()=>{}}}>{#snippet previous()}<Button size="icon" icon="left" label="Previous row page" disabled={number<=1} onclick={()=>number--}/>{/snippet}{#snippet controls()}<RowFilter groups={[{label:'Availability',value:'all',options:[{value:'all',label:'All titles'},{value:'available',label:'Available only'}],change:()=>{}}]}/>{/snippet}{#snippet next()}<Button size="icon" icon="right" label="Next row page" disabled={number>=5} onclick={()=>number++}/>{/snippet}</Heading>
      <Heading variant="title" title="Title only" href="#" />
      <Heading {...browseHeading('watch',{experimentalMusic:true,experimentalGaming:true,experimentalBooks:true,experimentalComics:true})} selection={{...browseHeading('watch',{experimentalMusic:true,experimentalGaming:true,experimentalBooks:true,experimentalComics:true}).selection!,value:browseSurface,change:value=>browseSurface=value}} />

    {:else if name==='Header'}
      <Header user={{username:"preview",role:menuFixture?.conditions.admin===false?"user":"admin"}} unread={2} />
    {:else if name==='Icon'}
      <div class="row">{#each ["play","pause","heart","star","bookmark","filter","user","library","search","more","left","right","settings","volume"] as name}<div class="icon-sample"><Icon name={name as IconName} /><small>{name}</small></div>{/each}</div>
    {:else if name==='IntegrationSettings'}
      <IntegrationSettings providers={[{...provider,enabled:menuFixture?.conditions.integrationEnabled ?? provider.enabled}]} experimentalGaming />
    {:else if name==='JobSchedule'}
      <JobSchedule {provider} task={(menuFixture?.conditions.benchmark?{...serviceTasks("jellyfin")[0],id:"benchmark",title:"Benchmark",kinds:["benchmark.run"]}:serviceTasks("jellyfin")[0])} jobs={[menuFixture?{...menuPreviewJob(menuFixture.conditions),kind:menuFixture.conditions.benchmark?"benchmark.run":serviceTasks("jellyfin")[0].kinds[0]}:job]} />
    {:else if name==='JobsSettings'}
      <JobsSettings providers={[provider]} actions={[job]} />
    {:else if name==='WorkListActions'}
      <WorkListActions workId={id} select={async()=>{}} />
    {:else if name==='WorkMenu'}
      <WorkMenu item={menuPreviewItem(scenario, menuFixture?.conditions)} menuOnly showTrigger />
    {:else if name==='MediaActivity'}
      <MediaActivity mediaId={id} period="month" />
    {:else if name==='MediaCard'}
      <a href="/ui-preview/media-cards" data-preview-navigation>Open media card playground</a>
      <div class="card-examples">{#each ["poster","square","circle","fanart","banner"] as shape}<div><MediaCard item={movie} shape={shape as MediaCardShape} /><small>{shape}</small></div>{/each}<div><MediaCard item={{...movie,captionActor:{username:"preview"},captionSubtitle:"Watched 3 episodes",captionActivity:{id:movie.id,kind:"watch",dateKnown:true,occurredAt:new Date().toISOString(),action:"Watched",detail:"3 episodes"}}} shape="fanart" /><small>Friend activity</small></div><div><MediaCard item={episode} shape="fanart">
        {#snippet captionAction()}<Button size="icon" icon="check" pressed={checked} label={checked?'Mark unwatched':'Mark watched'} onclick={()=>checked=!checked}/>{/snippet}
        {#snippet body()}<p>{episode.overview}</p>{/snippet}
        {#snippet footer()}<time datetime={today}>1 Oct 2026</time>{/snippet}
      </MediaCard><small>Episode · body and footer</small></div></div>

    {:else if name==='MediaDetailRows'}
      <MediaDetailRows model={{insights:{selection:choice,select:value=>choice=value, tabs:[{value:'all',label:'Overview',panels:mediaOverviewPanels(show,[episode])},{value:'activity',label:'Your activity',panels:overviewPanels('Your progress and history appear here.',facts)}]}}} />
    {:else if name==='DetailOverlay'}<Button onclick={()=>open=true}>Open media details</Button><DetailOverlay bind:open editions={[{value:'theatrical',label:'Theatrical'},{value:'extended',label:'Extended Edition'}]}><MediaDetails view={{item:movie}} model={{insights:{selection:'overview',tabs:[{value:'overview',label:'Overview',panels:mediaOverviewPanels(movie)}]}}} /></DetailOverlay>
    {:else if name==='MediaDetails'}<MediaDetails view={{item:movie}} model={{insights:{selection:'overview',tabs:[{value:'overview',label:'Overview',panels:mediaOverviewPanels(movie)}]}}} />
    {:else if name==='MediaPage'}
      <RowFilter selection groups={[{label:"Page example", value:pageExample, options:[{value:'screen',label:'Film / TV'},{value:'music',label:'Music'},{value:'collection',label:'Collection'}], change:value => { pageExample = value; }}]} />
      {#key pageExample}<MediaPage {...pagePresentation} />{/key}
    {:else if name==='MediaHero'}
      <MediaHero item={scenario==='collection'?undefined:scenario==='show'?show:scenario==='missing-art'?{...movie,poster:null,backdrop:null}:movie} collection={scenario==='collection'?{items,selection:'preview'}:undefined} />
    {:else if name==='MetadataEditor'}
      <MetadataEditor bind:open mediaId={id} admin />
    {:else if name==='MetricGrid'}
      <MetricGrid items={[{label:"Watches",value:12},{label:"Hours",value:34},{label:"Status",value:"Watching",text:true}]} />
    {:else if name==='StreamsPanel'}
      <p class="small quiet">Non-approved · stream card arrangement pending visual review.</p>
      <StreamsPanel bind:open />
    {:else if name==='FriendsPanel'}<FriendsPanel bind:open />
    {:else if name==='ProgressBar'}<div style="height:6px"><ProgressBar progress={0.42}/></div>
    {:else if name==='ProgressiveBlur'}
      <BlurBackdrop>
        {#if scenario === 'gradient-only'}
          <ProgressiveBlur size="78%" radius={0} tint="linear-gradient(to right, #2563eb, #9d38d2, #fc7151)" />
        {:else if scenario === 'tinted'}
          <ProgressiveBlur size="78%" tint="linear-gradient(to right, #2437a6, #943cd0, #f84d80)" />
        {:else}
          <ProgressiveBlur size="78%" />
        {/if}
      </BlurBackdrop>
    {:else if name==='ActivityHeader'}<ActivityHeader username="Alice">{#snippet trailing()}12:34{/snippet}</ActivityHeader>
    {:else if name==='IdentityCard'}
      <IdentityCard progress={0.42} background={movie.backdrop} label="Identity card preview">
        {#snippet identity()}<Avatar name="Alice" size={40} status="online"/>{/snippet}
        {#snippet title()}Alice{/snippet}
        {#snippet details()}<p class="small">Watching · {movie.title}</p>{/snippet}
        {#snippet actions()}<Button menu label="Actions for Alice"><Button item icon="user">Profile</Button></Button>{/snippet}
      </IdentityCard>
    {:else if name==='PartyMenu'}
      <PartyMenu demoRoom={{id,createdAt:new Date().toISOString(),hostId:id,mediaId:null,mediaType:'audio',edition:'',durationSeconds:0,positionSeconds:0,paused:true,bufferingPaused:false,bufferingPolicy:'together',settings:{playback:'host',controllers:[],invitations:'host',acceptInvites:true,readyCheck:true,hostDisconnect:'wait',queue:'host'},queue:[],queueIndex:0,queueItems:[],revision:1,updatedAt:new Date().toISOString(),serverTime:new Date().toISOString(),ended:false,participants:[{userId:id,username:'Alice',avatar:null,joined:true,buffering:false,online:true,ready:true,unavailable:false}]}} />
    {:else if name==='PartyCard'}
      <PartyCard inParty background={movie.backdrop} members={[{userId:id,username:'Alice',joined:true},{userId:'bob',username:'Bob',joined:false}]} label="Party card preview">
        {#snippet memberActions(member)}<Button item icon="user">Profile</Button>{#if member.userId!==id}<Button item danger>Kick</Button>{/if}{/snippet}
        {#snippet actions()}<Button size="icon" icon="close" label="Leave party" title="Leave party"/><Button menu icon="settings" iconSize={18} size="icon" label="Party options"><Button item danger>End party</Button></Button>{/snippet}
        {#snippet footer()}<PlaybackTimeline mediaId={movie.id} title={movie.title} detail="Movie" artwork={movie.poster} current={42} duration={100}/>{/snippet}
      </PartyCard>
    {:else if name==='FriendRoster'}<FriendRoster userId={id} friends={[{id,userId:id,username:'Alice',state:'accepted',requestedBy:id,avatar:null,canCompare:true,activityStatus:'online',backgroundArtwork:movie.backdrop??undefined}]} act={()=>{}} />
    {:else if name==='NotificationInbox'}<NotificationInbox bind:open />
    {:else if name==='NotificationToasts'}
      <NotificationToasts notifications={[{id,title:"Preview notification",body:"Demo notification; nothing has changed.",level:"persistent",readAt:null,toastHiddenAt:null,createdAt:today}]} />
    {:else if name==='Pagination'}
      <Pagination page={number} pages={5} onchange={(value)=>number=value} label="Preview pages" />
    {:else if name==='PlaybackTimeline'}
      <PlaybackTimeline mediaId={id} title={movie.title} detail="2026 · Movie" current={position} duration={6600} onseek={(value)=>position=value} />
    {:else if name==='ProfileEditor'}
      <ProfileEditor bind:open profile={{displayName:"Preview profile",bio:"A demo profile."}} username="preview">
        {#snippet children(fields)}
          <div class="stack">
            {#if fields}
              {@render fields.avatar()}
              {@render fields.title()}
              {@render fields.bio()}
              <div class="row">{@render fields.actions()}</div>
            {:else}
              <h2>Preview profile</h2>
              <p>A demo profile.</p>
              <Button size="hero" onclick={() => open = true}>Edit</Button>
            {/if}
          </div>
        {/snippet}
      </ProfileEditor>
    {:else if name==='ProfileRecap'}
      <ProfileRecap movies={8} episodes={14} seasons={2} previousCount={17} period="month" />
    {:else if name==='ProviderAutomation'}
      <ProviderAutomation instance={provider} />
    {:else if name==='QueueList'}
      <QueueList actions={[menuFixture?menuPreviewJob(menuFixture.conditions):job]} />
    {:else if name==='TextLink'}<TextLink href={`/media/${id}`} text="Preview title"/>
    {:else if name==='Rating'}
      <Rating mediaId={id} value={4} />
    {:else if name==='RequestDialog'}
      <RequestDialog bind:open item={scenario==='show'?show:movie} initial4k={scenario==='four-k'} options={scenario==='empty'?[]:[{id,name:'Preview request server',variants:{standard:{serverId:1,requestable:true,available:false,requested:false,seasons:scenario==='show'?[{number:1,requested:false,mine:false,available:false},{number:2,requested:true,mine:false,available:false},{number:3,requested:false,mine:false,available:true}]:[]},fourK:{serverId:2,requestable:true,available:false,requested:false,seasons:[]}}}]} />
    {:else if name==='RowFilter'}
      <RowFilter groups={[{label:"Media type", value:mediaType, options:mediaTypeOptions({experimentalMusic:true,experimentalGaming:true}), change:value=>mediaType=value}, {label:"Preview filter", value:choice, options:options, change:(value)=>choice=value}]} />
    {:else if name==='RowStyleMenu'}
      <p class="small">Opened from a shelf heading by right-click, long-press or Shift+F10.</p>
      <Button  onclick={openStyleMenu}>Open style menu</Button>
      <RowStyleMenu bind:this={styleMenu} title="Preview row" artworkOptions={menuFixture?.conditions.artwork ?? true} />
    {:else if name==='SegmentedControl'}
      <SegmentedControl label="Preview segments" bind:value={choice} {options} />
    {:else if name==='Toggle'}
      <div class="row">
        <Toggle label="Preview switch, initially off" />
        <Toggle label="Preview switch, initially on" checked />
      </div>
    {:else if name==='Toast'}
      <Toast text={scenario==='error'?'A source is unavailable.':'Changes saved.'} kind={scenario==='error'?'error':'info'} actionLabel={scenario==='error'?'Retry':'Undo'} onaction={()=>{}} ondismiss={()=>{}} />
    {:else if name==='SettingsRow'}
      <SettingsRow title="Social" description="Friends, recommendations and shared activities." reason={scenario==='unavailable'?'Unavailable in installation settings. Your choice is remembered.':undefined}><input type="checkbox" aria-label="Social" bind:checked={available} disabled={scenario==='unavailable'} /></SettingsRow>
    {:else if name==='OperationProgress'}
      <OperationProgress label="Importing history" processed={scenario==='zero'?0:scenario==='complete'?100:42} total={scenario==='unknown'?null:scenario==='zero'?0:100} />
    {:else if name==='Shelf'}
      <RowFilter selection groups={[{label:"Shelf example", value:shelfExample, options:shelfExamples, change:value => { shelfExample = value; }}]} />
      <p class="small">{example.description}</p>
      {#key shelfExample}<Shelf title="Preview shelf" {items} source={example.source} filterBy={example.source ? 'none' : 'type'} />{/key}
    {/if}
  {/if}
</div>

<style>
  /* Fixed chrome stays within inline examples; dialogs open only on request. */
  .demo { padding:24px; position:relative; contain:layout; min-height:360px;width:100%;display:grid;justify-items:center;align-content:safe center;gap:16px; }
  .header-demo { padding:0; }
  .demo :global(.row) { flex-wrap:wrap; }
  .demo :global(.content) { padding:24px; }
  .demo :global(.hero) { min-height:520px; }
  .card-examples { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:20px; }
  .icon-sample { display:grid; justify-items:center; gap:8px; padding:10px; }
</style>
