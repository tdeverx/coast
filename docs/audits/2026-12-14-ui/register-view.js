const registry=buildInventoryRegister();
const region=document.getElementById('register-results'),input=document.getElementById('register-search'),filter=document.getElementById('register-filter');
const el=(tag,text)=>Object.assign(document.createElement(tag),text===undefined?{}:{textContent:text});
const link=(text,href)=>Object.assign(el('a',text),{href});
const name=id=>registry.active.find(item=>item.id===id)?.title??id;
const sections=[
  ['Current inventory',registry.active.map(item=>({title:item.title,status:item.status,detail:[item.layer,item.note].filter(Boolean).join(' · '),
    files:[...item.sourceFiles,...item.afterFiles],changes:item.reviewChanges,links:[['Review',item.after],...(item.before?[['Original',item.before]]:[])],aliases:item.replaces}))],
  ['Reusable candidates and implementation ownership',registry.runtime.map(item=>({title:item.name,status:item.status,detail:item.reason,files:[item.source],
    links:[[name(item.owner),item.after]],aliases:[item.owner]}))],
  ['Originals, migrations and retained feature workflows',registry.historical.map(item=>({title:item.title,status:item.disposition,detail:item.reason,
    files:item.sources,links:[['Original',item.before],[item.targetRelation==='related'?'Related: '+name(item.target):'Destination: '+name(item.target),item.after],
      ...Object.entries(item.splits).map(([variant,owner])=>[variant+': '+name(owner),registerReviewLink(owner)])],aliases:[item.id,item.target,item.workflow]}))]
];
function renderRegister(){
  const query=input.value.trim().toLowerCase(),status=filter.value;
  let count=0;
  region.replaceChildren();
  for(const [title,items] of sections){
    const visible=items.filter(item=>(status==='all'||status===item.status)&&[item.title,item.status,item.detail,...item.files,...item.aliases,...item.links.flat()].join(' ').toLowerCase().includes(query));
    if(!visible.length)continue;
    const section=el('section'),list=el('ul');
    section.append(el('h2',title),list);
    for(const item of visible){
      const row=el('li'),head=el('div'),nav=el('p');
      head.append(el('strong',item.title),el('span',item.status));
      for(const [i,[label,href]] of item.links.entries()){if(i)nav.append(' · ');nav.append(link(label,href));}
      row.append(head,el('p',item.detail),nav);
      if(item.changes?.length){
        const changes=el('details');changes.append(el('summary','Review decisions'));
        for(const change of item.changes){
          changes.append(el('strong',change.title));
          for(const [key,label] of Object.entries({keep:'Keep',change:'Change',remove:'Retire',plan:'Plan',gate:'Verify'}))
            if(change[key])changes.append(el('p',label+': '+change[key]));
        }
        row.append(changes);
      }
      if(item.files.length){
        const files=el('details');files.append(el('summary','Source files'));
        const paths=el('ul');for(const path of item.files)paths.append(el('li',path));files.append(paths);row.append(files);
      }
      list.append(row);
    }
    count+=visible.length;region.append(section);
  }
  document.getElementById('register-count').textContent=count+' results · '+registry.active.filter(item=>item.status==='Approved').length+' approved in the inventory';
  if(!count)region.append(el('p','No matching entries.'));
}
input.addEventListener('input',renderRegister);filter.addEventListener('change',renderRegister);renderRegister();
