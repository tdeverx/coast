import {fingerprint,type TasteV2Affinity,type TasteV2Traits} from './taste-v2';

const measures=['affinity','familiarity','ratingFit','actionFit'] as const;
const shares=['confidence','ratingConfidence','actionConfidence'] as const;
const counts=['works','independent','rated','watched','completed','returns','favourites','drops'] as const;
/** Stands for a share that was not published. Shares are whole numbers up to 100. */
const unknown=255;

/** Traits by name. Profiles of one medium share most of them, also between people, so each is held once. */
export class TraitNames {
  private rows=new Map<string,number>();
  private names:string[]=[];
  get size(){return this.names.length;}
  row(key:string){return this.rows.get(key);}
  name(row:number){return this.names[row];}
  add({dimension,id,name}:TasteV2Affinity){
    const key=fingerprint(dimension,id);
    let row=this.rows.get(key);
    if(row===undefined){
      row=this.names.length;
      this.rows.set(key,row);
      this.names.push(name);
    }
    return row;
  }
}

/** Everything scoring reads of a trait, as plain numbers: about a fiftieth of the published objects.
 * The titles that support a trait stay in the database, for the pages that show them. */
export function compactTraits(affinities:readonly TasteV2Affinity[],names:TraitNames):TasteV2Traits&{bytes:number}{
  const at=affinities.map(trait=>names.add(trait));
  const rows=at.reduce((most,row)=>Math.max(most,row+1),0);
  const place=new Int32Array(rows).fill(-1);
  const exact=new Float64Array(affinities.length*measures.length),share=new Uint8Array(affinities.length*shares.length);
  const large=affinities.some(trait=>counts.some(field=>trait[field]>65535));
  const whole=new (large?Uint32Array:Uint16Array)(affinities.length*counts.length);
  const renamed=new Map<number,string>();
  for(const [index,trait] of affinities.entries()){
    place[at[index]]=index;
    if(names.name(at[index])!==trait.name)renamed.set(index,trait.name);
    for(let i=0;i<measures.length;i++)exact[index*measures.length+i]=trait[measures[i]]??NaN;
    for(let i=0;i<shares.length;i++)share[index*shares.length+i]=trait[shares[i]]??unknown;
    for(let i=0;i<counts.length;i++)whole[index*counts.length+i]=trait[counts[i]];
  }
  const find=(key:string)=>{const row=names.row(key);return row===undefined||row>=rows?-1:place[row];};
  return {
    bytes:place.byteLength+exact.byteLength+share.byteLength+whole.byteLength,
    has:key=>find(key)>=0,
    get(key){
      const index=find(key);
      if(index<0)return undefined;
      const measure=(i:number)=>{const value=exact[index*measures.length+i];return Number.isNaN(value)?undefined:value;};
      const part=(i:number)=>{const value=share[index*shares.length+i];return value===unknown?undefined:value;};
      const count=(i:number)=>whole[index*counts.length+i];
      const [dimension,id]=JSON.parse(key) as [TasteV2Affinity['dimension'],string];
      return {dimension,id,name:renamed.get(index)??names.name(names.row(key)!),affinity:measure(0)!,confidence:part(0)!,familiarity:measure(1),
        ratingFit:measure(2),ratingConfidence:part(1),actionFit:measure(3),actionConfidence:part(2),
        works:count(0),independent:count(1),rated:count(2),watched:count(3),completed:count(4),returns:count(5),favourites:count(6),drops:count(7),
        supporting:[],contradicting:[]};
    },
  };
}
