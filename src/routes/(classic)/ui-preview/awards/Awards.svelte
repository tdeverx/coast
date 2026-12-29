<script lang="ts">
  import {
    editions,coinMetals,
    milestones,
    ticketShapes,
    designs,layers,ticketStyles,
    finishNames,
    dayKey
  } from '../../../../../renderers/awards/index.js';
  import {onMount,untrack} from 'svelte';
  import Browser from '../Browser.svelte';
  import {useCanvas} from '../workspace';
  import ControlChoice from '../ControlChoice.svelte';
  import PreviewSelect from '#lib/ui/cards/editor/PreviewSelect.svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import InlineField from '#lib/ui/components/InlineField.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import AwardStage from '#lib/awards/AwardStage.svelte';
  import {awardArtworkPicker,previewTitles} from '#lib/awards/artwork-picker.svelte.js';
  import {imageUrl,readImage} from '#lib/awards/artwork.js';
  import {awardDiary} from '#lib/awards/diary.svelte.js';

  import type {Snippet} from 'svelte';
  import type {WorkspaceParts} from '../workspace';
  import type {Art,Face,Ticket,Maps} from '../../../../../renderers/awards/index.js';
  import type {Kind} from '#lib/awards/artwork.js';
  type Options=Record<string,string|{name:string}>;
  let {award,select,layout}:{award:string|null;select:(id:string)=>void;layout:Snippet<[WorkspaceParts]>}=$props();
  const names:Record<string,string>={coin:'Coin',ticket:'Foil cinema ticket',card:'Collector card',stamp:'Postage stamp',weekly:'Weekly activity punch card',
    passport:'Cinema passport',postcard:'Travel postcard',arcade:'Arcade redemption tickets'};
  const choices=Object.entries(names).map(([value,label])=>({value,label,uses:0}));
  const form=$derived(award && Object.hasOwn(names,award)?award:'coin');
  const forms=Object.fromEntries(Object.entries(editions).map(([key,options])=>[key,Object.keys(options)[0]]));
  const edition=$state<Record<string,string>>({...forms,coin:'silver'});
  const stockTitles:Record<string,string>={coin:'Centre metal',ticket:'Ticket stock',stamp:'Stamp issue',weekly:'Card stock',arcade:'Ticket roll'};
  const opts=(entries:Options)=>Object.entries(entries).map(([id,value])=>({id,label:typeof value==='string'?value:value.name}));
  const capital=(value:string)=>value[0].toUpperCase()+value.slice(1);
  const finishes=Object.fromEntries(finishNames.map(key=>[key,capital(key)]));
  const faces={front:'Front',back:'Back'};
  let rim=$state('brass'), coat=$state('off'), coverage=$state('all'), shape=$state(Object.keys(ticketShapes)[0]);
  const sideByForm=$state<Record<string,Face>>({coin:'front',ticket:'front',card:'front'});
  const side=$derived(sideByForm[form]);
  const styles=$state(ticketStyles()), layer=$state({front:'feature',back:'stock'});
  const ticketSide=$derived(sideByForm.ticket);
  const layerStyle=$derived(styles[ticketSide].settings[layer[ticketSide]]);
  let milestone=$state('opening'), cardImage=$state('single'), cardFinish=$state('original');
  let label=$state('Opening Night'),custom=$state(''),username=$state('Coast collector'),date=$state(dayKey(new Date()));
  let inscription=$state.raw({name:'Coast collector',date:dayKey(new Date()),achievement:'Opening Night'});
  let shapeMotion=$state(false),stage=$state<ReturnType<typeof AwardStage>>(),maps=$state.raw<Pick<Maps,'normal'|'height'>[]>(),processing=$state(''),retry=$state(0),browseSearch=$state('');
  let alt=$state.raw<Art>(),altStatus=$state('');
  const artwork=awardArtworkPicker(), diary=awardDiary(), scene=useCanvas(),sample=$derived(artwork.sample);
  let slot=$state<'logo'|'scene'>('logo'),kind=$state<Kind>('logos'),imagePage=$state(1);
  const artworkSlot=$derived(artwork.pending ? slot : form==='coin' ? (side==='front'?'logo':'scene') : form==='card' ? (side==='back'?'logo':'scene') :
    ['arcade','passport','postcard','weekly'].includes(form)?'logo':slot);
  $effect(()=>{kind=artworkSlot==='logo'?'logos':'backdrops';imagePage=1;});
  const images=$derived(artwork.gallery?.[kind]??[]);
  const imageOptions=$derived(images.slice(0,imagePage*18).map((asset,i)=>({id:asset.path,label:capital(kind.slice(0,-1))+' '+(i+1)+(asset.lang?' · '+asset.lang:''),thumbnail:imageUrl(kind,asset.path)})));
  const imageChoice=$derived(artwork.pending ? artwork.pending[artworkSlot]?.path : artworkSlot==='logo'?sample?.logoPath:sample?.scenePath);
  $effect(()=>{artwork.gallery;kind;artworkSlot;imagePage=1;});
  let started=false;
  $effect(()=>{if(scene.surface && !started){started=true;untrack(()=>artwork.start(scene.surface!));}});
  const isTravel=$derived(form==='passport'||form==='postcard');
  $effect(()=>{if(isTravel)untrack(()=>diary.open());});
  onMount(()=>{
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const sync=()=>shapeMotion=!motion.matches;
    sync();motion.addEventListener('change',sync);
    window.addEventListener('focus',diary.refresh);window.addEventListener('storage',diary.refresh);
    return ()=>{artwork.destroy();diary.close();motion.removeEventListener('change',sync);
      window.removeEventListener('focus',diary.refresh);window.removeEventListener('storage',diary.refresh);};
  });
  $effect(()=>{
    alt=undefined;altStatus='';
    if(form!=='card'||cardImage!=='lenticular'||!sample)return;
    const other=sample.gallery?.backdrops.find(asset=>!asset.lang && asset.path!==sample.scenePath);
    if(!other){altStatus='One backdrop available.';return;}
    const controller=new AbortController();altStatus='Loading second backdrop…';
    readImage(imageUrl('backdrops',other.path),controller.signal).then(art=>{
      if(!controller.signal.aborted){alt=art;altStatus='';}
    }).catch(()=>{if(!controller.signal.aborted)altStatus='Second backdrop unavailable.';});
    return ()=>controller.abort();
  });
  const tickets=new Map<string,Ticket>();
  let nextTicket=1, ticketVersion=$state(0),issued=$state(0),strip=$state.raw<{serial:number;title:string;art:Art}[]>([]);
  const ticket=$derived.by(()=>{
    if(form!=='ticket'||!sample)return;
    const key=JSON.stringify([sample.title.id,shape,edition.ticket]);
    if(!tickets.has(key)) tickets.set(key,{serial:String(nextTicket++).padStart(4,'0'),party:'Friday Film Club',holder:'Coast collector',guests:['Coast collector','Mira','Jules'],admission:null});
    ticketVersion;
    return {...tickets.get(key)!,key};
  });
  $effect(()=>{
    if(ticket) sideByForm.ticket=ticket.admission?'back':'front';
  });
  function admit(used:boolean){
    if(!ticket)return;
    const saved=tickets.get(ticket.key)!;
    saved.admission=used?{stamp:{x:Math.random(),y:Math.random(),angle:(Math.random()-.5)*Math.PI/7}}:null;
    ticketVersion++;
  }
  function dispense(){if(!sample)return;strip=[...strip,{serial:++issued,title:sample.title.title,art:sample.logo}].slice(-3);}
  const travelOptions=$derived(isTravel?diary.pages(sample,form==='passport'):[]);
  const travel=$derived(isTravel?diary.travel(sample,form==='passport'):null);
  const design=$derived.by(()=>{
    if(!sample)return;
    const type=form;
    return {front:sample.logo,scene:sample.scene,sceneItem:sample.title,title:sample.title.title,year:sample.title.year,
      medium:sample.title.id.startsWith('tv/')?'Series':'Film',issueNumber:sample.title.id.split('/')[1],stats:sample.stats,
      edition:edition[type],rimMetal:rim,iridescence:coat,filmArea:coverage,cardFinish,alternate:alt,milestone,
      ticketShape:shape,ticketStyles:type==='ticket'?$state.snapshot(styles):undefined,ticket,admission:ticket?.admission,
      week:type==='weekly'?diary.week:undefined,travel,arcadeStrip:strip};
  });
  function thumbnail(node:HTMLCanvasElement,source:HTMLCanvasElement){function draw(src:HTMLCanvasElement){node.width=node.height=96; if(src)node.getContext('2d')!.drawImage(src,0,0,96,96);}draw(source);return {update:draw};}
</script>

{#snippet browser({heading}:{heading:Snippet})}
  <Browser {heading} title="Browse awards" options={choices} value={form} change={select} bind:search={browseSearch}/>
{/snippet}
{#snippet canvas()}
  <AwardStage bind:this={stage} {form} {design} {inscription} moving={shapeMotion} {side} {retry} bind:maps bind:processing/>
{/snippet}
{#snippet pick(title:string,entries:Options,value:string,change:(v:string)=>void,disabled=false)}
  <PreviewSelect label={title} options={opts(entries)} {value} onchange={change} topLayer {disabled}/>
{/snippet}
{#snippet face()}
  <ControlChoice label="Face" options={opts(faces)} value={side} onchange={v=>sideByForm[form]=v as Face}/>
{/snippet}
{#snippet inspector()}
  <div class="award-options">
    {#if Object.hasOwn(editions,form)}{@render pick(stockTitles[form],editions[form],edition[form],v=>edition[form]=v)}{/if}
    {#if form==='coin'}
      {@render pick('Rim metal',coinMetals,rim,v=>rim=v)}
      {@render pick('Iridescence',{off:'Off',centre:'Centre only',rim:'Rim only',both:'Whole coin'},coat,v=>coat=v)}
      {@render pick('Coating coverage',{all:'All areas',raised:'Raised only',flat:'Flat only'},coverage,v=>coverage=v,coat==='off')}
      {@render face()}
      <h3>Inscription</h3>
      {@render pick('Achievement',Object.fromEntries([...Object.values(milestones).map(x=>[x.name,x.name]),['custom','Custom title']]),label,v=>label=v)}
      {#if label==='custom'}<AuthSurface><InlineField label="Achievement title" hideLabel={false}><input maxlength="60" bind:value={custom}/></InlineField></AuthSurface>{/if}
      <AuthSurface><InlineField label="Username" hideLabel={false}><input maxlength="40" bind:value={username}/></InlineField></AuthSurface>
      <AuthSurface><InlineField label="Date" hideLabel={false}><input type="date" bind:value={date}/></InlineField></AuthSurface>
      <Button emphasis="subtle" disabled={label==='custom'&&!custom.trim()} onclick={()=>inscription={name:username,date,achievement:label==='custom'?custom:label}}>Strike coin</Button>
      <details><summary>Locked settings</summary>
        <dl><dt>Relief</dt><dd>Depth 100% · Luminance 30% · 0.5 px softening · 2048 px</dd>
          <dt>Surface</dt><dd>Hairline scratches 5% · Circulation scuffs 3%</dd>
          <dt>Proof matte / shiny</dt><dd>Base and inscription 100 / 100 · Front logo 40 / 100 · Reverse artwork 60 / 100</dd>
          <dt>Rim reverse proof</dt><dd>Matte 50% · Shiny 100%</dd></dl>
        {#if maps && sample}<div class="maps">{#each [['Source',sample[artworkSlot].frame],['Height',maps[side==='back'?1:0].height],['Normals',maps[side==='back'?1:0].normal]] as const as item}<figure><canvas use:thumbnail={item[1]}></canvas><figcaption>{item[0]}</figcaption></figure>{/each}</div>{/if}
      </details>
      {#if processing}<p role="status">{processing}</p>{#if !processing.startsWith('Preparing')}<Button emphasis="subtle" onclick={()=>retry++}>Retry relief</Button>{/if}{/if}
    {:else if form==='ticket'}
      {@render pick('Die',ticketShapes,shape,v=>shape=v)}
      {@render face()}
      {@render pick('Print design',designs[ticketSide],styles[ticketSide].design,v=>styles[ticketSide].design=v)}
      {@render pick('Layer',layers[ticketSide],layer[ticketSide],v=>layer[ticketSide]=v)}
      {@render pick('Finish',finishes,layerStyle.finish,v=>layerStyle.finish=v)}
      {@render pick('Relief',{flat:'Flat',raised:'Raised',recessed:'Recessed'},layerStyle.relief,v=>layerStyle.relief=v)}
      <label class="range">Relief depth <output>{Math.round(layerStyle.depth*100)}%</output>
        <input type="range" min="0" max="100" disabled={layerStyle.relief==='flat'} value={layerStyle.depth*100} onchange={e=>layerStyle.depth=e.currentTarget.valueAsNumber/100}/></label>
      <h3>Admission</h3><p role="status">{ticket?.admission?'Admitted':'Unused ticket'}</p>
      <div class="row"><Button emphasis="subtle" disabled={!ticket || !!ticket.admission} onclick={()=>admit(true)}>Use ticket</Button>
        <Button emphasis="subtle" disabled={!ticket?.admission} onclick={()=>admit(false)}>Reset ticket</Button></div>
    {:else if form==='card'}
      {@render pick('Achievement',milestones,milestone,v=>milestone=v)}
      {@render face()}
      {#if side==='front'}{@render pick('Front artwork',{single:'Single image',lenticular:'Lenticular'},cardImage,v=>cardImage=v)}
        {#if altStatus}<p role="status">{altStatus}</p>{/if}
        {@render pick('Front finish',{original:'Original layered finish',...finishes},cardFinish,v=>cardFinish=v)}{/if}
    {:else if form==='arcade'}
      <Button emphasis="subtle" disabled={!sample} onclick={dispense}>Dispense ticket</Button>
      <p role="status">{issued} issued{issued>3?' · Showing latest three':''}</p>
    {:else if form==='weekly' || isTravel}
      {#if isTravel && travelOptions.length}
        <PreviewSelect label="Country page" value={travel!.code+':'+(travel!.page-1)} options={travelOptions} onchange={v=>diary.page=v} topLayer/>
      {/if}
      <AuthSurface><InlineField label="Watch date" hideLabel={false}><input type="date" max={diary.today} value={diary.day} oninput={e=>diary.day=e.currentTarget.value}/></InlineField></AuthSurface>
      {@const logged=form==='weekly'?diary.week?.days.some(d=>d.key===diary.day && d.title):diary.logged(sample)}
      <Button emphasis="subtle" disabled={!sample||!diary.validDate()||logged||diary.busy||(isTravel&&!sample.country)} onclick={()=>diary.log(form,sample)}>{logged?'Watch already logged':'Log preview watch'}</Button>
      <p role="status">{form==='weekly'?(diary.week?.count ?? 0)+' of 7 days watched':diary.error || (sample?.country?travel!.total+' titles · '+travel!.country:'Choose a title with a country of origin.')}</p>
    {/if}
    <h3>Artwork</h3>
    {#if artwork.pending || ['ticket','stamp'].includes(form)}<ControlChoice label="Artwork slot" options={opts({logo:'Logo',scene:'Scene'})} value={slot} onchange={v=>slot=v as 'logo'|'scene'}/>{/if}
    <PreviewSelect label="Preview title" options={sample&&!previewTitles.some(t=>t.id===sample.title.id)?[...previewTitles,{id:sample.title.id,label:sample.title.title,detail:sample.title.year}]:previewTitles}
      value={sample?.title.id??''} onchange={artwork.preview} topLayer/>
    <form onsubmit={e=>{e.preventDefault();if(artwork.query.trim())artwork.search();}}>
      <AuthSurface><InlineField label="Movie or series" icon="search"><input type="search" maxlength="180" placeholder="Movie or series" value={artwork.query} oninput={e=>artwork.query=e.currentTarget.value}/></InlineField></AuthSurface>
      <div class="row"><Button type="submit" emphasis="subtle" disabled={!artwork.query.trim()}>Search TMDB</Button><Button emphasis="subtle" onclick={artwork.shuffle} disabled={artwork.busy}>Shuffle</Button></div>
    </form>
    {#if artwork.titles.length}<PreviewSelect label="Title" options={artwork.titles.map(t=>({id:t.id,label:t.title,detail:t.year}))} value={artwork.selected?.id??''} onchange={artwork.choose} topLayer/>{/if}
    {#if artwork.gallery}
      {@render pick('Artwork type',{logos:'Logos',backdrops:'Backdrops',posters:'Posters'},kind,v=>kind=v as Kind)}
      {#if imageOptions.length}<PreviewSelect label="Choose image" options={imageOptions} value={imageChoice??''} onchange={v=>artwork.pick(kind,v,artworkSlot)} topLayer/>{/if}
      {#if images.length>imageOptions.length}<Button emphasis="subtle" onclick={()=>imagePage++}>Show more images</Button>{/if}
    {/if}
    {#if artwork.busy || artwork.notice}<p role="status">{artwork.busy?'Loading TMDB artwork…':artwork.notice}</p>{/if}
    <h3>Preview</h3>
    <ControlChoice label="Motion" switchLabel={form==='coin'?'Spin':'Tilt'} options={opts({off:'Off',on:'On'})} value={shapeMotion?'on':'off'} onchange={v=>shapeMotion=v==='on'}/>
    <div class="row"><Button emphasis="subtle" onclick={()=>stage?.reset()}>Reset view</Button>
      {#if form==='ticket'||form==='postcard'}<Button emphasis="subtle" onclick={()=>form==='ticket'?sideByForm.ticket=(side==='front'?'back':'front'):stage?.flip()}>Turn over</Button>{/if}</div>
  </div>
{/snippet}
{@render layout({title:names[form],canvas,inspector,browser})}
<style>
  .award-options,.award-options form,dl {display:grid;gap:var(--auth-action-gap);}
  .award-options h3 {font-size:var(--text-sm);font-weight:var(--weight-semibold);margin:var(--auth-gap) 0 0;}
  .award-options p,dd,figcaption {color:var(--muted);font-size:var(--text-sm);margin:0;}
  .maps,.row {display:flex;gap:var(--auth-action-gap);flex-wrap:wrap;}
  .maps figure {margin:0;} .maps canvas {width:64px;height:64px;}
  summary {cursor:pointer;font-size:var(--text-sm);}
  .range {display:grid;grid-template-columns:1fr auto;align-items:center;}
  .range input {grid-column:1/-1;width:100%;} output {font-variant-numeric:tabular-nums;}
</style>
