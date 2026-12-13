/** Benchmark only. Intercept a planned show's existing public details GET and
 * feed validated append responses through the unmodified season adapter. */
import { AsyncLocalStorage } from 'node:async_hooks';
import type { ProviderTransport } from '#lib/providers/contracts.js';
type Bundle = {
  show: string;
  numbers: number[];
  responses: Map<number, unknown>;
  scope?: string;
};
const remaining = new WeakMap<object,Bundle>();
const bundle = new AsyncLocalStorage<Bundle>();
export function withSeasons<T>(group:{kind:string;ids:{tmdb?:string};requiredSeasonNumbers:number[];deferred:boolean}, run:()=>Promise<T>) {
  const show=group.ids.tmdb;
  if(!show||group.kind!=='show'||group.deferred||!group.requiredSeasonNumbers.length)return run();
  const state=remaining.get(group)??{show,numbers:group.requiredSeasonNumbers,responses:new Map()};
  remaining.set(group,state);
  return bundle.run(state,run).then(result=>{remaining.delete(group);return result;});
}
export function bundleTransport(request: ProviderTransport, scope:string): ProviderTransport {
  return async (path, init) => {
    const current=bundle.getStore();
    if(!current || (init?.method??'GET')!=='GET' || (current.scope && current.scope!==scope))return request(path,init);
    const url=new URL(path,'https://benchmark.invalid');
    const root='/3/tv/'+current.show;
    const leaf=url.pathname.match(/^\/3\/tv\/(\d+)\/season\/(\d+)$/);
    if(url.pathname!==root && leaf?.[1]!==current.show)return request(path,init);
    const n=leaf?Number(leaf[2]):undefined;
    if(n!==undefined && current.responses.has(n)){
      const payload=current.responses.get(n);
      current.responses.delete(n);
      return payload;
    }
    if(n!==undefined && !current.numbers.includes(n))return request(path,init);
    const extras=n===undefined ? (url.searchParams.get('append_to_response')??'').split(',').filter(Boolean) : [];
    const numbers=current.numbers.slice(n===undefined ? 0 : current.numbers.indexOf(n))
      .filter(value=>!current.responses.has(value)).slice(0,Math.floor((20-extras.length)/2));
    if(numbers.length<1 || (n!==undefined && numbers.length<2))return request(path,init);
    url.searchParams.set('append_to_response',[...extras,...numbers.flatMap(value=>['season/'+value,'season/'+value+'/credits'])].join(','));
    const data:any=await request(root+url.search,init);
    if(String(data?.id)===current.show && Array.isArray(data.seasons)) {
      current.scope=scope;
      for(const value of numbers){
        const season=data['season/'+value], credits=data['season/'+value+'/credits'];
        const id=data.seasons.find((s:any)=>s.season_number===value)?.id;
        if(!Number.isSafeInteger(id)||id<=0||(season?.id!=null && season.id!==id)||season?.season_number!==value||
          !Array.isArray(season.episodes)||!Array.isArray(credits?.cast)||!Array.isArray(credits?.crew))continue;
        current.responses.set(value,{...season,id,credits});
      }
    }
    if(n===undefined)return data;
    const payload=current.responses.get(n);
    current.responses.delete(n);
    return payload??request(path,init);
  };
}
