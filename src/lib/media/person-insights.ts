import type {PersonDetails} from './details';
import type {InsightPanel} from '#lib/ui/insights/types.js';
import {distributionModel} from '#lib/ui/charts/insights.js';
import {overviewPanels} from '#lib/ui/insights/overview.js';
import {genreLabel} from '#lib/ui/labels.js';

type Person=Omit<PersonDetails,'credits'>;
export type PersonStatistics={totals:{movie:number;show:number;game:number};genres:{label:string;value:number}[]};
export function personCreditStatistics(credits:PersonDetails['credits'],games:{total:number;genres:{label:string;value:number}[]}):PersonStatistics{
 const titles=new Map<string,{kind:'movie'|'show';genres:Set<string>}>();
 for(const {metadata}of credits){if(metadata.kind!=='movie'&&metadata.kind!=='show')continue;const key=`${metadata.kind}:${metadata.externalId}`,title=titles.get(key)??{kind:metadata.kind,genres:new Set<string>()};for(const genre of metadata.genres??[])title.genres.add(genre);titles.set(key,title);}
 const totals={movie:0,show:0,game:games.total},genres=new Map<string,number>(games.genres.map(item=>[item.label,item.value]));
 for(const title of titles.values()){totals[title.kind]++;for(const genre of title.genres)genres.set(genre,(genres.get(genre)??0)+1);}
 return {totals,genres:[...genres].map(([label,value])=>({label,value})).sort((a,b)=>b.value-a.value||a.label.localeCompare(b.label))};
}
export function personInsightPanels(person:Person):InsightPanel[]{
 const dateLabel=(value:string)=>{const date=new Date(value);return Number.isNaN(date.getTime())?value:new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(date);};
 const aliases=[...new Set((person.aliases??[]).map(value=>value.trim()).filter(value=>value&&value!=='-'&&value!==person.name))];
 const facts=[
  ...person.department?[{label:'Occupation',value:person.department}]:[],
  ...person.birthday?[{label:'Born',value:dateLabel(person.birthday)}]:[],
  ...person.deathday?[{label:'Died',value:dateLabel(person.deathday)}]:[],
  ...person.birthplace?[{label:'Birthplace',value:person.birthplace}]:[],
  ...aliases.length?[{label:'Also known as',value:aliases.join(', ')}]:[],
 ];
 return overviewPanels(person.biography.trim(),facts);
}
export function personStatisticsPanels(statistics:PersonStatistics):InsightPanel[]{
 const {totals,genres}=statistics;
 const mediums=[{label:'Movies',value:totals.movie},{label:'Shows',value:totals.show},{label:'Games',value:totals.game}].filter(item=>item.value>0);
 const mediumChart=distributionModel({label:'Credited mediums',items:mediums,unit:'titles',centreLabel:'titles'});
 mediumChart.raw.empty='No recorded credits yet.';
 const genreChart=distributionModel({label:'Credited genres',items:genres.map(item=>({...item,label:genreLabel(item.label)})),unit:'titles',centre:String(mediums.reduce((sum,item)=>sum+item.value,0)),centreLabel:'titles'});
 genreChart.raw.empty='No genre data in recorded credits yet.';
 return [{title:'Mediums',content:{kind:'chart',model:mediumChart},footerText:'Unique titles in Coast’s credit data.'},{title:'Genres',content:{kind:'chart',model:genreChart},footerText:'Each title counts once per genre. Titles can have several genres.'}];
}
