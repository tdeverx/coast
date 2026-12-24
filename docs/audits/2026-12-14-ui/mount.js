import '../../../src/app.css';
import '#lib/ui/cards/editor/editor-options.css';
import { goto } from './fixture.svelte.js';
import { mount } from 'svelte';
import { keepSpringTiming } from './motion.js';
import AppExamples from './AppExamples.svelte';
import Library from './Library.svelte';
import Specimen from './Specimen.svelte';

const query=new URLSearchParams(location.search);
const id=query.get('id');
const state=Number(query.get('state'));
const after=query.has('after');
document.body.className=after?'after':'before';
document.body.dataset.example=id;
document.body.dataset.state=state;
if(after)keepSpringTiming();
if(query.has('inspect')){
  if(after)document.body.toggleAttribute('data-reduce',query.has('reduce'));
  // Slow only finite animations in the motion inspector, including Svelte's
  // Web Animations. Leave the components and their CSS timing values intact.
  let frame;
  function inspectSpeed(){
    const slow=document.body.hasAttribute('data-slow');
    const speed=slow ? 0.25 : 1;
    for(const animation of document.getAnimations()){
      if(Number.isFinite(animation.effect?.getComputedTiming().endTime)&&animation.playbackRate!==speed)
        animation.playbackRate=speed;
    }
    if(slow)frame=requestAnimationFrame(inspectSpeed);
  }
  new MutationObserver(()=>{
    cancelAnimationFrame(frame);
    inspectSpeed();
  }).observe(document.body,{attributes:true,attributeFilter:['data-slow']});
}
document.addEventListener('submit',e=>e.preventDefault(),true);
document.addEventListener('click',e=>{const link=e.target.closest('a');
  if(!link)return;
  e.preventDefault();
  if(['profiles','onboarding','empty','sidebars','menus'].includes(id))goto(link.href);},true);
const app=id==='timestamp-test'||id==='buttons'&&state===7||['sidebars','onboarding','personalise','empty','menus','providers','dialogs','reference'].includes(id)
  ||id==='player'&&state===3||['feedback','insights'].includes(id)&&state>0;
document.body.classList.toggle('app-frame',app);
if(id==='library')mount(Library,{target:document.body,props:{query,state}});
else mount(app?AppExamples:Specimen,{target:document.body,props:{id,state,after}});
document.body.dataset.mounted='true';
const pin=id==='buttons'?['','hover','press','focus'][state]:id==='interactions'?['','hover','focus'][state]:id==='player'&&state===2?'hover':'';
if(after&&pin)requestAnimationFrame(()=>{
  document.querySelectorAll('.matrix button,.example>.row button,.example .settings-switch,.segmented-control [data-index="1"],.transport .icon-button')
    .forEach(button=>button.classList.add('pin-'+pin));
});

// Reach deeper examples through the same controls a reviewer would use.
// Never set component internals, classes or the contents of the production trees.
async function openScenario(){
  const find = (selector, match=()=>true) => [...document.querySelectorAll(selector)].find(match);
  const label = text => el => (el.getAttribute('aria-label')||el.textContent).trim()===text;
  const click = async (selector, match) => {
    const get = ()=>find(selector,match);
    if(!get())await new Promise(resolve=>{
      const observer=new MutationObserver(()=>{if(get()){observer.disconnect();resolve()}});
      observer.observe(document.body,{subtree:true,childList:true,attributes:true});
    });
    get().click();
    await new Promise(requestAnimationFrame);
  };
  if(id==='menus'&&state===3)await click('button[aria-label^="Filters"]');
  if(id==='dialogs'){
    if(!state)await click('button',label('Disconnect'));
    else{
      await click('button[aria-haspopup=menu]');
      await click('button[role=menuitem]',label(state===1?'Remove entry…':'Edit schedule'));
    }
  }
  if(id==='providers'&&state===2){
    await click('input[aria-label="Read live activity"]');
    await click('button',label('Save live activity preference'));
  }
  if(id==='sidebars'&&state===2){
    await click('input[aria-label="Full-width content"]');
    await click('button:enabled',label('Save'));
  }
  if(id==='personalise'&&state!==1){
    await click('button[data-index]:not([aria-hidden=true])',el=>el.textContent.trim()==='Metadata');
    await click('input[aria-label="Show title and metadata"]');
    if(state===2)await click('button:enabled',label('Save'));
  }
}
if(app)requestAnimationFrame(()=>requestAnimationFrame(openScenario));
