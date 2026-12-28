import {fingerprint,type TasteV2Affinity,type TasteV2Traits} from './taste-v2';

const measures=['affinity','confidence','familiarity','ratingFit','ratingConfidence','actionFit','actionConfidence'] as const;
const counts=['works','independent','rated','watched','completed','returns','favourites','drops'] as const;

/** The traits of one publication by name. Its profiles share almost all of them, so each is held once. */
export class TraitNames {
  private rows=new Map<string,number>();
  private traits:Pick<TasteV2Affinity,'dimension'|'id'|'name'>[]=[];
  row(key:string){return this.rows.get(key);}
  at(row:number){return this.traits[row];}
  add({dimension,id,name}:TasteV2Affinity){
    const key=fingerprint(dimension,id);
    let row=this.rows.get(key);
    if(row===undefined){
      row=this.traits.length;
      this.rows.set(key,row);
      this.traits.push({dimension,id,name});
    }
    return row;
  }
}

/** Everything scoring reads of a trait, as plain numbers: about a twentieth of the published objects.
 * The titles that support a trait stay in the database, for the pages that show them. */
export function compactTraits(affinities:readonly TasteV2Affinity[],names:TraitNames):TasteV2Traits&{bytes:number}{
  const at=affinities.map(trait=>names.add(trait));
  const rows=at.reduce((most,row)=>Math.max(most,row+1),0);
  const place=new Int32Array(rows).fill(-1);
  const exact=new Float64Array(affinities.length*measures.length),whole=new Int32Array(affinities.length*counts.length);
  const renamed=new Map<number,string>();
  for(const [index,trait] of affinities.entries()){
    place[at[index]]=index;
    if(names.at(at[index]).name!==trait.name)renamed.set(index,trait.name);
    for(const [i,field] of measures.entries())exact[index*measures.length+i]=trait[field]??NaN;
    for(const [i,field] of counts.entries())whole[index*counts.length+i]=trait[field];
  }
  const find=(key:string)=>{const row=names.row(key);return row===undefined||row>=rows?-1:place[row];};
  return {
    bytes:place.byteLength+exact.byteLength+whole.byteLength,
    has:key=>find(key)>=0,
    get(key){
      const index=find(key);
      if(index<0)return undefined;
      const measure=(i:number)=>exact[index*measures.length+i],count=(i:number)=>whole[index*counts.length+i];
      const known=(i:number)=>Number.isNaN(measure(i))?undefined:measure(i);
      const name=names.at(names.row(key)!);
      return {...name,name:renamed.get(index)??name.name,affinity:measure(0),confidence:measure(1),familiarity:known(2),
        ratingFit:known(3),ratingConfidence:known(4),actionFit:known(5),actionConfidence:known(6),
        works:count(0),independent:count(1),rated:count(2),watched:count(3),completed:count(4),returns:count(5),favourites:count(6),drops:count(7),
        supporting:[],contradicting:[]};
    },
  };
}
