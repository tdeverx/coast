const {fieldKinds,fieldTextModes,fieldStates,supportsReadonly}=globalThis.coastFieldPreview;
const $ = id=>document.getElementById(id);
const catalogueAction={Merge:'Consolidate',Reuse:'Reuse',Local:'Keep in feature',Example:'Example'};
const revision='06aea6a5ea2a28ddb2fd38376a861af30e9f4f93';
const html = text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pathFor = path=>/^(src|scripts|tests|renderers)\//.test(path)?path:'src/lib/'+path;
function source(ref,label=ref) {
  if(!ref)return '';
  const [path,line]=ref.split(':');
  return `<a target="_blank" rel="noopener" href="https://github.com/tdeverx/coast/blob/${revision}/${pathFor(path)}${line?'#L'+line:''}">${html(label)} ↗</a>`;
}
let current, active, groups=[];
const selected=new Map();
const panes=new Map();
const restVariant=-1,showDesign=-2;
const isLiveButtonReview=()=>proposals[current]?.id==='Button';
const isLiveFieldReview=()=>['Field','FieldItem'].includes(proposals[current]?.id);
const isSegmentReview=()=>proposals[current]?.id==='SegmentedControl';
const isMenuReview=()=>proposals[current]?.id==='WorkMenu';
let menuTarget='media:movie';
const menuOverrides=new Map();
const menuLastForFamily=new Map();
function applyMenuOptions(render=false){
  if(!isMenuReview())return;
  const frame=$('compare').querySelector('iframe');
  const manifest=frame?.contentWindow?.coastMenuInventory;
  if(!manifest)return;
  const currentMenu=manifest.examples.find(item=>item.id===menuTarget)??manifest.examples.find(item=>item.id===manifest.defaultId);
  menuTarget=currentMenu.id;
  menuLastForFamily.set(currentMenu.group,menuTarget);
  const options=menuOverrides.get(menuTarget)??{};
  const controls=$('preview-controls');
  const checked=condition=>options[condition.id]??condition.initial;
  if(render||!controls.querySelector('[data-menu-inventory-family]')){
    const sectionNames=[...new Set(manifest.examples.map(item=>item.group))];
    const examples=manifest.examples.filter(item=>item.group===currentMenu.group);
    const group=(id,label,buttons)=>`<div class="preview-group">
      <span id="${id}" class="preview-label">${label}</span>
      <div class="preview-options" role="group" aria-labelledby="${id}">${buttons}</div>
    </div>`;
    controls.innerHTML=group('preview-menu-family','Menu type',sectionNames.map(section=>
      `<button type="button" data-menu-inventory-family="${html(section)}" aria-pressed="${section===currentMenu.group}">${html(section)}</button>`).join(''))
      +(examples.length>1?group('preview-menu-example','Examples',examples.map(item=>
        `<button type="button" data-menu-inventory-target="${html(item.id)}" aria-pressed="${item.id===menuTarget}">${html(item.label)}</button>`).join('')):'')
      +`<div class="preview-group menu-inventory-options">
      ${currentMenu.controls.length?`<span class="preview-label" id="preview-menu-conditions">Optional rows</span>
      <div class="menu-inventory-toggles" role="group" aria-labelledby="preview-menu-conditions">${currentMenu.controls.map(condition=>
        `<label><input type="checkbox" data-menu-inventory-condition="${html(condition.id)}" ${checked(condition)?'checked':''}> ${html(condition.label)}</label>`).join('')}</div>`:''}
    </div>`;
    controls.hidden=$('toolbar').hidden=false;
  }
  for(const control of currentMenu.controls){
    const toggle=controls.querySelector(`[data-menu-inventory-condition="${CSS.escape(control.id)}"]`);
    const dependency=currentMenu.controls.find(item=>item.id===control.requires);
    if(toggle){
      toggle.disabled=!!dependency&&!checked(dependency);
      toggle.title=toggle.disabled?'Requires '+dependency.label:'';
    }
  }
  frame.contentWindow.dispatchEvent(new frame.contentWindow.CustomEvent('coast-menu-inventory',{detail:{target:menuTarget,options}}));
}
const isDisclosureReview=()=>proposals[current]?.id==='editor.disclosure';
let disclosureVariant='standard';
function applyDisclosureOptions(){
  if(!isDisclosureReview())return;
  $('preview-controls').querySelectorAll('[data-disclosure-variant]').forEach(button=>
    button.setAttribute('aria-pressed',String(button.dataset.disclosureVariant===disclosureVariant)));
  const frame=$('compare').querySelector('iframe');
  if(frame?.contentDocument?.body?.dataset.mounted){
    frame.contentWindow.dispatchEvent(new frame.contentWindow.CustomEvent('coast-disclosure-preview',{detail:disclosureVariant}));
  }
}
let segmentState='rest', segmentOverflow=false, segmentArrows=true;
function applySegmentOptions(){
  if(!isSegmentReview())return;
  $('preview-controls').querySelectorAll('[data-segment-state]').forEach(button=>
    button.setAttribute('aria-pressed',String(button.dataset.segmentState===segmentState)));
  const frame=$('compare').querySelector('iframe');
  if(frame?.contentDocument?.body?.dataset.mounted){
    frame.contentWindow.dispatchEvent(new frame.contentWindow.CustomEvent('coast-segment-preview',{
      detail:{state:segmentState,overflow:segmentOverflow,arrows:segmentArrows}
    }));
  }
}
document.body.dataset.mode='inventory';
document.querySelector('#modes [data-mode="inventory"]').setAttribute('aria-current','page');
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
$('component-picker').innerHTML=proposalGroups.map(({name,items})=>`<optgroup label="${html(name)}">`+
  items.map(({title,id,approval})=>`<option value="${id}">${html(title)}${approval==='approved'?' · Approved':''}</option>`).join('')+'</optgroup>').join('');
$('component-picker').onchange=()=>location.hash=$('component-picker').value;
$('prev').onclick=()=>location.hash=proposals.at(current-1).id;
$('next').onclick=()=>location.hash=proposals[(current+1)%proposals.length].id;
function inspectSample(frame,selector,kind){
  const doc=frame.contentDocument;
  const output=frame.closest('.stage').querySelector('.measurement');
  let previous,scheduled;
  function update(){
    scheduled=false;
    const el=[...doc.querySelectorAll(selector)].find(node=>node.getClientRects().length);
    if(!el){
      output.textContent=doc.querySelector('.media-card.loading')?'Measurements appear when the artwork loads.':'Reset the example to see this control.';
      previous=null;return;
    }
    const isType=kind==='typography';
    const paintedLabel=isType?el.querySelector('[data-label-text],.action-copy-ink'):null;
    const style=doc.defaultView.getComputedStyle(paintedLabel??el);
    const control=el.closest('button,a,label.menu-row');
    const outline=el.querySelector('[stroke-width]')??(el.hasAttribute('stroke-width')?el:null);
    const stroke=outline?parseFloat(doc.defaultView.getComputedStyle(outline).strokeWidth):null;
    const mark=el.tagName==='IMG'||el.getAttribute('viewBox')?.includes('64 64');
    const fill=mark?'Brand mark':el.classList.contains('coast-icon-filled')?'Filled':'Outline';
    const layout=kind==='spacing';
    const lengths=value=>value.replaceAll('normal','0').replace(/(-?[\d.]+)px/g,(_,px)=>String(Math.round(Number(px)*10)/10));
    const corner=style.borderRadius;
    const shape=corner==='50%'?'Circle':parseFloat(corner)>=99?'Pill':lengths(corner);
    const values=layout?[
      ['Padding',lengths(style.padding)],['Gap',lengths(style.gap)],
      ['Margin',lengths(style.margin)],['Radius',shape]
    ]:isType?[
      ['Size',style.fontSize],['Weight',style.fontWeight],['Line height',style.lineHeight],
      ['Tracking',style.letterSpacing]
    ]:[
      ['Glyph',style.width],['Style',fill],
      ['Stroke',stroke?stroke+' units':'—'],
      ['Control (px)',control&&control.matches('button,.icon-button,.button,.menu-row')?control.offsetWidth+'×'+control.offsetHeight:'—']
    ];
    const signature=JSON.stringify(values)+(el.textContent||'')+(el.getAttribute('aria-label')||'');
    if(previous===signature)return;
    previous=signature;
    output.innerHTML=values.map(([name,value])=>`<span>${name}<b>${html(value)}</b></span>`).join('');
    const specimen=document.createElement('strong');
    specimen.setAttribute('aria-hidden','true');
    if(layout){
      const sample=document.createElement('i');
      sample.style.borderRadius=shape==='Pill'?'999px':shape==='Circle'?'50%':Math.min(10,parseFloat(corner)/2)+'px';
      if(shape==='Circle')sample.style.width='24px';
      specimen.append(sample);
    }else if(isType){
      specimen.style.fontFamily=style.fontFamily;
      specimen.style.fontSize=style.fontSize;
      specimen.style.fontWeight=style.fontWeight;
      specimen.style.lineHeight=style.lineHeight;
      specimen.style.letterSpacing=style.letterSpacing;
      specimen.textContent=el.classList.contains('digit')?'10':'Aa';
    }else{
      const glyph=el.cloneNode(true);
      glyph.style.width=style.width;
      glyph.style.height=style.height;
      glyph.style.fill=style.fill==='none'?'none':'currentColor';
      if(stroke)for(const path of glyph.querySelectorAll('[stroke-width]'))path.style.strokeWidth=String(stroke);
      specimen.append(glyph);
    }
    output.prepend(specimen);
  }
  const schedule=()=>{
    if(!scheduled){scheduled=true;frame.contentWindow.requestAnimationFrame(update);}
  };
  if(!doc.body)return;
  const observer=new MutationObserver(schedule);
  observer.observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-current','aria-pressed','open','hidden','class']});
  frame.contentWindow.addEventListener('resize',schedule);
  frame.contentWindow.addEventListener('pagehide',()=>observer.disconnect(),{once:true});
  doc.fonts.ready.then(()=>{if(frame.isConnected)schedule();});
  update();
}
function scaleGuide(role,sample){
  const {id,state:s,width}=sample;
  const owner=['MediaHero','CountdownDigits','EmptyState'][s];
  const ref=id==='icons'?source('ui/components/Icon.svelte','Icon')+' · ':id==='display'?source('ui/components/'+owner+'.svelte',owner)+' · ':
    exampleSource(id,s)||source(examples.find(item=>item.id===id).refs[0],'Source')+' · ';
  const hint=width?' · '+width+' px viewport. Scroll sideways if needed.':
    id==='cards'?' · Hover the artwork or Tab to reveal the controls.':'';
  return ref+html(role[2]+hint);
}
function showUses(role,choice){
  const [,id,index,selector,width]=role[3][choice];
  return {id,state:index,selector,width};
}
function showStyles(open){
  $('roles').hidden=!open;
  $('styles').setAttribute('aria-expanded',open);
  $('styles').textContent=open?'Hide styles':'All styles';
}
$('styles').onclick=()=>showStyles($('roles').hidden);
$('choose-role').onchange=()=>preview(+$('choose-role').value);
function render(){
  let id=location.hash.slice(1);
  const url=new URL(location.href);
  const item=newFor(id)??proposals[0];
  if(id==='Rating'||id==='rating'){
    fieldKind='actions';
    fieldActionExample='rating';
  }
  // Old feature links now open the owning component rather than a gallery.
  // Its numeric state index does not necessarily match the canonical variant list.
  if(url.searchParams.get('view')==='usage'||(id&&id!==item.id)){
    if(id!==item.id||url.searchParams.get('view')==='usage'){
      const linked=Object.entries(item.preview.samples??{}).filter(([,s])=>s.id===id);
      const target=linked[Number(url.searchParams.get('sample'))]??linked[0];
      if(target)url.searchParams.set('sample',target[0]);
      else url.searchParams.delete('sample');
      url.searchParams.delete('use');
      url.searchParams.delete('other');
    }
    url.searchParams.set('view','inventory');
    url.hash=item.id;
    history.replaceState(null,'',url);
  }
  current=proposals.indexOf(item);
  active=item.preview;
  document.title=item.title+' · New UI · Coast';
  $('component-picker').value=item.id;
  document.body.dataset.layer=item.section;
  $('title').textContent=item.title;
  const changes=item.changes;
  const incoming=item.relatedEntries.filter(entry=>!familyFor.has(entry.id));
  $('changes').innerHTML=changes.map(part=>`<div class="item-change">
    ${changes.length>1?'<h3>'+html(part.title)+'</h3>':''}
    ${!part.change?'<p>'+html(part.evidence??part.summary)+'</p>':''}
    ${part.change?`<dl class="change-row">${['Change','Keep','Remove'].filter(label=>part[label.toLowerCase()]).map(label=>
      `<div><dt>${label}</dt><dd>${part[label.toLowerCase()]}</dd></div>`).join('')}</dl>`:''}</div>`).join('');
  if(incoming.length)$('changes').insertAdjacentHTML('beforeend',`<ul class="incoming-list">${incoming.map(e=>
    `<li><span class="action-label">${catalogueAction[e.action]}</span><div><a href="migrations.html#${encodeURIComponent(e.id)}">${html(e.title)} <span aria-hidden="true">↗</span></a><p>${html(e.reason)}</p></div></li>`).join('')}</ul>`);
  if(!changes.length&&!incoming.length)$('changes').textContent='No standalone change proposed.';
  const roles=scales[active.id];
  $('scale-tools').hidden=!roles;
  if(roles)$('choose-role').innerHTML=roles.map(([name,value],i)=>`<option value="${i}">${html(name)} · ${html(value)}</option>`).join('');
  $('choose-role').hidden=$('styles').hidden=!roles;
  showStyles(false);
  const controls=$('preview-controls');
  if(roles)$('roles').append(controls);
  else $('toolbar').prepend(controls);
  const labels=active.states.concat((active.related??[]).map(item=>item.label));
  const order=active.order??labels.map((_,i)=>i);
  groups=previewGroups(item.id,labels,order,roles).map(group=>({...group,key:group.title.toLowerCase().replaceAll(' ','-')}));
  const liveButtonStates=isLiveButtonReview();
  const liveStates=liveButtonStates||isLiveFieldReview();
  const hasVariants=groups.some(group=>group.key==='variants');
  const states=groups.find(group=>group.key==='states');
  if(states&&hasVariants&&!liveStates)states.entries.unshift(restVariant);
  const usage=groups.find(group=>group.key==='usage');
  if(usage&&hasVariants)usage.entries.unshift(showDesign);
  const labelFor=index=>index===showDesign?'Design':index===restVariant?'Rest':labels[index];
  const switchable=groups.filter(({key,entries})=>key!=='variants'&&entries.length>1);
  controls.hidden=!switchable.length;
  $('toolbar').hidden=!roles&&!switchable.length;
  controls.innerHTML=switchable.map(({title,entries})=>{
    const id='preview-'+title.toLowerCase().replaceAll(' ','-');
    return `<div class="preview-group${!roles&&item.id!=='Button'&&entries.length>8?' many':''}">
      <span id="${id}" class="preview-label">${title}</span>
      <div class="preview-options" role="group" aria-labelledby="${id}">${entries.map(i=>
        `<button type="button" data-state="${i}">${html(labelFor(i))}${roles?'<span>'+html(roles[i][1])+'</span>':''}</button>`).join('')}</div>
      ${roles?'':`<select data-preview-picker aria-labelledby="${id}">
        <option value="" disabled>Choose…</option>${entries.map(i=>`<option value="${i}">${html(labelFor(i))}</option>`).join('')}</select>`}
    </div>`;
  }).join('');
  if(isMenuReview()){
    controls.hidden=$('toolbar').hidden=false;
    controls.innerHTML='<p role="status" class="preview-label">Loading menu options…</p>';
  }
  if(isDisclosureReview()){
    controls.hidden=$('toolbar').hidden=false;
    controls.innerHTML=`<div class="preview-group">
      <span class="preview-label" id="disclosure-variants">Variants</span>
      <div class="preview-options" role="group" aria-labelledby="disclosure-variants">
        ${['Standard','Grouped'].map(label=>`<button type="button" data-disclosure-variant="${label.toLowerCase()}">${label}</button>`).join('')}
      </div>
    </div>`;
  }
  if(isSegmentReview()){
    controls.hidden=$('toolbar').hidden=false;
    controls.innerHTML=`<div class="preview-group">
      <span class="preview-label" id="segment-states">States</span>
      <div class="preview-options" role="group" aria-labelledby="segment-states">
        ${['Rest','Hover','Pressed','Focus','Disabled'].map(state=>`<button type="button" data-segment-state="${state.toLowerCase()}">${state}</button>`).join('')}
      </div>
    </div><div class="preview-group">
      <span class="preview-label" id="segment-options-label">Options</span>
      <div class="segment-options" role="group" aria-labelledby="segment-options-label">
        <label><input type="checkbox" data-segment-overflow ${segmentOverflow?'checked':''}> Simulate overflow</label>
        <label><input type="checkbox" data-segment-arrows ${segmentArrows?'checked':''}> Show arrows on overflow</label>
      </div>
    </div>`;
  }
  const requested=url.searchParams.get('sample');
  const other=url.searchParams.get('other');
  const use=Number(url.searchParams.get('use'));
  $('motion-tools').hidden=true;
  selected.clear();
  panes.clear();
  $('compare').replaceChildren();
  $('button-options').hidden=!liveButtonStates;
  $('label-options').hidden=item.id!=='Label';
  $('field-options').hidden=!isLiveFieldReview();
  for(const group of groups){
    const index=[requested,other].find(value=>value!==null&&group.entries.includes(Number(value)));
    const initial=index===undefined?group.entries[0]:Number(index);
    selected.set(group.key,initial);
    if(liveStates&&group.key==='states')continue;
    const all=group.key==='variants';
    for(const entry of all?group.entries:[initial]){
      const pane=document.createElement('div');
      pane.dataset.pane=group.key;
      const key=all?'variants:'+entry:group.key;
      panes.set(key,pane);
      $('compare').append(pane);
      if(entry===restVariant||entry===showDesign)continue;
      const useCount=roles?.[entry]?.[3].length??0;
      preview(entry,Number.isInteger(use)&&use>=0&&use<useCount?use:0);
    }
  }
  if(liveButtonStates)applyButtonState(selected.get('states'));
  else if(isLiveFieldReview())applyFieldState(selected.get('states'));
  else if(states||usage)updatePreviewVisibility();
  if(isSegmentReview())applySegmentOptions();
  if(isDisclosureReview())applyDisclosureOptions();
  markSelection();
  if(requested!==null||other!==null){
    url.searchParams.delete('sample');
    url.searchParams.delete('use');
    url.searchParams.delete('other');
    history.replaceState(null,'',url);
  }
  if(location.protocol==='file:')$('compare').innerHTML='<p>Start the component preview with <code>node docs/audits/2026-12-14-ui/preview.mjs</code> and <a href="http://127.0.0.1:4359/">open the review</a>.</p>';
  const destination=requested!==null&&active.samples?.[requested]?panes.get('variants:'+requested):null;
  if(destination&&!destination.hidden)destination.scrollIntoView({block:'center'});
  else window.scrollTo(0,0);
}
function applyButtonState(index){
  if(!isLiveButtonReview())return;
  const state=active.states[index];
  if(!state)return;
  selected.set('states',index);
  const frame=$('compare').querySelector('iframe');
  if(frame?.contentDocument?.body?.dataset.mounted){
    frame.contentWindow.dispatchEvent(new frame.contentWindow.CustomEvent('coast-button-preview-state',{
      detail:{state,destructive:$('button-destructive').checked,iconShape:$('button-circles').checked?'circle':'pill',feedback:$('button-feedback').checked,finish:$('button-glass').checked?'glass':'clear'}
    }));
  }
  markSelection();
}
$('button-options').onchange=()=>applyButtonState(selected.get('states'));
let fieldKind='text', fieldPickerPlacement='pinned', fieldActionExample='rating', fieldActionLayout='field';
$('field-kinds').innerHTML=Object.entries(fieldKinds).filter(([kind])=>kind==='text'||!fieldTextModes.includes(kind)).map(([kind,{title}])=>
  `<button type="button" data-field-kind="${kind}" aria-pressed="${kind==='text'}">${html(title)}</button>`).join('');
const fieldStateSupported=(state,kind)=>state!=='Read-only'||supportsReadonly(kind);
function applyFieldState(index){
  if(!isLiveFieldReview())return;
  const framed=proposals[current]?.id==='Field';
  let state=active.states[index];
  if(!fieldStates.includes(state))return;
  if(!fieldStateSupported(state,fieldKind)){state='Rest';index=active.states.indexOf(state);}
  selected.set('states',index);
  for(const button of $('preview-controls').querySelectorAll('[data-state]')){
    button.disabled=!fieldStateSupported(active.states[Number(button.dataset.state)],fieldKind);
  }
  for(const option of $('preview-controls').querySelectorAll('[data-preview-picker] option[value]')){
    if(option.value!=='')option.disabled=!fieldStateSupported(active.states[Number(option.value)],fieldKind);
  }
  for(const button of $('field-options').querySelectorAll('[data-field-kind]')){
    button.setAttribute('aria-pressed',String(button.dataset.fieldKind===fieldKind));
  }
  const picker=fieldKind==='picker',actions=fieldKind==='actions',simple=picker||fieldKind==='toggle'||actions;
  const mode=fieldKind==='text'?$('field-text-format').value:fieldKind;
  $('field-text-options').hidden=fieldKind!=='text';
  $('field-actions-options').hidden=!actions;
  $('field-action-layout-options').hidden=!actions;
  for(const button of $('field-action-layout-options').querySelectorAll('[data-field-action-layout]'))
    button.setAttribute('aria-pressed',String(button.dataset.fieldActionLayout===fieldActionLayout));
  for(const button of $('field-actions-options').querySelectorAll('[data-field-action-example]'))
    button.setAttribute('aria-pressed',String(button.dataset.fieldActionExample===fieldActionExample));
  $('field-mask-option').hidden=mode!=='password';
  $('field-picker-options').hidden=!framed||!picker;
  $('field-group-option').hidden=!framed||picker;
  for(const button of $('field-picker-options').querySelectorAll('[data-field-picker-placement]')){
    button.setAttribute('aria-pressed',String(button.dataset.fieldPickerPlacement===fieldPickerPlacement));
  }
  $('field-multiline-option').hidden=mode!=='text';
  for(const control of ['show-label','optional'])$('field-'+control).disabled=simple;
  $('field-required').disabled=simple||fieldKind==='range';
  const validationSupported=!actions&&globalThis.coastFieldSupportsValidation(fieldKind);
  $('field-validation-options').hidden=!validationSupported;
  if(!validationSupported)$('field-validation-none').checked=true;
  const validity=document.querySelector('input[name="field-validation"]:checked')?.value??'none';
  const frame=$('compare').querySelector('iframe');
  if(frame?.contentDocument?.body?.dataset.mounted){
    frame.contentWindow.dispatchEvent(new frame.contentWindow.CustomEvent('coast-field-preview-state',{detail:{
      state,validity,kind:mode,actionExample:fieldActionExample,actionLayout:fieldActionLayout,masked:$('field-mask').checked,grouped:!$('field-group-option').hidden&&$('field-grouped').checked,pickerPlacement:framed?fieldPickerPlacement:'pinned',pickerEditable:framed&&$('field-picker-editable').checked,multiline:mode==='text'&&$('field-multiline').checked,label:$('field-label-text').value,
      showLabel:$('field-show-label').checked,leadingIcon:$('field-leading-icon').checked,
      optional:$('field-optional').checked,required:!$('field-required').disabled&&$('field-required').checked
    }}));
  }
  markSelection();
}
$('field-options').onclick=event=>{
  const button=event.target.closest('[data-field-kind],[data-field-picker-placement],[data-field-action-example],[data-field-action-layout]');
  if(!button)return;
  if(button.dataset.fieldKind)fieldKind=button.dataset.fieldKind;
  if(button.dataset.fieldPickerPlacement)fieldPickerPlacement=button.dataset.fieldPickerPlacement;
  if(button.dataset.fieldActionExample)fieldActionExample=button.dataset.fieldActionExample;
  if(button.dataset.fieldActionLayout)fieldActionLayout=button.dataset.fieldActionLayout;
  applyFieldState(selected.get('states'));
};
$('field-options').onchange=event=>{
  if(event.target.id==='field-text-format'&&event.target.value==='password')$('field-mask').checked=true;
  if(event.target.id==='field-required'&&event.target.checked)$('field-optional').checked=false;
  if(event.target.id==='field-optional'&&event.target.checked)$('field-required').checked=false;
  applyFieldState(selected.get('states'));
};
$('field-label-text').oninput=()=>applyFieldState(selected.get('states'));
let labelMode='plain',labelPlacement='leading',labelState='rest',labelSpacing='default';
function applyLabelOptions(){
  if(proposals[current]?.id!=='Label')return;
  const frame=$('compare').querySelector('iframe');
  const mode=labelMode;
  $('label-placement-options').hidden=mode==='link';
  $('label-spacing-options').hidden=mode==='link';
  if(mode==='plain' && ['hover','pressed'].includes(labelState))labelState='rest';
  for(const button of $('label-options').querySelectorAll('[data-label-state=hover], [data-label-state=pressed]')){
    button.hidden=mode!=='link';
  }
  for(const button of $('label-options').querySelectorAll('[data-label-mode], [data-label-placement], [data-label-state], [data-label-spacing]')){
    const {labelMode:modeOption,labelPlacement:placementOption,labelState:stateOption,labelSpacing:spacingOption}=button.dataset;
    button.setAttribute('aria-pressed',String(modeOption===mode||placementOption===labelPlacement||stateOption===labelState||spacingOption===labelSpacing));
  }
  if(frame?.contentDocument?.body?.dataset.mounted){
    frame.contentWindow.dispatchEvent(new frame.contentWindow.CustomEvent('coast-label-preview-options',{
      detail:{mode,state:labelState,iconPosition:labelPlacement,spacing:labelSpacing,danger:$('label-danger').checked}
    }));
  }
}
$('label-options').onclick=event=>{
  const option=event.target.closest('[data-label-mode], [data-label-placement], [data-label-state], [data-label-spacing]');
  if(!option)return;
  if(option.dataset.labelMode)labelMode=option.dataset.labelMode;
  if(option.dataset.labelPlacement)labelPlacement=option.dataset.labelPlacement;
  if(option.dataset.labelSpacing)labelSpacing=option.dataset.labelSpacing;
  if(option.dataset.labelState)labelState=option.dataset.labelState;
  applyLabelOptions();
};
$('label-options').onchange=applyLabelOptions;
function updatePreviewVisibility(){
  const showUsage=selected.has('usage')&&selected.get('usage')!==showDesign;
  const showState=!showUsage&&selected.has('states')&&selected.get('states')!==restVariant;
  for(const pane of panes.values()){
    if(pane.dataset.pane==='variants')pane.hidden=showState||showUsage;
    else if(pane.dataset.pane==='states')pane.hidden=!showState;
    else if(pane.dataset.pane==='usage')pane.hidden=!showUsage;
  }
}
function selectPreview(index){
  if(isLiveButtonReview()&&groups.some(g=>g.key==='states'&&g.entries.includes(index))){
    applyButtonState(index);
    return;
  }
  const group=groups.find(entry=>entry.entries.includes(index));
  if(isLiveFieldReview()&&group?.key==='states'){applyFieldState(index);return;}
  if(group?.key==='states'||group?.key==='usage'){
    const inactive=group.key==='usage'?'states':'usage';
    if(selected.has(inactive)){
      selected.set(inactive,inactive==='states'?restVariant:showDesign);
      panes.get(inactive)?.replaceChildren();
    }
    selected.set(group.key,index);
    updatePreviewVisibility();
    if(index===restVariant||index===showDesign){
      panes.get(group.key)?.replaceChildren();
      markSelection();
      return;
    }
  }
  preview(index);
  const heading=panes.get(group?.key)?.querySelector('.stage-bar');
  if(heading&&heading.getBoundingClientRect().top>innerHeight-80)heading.scrollIntoView({block:'start'});
}
$('preview-controls').onchange=e=>{
  if(e.target.matches('[data-menu-inventory-condition]')){
    menuOverrides.set(menuTarget,{...menuOverrides.get(menuTarget),[e.target.dataset.menuInventoryCondition]:e.target.checked});
    applyMenuOptions();
    return;
  }
  if(e.target.matches('[data-segment-overflow]')){segmentOverflow=e.target.checked;applySegmentOptions();}
  if(e.target.matches('[data-segment-arrows]')){segmentArrows=e.target.checked;applySegmentOptions();}
  if(e.target.matches('[data-preview-picker]')&&e.target.value!=='')selectPreview(Number(e.target.value));};
$('preview-controls').onclick=e=>{
  const menuOption=e.target.closest('[data-menu-inventory-family],[data-menu-inventory-target]');
  if(menuOption&&isMenuReview()){
    const {menuInventoryFamily:family,menuInventoryTarget:target}=menuOption.dataset;
    const manifest=$('compare').querySelector('iframe')?.contentWindow?.coastMenuInventory;
    const next=target??menuLastForFamily.get(family)??manifest?.examples.find(item=>item.group===family)?.id;
    if(next&&next!==menuTarget){
      menuTarget=next;
      applyMenuOptions(true);
      const selector=family?'data-menu-inventory-family':'data-menu-inventory-target';
      $('preview-controls').querySelector(`[${selector}="${CSS.escape(family??target)}"]`)?.focus({preventScroll:true});
    }
    return;
  }
  const disclosure=e.target.closest('[data-disclosure-variant]');
  if(disclosure){disclosureVariant=disclosure.dataset.disclosureVariant;applyDisclosureOptions();return;}
  const segment=e.target.closest('[data-segment-state]');
  if(segment){segmentState=segment.dataset.segmentState;applySegmentOptions();return;}
  const button=e.target.closest('[data-state]');if(button)selectPreview(Number(button.dataset.state));};
function preview(state,choice=0){
  const group=groups.find(entry=>entry.entries.includes(state));
  const all=group?.key==='variants';
  const pane=panes.get(all?'variants:'+state:group?.key);
  if(!pane)return;
  if(!all)selected.set(group.key,state);
  const p=active;
  const demo=p.id==='animations'?motionExamples[state]:null;
  const role=scales[p.id]?.[state];
  if(role)$('choose-role').value=String(state);
  const related=p.related?.[state-p.states.length];
  const linked=p.samples?.[state];
  const fixture=linked?{id:'library',state:linked.query.state}:p.variants?Object.values(p.variants)[state]:null;
  const sample=fixture?(fixture.id?fixture:{id:'library',state}):p.reference?{id:'library',state:0}:role?showUses(role,choice):demo??related??{id:p.id,state};
  if(group.key==='motion-examples')$('motion-tools').hidden=!demo;
  if(demo){
    $('timing').textContent=demo.time+' · '+demo.name;
    $('play-motion').hidden=!demo.play;
    $('play-motion').disabled=true;
    $('play-motion').textContent=demo.play==='drawer'?'Close drawer':'Play';
  }
  pane.className='preview-pane '+p.id+(role||demo||related||fixture?' '+sample.id:'')+' scene-'+sample.state;
  const sampleQuery=new URLSearchParams({id:sample.id,state:String(sample.state)});
  if(sample.id==='library'){
    if(linked){
      for(const [name,value] of Object.entries(linked.query))sampleQuery.set(name,value);
    }else if(p.directReferences&&fixture?.reference){
      sampleQuery.set('reference',fixture.reference);
      sampleQuery.set('scenario',fixture.scenario);
    }else if(p.reference){
      sampleQuery.set('reference',p.reference);
      sampleQuery.set('scenario',p.scenario);
    }else sampleQuery.set('design',p.id);
  }
  if(demo)sampleQuery.set('inspect','');
  const originalQuery=p.id==='WorkMenu'&&['row-menu-grid','menu-inventory'].includes(sample.id)?'id=library&state=0&reference=RowFilter&scenario=default':p.id==='editor.disclosure'?'id=library&state=0&reference=editor.disclosure&scenario=group':sampleQuery.toString();
  const before=new URLSearchParams({preview:originalQuery,part:proposals[current].id,sample:String(state),use:String(choice)});
  const caption=related?.label??(fixture||p.reference?p.states[state]:captions(p.id,state)[1]);
  const detail=(fixture||p.reference?source(linked?.source??p.refs[0],linked?.id??p.title):role?scaleGuide(role,sample):demo?source(demo.owner+'.svelte',demo.owner.split('/').at(-1))+' · '+html(demo.note):exampleSource(sample.id,sample.state)+html((related?afterGuide(sample.id,sample.state):afterGuide(p.id,state))??''));
  sampleQuery.set('after','');
  if(demo&&$('reduce').checked)sampleQuery.set('reduce','');
  const kind={usage:'Usage',variants:'Variant',states:'State',styles:'Style',preview:'Preview','motion-examples':'Motion'}[group.key]??'After';
  pane.innerHTML=`<section class="stage after">
    <div class="stage-bar"><h2><span class="eyebrow">${kind}</span>${html(caption)}</h2>
      <div class="stage-actions">
        ${(['Label','Field','FieldItem'].includes(p.id))?'':`<a class="baseline-link" href="migrations.html?${html(before.toString())}#original">View original <span aria-hidden="true">↗</span></a>`}
      </div></div>
    ${role?'<div class="measurement"></div>':''}<div class="viewport"><iframe ${all?'loading="lazy" ':''}title="${kind} · ${html(p.title)} · ${html(caption)}" src="/sample.html?${html(sampleQuery.toString())}"></iframe></div>
    </section>${detail.trim()?'<p class="basis">'+detail+'</p>':''}`;
  const frame=pane.querySelector('iframe');
  if(p.id==='Button'&&all)frame.onload=()=>{if(frame.isConnected)applyButtonState(selected.get('states'));};
  if(['Field','FieldItem'].includes(p.id)&&all)frame.onload=()=>{if(frame.isConnected)applyFieldState(selected.get('states'));};
  if(p.id==='WorkMenu')frame.onload=()=>{
    const mountOptions=()=>{
      if(!frame.isConnected)return;
      if(!frame.contentWindow?.coastMenuInventory){requestAnimationFrame(mountOptions);return;}
      applyMenuOptions(true);
    };
    mountOptions();
  };
  if(p.id==='editor.disclosure')frame.onload=()=>{if(frame.isConnected)applyDisclosureOptions();};
  if(p.id==='SegmentedControl')frame.onload=()=>{if(frame.isConnected)applySegmentOptions();};
  if(p.id==='Label'){applyLabelOptions();frame.onload=()=>{if(frame.isConnected)applyLabelOptions();};}
  if(role){
    if(sample.width)frame.style.width=sample.width+'px';
    frame.onload=()=>{if(frame.isConnected)inspectSample(frame,sample.selector,p.id);};
  }
  if(demo)frame.onload=()=>{
    if(!frame.isConnected||!frame.contentDocument?.body)return;
    frame.contentDocument.body.toggleAttribute('data-slow',$('slow').checked);
    $('play-motion').disabled=!frame.contentDocument.body.dataset.mounted;
  };
  markSelection();
}
function markSelection(){
  const indices=new Set(selected.values());
  $('preview-controls').querySelectorAll('[data-state]').forEach(b=>b.setAttribute('aria-pressed',indices.has(Number(b.dataset.state))));
  $('preview-controls').querySelectorAll('[data-preview-picker]').forEach(select=>{
    select.value=[...select.options].find(o=>o.value!==''&&indices.has(Number(o.value)))?.value??'';
  });
  for(const [key,otherPane] of panes){
    const original=otherPane.querySelector('.baseline-link');
    if(!original)continue;
    const other=[...selected].find(([name,entry])=>entry>=0&&name!==otherPane.dataset.pane)?.[1];
    const href=new URL(original.href);
    if(other!==undefined)href.searchParams.set('other',String(other));
    else href.searchParams.delete('other');
    original.href=href;
  }
}
function motionFrames(){
  return [panes.get('motion-examples')?.querySelector('iframe')?.contentDocument].filter(Boolean);
}
$('slow').onchange=()=>{
  for(const doc of motionFrames())doc?.body?.toggleAttribute('data-slow',$('slow').checked);
};
$('reduce').onchange=()=>{const state=selected.get('motion-examples');if(state!==undefined)preview(state);};
$('play-motion').onclick=()=>{
  const state=selected.get('motion-examples');
  const {play}=motionExamples[state]??{};
  if(!play)return;
  const docs=motionFrames();
  if(play==='drawer'){
    if($('play-motion').textContent==='Open drawer'||docs.some(doc=>!doc.querySelector('dialog[open]'))){preview(state);return;}
    $('play-motion').textContent='Open drawer';
  }
  // Drive the actual control in the proposed sample.
  for(const doc of docs){
    if(play==='segment'){
      const options=[...doc.querySelectorAll('button[data-index]:not([aria-hidden=true])')];
      const current=options.findIndex(el=>el.getAttribute('aria-pressed')==='true');
      options[(current+1)%options.length]?.click();
    }else{
      const selector={toggle:'.toggle input',picker:'button.current',drawer:'[aria-label="Close browse"]'}[play];
      doc.querySelector(selector)?.click();
    }
  }
};
window.addEventListener('hashchange',()=>{if(location.hash!=='#main-content')render();});
render();

