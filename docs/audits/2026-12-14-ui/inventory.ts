// From the repository root, run node --import tsx docs/audits/2026-12-14-ui/inventory.ts.
// Refresh the snapshot only after checking the proposals against the new revision.
import { parse } from 'svelte/compiler';
import postcss from 'postcss';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { moves, placements, splits } from './consolidation.mjs';
import { library, titles } from './library.mjs';
import { approvalStatus } from '../../../src/routes/ui-preview/reference';
import { referenceEntries } from '../../../src/routes/ui-preview/catalog';

const files = execFileSync('git', ['ls-files', '*.svelte', '*.css'], {encoding:'utf8'}).trim().split('\n');
// Retain locations and selectors so value differences can be reviewed in context.
const rules: [string, number, string, string][] = [];
const snapshot = files.map(file => {
  const text = readFileSync(file, 'utf8');
  const svelte = file.endsWith('.svelte');
  const ast = svelte ? parse(text, { modern: true }) : null;
  const css = ast ? ast.css?.content.styles ?? '' : text;
  const start = text.slice(0, ast?.css?.content.start ?? 0).split('\n').length - 1;
  postcss.parse(css,{from:file}).walkRules(rule=>{
    const declarations = rule.nodes.filter(d=>d.type==='decl').map(d=>d.toString()).join('; ');
    if(!declarations)return;
    const scope=[rule.selector];
    for(let outer=rule.parent;outer && outer.type!=='root';outer=outer.parent){
      if(outer.type==='atrule')scope.unshift('@'+outer.name+' '+outer.params);
      if(outer.type==='rule')scope.unshift(outer.selector);
    }
    rules.push([file,start+(rule.source?.start?.line??1),scope.join(' › '),declarations]);
  });
  const tags: Record<string,number> = {};
  const native: number[] = [];
  const count = (name:string) => { tags[name] = (tags[name] ?? 0) + 1; };
  function visit(node:unknown) {
    if (!node || typeof node !== 'object') return;
    if ('type' in node && (node.type === 'Component' || node.type === 'RegularElement')) {
      const element = node as {type:string;name:string;start:number;attributes:{name?:string;type:string;start:number;end:number}[]};
      const { name, attributes, start } = element;
      const overrides=attributes.filter(a=>a.name==='style'||a.type==='StyleDirective'||
        (element.type==='Component'&&['iconSize','material','size','emphasis','variant','compact','class','triggerClass','radius','color','filled'].includes(a.name??'')));
      if(overrides.length)rules.push([file,text.slice(0,start).split('\n').length,'<'+name+'>',overrides.map(a=>text.slice(a.start,a.end)).join(' ')]);
      const has = (key:string) => attributes.some(attr => attr.name === key);
      if (element.type === 'Component' || ['input','select','textarea','form','button','a','dialog'].includes(name)) count(name);
      if (name === 'button') native.push(text.slice(0,start).split('\n').length);
      if (name === 'Button') {
        count(has('menu') ? 'menu' : has('item') ? 'item' : 'other');
        for (const prop of ['compact','triggerClass','class','material','iconSize','emphasis']) if (has(prop)) count(prop);
      }
    }
    Object.values(node).forEach(visit);
  }
  visit(ast?.fragment);
  const durations = [...new Set(css.match(/\b\d+(?:\.\d+)?ms\b/g) ?? [])];
  return { file, tags, native, durations };
});
const entries = referenceEntries.map(({id, title, category, states, sources}) => {
  const [target, action, reason] = placements[id] ?? [id,'Keep',moves[id]?.[1]];
  const destination = referenceEntries.find(entry=>entry.id===target);
  if (!destination || placements[target]) throw Error('Invalid destination for '+id);
  return {id, title, category, target, action, reason, sourceApproved:approvalStatus(id)==='approved'||undefined, section:moves[target]?.[0] ?? destination.category,
    states:states.map(state=>state.id), sources, split:splits[id]};
});
for (const entry of entries) for (const [state,target] of Object.entries(entry.split ?? {})) {
  if (!entry.states.includes(state) || !entries.some(e=>e.id===target && e.action==='Keep'))
    throw Error('Invalid scenario destination for '+entry.id+'/'+state);
}
const scripts=execFileSync('git',['ls-files','src/*.ts','renderers/*.ts'],{encoding:'utf8'}).trim().split('\n');
for(const file of [...scripts,...files.filter(f=>f.endsWith('.svelte'))]){
  readFileSync(file,'utf8').split('\n').forEach((line,i)=>{
    if(/\.style\.(?:setProperty\(|[\w]+\s*=)|\.animate\(|\.classList\.(?:toggle|add|remove)\(/.test(line))
      rules.push([file,i+1,'Script',line.trim()]);
  });
}
const designs=Object.entries(library).filter(([id])=>!placements[id]).map(([id,variants])=>{
  const entry=entries.find(e=>e.id===id);
  if(!entry||entry.action!=='Keep')throw Error('Unknown design '+id);
  return {id,title:titles[id]??entry.title,section:entry.section,variants};
});
// Only real feature fixtures go in Usage. Keep standalone controls out of it.
const fixtures=referenceEntries.flatMap(({id,title,states,category})=>{
  const entry=entries.find(e=>e.id===id)!;
  if(entry.action==='Merge'||entry.action==='Reuse'||['ui.native','editor.separator'].includes(id))return [];
  const examples=states.filter(s=>{
    if(!library[id])return true;
    if(s.reference===id)return ['settings.sidebar','WorkMenu','PartyCard','MediaHero'].includes(id);
    return ['catalogue.cards','catalogue.details','catalogue.progress','media.details','onboarding.import','onboarding.panels','settings.progress'].includes(s.reference);
  });
  if(!examples.length)return [];
  const variants=Object.fromEntries(examples.map(s=>[s.label,{reference:s.reference,scenario:s.scenario}]));
  if(Object.keys(variants).length!==examples.length)throw Error('Duplicate usage label '+id);
  return [{id,title,section:category,variants}];
});
const areas = {
  'Account & settings':{
    Login:'account.auth account.home-profiles',
    Onboarding:'onboarding.services SegmentedControl',
    Settings:'settings.sidebar settings.controls settings.rows account.secret',
    Personalisation:'editor.personalise',
    Connections:'ConnectionCard CollectionProjectionSettings IntegrationSettings ProviderAutomation ConflictList',
    Jobs:'JobsSettings JobSchedule QueueList OperationProgress',
    Administration:'admin.invites admin.member admin.permissions admin.demand admin.diagnostics admin.backups admin.benchmark',
    Analytics:'settings.analytics'
  },
  'Browse & play':{
    Browse:'pages.browse Header search.form',
    Cards:'MediaCard SocialControls MediaHero',
    Rows:'Shelf recommendations.dynamic',
    Details:'MediaDetails DetailOverlay MediaActivity catalogue.status catalogue.history people.intro',
    Actions:'WorkMenu WorkListActions RequestDialog MetadataEditor planning.action',
    Playback:'PersistentPlayer StreamsPanel',
    Reading:'reading.launch reading.reader'
  },
  'People & sharing':{
    Profiles:'profile.identity ProfileEditor AvatarPicker ProfileRecap profile.insights',
    Friends:'FriendsPanel PartyCard PartyMenu',
    Notifications:'NotificationInbox NotificationToasts',
    Sharing:'sharing.action sharing.landing RecommendAction'
  }
};
const usage=Object.entries(areas).flatMap(([section,groups])=>Object.entries(groups).map(([title,names])=>{
  const ids=names.split(' ');
  const items=ids.map(id=>fixtures.find(f=>f.id===id)!);
  const variants=Object.fromEntries(items.flatMap(item=>Object.entries(item.variants).map(([label,sample])=>
    [ids.length===1?label:Object.keys(item.variants).length===1?item.title:item.title+' · '+label,sample])));
  if(Object.keys(variants).length!==items.reduce((n,item)=>n+Object.keys(item.variants).length,0))
    throw Error('Overlapping example labels in '+title);
  return {id:title,title,section,variants,ids,designIds:[] as string[]};
}));
if(fixtures.some(f=>!usage.some(u=>u.ids.includes(f.id))))throw Error('Unassigned fixture');
// Link both ways using the source manifest, including a helper rendered by
// another design. Keep the feature fixtures out of the design count.
// The manifest lists direct public imports. These paths also include private
// controls from login, the settings editor and nested presenters.
const nested:Record<string,string[]>={
  Login:['account.surface','account.identity'],Onboarding:['account.surface'],
  Settings:['account.surface','account.identity','ProgressiveBlur','Field'],
  Personalisation:['Field','editor.disclosure','account.surface'],
  Actions:['Rating'],Friends:['IdentityCard']
};
for(const group of usage){
  const files=new Set(entries.filter(e=>group.ids.includes(e.id)).flatMap(e=>e.sources));
  group.designIds=designs.filter(d=>nested[group.title]?.includes(d.id)||group.ids.some(id=>id===d.id||placements[id]?.[0]===d.id)
    ||referenceEntries.find(e=>e.id===d.id)!.usedBy.some(file=>files.has(file))).map(d=>d.id);
}
const data = {snapshot, entries, designs, usage, rules, scriptCount:scripts.length};
writeFileSync(import.meta.dirname + '/inventory.js', 'const inventory = ' + JSON.stringify(data) + ';\n');
console.log(snapshot.length, entries.length);
