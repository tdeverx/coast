<script>
  // Mount the same route or component in both builds. Only data, router and client
  // dependencies are supplied here. Proposed changes belong in after.mjs.
  import { providePreviewClient } from '#lib/ui/client-context';
  import { providePreviewPlayback } from '#lib/playback/context.svelte';
  import { page, goto } from './fixture.svelte.js';
  import { createPreviewTransport, id as key, movie, show, episode, provider, job, menuPreviewItem } from '../../../src/routes/ui-preview/demo/fixtures';
  import { settingsPreviewData } from '../../../src/routes/ui-preview/demo/settings';
  import { analyticsPreview } from '../../../src/routes/ui-preview/demo/analytics';
  import Discover from '../../../src/routes/discover/+page.svelte';
  import { serviceTasks } from '#lib/providers/tasks';
  import { initialTraktSync } from '#lib/providers/trakt/access';
  import { cardLayoutKey } from '#lib/ui/cards/layout';
  import { mediaOverviewPanels } from '#lib/ui/insights/media';
  import SettingsEditor from '#lib/settings/redesign/SettingsEditor.svelte';
  import BrowseSidebar from '#lib/ui/panels/BrowseSidebar.svelte';
  import CardLayoutEditor from '#lib/ui/cards/editor/CardLayoutEditor.svelte';
  import Onboarding from '../../../src/routes/onboarding/+page.svelte';
  import Setup from '../../../src/routes/setup/+page.svelte';
  import LoginBackdrop from '#lib/auth/ui/LoginBackdrop.svelte';
  import Login from '../../../src/routes/login/+page.svelte';
  import ForYou from '../../../src/routes/for-you/+page.svelte';
  import PlanAction from '#lib/planning/PlanAction.svelte';
  import Planning from '../../../src/routes/planning/+page.svelte';
  import ConnectionCard from '#lib/ui/components/ConnectionCard.svelte';
  import JobSchedule from '#lib/ui/components/JobSchedule.svelte';
  import WorkMenu from '#lib/ui/components/WorkMenu.svelte';
  import Shelf from '#lib/ui/components/Shelf.svelte';
  import NotificationInbox from '#lib/ui/components/NotificationInbox.svelte';
  import NextEpisodeScreen from '#lib/ui/components/NextEpisodeScreen.svelte';
  import ReportView from '#lib/analytics/ReportView.svelte';

  const {id,state:s}=$props();
  const [name,scenario] = ({
    empty:['pages.browse','empty'], dialogs:['WorkMenu','list-entry'], feedback:['NotificationInbox','normal'],
    sidebars:['settings.sidebar','appearance'], personalise:['editor.personalise','editor'],
    providers:['ConnectionCard','connected'], player:['PersistentPlayer','postplay']
  })[id] ?? [id,'normal'];
  const transport=createPreviewTransport(name,scenario);
  const discover=createPreviewTransport('pages.browse','discover');
  const client=providePreviewClient(async (input, init)=>{
    const path=String(input);
    if(page.url.pathname==='/discover')return discover(input,init);
    if(id==='timestamp-test' && init?.method && init.method!=='GET'){
      window.coastTestPlan=JSON.parse(String(init.body));
      return Response.json({});
    }
    if(path.endsWith('/source-preview'))return Response.json({accounts:[],id:key});
    if(path.endsWith('/history-preview'))return Response.json({
      id:'history-'+key,destination:connection.connection.username,eligible:4,existing:1,undated:2,conflicts:1,waiting:0
    });
    if(init?.method && init.method!=='GET' && ['providers','dialogs','sidebars'].includes(id)){
      if(id==='providers'&&s===2||id==='sidebars'&&s===2)await new Promise(resolve=>setTimeout(resolve,1800));
      return Response.json({});
    }
    return transport(input,init);
  });
  providePreviewPlayback();

  const category=['elements','components','compositions'][s];
  let open=$state(true),medium=$state('watch'),target=$state(id==='reference'?'/settings/ui-reference?section='+category:'/settings/appearance');
  let layouts={},retry=$state(false),skipped=$state(false);
  const settings=$derived(settingsPreviewData(target));
  const providerType=id==='providers'&&s===1?'trakt':'jellyfin';
  const connection={id:key,name:providerType==='trakt'?'Trakt':'Jellyfin',provider:providerType,configured:true,
    connection:{id:key,username:'Morgan',accountGeneration:key,status:'connected',settings:{}}};
  const service={id:key,name:'Home server'};
  const step=$derived(page.url.searchParams.get('step')??'services');
  const linked=$derived(page.url.searchParams.has('linked'));
  const choiceFixture=$derived(page.url.searchParams.has('service-choices'));
  const serviceSetup=$derived({
    services:choiceFixture?[service,{id:'second-jellyfin',name:'Second Jellyfin server'}]:[service],
    traktServices:choiceFixture?[{id:key,name:'Trakt'},{id:'second-trakt',name:'Second Trakt service'}]:[{id:key,name:'Trakt'}],
    allowServerUrl:choiceFixture,connections:{sync:initialTraktSync(),traktName:'',traktId:key}
  });
  const artwork='/docs/screenshots/the-magicians.jpg';
  const titles=[movie,show,episode].map(item=>({...item,poster:artwork,backdrop:artwork}));
  const list={type:'list',layout:'grid',view:show.id,title:'Weekend list',custom:true,profile:s?undefined:'Morgan',
    initial:{selected:{playlist:false,name:'Weekend list'},items:titles,page:1,pages:1,total:3,kind:'all',scope:'all',filter:'all'},
    ondelete:s?()=>goto('/lists'):undefined};
  const report={...analyticsPreview(null,'sparse',false),title:'Searches',highlights:[],
    metrics:[{label:'Submitted searches',value:'0'},{label:'Zero-result searches',value:'0'},{label:'Partial search results',value:'0'}],
    groups:[{title:'Retained searches',items:[{label:'Magicians',value:'1 searches'}]}]};
  function save(target,layout) {
    const name=cardLayoutKey(target);
    if(layout)layouts[name]=layout;else delete layouts[name];
    return Promise.resolve({...layouts});
  }
</script>

{#if id==='timestamp-test'}
  <PlanAction workId={key} title={movie.title} bind:open/>
{:else if id==='sidebars'||id==='reference'}
  {#if id==='sidebars'&&s===0}
    <BrowseSidebar id="browse" {open} onclose={()=>open=false} signedIn {medium} onmedium={v=>medium=v} items={[]}
      options={['watch','listen','read','play'].map(value=>({value,label:value[0].toUpperCase()+value.slice(1)}))}/>
  {:else}
    <SettingsEditor data={settings} {target} {open} collectionPolicy={{enabled:false,retentionDays:90}} onclose={()=>open=false} onsection={href=>target=href}/>
  {/if}
{:else if id==='onboarding'||id==='buttons'}
  <!-- Access shell from routes/+layout.svelte, including the artwork sampling context. -->
  <LoginBackdrop artwork={[artwork]}>
  <div class="auth-page access-shell"><div class="auth-card">
  {#if id==='buttons'||s===3}<Login/>
  {:else if s===2}<Setup data={{step:step==='services'?'admin':step,accountRequired:step==='services'||step==='admin',catalogueRequired:step!=='start'}}/>
  {:else}<Onboarding data={{step,username:'morgan',profile:{displayName:'Morgan',bio:''},imports:[],complete:step==='imports',
    requiredProvider:s===1?'trakt':null,canContinue:s!==1||linked,traktLinked:linked,serviceSetup}}/>{/if}
  </div></div>
  </LoginBackdrop>
{:else if id==='personalise'}
  <div class="editor-preview"><CardLayoutEditor inOverlay initialLayouts={layouts} transport={client.fetch} {save}/></div>
{:else if id==='empty'}
  {#if page.url.pathname==='/discover'}
    <Discover data={{selection:{surface:'watch',kind:'all',page:1},overview:{featured:[],configured:true}}}/>
  {:else if s===1}
    <Shelf source={{type:'library-feed',feature:'requests',action:'watch',layout:'grid',state:'processing'}} hideEmpty={false}/>
  {:else}
    <ForYou data={{action:'watch',overview:{heroes:[],heroNext:null,empty:true},activityFilters:{}}}/>
  {/if}
{:else if id==='menus'}
  {#if s===2}<Planning data={{category:'screen',plans:[],items:[],page:1,pages:1}}/>
  {:else}<Shelf source={list} hideEmpty={false}/>{/if}
{:else if id==='providers'||id==='dialogs'&&s===0}
  <ConnectionCard provider={connection} standalone/>
{:else if id==='dialogs'}
  {#if s===1}<WorkMenu item={menuPreviewItem('list-entry')} menuOnly showTrigger/>
  {:else}<JobSchedule {provider} task={serviceTasks('jellyfin')[0]} jobs={[job]}/>{/if}
{:else if id==='feedback'}
  {#if s===1}<NotificationInbox bind:open/>
  {:else}<ReportView overview data={retry?analyticsPreview(null,'sparse',false):undefined} error={retry?'':'Couldn’t load this report.'} retry={()=>retry=true} link={()=>'/settings/insights'}/>{/if}
{:else if id==='player'}
  <NextEpisodeScreen item={titles[2]} next={skipped?null:{...titles[2],id:key,title:'Next episode',available:false,sequence:{entryId:key}}}
    autoplay={false} onexpand={()=>skipped=false} onplay={()=>skipped=false} onretry={()=>skipped=false} onskip={()=>skipped=true}/>
{:else if id==='insights'}
  {#if s===1}<ReportView overview data={report} link={()=>'/settings/insights'}/>
  {:else}<Shelf title="Media insights" size="panel" panels={mediaOverviewPanels(show,[{...episode,releaseDate:'2020-01-01',watched:true}])}/>{/if}
{/if}
