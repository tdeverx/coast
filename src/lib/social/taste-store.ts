/** What was built from the database, held while it is in use: bounded by estimated size and by time since the last use. */
export class BoundedStore<T extends {bytes:number}>{
  #held=new Map<string,{value:T;used:number}>();
  #bytes=0;
  #timer:ReturnType<typeof setInterval>|undefined;
  constructor(private maxBytes:number,private idleMs:number,private now:()=>number=Date.now){}
  get bytes(){return this.#bytes;}
  get size(){return this.#held.size;}
  /** Counts as a use: the least recently used goes first. */
  get(key:string){
    const entry=this.#held.get(key);
    if(!entry)return;
    entry.used=this.now();
    this.#held.delete(key);
    this.#held.set(key,entry);
    return entry.value;
  }
  set(key:string,value:T){
    this.delete(key);
    if(value.bytes>this.maxBytes)return;
    this.#bytes+=value.bytes;
    this.#held.set(key,{value,used:this.now()});
    while(this.#bytes>this.maxBytes)this.delete(this.#held.keys().next().value!);
    if(this.#timer)return;
    this.#timer=setInterval(()=>this.sweep(),60_000);
    this.#timer.unref();
  }
  delete(key:string){
    this.#bytes-=this.#held.get(key)?.value.bytes??0;
    this.#held.delete(key);
  }
  /** Drops what nobody used for a while. The timer runs only while something is held. */
  sweep(){
    const oldest=this.now()-this.idleMs;
    for(const [key,{used}] of this.#held)if(used<oldest)this.delete(key);
    if(this.#held.size)return;
    clearInterval(this.#timer);
    this.#timer=undefined;
  }
}
