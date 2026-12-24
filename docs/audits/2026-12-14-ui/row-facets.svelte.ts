import {librarySortOptions} from '#lib/library.js';
import type {ShelfControl,ShelfItem} from '#lib/ui/shelves/types.js';

const titleSort=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
const all={value:'all',label:'All'};
export function createRowFacets<T extends ShelfItem>(get:()=>{enabled:boolean;items:T[];baseline:T[]}) {
  let values=$state<Record<string,string>>({});
  const read=(key:string)=>values[key]??'all';
  const facets=$derived.by(()=>{
    const rows=get().baseline;
    if(!get().enabled||!rows.length)return [];
    const result:{key:string;label:string;section:ShelfControl['section'];options:{value:string;label:string}[];match?:(item:T,value:string)=>boolean}[]=[];
    if(rows.every(item=>'genres' in item&&Array.isArray(item.genres))){
      const genres=[...new Set(rows.flatMap(item=>'genres' in item?item.genres??[]:[]))].sort(titleSort.compare);
      if(genres.length)result.push({key:'genre',label:'Genre',section:'content',options:[{value:'all',label:'All genres'},...genres.map(value=>({value,label:value}))],match:(item,value)=>'genres' in item&&!!item.genres?.includes(value)});
    }
    const relationships=[
      {value:'collected',label:'Collected'},
      {value:'watchlist',label:'Later'},
      {value:'favourite',label:'Favourites'}
    ].filter(option=>rows.every(item=>option.value in item&&typeof item[option.value as keyof T]==='boolean'));
    if(relationships.length)result.push({key:'relationship',label:'Relationships',section:'activity',options:[all,...relationships],match:(item,value)=>item[value as keyof T]===true});
    if(rows.every(item=>typeof item.available==='boolean')){
      result.push({key:'available',label:'Availability',section:'access',options:[all,{value:'yes',label:'Available'},{value:'no',label:'Unavailable'}],match:(item,value)=>item.available===(value==='yes')});
    }
    if(rows.length>1)result.push({key:'sort',label:'Sort by',section:'order',options:[{value:'all',label:librarySortOptions[0].label},...librarySortOptions.filter(option=>['title','title-desc'].includes(option.value))]});
    return result;
  });
  const active=$derived(facets.filter(facet=>read(facet.key)!=='all'&&facet.options.some(option=>option.value===read(facet.key))));
  const items=$derived.by(()=>{
    const rows=get().items;
    if(!active.length)return rows;
    const filtered=rows.filter(item=>active.every(facet=>!facet.match||facet.match(item,read(facet.key))));
    return active.some(facet=>facet.key==='sort')?filtered.sort((a,b)=>titleSort.compare(a.title,b.title)*(read('sort')==='title'?1:-1)):filtered;
  });
  return {
    get items(){return items;},
    get key(){return JSON.stringify(active.map(facet=>[facet.key,read(facet.key)]));},
    get filtered(){return active.length>0;},
    get controls():ShelfControl[]{return facets.map(facet=>({type:'select',label:facet.label,section:facet.section,
      options:facet.options,value:active.includes(facet)?read(facet.key):'all',change:value=>{values[facet.key]=value;}}));},
    get reset(){return facets.length?{disabled:!active.length,run:()=>{values={};}}:undefined;}
  };
}
