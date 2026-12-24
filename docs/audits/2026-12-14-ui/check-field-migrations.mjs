import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {compile,parse} from 'svelte/compiler';
import './check-field-ownership.mjs';
import {readTemporal,displayTemporal,combineTemporal,stepTemporal,temporalSegments} from './field-temporal.mjs';
import {applyProposal} from './after.mjs';

const root=new URL('../../../',import.meta.url);
const files=execFileSync('rg',['--files','src','--glob','*.svelte'],{cwd:root,encoding:'utf8'}).trim().split('\n')
  .filter(file=>!file.includes('/ui-preview/'));
const sharedRows=new Set(['Field','FieldItem','ApprovedFieldItem','InventoryField','InlineField','SettingsField','SettingsChoice','Toggle','PreviewToggle','PreviewSelect','SettingsSwitch']);
const privateControls={
  'components/AccountFields.svelte':['input','password'], // Named snippets passed into the shared Field row.
  'auth/ui/ProfilePin.svelte':['password'],
  'components/ProfileEditor.svelte':['input','textarea'],
  'components/Toggle.svelte':['checkbox'], // Native renderer private to Field Item.
  'planning/PlanAction.svelte':['checkbox'],
  'providers/trakt/AccessFields.svelte':['checkbox'],
  'components/MetadataEditor.svelte':['checkbox'],
  'components/Shelf.svelte':['checkbox'],
  'components/RequestDialog.svelte':['checkbox'],
  'components/PartyMenu.svelte':['range'],
  'components/PersistentPlayer.svelte':['range'],
  'components/PlaybackTimeline.svelte':['range']
};
function verifyNoUnownedRows(node,file,inside=false){
  if(!node||typeof node!=='object')return;
  const owned=inside||node.type==='Component'&&sharedRows.has(node.name);
  if(node.type==='RegularElement'&&['input','textarea'].includes(node.name)&&!owned){
    const kind=node.attributes.find(attr=>attr.type==='Attribute'&&attr.name==='type')?.value?.[0]?.data??node.name;
    if(kind!=='hidden'&&!node.attributes.some(attr=>attr.type==='Attribute'&&attr.name==='hidden')){
      const allowed=Object.entries(privateControls).find(([name])=>file.endsWith('/'+name))?.[1]??[];
      assert.ok(allowed.includes(kind),file+' uses an unowned '+kind+' row');
    }
  }
  for(const child of Object.values(node)){
    if(Array.isArray(child))for(const value of child)verifyNoUnownedRows(value,file,owned);
    else if(child&&typeof child==='object')verifyNoUnownedRows(child,file,owned);
  }
}
let migratedSelects=0,compiled=0;
for(const file of files){
  const path=resolve(new URL(file,root).pathname);
  const original=readFileSync(path,'utf8');
  const after=applyProposal(original,path);
  if(after&&after!==original){
    compile(after,{filename:path,generate:'client'});
    compiled++;
  }
  if(!file.endsWith('/MaterialTweaker.svelte')){
    verifyNoUnownedRows(parse(after??original,{modern:true}).fragment,file);
    const old=(original.match(/<select\b/g)??[]).length;
    const remaining=(String(after??original).match(/<select\b/g)??[]).length;
    assert.equal(remaining,0,file+' still renders a legacy select');
    migratedSelects+=old-remaining;
    assert.doesNotMatch(after??original,/<input\b[^>]*\btype=["'](?:date|time|month|datetime-local)["']/,file+' still renders native calendar chrome');
    if(file.endsWith('/analytics/Dashboard.svelte')){
      assert.match(after,/<InventoryTemporal kind="month" bind:value=\{month\} required/);
      assert.match(after,/update\(\{ period: 'month', month,/);
    }
  }
}
assert.equal(migratedSelects,11);
assert.equal(displayTemporal('date','2026-12-18'),'18 December 2026');
assert.equal(readTemporal('date','29 February 2024').value,'2024-02-29');
assert.equal(readTemporal('date','29 February 2026'),null);
assert.equal(readTemporal('month','December 2026').value,'2026-12');
assert.equal(combineTemporal('2026-12-18','19:45'),'2026-12-18T19:45');
assert.equal(stepTemporal('date','2024-01-31','month',1),'2024-02-29');
assert.equal(stepTemporal('date','2024-02-29','year',1),'2025-02-28');
assert.equal(stepTemporal('date','2026-12-31','day',1,{max:'2026-12-31'}),null);
assert.equal(stepTemporal('time','23:12','hour',1),'00:12');
assert.equal(stepTemporal('time','12:15','minute',1,{step:900}),'12:30');
assert.deepEqual(temporalSegments('date','21 December 2026').map(part=>part.name),['day','month','year']);
console.log(compiled+' transformed source components compile; all '+migratedSelects+' non-tooling selects use Picker.');
