const escapeText=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const revision='06aea6a5ea2a28ddb2fd38376a861af30e9f4f93';
const sourceFor=(path,label)=>`<a href="https://github.com/tdeverx/coast/blob/${revision}/${escapeText(path)}" target="_blank" rel="noopener">${escapeText(label)} ↗</a>`;
const reviewURL=(id,state,use,other)=>{
  const params=new URLSearchParams({view:'inventory'});
  if(Number.isInteger(state))params.set('sample',String(state));
  if(Number.isInteger(use))params.set('use',String(use));
  if(Number.isInteger(other))params.set('other',String(other));
  return 'index.html?'+params+'#'+encodeURIComponent(id);
};
function destination(id,state){
  const design=newFor(id);
  if(!design)return {label:entryFor(id)?.title??id};
  if(familyFor.has(id))return {label:design.title,href:reviewURL(id)};
  const variants=Object.values(design.variants??{});
  const index=state===undefined?-1:variants.findIndex(v=>v.scenario===state);
  return {label:design.title,href:reviewURL(design.id,index>=0?index:undefined)};
}
function sampleParams(sample){
  const params=new URLSearchParams({id:sample.id,state:String(sample.state)});
  if(sample.reference)params.set('reference',sample.reference);
  if(sample.scenario)params.set('scenario',sample.scenario);
  if(sample.design)params.set('design',sample.design);
  return params;
}
function fixtures(entry){
  if(entry.preview)return entry.preview;
  return entry.states.map(state=>{
    const colon=state.indexOf(':');
    return {id:'library',state:0,label:state==='default'?'Default':state.replaceAll(/[-.:]/g,' '),
      reference:colon<0?entry.id:state.slice(0,colon),scenario:colon<0?state:state.slice(colon+1)};
  });
}
const groupDefinitions=[
  {id:'merge',action:'Merge',title:'Consolidate shared UI',note:'Only the named presentation or standalone API is a migration target. Preserve behaviour and shared source files until all callers are covered.'},
  {id:'reuse',action:'Reuse',title:'Reuse existing designs',note:'Keep the approved design and behaviour in the shared control. Consolidate its public API once the existing callers are covered.'},
  {id:'local',action:'Local',title:'Keep in feature',note:'Keep the implementation and behaviour with the existing owner. Review the shared design once.'},
  {id:'examples',action:'Example',title:'Usage examples',note:'Keep the feature and show its usage under the linked design.'},
  {id:'keep',action:'Keep',title:'Keep or update in place',note:'These entries stay. When there’s a proposed After entry, you can open it from here.'}
];
const rows=new Map();
const migrationList=document.getElementById('migration-list');
const migrationNav=document.getElementById('migration-groups');
const el=(tag,attributes={})=>Object.assign(document.createElement(tag),attributes);
let openRow;
function populate(card){
  const {entry,container}=rows.get(card.id);
  const samples=fixtures(entry);
  const selector=el('select');
  selector.setAttribute('aria-label','Original example for '+entry.title);
  samples.forEach((sample,index)=>selector.add(new Option(sample.label,String(index))));
  const frame=el('iframe',{title:'Before · '+entry.title});
  const update=()=>{
    const sample=samples[Number(selector.value)];
    frame.src='/sample.html?'+sampleParams(sample);
  };
  if(samples.length>1)container.append(selector);
  container.append(frame);
  selector.addEventListener('change',update);
  update();
}
for(const group of groupDefinitions){
  const entries=[...inventoryEntries,...formWrappers].filter(e=>e.action===group.action);
  const section=el('section',{id:group.id,className:'migration-group'});
  section.innerHTML=`<h2>${group.title} <span>${entries.length}</span></h2><p>${group.note}</p>`;
  migrationNav.add(new Option(`${group.title} · ${entries.length}`,group.id));
  const destinations=[...new Set(entries.map(e=>group.action==='Keep'?e.id:e.target))].map(id=>({id,...destination(id)}));
  destinations.sort((a,b)=>a.label.localeCompare(b.label));
  for(const target of destinations){
    const block=el('div',{className:'migration-destination'});
    if(group.action!=='Keep'){
      if(!target.href)throw new Error('Missing migration destination: '+target.id);
      block.innerHTML=`<h3 class="destination-heading"><span class="eyebrow">${['Merge','Reuse'].includes(group.action)?'Destination':'Related design'}</span><a href="${escapeText(target.href)}">${escapeText(target.label)} <span aria-hidden="true">→</span></a></h3>`;
    }else block.classList.add('migration-keep');
    for(const entry of entries.filter(e=>(group.action==='Keep'?e.id:e.target)===target.id).sort((a,b)=>a.title.localeCompare(b.title))){
      const card=el('details',{id:entry.id,className:'migration-card'});
      const split=Object.entries(entry.split??{}).map(([state,id])=>{
        const next=destination(id,state);
        return `<li>${escapeText(state)} → <a href="${escapeText(next.href)}">${escapeText(next.label)}</a></li>`;
      }).join('');
      card.innerHTML=`<summary><strong>${escapeText(entry.title)}</strong></summary>
        <div class="migration-detail"><p>${escapeText(entry.reason||(target.href?'Remains in the inventory. See the proposed design for any changes.':'Stays in its existing feature. No separate migration is proposed.'))}</p>
        ${group.action==='Keep'&&target.href?`<a class="keep-destination" href="${escapeText(target.href)}">Open in New UI →</a>`:''}
        ${familyFor.has(entry.id)||entry.example?`<a class="keep-destination" href="${reviewURL(entry.example??entry.id)}">Open this example →</a>`:''}
        ${entry.id==='Rating'?'<a class="keep-destination" href="index.html?view=inventory#Rating">Open Rating in Field Item →</a>':''}
        ${split?'<ul class="migration-splits">'+split+'</ul>':''}
        <div class="migration-sources">${entry.sources.map(path=>sourceFor(path,path.split('/').at(-1))).join('')}</div>
        <div class="migration-specimen"></div></div>`;
      rows.set(entry.id,{entry,container:card.querySelector('.migration-specimen')});
      card.addEventListener('toggle',()=>{
        const {container}=rows.get(entry.id);
        if(!card.open){container.replaceChildren();if(openRow===card)openRow=null;return;}
        if(openRow&&openRow!==card)openRow.open=false;
        openRow=card;
        if(!container.childElementCount)populate(card);
      });
      block.append(card);
    }
    section.append(block);
  }
  migrationList.append(section);
}
const query=new URLSearchParams(location.search);
const part=query.get('part');
const selectedPart=newFor(part)?part:legacyDestination(part);
const current=newFor(selectedPart);
if(current&&query.has('preview')){
  const original=document.getElementById('original');
  const requested=new URLSearchParams(query.get('preview'));
  // Keep this on the local, unmodified renderer. Never forward After or arbitrary URLs.
  const params=new URLSearchParams();
  for(const field of ['id','state','reference','scenario','design','inspect']){
    if(requested.has(field))params.set(field,requested.get(field));
  }
  if(/^[\w.-]+$/.test(params.get('id')??'')&&/^\d+$/.test(params.get('state')??'')){
    const back=reviewURL(selectedPart,Number(query.get('sample')),Number(query.get('use')),query.has('other')?Number(query.get('other')):undefined);
    original.innerHTML=`<div class="stage original-stage"><div class="stage-bar"><h2 id="original-title"><span class="eyebrow">Before</span>${escapeText(current.title)}</h2><a class="baseline-link" href="${escapeText(back)}">Back to New UI →</a></div>
      <div class="viewport"><iframe title="Before · ${escapeText(current.title)}" src="/sample.html?${escapeText(params.toString())}"></iframe></div></div>`;
    original.hidden=false;
  }
}
function openLinkedRow(){
  let id;
  try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}
  const row=rows.has(id)?document.getElementById(id):null;
  const group=row?.closest('.migration-group')??groupDefinitions.find(entry=>entry.id===id);
  migrationNav.value=group?.id??'';
  if(row){
    row.open=true;
    row.scrollIntoView({block:'start'});
  }
}
migrationNav.addEventListener('change',()=>{
  if(!migrationNav.value)return;
  const group=document.getElementById(migrationNav.value);
  if(location.hash==='#'+group.id)group.scrollIntoView({block:'start'});
  else location.hash=group.id;
});
window.addEventListener('hashchange',openLinkedRow);
openLinkedRow();
