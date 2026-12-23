import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {parse} from 'svelte/compiler';
import postcss from 'postcss';

const here=new URL('./',import.meta.url);
const read=name=>readFileSync(new URL(name,here),'utf8');
const publicFields={
  'Field.svelte':new Set(['children','picker','value']),
  'FieldItem.svelte':new Set(['label','icon','disabled','busy','describedBy','control','choice','picker','pickerRow','branch','actionGroup','actionDistribution','validation','hideLabel','note','toggle','checked','name','submitValue','onreset','onchange'])
};
const privateImports={
  'PickerInput.svelte':new Set(['FieldItem.svelte']),
  'FieldActionGroup.svelte':new Set(['FieldItem.svelte']),
  'FieldChoiceCopy.svelte':new Set(['FieldChoiceValue.svelte','FieldMenuBranch.svelte']),
  'FieldMenuBranch.svelte':new Set(['FieldItem.svelte']),
  'FieldChoiceValue.svelte':new Set(['FieldItem.svelte']),
  'FieldFrame.svelte':new Set(['Field.svelte','FieldPickerSurface.svelte','Disclosure.svelte','DisclosureRow.svelte']),
  'FieldPickerSurface.svelte':new Set(['Field.svelte','FieldGrid.svelte']),
  'FieldItemRenderer.svelte':new Set(['FieldItem.svelte','FieldCompatibility.svelte','FieldTimestampPair.svelte'])
};
const cssOwners=new Set(['FieldItemRenderer.svelte','FieldToggle.svelte','FieldRangeValue.svelte','FieldFileValue.svelte',
  'PickerInput.svelte','FieldChoiceCopy.svelte','FieldFeedback.svelte','FieldResetActions.svelte','FieldChoiceValue.svelte','proposal.css','field-note.css']);
const privateSelector=/\[data-(?:field-row|field-choice|field-surface|field-range|field-toggle|field-picker|range-drag-target|badge-glass|badge-motion-surface)\b|\.(?:field-glass-plate|field-status-control|picker-badge|toggle-visual|range-track|file-choose-action)(?![\w-])/;
const privateToken=/^--field-(?:item-|row-|track-|badge-|status-|(?:positive|negative)$)/;

function walk(node,visit) {
  if(!node||typeof node!=='object')return;
  visit(node);
  for(const value of Object.values(node)) {
    if(Array.isArray(value))value.forEach(child=>walk(child,visit));
    else if(value&&typeof value==='object')walk(value,visit);
  }
}
function styles(css,issues){
  const sheet=postcss.parse(css);
  sheet.walkRules(rule=>{if(privateSelector.test(rule.selector))issues.push('restyles Field internals: '+rule.selector);});
  sheet.walkDecls(prop=>{if(privateToken.test(prop.prop))issues.push('overrides Field layout token: '+prop.prop);});
}
function inspect(source,file){
  const tree=parse(source,{modern:true});
  const issues=[];
  const imported=new Map();
  for(const node of tree.instance?.content.body??[]){
    if(node.type!=='ImportDeclaration'||!(node.source.value.startsWith('./')||node.source.value.startsWith('/docs/audits/2026-12-14-ui/')))continue;
    const target=node.source.value.split('/').at(-1);
    if(privateImports[target]&&!privateImports[target].has(file))issues.push('imports internal '+target);
    if(publicFields[target])for(const alias of node.specifiers)imported.set(alias.local.name,target);
  }
  walk(tree.fragment,node=>{
    if(node.type==='Component'&&file!=='FieldMenuBranch.svelte'&&node.attributes.some(attr=>attr.name==='fieldMenuRow'))
      issues.push('Only Field Item owns field menu row styling');
    if(node.type!=='Component'||!imported.has(node.name))return;
    const target=imported.get(node.name);
    const allowed=publicFields[target];
    for(const attr of node.attributes){
      if((attr.type==='Attribute'||attr.type==='BindDirective')&&allowed.has(attr.name))continue;
      issues.push('unsupported '+target+' input: '+(attr.name??attr.type));
    }
    if(target==='FieldItem.svelte'&&node.fragment.nodes.some(child=>child.type!=='Comment'&&(child.type!=='Text'||child.data.trim())))
      issues.push('Field Item owns its control; use the typed control or toggle options');
  });
  if(tree.css&&!cssOwners.has(file))styles(tree.css.content.styles,issues);
  return issues;
}
assert.deepEqual(inspect('<script>import Row from "./FieldItem.svelte";</script><Row label="Name" control={{kind:"text",name:"name"}}/>','fixture.svelte'),[]);
assert.equal(inspect('<script>import Row from "./FieldItem.svelte";</script><Row class="custom" style="padding:0" {...override}><input /></Row>','fixture.svelte').length,4);
assert.equal(inspect('<script>import Frame from "./Field.svelte";</script><Frame stableFrame renderSurface={custom} />','fixture.svelte').length,2);
assert.deepEqual(inspect('<script>import Internal from "./FieldItemRenderer.svelte";</script>','fixture.svelte'),['imports internal FieldItemRenderer.svelte']);
for(const name of Object.keys(publicFields)){
  const tree=parse(read(name),{modern:true});
  const declared=new Set();
  for(const node of tree.module.content.body){
    const alias=node.declaration??node;
    if(alias.type==='TSTypeAliasDeclaration')walk(alias.typeAnnotation,n=>{if(n.type==='TSPropertySignature')declared.add(n.key.name);});
  }
  assert.deepEqual(declared,publicFields[name],name+' public property list changed');
}
for(const name of readdirSync(here)){
  const issues=[];
  if(name.endsWith('.svelte'))issues.push(...inspect(read(name),name));
  else if(name.endsWith('.css')&&!cssOwners.has(name))styles(read(name),issues);
  assert.deepEqual(issues,[],name+' violates Field ownership');
}
console.log('Strict Field and Field Item ownership checks passed');
