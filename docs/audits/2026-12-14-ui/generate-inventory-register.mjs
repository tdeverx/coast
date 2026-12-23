import assert from 'node:assert/strict';
import {existsSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import vm from 'node:vm';

const here=new URL('./',import.meta.url),root=new URL('../../../',here);
const check=process.argv.includes('--check');
const context=vm.createContext({});
for(const name of ['field-preview.js','inventory.js','review-families.js','proposals.js','inventory-register.js'])
  vm.runInContext(readFileSync(new URL(name,here),'utf8'),context,{filename:name});
const register=JSON.parse(vm.runInContext('JSON.stringify(buildInventoryRegister())',context));
const {active,historical,runtime,previewTooling}=register;

for(const [name,rows,key] of [['active',active,'id'],['historic',historical,'id'],['runtime',runtime,'name']])
  assert.equal(new Set(rows.map(e=>e[key])).size,rows.length,'Duplicate '+name+' records');
const sourceCoverage=new Set([...historical.flatMap(row=>row.sources),...runtime.map(row=>row.source)]);
const corePath='src/lib/ui/components/';
const components=readdirSync(new URL(corePath,root)).filter(name=>name.endsWith('.svelte')).map(name=>corePath+name);
assert.deepEqual(components.filter(name=>!sourceCoverage.has(name)),[],'Unclassified core UI files need a public, candidate, or owner record');
const localCoverage=new Set([...previewTooling,...active.flatMap(entry=>entry.afterFiles)]);
assert.deepEqual(readdirSync(here).filter(name=>name.endsWith('.svelte')&&!localCoverage.has(name)),[],'Unclassified local UI files');
for(const name of localCoverage)assert.ok(existsSync(new URL(name,here)),'Missing After source: '+name);
assert.ok(active.some(e=>e.id==='editor.separator'&&e.status==='In review'),'Divider review entry is independent');
assert.ok(!active.some(e=>e.id==='Rating')&&historical.some(e=>e.id==='Rating'&&e.target==='FieldItem'&&e.disposition==='Merge'),'Rating is retired as a listing, not removed');
assert.ok(active.some(e=>e.id==='WorkMenu'&&e.status==='Approved'));
// A relationship to a design never implies removal of a feature or its examples.
for(const item of active){
  assert.deepEqual(item.replaces,historical.filter(e=>e.disposition==='Merge'&&e.target===item.id).map(e=>e.id));
}
const approvedSources=vm.runInContext('inventory.entries.filter(e=>e.sourceApproved).map(e=>e.id)',context);
for(const id of approvedSources){
  const source=historical.find(item=>item.id===id);
  assert.ok(['Keep','Reuse','Feature retained'].includes(source.disposition),'Protect approved source '+id);
}
assert.deepEqual(active.find(e=>e.id==='Toast').replaces,['PlainToast']);
assert.equal(historical.find(e=>e.id==='NotificationToasts').disposition,'Feature retained');
assert.ok(active.some(e=>e.id==='Dialog'&&e.status==='In review'));

for(const [id,group] of vm.runInContext('[...familyFor]',context)){
  const record=historical.find(row=>row.id===id);
  assert.equal(record.target,group.owner);
  assert.equal(record.disposition,group.action);
  assert.ok(record.after.endsWith('#'+id),'Keep the direct example link for '+id);
  assert.ok(!active.some(entry=>entry.id===id),'Duplicate decision for '+id);
}
const formatCell=value=>String(value??'').replaceAll('|','\\|').replaceAll('\n',' ');
const table=(header,rows)=>[header,'| '+header.match(/\|/g).slice(1).map(()=> '---').join(' | ')+' |',
  ...rows.map(row=>'| '+row.map(formatCell).join(' | ')+' |')].join('\n');
const code=paths=>paths.map(path=>'\x60'+path+'\x60').join(', ');
const reviewName=id=>active.find(row=>row.id===id)?.title??id;
const md=[
 '# Coast UI register',
 '',
 'Generated from the live review and migration definitions. [Open searchable register](register.html) · [New UI](index.html?view=inventory#Button) · [Old UI](migrations.html).',
 '',
 '**Scope:** '+register.scope+' Baseline commit: `'+register.baseline+'`.',
 '',
 '**Read statuses separately:** Approved records a user decision, not deployment. In review is a visible preview, not approval. Reusable candidate is visible here and still needs a standalone review decision. Owner only stays with its listed feature. Reuse preserves an existing approved design through a shared API. Merge covers only the named appearance or public API after migration. Local keeps the implementation with its owner. Example groups a usage sample. Source links identify evidence, never files to delete.',
 '',
 '## Current inventory ('+active.length+' entries, '+active.filter(e=>e.status==='Approved').length+' approved)',
 '',
 table('| Item | Layer | Status | Source and local implementation |',
   active.map(e=>['['+e.title+']('+e.after+')',e.layer,e.status,code([...e.sourceFiles,...e.afterFiles])||'Shared reference treatments'])),
 '',
 '### Decisions and open questions',
 '',
 ...active.filter(e=>e.note).map(e=>'- **'+e.title+':** '+e.note),
 '',
 '## Original records, moves and retirements ('+historical.length+')',
 '',
 table('| Original | Disposition | Destination or related review | Decision |',
   historical.map(e=>['['+e.title+']('+e.before+')',e.disposition,
     (e.targetRelation==='related'?'Related: ':'')+'['+reviewName(e.target)+']('+e.after+')'
       +Object.entries(e.splits).map(([variant,id])=>'; '+variant+' → ['+reviewName(id)+'](index.html?view=inventory#'+encodeURIComponent(id)+')').join(''),
     e.reason])),
 '',
 '## Core components not listed as standalone',
 '',
 table('| Source | Classification | Current owner | Why |',
   runtime.map(e=>[code([e.source]),e.status,'['+reviewName(e.owner)+']('+e.after+')',e.reason])),
 '',
 'Preview scaffolding, not reusable app UI: '+code(previewTooling)+'.',
 '',
 'Regenerate with `node generate-inventory-register.mjs` from this directory; use `--check` to detect drift. Preserve the baseline snapshot unless explicitly rebasing the review.',
 ''
].join('\n');
for(const [name,body] of [['UI-REGISTER.json',JSON.stringify(register,null,2)+'\n'],['UI-REGISTER.md',md]]){
 const url=new URL(name,here);
 if(check)assert.equal(readFileSync(url,'utf8'),body,name+' is stale');else writeFileSync(url,body);
}
console.log(active.length+' current entries, '+historical.length+' original records, '+runtime.length+' explicitly owned core parts.');
