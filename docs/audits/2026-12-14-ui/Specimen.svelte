<script>
  import { onMount } from 'svelte';
  import { providePreviewClient } from '#lib/ui/client-context';
  import { providePreviewPlayback } from '#lib/playback/context.svelte';
  import { movie, createPreviewTransport } from '../../../src/routes/ui-preview/demo/fixtures';
  import { initialTraktSync } from '#lib/providers/trakt/access';
  import AccessFields from '#lib/providers/trakt/AccessFields.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import StrictButton from './StrictButton.svelte';
  import { labelScale, labelSpacing } from './label-scale.mjs';
  import Label from './Label.svelte';
  import FieldGrid from './FieldGrid.svelte';
  import MenuInventory from './MenuInventory.svelte';
  import RowMenuSpecimen from './RowMenuSpecimen.svelte';
  import Disclosure from './Disclosure.svelte';
  import DisclosureRow from './DisclosureRow.svelte';
  import FieldItem from './FieldItem.svelte';
  let dimArtwork=$state(true), showLogo=$state(false);
  import Icon from '#lib/ui/components/Icon.svelte';
  import SegmentedControl from '#lib/ui/components/SegmentedControl.svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import AccountFields from '#lib/ui/components/AccountFields.svelte';
  import Field from '#lib/ui/components/Field.svelte';
  import InlineField from '#lib/ui/components/InlineField.svelte';
  import SettingsField from '#lib/settings/SettingsField.svelte';
  import SettingsChoice from '#lib/settings/SettingsChoice.svelte';
  import SettingsSwitch from '#lib/settings/SettingsSwitch.svelte';
  import PreviewSelect from '#lib/ui/cards/editor/PreviewSelect.svelte';
  import PreviewToggle from '#lib/ui/cards/editor/PreviewToggle.svelte';

  import MediaHero from '#lib/ui/components/MediaHero.svelte';
  import CountdownDigits from '#lib/ui/components/CountdownDigits.svelte';
  import EmptyState from '#lib/ui/components/EmptyState.svelte';
  import MediaCardMetric from '#lib/ui/cards/MediaCardMetric.svelte';
  import MediaCard from '#lib/ui/components/MediaCard.svelte';
  import PersistentPlayer from '#lib/ui/components/PersistentPlayer.svelte';
  import Rating from '#lib/ui/components/Rating.svelte';
  import ProfilePicker from '#lib/auth/ui/ProfilePicker.svelte';
  import ReadingCommands from '#lib/ui/work-menu/ReadingCommands.svelte';
  import TasteMatch from '#lib/profile/TasteMatch.svelte';
  import Toast from '#lib/ui/components/Toast.svelte';


  // All mutations stay inside this frame.
  const { id, state:scenario, after } = $props();
  const Switch=after?Field:SettingsSwitch;
  const type=id==='materials'?['fields','fields','switches','feedback','player'][scenario]:
    id==='buttons'&&scenario===8?'player':id;
  const s=type===id?scenario:id==='materials'&&scenario===1?2:0;
  let disclosureVariant=$state('standard');
  const tasteScore=type==='insights'||s===2?91:72;
  const transport=createPreviewTransport('WorkMenu','movie');
  providePreviewClient(async (path,init)=>{
    if(String(path).includes('/profile/taste-match?')){
      return Response.json({match:{score:tasteScore,confidence:18,native:tasteScore,withheld:true,signals:[]}});
    }
    return /ratings$|reading\/preview\/progress$/.test(String(path))?Response.json({}):transport(path,init);
  });
  const {player}=providePreviewPlayback();
  let gridState=$state('Rest'), gridFeedback=$state(true), gridFinish=$state('glass'), gridShape=$state('pill'), gridDestructive=$state(false);
  const gridDisabled=$derived(gridState==='Disabled'||gridState==='Busy');
  const gridPin=$derived(({Hover:'pin-hover',Pressed:'pin-press',Focus:'pin-focus'})[gridState]??'');
  const gridProps=$derived({
    static:gridState==='Static',feedback:gridFeedback?'hover':'none',
    disabled:gridDisabled,busy:gridState==='Busy',iconShape:gridShape,
    intent:gridDestructive?'destructive':'default',
    onclick:gridState==='Static'?undefined:inspectSize,
    active:gridState==='Active'?true:undefined
  });
  let segmentPreview = $state({ state:'rest', overflow:false, arrows:true });
  let segmentValue = $state('discover');
  const segmentOptions = $derived(['Discover','Library','Activity','Settings'].map(label=>({
    label,value:label.toLowerCase(),disabled:label==='Library'&&segmentPreview.state==='disabled'
  })));
  let labelMode=$state('plain'), labelLoading=$state(false), labelPreviewState=$state('rest'), labelTone=$state(), labelIconPosition=$state(), labelSpacingPreset=$state('default');
  let seconds=$state(10);
  let result=$state(''), open=$state(true), enabled=$state(true);
  let rating=$state(type==='badges'?4:s===0?null:s===1?3.5:4);
  let badgeDialog=$state(false);
  const badges=type==='badges';
  // Feed the same metadata and placement into the real card on both sides.
  const badgeSets=[
    ['rating'],['match'],['match'],['runtime'],['rating','runtime','year'],
    ['progress','time-left','none','behind'],['season','episode','show'],
    ['type','certification','release-date'],['subtitle','genres','credits'],
    ['actor','activity-date','activity'],['availability','source','status'],
    ['rating-or-match','friends']
  ];
  const [bottomLeft,bottomRight='none',topLeft='none',topRight='none']=badges?badgeSets[s]:[];
  const slots=badges?{'top-left':topLeft,'top-right':topRight,'bottom-left':bottomLeft,'bottom-right':bottomRight}:undefined;
  const badgeText=badges&&s>=5?{
    behind:'3 behind',progress:'42%','time-left':'38m left',season:'S02',episode:'E06',show:'The Magicians',
    certification:'15','release-date':'16 Dec 2015',subtitle:'The World in the Walls',genres:'Fantasy, Drama',
    credits:'Jason Ralph, Stella Maeve',actor:'Maya',activity:'Watched','activity-date':'12 Dec',
    status:'In progress',source:'Trakt',availability:'Available'
  }:undefined;
  const friends=badges&&bottomRight==='friends'?{friends:[{username:'Maya'},{username:'Jules'},{username:'Sam'}],total:5}:undefined;
  let username=$state('morgan'), email=$state('m@example.org'), bio=$state('Watching season 1');
  const picker=s===1?['Season','Episode','Movie']:['Private','Friends','Public'];
  let value=$state(s===1?'Season':'Friends'), sync=$state(initialTraktSync());
  let selection=$state('0'), reading=$state();
  const progress={page:[120,320,320,321][s],totalPages:320,state:s===2?'completed':'reading'};
  const label=s===1?'Card type':'Profile audience';
  const options=picker.map(label=>({id:label,label}));
  const report=text=>result=text;
  function inspectSize(event){
    const control=event.currentTarget;
    const css=getComputedStyle(control);
    report(`${control.querySelector('[data-label-text], [data-action-copy]')?.textContent?.trim()||control.innerText||control.getAttribute('aria-label')} · ${control.offsetWidth} × ${control.offsetHeight} px · ${css.fontSize} / ${css.fontWeight}`);
  }
  const done=text=>{open=false;report(text)};
  const playerExample=type==='player'&&s!==3;
  if(playerExample){
    player.session={id:movie.id,mediaId:movie.id,mediaType:'video',title:'The Magicians',detail:'Season 1',url:'',kind:'direct',startSeconds:0,durationSeconds:2700,provider:'Preview',defaultSubtitleIndex:null,subtitlePrompt:false,subtitles:[],sources:[]};
    player.role='playback';player.paused=s===1;player.controlsVisible=true;
  }
  onMount(()=>{
    if(type==='choices'&&s===2)document.querySelector('button[aria-expanded]')?.click();
    if(type==='profiles'&&s===0)document.querySelector('.profile-grid a')?.focus({focusVisible:true});
    if(type==='reading')reading.edit();
    if(after&&type==='disclosure-grid'){
      const update=({detail})=>{
        if(['standard','grouped'].includes(detail))disclosureVariant=detail;
      };
      disclosureVariant=['standard','grouped'][s]??'standard';
      window.addEventListener('coast-disclosure-preview',update);
      return ()=>window.removeEventListener('coast-disclosure-preview',update);
    }
    if(after&&type==='segment-grid'){
      const update=({detail})=>{segmentPreview=detail;};
      window.addEventListener('coast-segment-preview',update);
      return ()=>window.removeEventListener('coast-segment-preview',update);
    }
    if(after&&type==='labels'){
      const update=({detail})=>{
        labelMode=detail?.mode==='link'?'link':'plain';
        labelPreviewState=['hover','pressed','busy'].includes(detail?.state)?detail.state:'rest';
        labelLoading=labelPreviewState==='busy';
        labelSpacingPreset=Object.hasOwn(labelSpacing,detail?.spacing)?detail.spacing:'default';
        labelIconPosition=['leading','trailing'].includes(detail?.iconPosition)?detail.iconPosition:undefined;
        labelTone=detail?.danger?'danger':undefined;
      };
      window.addEventListener('coast-label-preview-options',update);
      return ()=>window.removeEventListener('coast-label-preview-options',update);
    }
    if(after&&type==='buttons'&&s===9){
      const update=({detail})=>{
        if(!['Rest','Hover','Pressed','Focus','Disabled','Static','Busy','Active'].includes(detail?.state))return;
        gridState=detail.state;
        gridFeedback=!!detail.feedback;
        gridDestructive=!!detail.destructive;
        gridFinish=detail.finish==='clear'?'clear':'glass';
        gridShape=detail.iconShape==='circle'?'circle':'pill';
      };
      window.addEventListener('coast-button-preview-state',update);
      return ()=>window.removeEventListener('coast-button-preview-state',update);
    }
  });
</script>

{#snippet action(text,old='standard',size='regular',finish='glass',icon=undefined,disabled=false,run=undefined,danger=false)}
  <Button size={old} {...after ? {actionSize:size,finish} : {}}
    {icon} {text} label={!text?({arrowLeft:'Back',arrow:'Continue',retry:'Reset',more:'More'}[icon]??icon):undefined}
    {disabled} {danger} onclick={run??inspectSize}/>
{/snippet}
{#snippet segments(labels,disabled=false)}
  <SegmentedControl label="Sections" options={labels.map((label,i)=>({label,value:String(i),disabled:disabled&&i===1}))} bind:value={selection}/>
{/snippet}
{#snippet switchRow(title,icon='layers')}
  <AuthSurface>
    <Switch {...after?{toggle:true,row:true}:{}} label={title} {icon} bind:checked={enabled}/>
  </AuthSurface>
{/snippet}
{#snippet card(shape)}
  <div class="artwork" class:wide={shape==='banner'} class:badges>
    <MediaCard badgeSlots={slots} metadataValues={badgeText} social={friends} previewTasteScore={tasteScore} onPreviewMetric={badges&&slots['bottom-left']==='match'?()=>badgeDialog=true:undefined}
      item={{...movie,rating:badges?rating:movie.rating,title:'The Magicians',available:true,poster:s===2&&type==='cards'?null:'/docs/screenshots/the-magicians.jpg',backdrop:null}}
      {shape} showCaption onselect={()=>report('Title selected')} onprimaryaction={()=>report('Play selected')}/>
  </div>
{/snippet}
{#snippet directions(rows)}<AuthSurface>{@render rows()}</AuthSurface>{/snippet}

{#snippet inventoryLabel(scale, content)}
  {@const text=content==='icon'?undefined:scale==='heading'?'Heading':'Play'}
  {@const icon=content==='text'?undefined:'play'}
  {@const name=content==='icon'?'Play':undefined}
  {@const loading=labelLoading?{active:true,opacity:'var(--control-ink-inactive-opacity)',hideChevron:true}:undefined}
  {#if labelMode==='link'}
    <Label {scale} {text} icon={content==='icon'?icon:undefined} label={name} tone={labelTone} filled={false}
      href="#label-preview" shimmer={loading}/>
  {:else}
    <Label {scale} spacing={labelSpacingPreset} {text} {icon} label={name} tone={labelTone} filled={false} iconPosition={labelIconPosition}
      shimmer={loading ?? {active:false,opacity:.8}}/>
  {/if}
{/snippet}

<main class:example={type!=='display'||s!==0} data-label-preview={type==='labels' ? labelPreviewState : undefined}>
{#if type==='labels' && after}
  {#if labelLoading}<span class="label-loading-status" role="status">Loading preview rows</span>{/if}
  <table id="label-preview" class="label-content-grid" aria-label="Label sizes and content">
    <colgroup>
      <col class="label-scale-column"/>
      {#if labelMode!=='link'}<col class="label-text-column"/>{/if}
      <col class="label-icon-column"/>
      <col/>
    </colgroup>
    <thead><tr><th scope="col">Size</th>{#if labelMode!=='link'}<th scope="col">Text</th>{/if}<th scope="col">Icon</th><th scope="col">Both</th></tr></thead>
    <tbody>
      {#each Object.keys(labelScale) as scale (scale)}
        <tr data-label-row={scale} aria-busy={labelLoading||undefined}>
          <th scope="row">{scale}</th>
          {#each (labelMode==='link'?['icon','both']:['text','icon','both']) as content (content)}
            <td>
              {#if scale==='heading'&&content!=='icon'}<h2>{@render inventoryLabel(scale,content)}</h2>
              {:else}{@render inventoryLabel(scale,content)}{/if}
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
{:else if type==='icons'}
  {@const scale=['badge','small','regular','large'][s] ?? 'regular'}
  {@const preset=labelScale[scale]}
  <div class="icon-scale-sample" style:gap={preset.gap+'px'}>
    <Icon name="bookmark" filled={false} {...after?{scale}:{size:16}}/>
    <Icon name="bookmark" filled={true} {...after?{scale}:{size:16}}/>
    <span>Bookmark</span>
  </div>
{:else if type==='display'}
  {#if s===0}
    <MediaHero identity={{id:movie.id,title:'The Magicians',backdrop:'/docs/screenshots/the-magicians.jpg'}}/>
  {:else if s===1}
    <CountdownDigits value={seconds}/>
    <Button size="segment" onclick={()=>seconds=seconds===0?10:seconds-1} text={seconds?'Next second':'Reset'}/>
  {:else}
    <EmptyState title="No titles yet" description="Add a title to start your list." icon="film"/>
  {/if}
{:else if type==='buttons'}
    {#if s===12 && after}
      <StrictButton actionSize="small" active contentSpec={{icon:'play',label:'Playback'}} activeIcon="pause"/>
      <StrictButton actionSize="small" active={enabled} activeMode="action" contentSpec={{icon:'play',text:'Play'}}
        activeIcon="pause" activeLabel="Pause" onclick={()=>enabled=!enabled}/>
      <StrictButton actionSize="small" busy contentSpec={{icon:'check',text:'Save'}} busyIcon="refresh" busyLabel="Saving"/>
      <StrictButton actionSize="large" busy contentSpec={{icon:'check',label:'Save'}} busyIcon="refresh" busyLabel="Saving"/>
      <StrictButton actionSize="small" active={enabled} contentSpec={{icon:'more',label:'Options'}}
        controls="button-check-disclosure" onclick={()=>enabled=!enabled}/>
      <div id="button-check-disclosure" hidden={!enabled}>Disclosure contents</div>
    {:else if s===11}
      {#if after}
        <div class="matrix static-matrix">
          <span></span><span>No feedback</span><span>Hover feedback</span>
          {#each ['badge','small','regular','large'] as size}
            {#each ['glass','clear'] as finish}
              <span class="size-label">{size} · {finish}</span>
              {#each ['none','hover'] as feedback}
                <Button {...{static:true,actionSize:size,finish,feedback}}
                  icon={size==='large'?'play':undefined} text={size==='large'?undefined:size==='badge'?'2026':'Preview'}
                  label={size==='large'?'Preview':undefined}/>
              {/each}
            {/each}
          {/each}
        </div>
      {:else}
        {@render card('poster')}
      {/if}
    {:else if s===9 || s===10}
      <div class="all-actions" class:paired={s===10}>
      {#if !after || s===10}
        <small>Login</small>
        {@render action('Sign up','segment')}
        {@render action('','segment','regular','glass','arrow')}
        <small>Settings</small>
        {@render action('Back','segment')}
        <Button size="segment" icon="save" label="Save" onclick={inspectSize}/>
        <small>Editor</small>
        {@render action('Add layer','segment','regular','glass','plus')}
        <Button size="icon" emphasis="subtle" icon="retry" label="Reset" {...after?{actionSize:'small',finish:'clear'}:{}} onclick={inspectSize}/>
        <small>Hero</small>
        {@render action('Play','hero','regular','glass','play')}
      {:else}
        <table data-button-preview={gridPin} class="button-content-grid" aria-label="Button sizes and content">
          <thead><tr><th scope="col">Size</th>{#if labelMode!=='link'}<th scope="col">Text</th>{/if}<th scope="col">Icon</th><th scope="col">Both</th></tr></thead>
          <tbody>
          {#each ['badge','small','regular','large'] as size}
            {@const finish=gridFinish}
            <tr>
              <th scope="row"><span class="size-label">{size}</span></th>
              <td>{#if size!=='large'}
                <StrictButton {...gridProps} actionSize={size} {finish} contentSpec={{text:'Play'}}/>
              {:else}<span title="Large is icon only">–</span>{/if}</td>
              <td><StrictButton {...gridProps} actionSize={size} {finish} contentSpec={{icon:'play',label:'Play'}}/></td>
              <td>{#if size!=='large'}
                <StrictButton {...gridProps} actionSize={size} {finish} contentSpec={{icon:'play',text:'Play'}}/>
              {:else}<span title="Large is icon only">–</span>{/if}</td>
            </tr>
          {/each}
          </tbody>
        </table>
      {/if}
      </div>
    {:else}
    <div class="matrix" class:original={!after}>
      {#if after}
        <span></span><span>Glass</span><span>Clear</span>
        <span class="size-label">Badge</span>
        {#if s===5 || s===4}
          {@render action('','icon','badge','glass','more',s===4)}
        {:else}
          <MediaCardMetric kind="rating" value={4} title={movie.title} onclick={inspectSize}/>
        {/if}
        <span></span>
        {#each ['small','regular','large'] as size}
          <span class="size-label">{size}</span>
          {#each ['glass','clear'] as finish}
            {@render action(s===5||size==='large'?'':size==='regular'?'Play':'Back','standard',size,finish,s===5||size!=='small'?'play':undefined,s===4)}
          {/each}
        {/each}
      {:else}
        {@render action(s===5?'':'Back','segment','regular','glass',s===5?'arrowLeft':undefined,s===4)}
        {@render action(s===5?'':'Play','hero','regular','glass','play',s===4)}
        {@render action(s===5?'':'Sign up','segment','regular','glass',s===5?'retry':undefined,s===4)}
        {@render action('','segment','regular','glass','arrow',s===4)}
      {/if}
    </div>
    {/if}
{:else if type==='interactions'}
  {@render segments(['Watch','Listen','Read'],s===3)}
  <div class="row">
    {@render action('','icon','small','clear','play',s===3)}
    {@render action('Back','segment','small','clear',undefined,s===3)}
    {@render action('Save','segment','small','glass',undefined,s===3)}
  </div>
  {@render switchRow('Liquid glass')}
{:else if type==='menu-inventory' && after}
  <MenuInventory/>
{:else if type==='row-menu-grid' && after}
  <RowMenuSpecimen admin={s===1}/>
{:else if type==='disclosure-grid' && after}
  <div class="disclosure-specimen">
    <Disclosure label="Artwork" icon="image" variant={disclosureVariant} note="Options">
      {#snippet children(grouped)}
        <DisclosureRow {grouped}><FieldItem label="Dim artwork" icon="image" toggle bind:checked={dimArtwork}/></DisclosureRow>
        <DisclosureRow {grouped}><FieldItem label="Show logo" icon="layers" toggle bind:checked={showLogo}/></DisclosureRow>
      {/snippet}
    </Disclosure>
  </div>
{:else if type==='glass-surface'}
  {#if after}
    <div class="glass-specimen"><AuthSurface><div class="glass-specimen-space" aria-hidden="true"></div></AuthSurface></div>
  {:else}
    <AuthSurface><div class="menu-row"><Label text="Account"/></div></AuthSurface>
  {/if}
{:else if type==='segment-grid'}
  <div class="segment-specimen" class:compact={segmentPreview.overflow} data-segment-preview={segmentPreview.state}>
    <SegmentedControl label="Sections" options={segmentOptions} bind:value={segmentValue}
      {...after?{arrows:segmentPreview.arrows}:{}}/>
  </div>
{:else if (type==='field-grid'||type==='field-item-grid') && after}
  <FieldGrid framed={type==='field-grid'}/>
{:else if type==='fields'}
  {#if s===2}
    <AuthSurface><AccountFields menuRows progressive registrationDefaults={{username:'morgan',password:'short'}}/></AuthSurface>
  {:else if s===1}
    {@const EmailField=after?Field:SettingsField}
    <EmailField {...after?{surface:true,class:'menu-row'}:{}} label="Email (optional)"><input type="email" bind:value={email}/></EmailField>
  {:else}
    <AuthSurface>
      {#if s===3&&after}<Field class="menu-row" stacked label="Bio"><textarea bind:value={bio}></textarea></Field>
      {:else if s===3}<InlineField label="Bio" hideLabel={false}><textarea bind:value={bio}></textarea></InlineField>
      {:else if after}<Field class="menu-row" label="Username" hideLabel icon="user"><input bind:value={username}/></Field>
      {:else}<InlineField label="Username" icon="user"><input bind:value={username}/></InlineField>{/if}
    </AuthSurface>
  {/if}
{:else if type==='choices'}
  {#if s!==1&&!after}<SettingsChoice {label} {options} bind:value icon="user"/>
  {:else if after}<Field topLayer {label} {options} bind:value icon={s===1?'image':'user'}/>
  {:else}<PreviewSelect topLayer {label} {options} bind:value icon={s===1?'image':'user'}/>{/if}
{:else if type==='switches'}
  {#if s===2}<AccessFields bind:sync group={directions}/>
  {:else if s===1&&!after}<AuthSurface><PreviewToggle label="Show badges" icon="layers" checked={enabled} onchange={v=>enabled=v}/></AuthSurface>
  {:else}{@render switchRow(s?'Show badges':'Liquid glass')}{/if}
{:else if type==='cards'}
  {@render card(['poster','banner','poster','square','circle','fanart'][s])}
{:else if badges}
  {@render card('poster')}
  {#if badgeDialog}
    <TasteMatch workId={movie.id} kind="movie" inspect={{title:'The Magicians',cardScore:tasteScore}} onclose={()=>badgeDialog=false}/>
  {/if}
{:else if type==='player'}
  {#if playerExample && player.session}<PersistentPlayer/>
  {:else}<p>Playback stopped</p>{/if}

{:else if type==='profiles'}
  <ProfilePicker profiles={[{id:'morgan',name:'Morgan',locked:s===1,artwork:s===2?undefined:{image:'/docs/screenshots/the-magicians.jpg'}}]}
    ownerId="morgan" pickerUrl="?id=profiles" returnUrl="?id=profiles" onreturn={()=>report('Signed out locally')}
    onopenmanager={()=>report('Manage profiles selected')}
    onchoose={(_,pin)=>{if(s===1&&pin!=='1234')return false;report('Morgan selected');return true}}/>
{:else if type==='reading'}
  <Button size="segment" onclick={()=>{result='';reading.edit()}}>Update reading progress</Button>
  <ReadingCommands bind:this={reading} workId="preview" {progress} ensure={async()=>progress}
    changed={async()=>report('Saved in this example')}/>
{:else if type==='feedback'}
  {#if !open}<Button size="segment" onclick={()=>{open=true;result=''}}>Replay</Button>
  {:else}<Toast rich persistent text={s?'New recommendation':'Activity sync'} description={s?'Morgan recommended The Magicians.':'Couldn’t refresh activity.'}
    actionLabel={s?'View':'Retry'} onaction={()=>done(s?'Recommendation opened':'Retry complete')} ondismiss={()=>done('Dismissed')}/>{/if}
{:else if type==='rating'}
  <h2>Your rating</h2><Rating mediaId={movie.id} value={rating} onrated={v=>rating=v}/>
  <p>{rating?`${rating} stars`:'No rating'}</p>
{:else if type==='insights'}
  {#if open}<TasteMatch workId={movie.id} kind="movie" inspect={{title:'The Magicians',cardScore:tasteScore}} onclose={()=>open=false}/>
    {:else}<Button size="segment" onclick={()=>open=true}>Taste match</Button>{/if}
{/if}
{#if result}<output>{result}</output>{/if}
</main>
