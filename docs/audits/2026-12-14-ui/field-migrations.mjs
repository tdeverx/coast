import {parse} from 'svelte/compiler';
import postcss from 'postcss';

// The After overlay changes presentation only. Feature data, handlers and form keys
// stay with their original call sites; the Before bundle still uses the original files.
const picker = (label, props) => '<InventoryField label='+JSON.stringify(label)+' topLayer '+props+'/>';
const options = (items, entity, value='id', title='name') =>
  'options={'+items+'.map('+entity+'=>({id:'+entity+'.'+value+',label:'+entity+'.'+title+'}))}';

const nativePickerMigrations = {
  'routes/onboarding/Services.svelte': [
    {out:picker('Jellyfin server','icon="server" name={useUrl?undefined:"instanceId"} bind:value={server} options={[...setup.services.map(service=>({id:service.id,label:service.name})), ...(setup.allowServerUrl?[{id:"url",label:"Enter server URL"}]:[])]}'),removeSurface:true},
    {out:picker('Trakt service','name="instanceId" value={traktServer || setup.traktServices[0]?.id || ""} onchange={id=>traktServer=id} '+options('setup.traktServices','service')),removeSurface:true}
  ],
  'sharing/ShareAction.svelte': [
    {out:picker('Source','bind:value={connectionId} disabled={loading} '+options('sources','source'))},
    {out:picker('Video format','value={videoCodec} onchange={id=>videoCodec=id==="hevc"?"hevc":"h264"} options={[{id:"h264",label:"H.264 / AAC · MPEG-TS HLS"},{id:"hevc",label:"H.265 / AAC · fMP4 HLS (experimental)"}]}')}
  ],
  'components/RequestDialog.svelte': [
    {out:picker('Destination server','value={destination} onchange={id=>{destination=id;chooseDestination();}} '+options('destinations','d'))}
  ],
  'components/PersistentPlayer.svelte': [
    {out:picker('Subtitle track','value={String(subtitle)} onchange={id=>subtitle=Number(id)} options={[{id:"-1",label:"Off"},...tracks.map(track=>({id:String(track.index),label:track.label}))]}')}
  ],
  'components/SubtitleSearchDialog.svelte': [
    {out:picker('Language','value={controls.language} onchange={id=>controls.openLanguage(id)} '+options('subtitleLanguages','language','code','label'))}
  ],
  'components/ListOverview.svelte': [
    {out:picker('Type','value={playlist?"playlist":"list"} onchange={id=>playlist=id==="playlist"} options={[{id:"list",label:"List"},{id:"playlist",label:"Playlist · ordered playback"}]}')}
  ],
  'work-menu/GameCommands.svelte': [
    {out:picker('Status','bind:value={status} options={gameStatuses.map(id=>({id,label:displayLabel(id)}))}')}
  ],
  'work-menu/MusicCommands.svelte': [
    {out:picker('Track','emptyLabel="Choose a track" value={selected?.id??""} busy={choices.busy} disabled={choices.busy||mutation.busy} onchange={id=>{selected=choices.data.items.find(item=>item.id===id)??selected;}} options={[...(selected&&!choices.data.items.some(item=>item.id===selected?.id)?[{id:selected.id,label:selected.title}]:[]),...choices.data.items.map(track=>({id:track.id,label:track.title}))]}')}
  ]
};

const rawFields = [
  'routes/search/+page.svelte','routes/library/+page.svelte','routes/games/+page.svelte','routes/music/+page.svelte',
  'sharing/ShareAction.svelte','media/Details.svelte','profile/Details.svelte','analytics/Dashboard.svelte',
  'components/RequestDialog.svelte','components/SubtitleSearchDialog.svelte','components/ListOverview.svelte',
  'components/StreamsPanel.svelte','components/FriendsPanel.svelte','components/WorkListActions.svelte',
  'work-menu/GameCommands.svelte','work-menu/ScreenActions.svelte','auth/ui/InviterField.svelte'
];

const obsoleteStyles = {
  'routes/search/+page.svelte':['.search-input','.search-input :global(svg)','.search-input input'],
  'routes/games/+page.svelte':[".browse-search input[type='search']"],
  'routes/music/+page.svelte':[".browse-search input[type='search']"],
  'components/FriendsPanel.svelte':['.request-form .field'],
  'components/WorkListActions.svelte':['.new-list input'],
  'profile/Details.svelte':['.journal-filters label','.journal-filters .repeat-filter','.journal-filters input[type="checkbox"]'],
  'analytics/Dashboard.svelte':['.date-form label','.date-form input']
};
const labelTag = node => node?.type==='RegularElement' && node.name==='label';
const element = (n, name) => n?.type==='RegularElement' && n.name===name;
const attr = (n,name) => n?.attributes?.find(a=>a.type==='Attribute'&&a.name===name);
const attrText = (n,name) => attr(n,name)?.value?.[0]?.data;
const expr = (source,a) => {
  const tag=(Array.isArray(a?.value)?a.value:[a?.value]).find(v=>v?.type==='ExpressionTag');
  return tag ? source.slice(tag.expression.start,tag.expression.end) : undefined;
};
const codeForAttr = (node,source,name) => {
  const a=attr(node,name);
  return a ? source.slice(a.start,a.end) : '';
};

function each(node, run, parents=[]) {
  if(!node||typeof node!=='object')return;
  run(node,parents);
  for(const child of Object.values(node)){
    if(Array.isArray(child))for(const item of child)each(item,run,[...parents,node]);
    else if(child&&typeof child==='object')each(child,run,[...parents,node]);
  }
}
function captionOf(label, control, source) {
  const nodes=label.fragment.nodes.filter(n=>n!==control&&!element(n,'small'));
  const text=nodes.filter(n=>n.type==='Text').map(n=>n.data).join(' ').trim().replace(/s+/g,' ');
  const expression=nodes.find(n=>n.type==='ExpressionTag');
  if(expression && !text && nodes.every(n=>n.type==='Text'||n===expression))
    return '{'+source.slice(expression.expression.start,expression.expression.end)+'}';
  if(text && nodes.every(n=>n.type==='Text'))return JSON.stringify(text);
  const aria=attr(control,'aria-label');
  if(aria && nodes.every(n=>n.type==='Text'||n.type==='Component'&&n.name==='Icon')){
    const dynamic=expr(source,aria);
    return dynamic ? '{'+dynamic+'}' : JSON.stringify(attrText(control,'aria-label'));
  }
  return null;
}
function migrateTemporal(source){
  if(!/type=["'](?:date|time|month|datetime-local)["']/.test(source))return source;
  const replacements=[];
  each(parse(source,{modern:true}).fragment,(node,parents)=>{
    if(!element(node,'input'))return;
    const kind=attrText(node,'type');
    if(!['date','time','month','datetime-local'].includes(kind))return;
    const attrs=node.attributes.flatMap(a=>{
      if(a.name==='type')return kind==='datetime-local'?[]:['kind='+JSON.stringify(kind)];
      if(a.name==='aria-describedby')return [source.slice(a.start,a.end).replace(/^aria-describedby/,'describedBy')];
      if(a.name==='onchange'||a.name==='oninput'){
        const current=expr(source,a);
        const matched=/^(\w+)\s*=>/.exec(current??'');
        if(!matched||!current.includes(matched[1]+'.currentTarget.value'))throw Error('Unmapped temporal '+a.name+' handler');
        return [(a.name==='onchange'?'oncommit':'onvalue')+'={value=>'+current.slice(matched[0].length).replaceAll(matched[1]+'.currentTarget.value','value')+'}'];
      }
      return [source.slice(a.start,a.end)];
    });
    if(kind==='datetime-local'){
      const owner=parents.findLast(p=>p.type==='Component'&&['Field','InventoryField','SettingsField','InlineField'].includes(p.name));
      if(!owner)throw Error('Timestamp does not have a shared Field row');
      const label=codeForAttr(owner,source,'label');
      if(!label)throw Error('Timestamp row is missing a label');
      const hint=codeForAttr(owner,source,'hint');
      replacements.push({start:owner.start,end:owner.end,out:'<InventoryTimestamp '+[label,hint,...attrs].filter(Boolean).join(' ')+'/>'});
    }else{
      const owner=parents.findLast(p=>p.type==='Component'&&['Field','InventoryField','SettingsField','InlineField'].includes(p.name));
      const label=owner&&codeForAttr(owner,source,'label');
      if(!label)throw Error('Temporal input has no shared label');
      const icon=codeForAttr(owner,source,'icon')?'':kind==='time'?' icon="clock"':' icon="calendar"';
      replacements.push({start:owner.start+owner.name.length+1,end:owner.start+owner.name.length+1,out:' temporal'+icon});
      replacements.push({start:node.start,end:node.end,out:'<InventoryTemporal '+[...attrs,label].join(' ')+'/>'});
    }
  });
  if(!replacements.length)return source;
  let updated=source;
  for(const {start,end,out} of replacements.sort((a,b)=>b.start-a.start))updated=updated.slice(0,start)+out+updated.slice(end);
  return updated.replace(/<script\b(?![^>]*\bmodule\b)[^>]*>/,s=>s+(updated.includes('<InventoryTemporal ')?'\n  import InventoryTemporal from "/docs/audits/2026-12-14-ui/FieldTemporalValue.svelte";':'')+(updated.includes('<InventoryTimestamp ')?'\n  import InventoryTimestamp from "/docs/audits/2026-12-14-ui/FieldTimestampPair.svelte";':''));
}

export function migrateFieldRows(source,file) {
  if(!file.includes('/src/')||!file.endsWith('.svelte')||file.includes('/ui-preview/'))return source;
  const specs=Object.entries(nativePickerMigrations).find(([suffix])=>file.endsWith('/'+suffix))?.[1];
  const wrapRaw=rawFields.some(suffix=>file.endsWith('/'+suffix));
  if(!specs&&!wrapRaw&&!source.includes('<Field '))return migrateTemporal(source);
  const ast=parse(source,{modern:true});
  const edits=[];
  let selectIndex=0;
  let imported=false;
  const add=(start,end,out)=>edits.push({start,end,out});
  each(ast.fragment,(node,parents)=>{
    if(specs&&element(node,'select')){
      const spec=specs[selectIndex++];
      if(!spec)throw Error('Unexpected Select in '+file);
      let owner=parents.findLast(p=>labelTag(p)||p.type==='Component'&&['Field','InlineField'].includes(p.name));
      if(spec.removeSurface)owner=parents.findLast(p=>p.type==='Component'&&p.name==='AuthSurface');
      if(!owner)throw Error('Missing Select wrapper in '+file);
      add(owner.start,owner.end,spec.out);imported=true;
      return;
    }
    if(node.type==='Component'&&node.name==='Field'&&!attr(node,'class')&&!attr(node,'surface')&&!attr(node,'options')&&
      !parents.some(p=>p.type==='Component'&&p.name==='AuthSurface')){
      add(node.start+'<Field'.length,node.start+'<Field'.length,' surface');
    }
    if(!wrapRaw||node.type!=='RegularElement'||!['input','textarea'].includes(node.name))return;
    const type=attrText(node,'type');
    if(type==='hidden'||attr(node,'hidden'))return;
    const wrapper=parents.findLast(labelTag);
    if(wrapper && !parents.some(p=>p.type==='Component'&&['Field','SettingsField','InlineField'].includes(p.name))){
      const label=captionOf(wrapper,node,source);
      const surface=parents.some(p=>p.type==='Component'&&p.name==='AuthSurface')?'':' surface';
      if(!label)return;
      if(type==='checkbox'){
        // A checkbox group is a selection widget, not a switch.
        const bind=node.attributes.find(a=>a.type==='BindDirective'&&a.name==='checked');
        const checked=bind?source.slice(bind.start,bind.end):codeForAttr(node,source,'checked');
        if(!checked||node.attributes.some(a=>a.type==='BindDirective'&&a.name==='group'))return;
        const change=expr(source,attr(node,'onchange'));
        // Only the known side-effect-only handler can change from Event to checked.
        if(change&&change!=='chooseSeasons')return;
        const passthrough=['name','disabled'].map(key=>codeForAttr(node,source,key)).filter(Boolean).join(' ');
        const submitValue=codeForAttr(node,source,'value').replace(/^value/,'submitValue');
        add(wrapper.start,wrapper.end,'<InventoryField'+surface+' toggle row label='+label+' '+checked+' '+passthrough+' '+submitValue+(change?' onchange={()=>chooseSeasons()}':'')+'/>');
      } else {
        const search=type==='search'||node.name==='input'&&/^"Search\b/.test(label);
        const searchShell=attrText(wrapper,'class')==='search-input';
        const layoutSlot=search||parents.some(p=>element(p,'form')&&attrText(p,'class')==='request-form');
        const helper=wrapper.fragment.nodes.find(n=>element(n,'small'));
        const hint=helper?.fragment.nodes.every(n=>n.type==='Text')?helper.fragment.nodes.map(n=>n.data).join('').trim():'';
        let control=source.slice(node.start,node.end);
        if(search&&!type)control=control.replace(/^<input\b/,'<input type="search"');
        add(wrapper.start,wrapper.end,(layoutSlot?'<div class="inventory-field-slot">':'')+
          '<InventoryField' +surface+(search?' icon="search"':'')+(searchShell?' hideLabel':'')+' label='+label+(hint?' hint='+JSON.stringify(hint):'')+'>'+
          control+'</InventoryField>'+(layoutSlot?'</div>':''));
      }
      imported=true;
      return;
    }
    if(!wrapper&&!parents.some(p=>p.type==='Component'&&['Field','SettingsField','InlineField'].includes(p.name))){
      const site=file.endsWith('/routes/games/+page.svelte')||file.endsWith('/routes/music/+page.svelte');
      const quickList=file.endsWith('/components/WorkListActions.svelte')&&attrText(node,'aria-label')==='List name';
      if(!(site&&type==='search')&&!quickList)return;
      const label=JSON.stringify(attrText(node,'aria-label'));
      add(node.start,node.end,'<div class="inventory-field-slot"><InventoryField '+(site?'surface icon="search"':'class="menu-row"')+
        ' hideLabel label='+label+'>'+source.slice(node.start,node.end)+'</InventoryField></div>');
      imported=true;
    }
  });
  if(specs&&selectIndex!==specs.length)throw Error('Missing Select in '+file);
  // Wrapper replacements take precedence over insertions inside them.
  const useful=edits.filter(e=>!edits.some(w=>w!==e&&w.start<=e.start&&w.end>=e.end&&w.start!==w.end));
  if(!useful.length)return migrateTemporal(source);
  let code=source;
  for(const {start,end,out} of useful.sort((a,b)=>b.start-a.start))code=code.slice(0,start)+out+code.slice(end);
  if(imported)code=code.replace(/<script\b(?![^>]*\bmodule\b)[^>]*>/,s=>s+'\n  import InventoryField from "#lib/ui/components/Field.svelte";');
  if(file.endsWith('/routes/onboarding/Services.svelte'))code=code.replace("  let server=$state(", "  let traktServer=$state('');\n  let server=$state(");
  const selectors=Object.entries(obsoleteStyles).find(([suffix])=>file.endsWith('/'+suffix))?.[1];
  if(selectors){
    const {css}=parse(code,{modern:true});
    if(css){
      const {start,end}=css.content, sheet=postcss.parse(code.slice(start,end));
      sheet.walkRules(rule=>{if(selectors.includes(rule.selector.trim()))rule.remove();});
      code=code.slice(0,start)+sheet.toString()+code.slice(end);
    }
  }
  return migrateTemporal(code);
}
