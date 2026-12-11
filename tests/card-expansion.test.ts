import {test,expect} from 'bun:test';
import {promoteCard,type CardOrigin} from '../src/lib/ui/card-expansion';

/** Minimal DOM/animation clock: exercise ownership without a browser or real timers. */
test('card promotion releases observers/listeners and survives an interrupted close',async()=>{
 const saved={document:globalThis.document,raf:globalThis.requestAnimationFrame,cancel:globalThis.cancelAnimationFrame,resize:globalThis.ResizeObserver,match:globalThis.matchMedia,computed:globalThis.getComputedStyle};
 let observed=0,frameId=0,writes=0;
 const frames=new Map<number,FrameRequestCallback>(),animations:{finish:()=>void;cancelled:boolean}[]=[],listeners=new Map<string,Set<EventListenerOrEventListenerObject>>();
 const style=()=>({height:'',overflowAnchor:'auto',values:new Map<string,string>(),setProperty(name:string,value:string){writes++;this.values.set(name,value);},removeProperty(name:string){this.values.delete(name);if(name==='height')this.height='';},getPropertyValue(name:string){return this.values.get(name)??'';}});
 const classes=()=>{const values=new Set<string>();return {add:(...names:string[])=>names.forEach(name=>values.add(name)),remove:(...names:string[])=>names.forEach(name=>values.delete(name)),contains:(name:string)=>values.has(name)};};
 const rect=(left:number,width:number)=>({left,top:200,width,height:212,right:left+width,bottom:412}) as DOMRect;
 const shelf={style:style(),scrollTop:400,scrollLeft:100,insertBefore(node:unknown){(node as typeof card).parentNode=this;}};
 const node=()=>({style:style(),parentNode:shelf as unknown,className:'',setAttribute(){},remove(){this.parentNode=null;},getBoundingClientRect:()=>rect(24,440)});
 const modal={addEventListener(name:string,callback:EventListenerOrEventListenerObject){const set=listeners.get(name)??new Set();set.add(callback);listeners.set(name,set);},removeEventListener(name:string,callback:EventListenerOrEventListenerObject){listeners.get(name)?.delete(callback);}};
 const copy={clientHeight:101};
 const card={...node(),scrollTop:0,scrollHeight:212,clientHeight:212,classList:classes(),before(){},querySelector:()=>copy,contains:()=>true,getBoundingClientRect:()=>card.classList.contains('promoted-card')?rect(280,560):rect(24,440),animate(){let finish!:()=>void,reject!:(reason:unknown)=>void;const finished=new Promise<void>((resolve,fail)=>{finish=resolve;reject=fail;});const handle={finish,cancelled:false,finished,cancel(){this.cancelled=true;reject(new Error('Cancelled'));}};animations.push(handle);return handle as unknown as Animation;}};
 const slot={style:style(),closest:()=>modal,append(node:typeof card){node.parentNode=this;}};
 globalThis.document={createComment:()=>node(),createElement:()=>node()} as unknown as Document;
 globalThis.requestAnimationFrame=callback=>{frames.set(++frameId,callback);return frameId;};globalThis.cancelAnimationFrame=id=>{frames.delete(id);};
 globalThis.matchMedia=(()=>({matches:false})) as unknown as typeof matchMedia;
 globalThis.getComputedStyle=(()=>({lineHeight:'23.1px'})) as unknown as typeof getComputedStyle;
 globalThis.ResizeObserver=class{active=false;constructor(public callback:()=>void){}observe(){this.active=true;observed++;}disconnect(){if(this.active)observed--;this.active=false;}} as unknown as typeof ResizeObserver;
 const origin={bounds:rect(24,440),width:440,height:212,scrolls:[{node:shelf,top:400,left:100,anchor:'auto'}]} as unknown as CardOrigin;
 let closed=0;const options={card:card as unknown as HTMLElement,origin,open:false,onclosed:()=>closed++};
 const action=promoteCard(slot as unknown as HTMLElement,options);closed=0;
 const frame=()=>{const pending=[...frames.values()];frames.clear();pending.forEach(callback=>callback(0));};
 const finish=async()=>{animations.at(-1)!.finish();await Promise.resolve();await Promise.resolve();};
 try{
  expect(observed).toBe(0);expect(listeners.get('wheel')?.size??0).toBe(0);
  action.update({...options,open:true});frame();expect(observed).toBe(1);expect(listeners.get('wheel')?.size).toBe(1);
  const first=animations.at(-1)!;action.update({...options,open:true});expect(first.cancelled).toBe(false);
  await finish();expect(observed).toBe(0);expect(card.classList.contains('card-moving')).toBe(false);expect(card.style.getPropertyValue('--card-visible-lines')).toBe('');
  action.update(options);expect(observed).toBe(1);
  action.update({...options,open:true});frame();await finish();expect(closed).toBe(0);expect(observed).toBe(0);expect(card.classList.contains('promoted-card')).toBe(true);
  action.update(options);await finish();expect(closed).toBe(1);expect(card.parentNode).toBe(shelf);expect(observed).toBe(0);expect(listeners.get('wheel')?.size).toBe(0);expect(listeners.get('touchmove')?.size).toBe(0);expect(card.style.getPropertyValue('--expanded-card-min-height')).toBe('');
  action.update({...options,open:true});frame();action.destroy();expect(observed).toBe(0);expect(frames.size).toBe(0);expect(listeners.get('wheel')?.size).toBe(0);expect(card.parentNode).toBe(shelf);expect(writes).toBeGreaterThan(0);
 }finally{action.destroy();globalThis.document=saved.document;globalThis.requestAnimationFrame=saved.raf;globalThis.cancelAnimationFrame=saved.cancel;globalThis.ResizeObserver=saved.resize;globalThis.matchMedia=saved.match;globalThis.getComputedStyle=saved.computed;}
});
