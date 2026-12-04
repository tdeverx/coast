import {expect,test} from 'bun:test';
import {anchorAfterShelf,restoreShelfPosition,shelfScrollOwner} from '../src/lib/ui/shelf-position';

test('the declared sheet content owner survives temporary hidden overflow during Back restoration',()=>{
  const previous=globalThis.getComputedStyle;
  const expansion={parentElement:null,hasAttribute:()=>false,overflow:'auto'};
  const content={parentElement:expansion,hasAttribute:(name:string)=>name==='data-shelf-scroll',overflow:'hidden'};
  const card={parentElement:content} as unknown as HTMLElement;
  globalThis.getComputedStyle=((node:any)=>({overflowY:node.overflow})) as typeof getComputedStyle;
  try{
    expect(shelfScrollOwner(card)).toBe(content as unknown as HTMLElement);
    content.overflow='auto';expect(shelfScrollOwner(card)).toBe(content as unknown as HTMLElement);
  }finally{globalThis.getComputedStyle=previous;}
});

test('late shelf collapses preserve the following content once, and yield to scroll input or native anchoring',()=>{
  const priorDocument=globalThis.document, priorHeight=Object.getOwnPropertyDescriptor(globalThis,'innerHeight');
  globalThis.document={scrollingElement:{}} as Document;
  Object.defineProperty(globalThis,'innerHeight',{configurable:true,value:900});
  const owner={scrollTop:1500,hasAttribute:()=>true,getBoundingClientRect:()=>({top:24,bottom:800})};
  const row=(top:number,bottom:number)=>({
    top,bottom,isConnected:true,parentElement:owner,nextElementSibling:null as Element|null,
    getBoundingClientRect(){return {top:this.top-owner.scrollTop,bottom:this.bottom-owner.scrollTop,height:this.bottom-this.top};},
  });
  const early=row(500,900), spacer=row(900,1000), late=row(1000,1400), following=row(1400,2000);
  early.nextElementSibling=spacer as unknown as Element;
  late.nextElementSibling=following as unknown as Element;
  try{
    for(const reverse of [false,true]){
      owner.scrollTop=1500;spacer.top=900;following.top=1400;
      const restore=(reverse?[late,early]:[early,late]).map(shelf=>anchorAfterShelf(shelf as unknown as HTMLElement));
      spacer.top-=100;following.top-=250;
      for(const run of restore)run?.();
      expect(owner.scrollTop).toBe(1250);
    }
    owner.scrollTop=1500;following.top=1400;
    const scrolling=anchorAfterShelf(late as unknown as HTMLElement)!;
    owner.scrollTop+=45;following.top-=250;scrolling();expect(owner.scrollTop).toBe(1545);
    const native=anchorAfterShelf(late as unknown as HTMLElement)!;
    owner.scrollTop-=100;following.top-=100;native();expect(owner.scrollTop).toBe(1445);
    late.top=2500;late.bottom=2800;
    expect(anchorAfterShelf(late as unknown as HTMLElement)).toBeUndefined();
  }finally{
    globalThis.document=priorDocument;
    if(priorHeight)Object.defineProperty(globalThis,'innerHeight',priorHeight);else Reflect.deleteProperty(globalThis,'innerHeight');
  }
});

test('restoring an unmoved card leaves the native horizontal gesture untouched',()=>{
  let writes=0;
  const card={dataset:{shelfKey:'visible'},getBoundingClientRect:()=>({left:61.25})};
  const rail={querySelectorAll:()=>[card],getBoundingClientRect:()=>({left:0}),
    get scrollLeft(){return 240;},set scrollLeft(_offset:number){writes++;}} as unknown as HTMLElement;
  expect(restoreShelfPosition(rail,'row',{key:'visible',offset:61.25})).toBe(true);
  expect(writes).toBe(0);
});
