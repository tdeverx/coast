import type {InsightPanel} from '#lib/ui/insights/types.js';
import type {ComponentProps} from 'svelte';
import type FactList from '#lib/ui/components/FactList.svelte';
import type {GameCatalogueFacts} from './model';
import {distributionModel} from '#lib/ui/charts/insights.js';
type Fact=ComponentProps<typeof FactList>['items'][number];
export function gameEnrichmentPanels(facts:GameCatalogueFacts):InsightPanel[]{
 const data=facts.enrichment;if(!data)return [];
 const panels:InsightPanel[]=[];
 const add=(title:string,items:Fact[])=>{if(items.length)panels.push({title,content:{kind:'facts',props:{items}}});};
 if(data.storyline)panels.push({title:'Story',content:{kind:'text',text:data.storyline}});
 add('Gameplay',[
  ...data.modes.length?[{label:'Modes',value:data.modes.join(', ')}]:[],
  ...data.perspectives.length?[{label:'Perspectives',value:data.perspectives.join(', ')}]:[],
  ...data.themes.length?[{label:'Themes',value:data.themes.join(', ')}]:[],
  ...data.engines.map(engine=>({label:'Engine',value:engine.name,href:engine.url,external:true})),
  ...data.multiplayer.flatMap(mode=>[
   ...mode.platform?[{label:'Platform',value:mode.platform}]:[],
   ...Object.entries({campaignCoop:'Campaign co-op',dropIn:'Drop-in multiplayer',lanCoop:'LAN co-op',offlineCoop:'Local co-op',onlineCoop:'Online co-op',splitScreen:'Split-screen',splitScreenOnline:'Online split-screen'}).flatMap(([key,label])=>mode[key as keyof typeof mode]===undefined?[]:[{label,value:mode[key as keyof typeof mode]?'Yes':'No'}]),
   ...Object.entries({offlinePlayers:'Local players',onlinePlayers:'Online players',offlineCoopPlayers:'Local co-op players',onlineCoopPlayers:'Online co-op players'}).flatMap(([key,label])=>Number(mode[key as keyof typeof mode])>0?[{label,value:String(mode[key as keyof typeof mode])}]:[]),
  ]),
 ]);
 add('Languages',[...new Set(data.languages.map(entry=>entry.type))].map(type=>({label:type,value:[...new Set(data.languages.filter(entry=>entry.type===type).map(entry=>entry.name))].join(', ')})));
 add('Releases',data.releases.map(release=>({label:[release.platform,release.region].filter(Boolean).join(' · ')||'Release',value:release.label??release.date??'To be announced',detail:release.status})));
 add('Series', [...data.franchises.map(entry=>({label:'Franchise',value:entry.name,href:entry.url,external:true})),...data.collections.map(entry=>({label:'Collection',value:entry.name,href:entry.url,external:true}))]);
 add('Also known as',data.alternativeNames.map(value=>({label:'Title',value})));
 add('Keywords',data.keywords.length?[{label:'Keywords',value:data.keywords.join(', ')}]:[]);
 add('Links',data.websites.map(link=>({label:link.name,value:new URL(link.url).hostname,href:link.url,external:true})));
 add('Other services',data.externalIds.map(entry=>({label:entry.source,value:entry.id,href:entry.url,external:true})));
 add('Awards',data.awards.map(award=>({label:award.category,value:award.winner?'Winner':'Nominee',detail:[award.ceremony,award.year].filter(Boolean).join(' · ')})));
 return panels;
}
export function gameCommunityPanels(facts:GameCatalogueFacts,steam?:{positive:number;negative:number;total:number;description?:string}):InsightPanel[]{
 const result:InsightPanel[]=[];
 for(const [key,label] of [['audience','IGDB audience'],['critics','Critics']] as const){const score=facts[key];if(score)result.push({title:label,content:{kind:'metrics',props:{items:[{label:'Score',value:`${Math.round(score.score)} / 100`},...score.votes!==undefined?[{label:'Ratings',value:score.votes}]:[]]}}});}
 if(steam&&steam.total)result.push({title:'Steam reviews',description:steam.description,content:{kind:'chart',model:distributionModel({label:'Steam recommendations',items:[{label:'Recommended',value:steam.positive},{label:'Not recommended',value:steam.negative,tone:'var(--muted)'}],centre:`${Math.round(100*steam.positive/steam.total)}%`,centreLabel:'positive',unit:'reviews'})}});
 if(facts.timeToBeat)result.push({title:'Completion estimates',content:{kind:'metrics',props:{items:[...Object.entries({hastily:'Main story',normally:'Story and extras',completely:'Completionist'}).flatMap(([key,label])=>{const seconds=facts.timeToBeat![key as 'hastily'|'normally'|'completely'];return seconds&&seconds>0?[{label,value:`${Math.round(seconds/360)/10}h`}]:[];}),...facts.timeToBeat.count!==undefined?[{label:'Contributors',value:facts.timeToBeat.count}]:[]]}}});
 return result;
}
