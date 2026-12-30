// Every viewer has an independent draw. Only the test titles are shared.
import {createHash} from 'node:crypto';

export const genres = ['Drama','Action','Comedy','Fantasy','Horror','Crime','History','Adventure','Science Fiction','Mystery'];
const subjects = ['Drama','Action','Humour','Fantasy fiction','Horror fiction','Crime fiction','Historical fiction','Adventure fiction','Sci-Fi','Mystery fiction'];
export const themes = ['Space','Ghosts','Anime','Heists','Nature','Cooking','Revenge','Musicals','Sports','Dragons','Gore','Survival','Aliens','Time travel','Monsters','Superheroes'];
export type Medium = 'movie' | 'show' | 'book';
export type Title = {
  id:string; medium:Medium; key:string; family:string; genres:number[]; tags:number[];
  maker:number; creator:number; style:number; year:number; series:boolean;
};
const groups = ['five','ten','twenty','selective','exception','full'];
export const screens = ['movie','show'] as const;

export function fixtures(set:string) {
  const hash = (key:string) => createHash('sha256').update('coast-independent-v1/'+set+'/'+key).digest();
  const unit = (key:string) => hash(key).readUInt32BE(0)/2**32;
  const pick = (key:string,n:number) => Math.floor(unit(key)*n);
  function id(key:string) {
    const hex=hash(key).toString('hex');
    return [hex.slice(0,8),hex.slice(8,12),'4'+hex.slice(13,16),'8'+hex.slice(17,20),hex.slice(20,32)].join('-');
  }
  function title(medium:Medium,i:number,source='target'):Title {
    const key=source+'/'+medium+'/'+i;
    const series=source==='target' && i%6<2;
    const root=series?source+'/'+medium+'/'+(i-i%2):key;
    const width=genres.length;
    const primary=source==='target' ? i%width : pick(root+'/genre',width);
    const second=(primary+1+pick(key+'/also',width-1))%width;
    const tags=[...new Set(Array.from({length:1+pick(key+'/topics',3)},(_,j)=>pick(key+'/theme'+j,themes.length)))];
    return {id:id(key),key,medium,series,family:id(root),genres:unit(key+'/mix')<.32?[primary,second]:[primary],tags,
      maker:source==='target'?Math.floor(i/width)%12:pick(root+'/studio',12),creator:pick(root+'/by',32),
      style:pick(key+'/style',15),year:1990+pick(key+'/date',35)};
  }
  const stress=set==='timing';
  const targets=[...screens,'book' as const].flatMap(m=>Array.from(
    {length:m==='book' ? (stress?0:120) : (stress?5400:600)},(_,i)=>title(m,i)));
  function viewer(index:number) {
    const group=groups[Math.floor(index/4)];
    const key=group+'-'+(1+index%4);
    const draw=(term:string)=>2*unit(key+'/'+term)-1;
    // Tastes vary both by person and by medium. Some readers disagree with
    // their screen preferences. A viewer's answer never uses a test outcome.
    const trait=(medium:Medium,name:string)=>{
      const common=draw('shared/'+name);
      const amount=medium==='book' ? 1.15*unit(key+'/reading')-.25 : .4+.5*unit(key+'/screen');
      return common*amount+draw(medium+'/'+name)*Math.sqrt(1-amount**2);
    };
    const broad=pick(key+'/exception',genres.length);
    const studio=pick(key+'/exception-maker',12);
    const exception=(t:Title)=>group==='exception' && t.genres.includes(broad);
    const genre=(m:Medium,g:number)=>group==='exception'&&g===broad ? -2 : trait(m,'genre'+g);
    function preference(t:Title) {
      if(exception(t))return t.maker===studio?1.65:-1.95;
      const m=t.medium;
      const average=(values:number[])=>values.reduce((a,b)=>a+b,0)/Math.sqrt(values.length);
      return 1.05*average(t.genres.map(n=>genre(m,n)))+.83*average(t.tags.map(n=>trait(m,'tag'+n)))+
        .53*trait(m,'maker'+t.maker)+.45*trait(m,'creator'+t.creator)+.42*draw(m+'/style'+t.style);
    }
    const stars=(t:Title)=>{
      const noise=unit(key+'/first/'+t.key)+unit(key+'/second/'+t.key)-1;
      const raw=3.55+.25*draw('generosity')+preference(t)+(exception(t) ? .65 : 1.3)*noise;
      return Math.min(5,Math.max(.5,Math.round(raw*2)/2));
    };
    function extremes(list:string[],field:'genre'|'tag'){
      const ranked=list.map((name,i)=>({name,strength:screens.reduce((a,m)=>a+(field==='genre'?genre(m,i):trait(m,field+i)),0)}))
        .sort((a,b)=>b.strength-a.strength);
      return [ranked[0],ranked.at(-1)!].map(({name},i)=>({
        trait:field+':'+name.toLowerCase(),name,how:field==='genre'?(i?(group==='exception'?-2:-1):2):(i?-2:1)
      }));
    }
    const statements=[...extremes(genres,'genre'),...extremes(themes,'tag')];
    const budget=[5,10,20][Math.floor(index/4)];
    const ratings=screens.flatMap(m=>{
      const n=budget ? (m==='movie'?Math.ceil(budget/2):Math.floor(budget/2)) : group==='selective'?80:132;
      const rows:Title[]=[];
      if(group==='selective'){
        // Sample training opinions only. The test catalogue is unfiltered.
        for(let i=0;rows.length<n;i++){
          const t=title(m,i,key+'/chosen');
          if(stars(t)>=4||unit(key+'/rare/'+t.key)<.12)rows.push(t);
        }
      }else for(let i=0;i<n;i++){
        const t=title(m,i,key+'/history');
        if(group==='exception' && i<3){ t.genres=[broad]; t.maker=studio; }
        rows.push(t);
      }
      return rows.map(t=>({t,stars:stars(t),again:preference(t)>1 && unit(key+'/rewatch/'+t.key)<.35}));
    });
    const refusals=screens.flatMap(m=>Array.from({length:40},(_,i)=>title(m,i,key+'/refusal'))
      .filter(t=>preference(t)+draw('skip/'+t.key)*.6 < -.7).slice(0,8));
    const seeds=screens.flatMap(m=>ratings.filter(({t})=>t.medium===m).sort((a,b)=>b.stars-a.stars).slice(0,3)
      .map(({t})=>{
        // Provider position uses catalogue similarity and popularity, never the person's stars for a test item.
        const byMetadata=targets.filter(other=>other.medium===m).map(other=>({id:other.id,score:
          Number(other.genres.some(g=>t.genres.includes(g)))+.7*Number(other.tags.some(tag=>t.tags.includes(tag)))+
          .3*Number(t.maker===other.maker)+unit(other.key+'/popularity')+unit(t.key+'/suggest/'+other.key)
        })).sort((a,b)=>b.score-a.score);
        return {t,items:byMetadata.slice(0,20).map(row=>row.id)};
      }));
    return {key,group,id:(feedback:boolean)=>id(key+'/'+feedback),statements,ratings,refusals,seeds,
      reveal:(t:Title)=>({stars:stars(t),exception:exception(t)?(t.maker===studio?'inside':'outside'):undefined})};
  }
  return {targets,viewer,id,indices:stress?[20]:Array.from({length:groups.length*4},(_,i)=>i)};
}

export function catalogue(t:Title) {
  const names=t.genres.map(g=>t.medium==='book'?subjects[g]:genres[g]);
  const tags=t.tags.map(n=>({id:'theme-'+n,name:themes[n]}));
  return {id:t.id,title:t.key,kind:t.medium,year:t.year,genres:names,writer:'Author '+t.creator,
    features:{tags,...(t.series?{franchises:[{id:t.family,name:'Novel '+t.family}]}:{})},
    facts:{studios:[{id:String(t.maker+1),name:'Studio '+t.maker}],
      credits:[{id:String(t.creator+1),name:'Person '+t.creator,role:t.medium==='movie'?'Director':'Creator'}]}};
}
