/** Only official free dataset rows enter this importer; cast is principal cast, not complete. */
export type ImdbCast={imdbId:string;characters:string[]};
export type ImdbPerson={imdbId:string;name:string};
export function principalCast(rows:Iterable<string>,wanted:ReadonlySet<string>){
 const games=new Map<string,Map<string,Set<string>>>();
 for(const line of rows){const [title,,person,category,,characters]=line.replace(/\r$/,'').split('\t');
  if(!wanted.has(title)||!/^nm\d+$/.test(person)||!['actor','actress'].includes(category))continue;
  let cast=games.get(title);if(!cast){cast=new Map();games.set(title,cast);}
  let roles=cast.get(person);if(!roles){roles=new Set();cast.set(person,roles);}
  if(characters&&characters!=='\\N'){const parsed:unknown=JSON.parse(characters);if(!Array.isArray(parsed)||parsed.some(value=>typeof value!=='string'||value.length>1000))throw new Error('Invalid IMDb character data.');for(const role of parsed)if(role)roles.add(role);}
 }
 return new Map([...games].map(([title,cast])=>[title,[...cast].map(([imdbId,roles])=>({imdbId,characters:[...roles]}))]));
}
export function datasetPerson(line:string,wanted:ReadonlySet<string>):ImdbPerson|null{
 const [imdbId,name]=line.replace(/\r$/,'').split('\t');
 return wanted.has(imdbId)&&name&&name!=='\\N'&&name.length<=500?{imdbId,name}:null;
}
/** Deduplicate repeated identical IDs before deciding whether an identity is unique. */
export function uniqueIdentity<T extends {id:string|number}>(items:T[]):T|undefined{
 const unique=new Map(items.map(item=>[String(item.id),item]));return unique.size===1?[...unique.values()][0]:undefined;
}

/** A successful lookup still must agree with the returned person's stable identities. */
export function verifiedPersonProfile<T extends {id:number;imdbId?:string}>(imdbId:string,tmdbId:number|undefined,profile:T|null):T|null{
 return tmdbId&&profile?.id===tmdbId&&(!profile.imdbId||profile.imdbId===imdbId)?profile:null;
}
