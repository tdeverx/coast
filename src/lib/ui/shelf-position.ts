/** Small DOM positions only: no card payloads, height cache or retained document nodes in history. */
export type ShelfPosition = { key:string; offset:number; focusKey?:string; focus?:number };

export function shelfScrollOwner(node:HTMLElement):HTMLElement {
  for(let parent=node.parentElement;parent;parent=parent.parentElement)
    if(parent.hasAttribute('data-shelf-scroll')||/auto|scroll/.test(getComputedStyle(parent).overflowY))return parent;
  return document.scrollingElement as HTMLElement;
}

// Multiple shelves can settle in one render. The last affected boundary includes
// all preceding height changes, so only its correction should move this owner.
const pendingAnchors = new WeakMap<HTMLElement, { top: number }>();

/** Keep the next piece of content in place when a shelf above the reader settles. */
export function anchorAfterShelf(shelf: HTMLElement) {
  const owner = shelfScrollOwner(shelf);
  const scroll = owner.scrollTop;
  if (scroll <= 0) return;
  const documentScroll = owner === document.scrollingElement;
  const viewport = documentScroll ? { top: 0, bottom: innerHeight } : owner.getBoundingClientRect();
  const bounds = shelf.getBoundingClientRect();
  if (bounds.top >= Math.max(0, viewport.top) || bounds.bottom >= Math.min(innerHeight, viewport.bottom)) return;

  // A feed can wrap each shelf in its own div. Walk past that wrapper as well.
  for (let current: Element | null = shelf; current && current !== owner; current = current.parentElement) {
    for (let next = current.nextElementSibling; next; next = next.nextElementSibling) {
      const anchor = next;
      const before = anchor.getBoundingClientRect();
      if (!before.height) continue;
      const position = { top: before.top - viewport.top };
      const pending = pendingAnchors.get(owner);
      if (pending && pending.top >= position.top) return;
      pendingAnchors.set(owner, position);
      return () => {
        if (pendingAnchors.get(owner) !== position) return;
        pendingAnchors.delete(owner);
        if (!anchor.isConnected) return;
        const after = anchor.getBoundingClientRect();
        const delta = after.top - (documentScroll ? 0 : owner.getBoundingClientRect().top) - position.top;
        // Native anchoring or a new scroll gesture may already have moved the owner.
        if (after.height && owner.scrollTop === scroll && Math.abs(delta) >= 0.5) owner.scrollTop += delta;
      };
    }
  }
}

export function captureShelfPosition(node:HTMLElement,layout:'row'|'grid',keys?:readonly string[]):ShelfPosition|undefined {
  const owner=layout==='row'?node:shelfScrollOwner(node),bounds=owner.getBoundingClientRect();
  const edge=layout==='row'?bounds.left:Math.max(0,bounds.top);
  const end=layout==='row'?bounds.right:Math.min(innerHeight,bounds.bottom);
  const admitted=keys?new Set(keys):undefined;
  const cards=[...node.querySelectorAll<HTMLElement>('[data-shelf-key]')];
  const card=cards.find(card=>{
    if(admitted&&!admitted.has(card.dataset.shelfKey!))return false;
    const rect=card.getBoundingClientRect();
    return layout==='row'?rect.right>edge&&rect.left<end:rect.bottom>edge&&rect.top<end;
  });
  if(!card)return;
  const rect=card.getBoundingClientRect();
  const focused=document.activeElement?.closest<HTMLElement>('[data-shelf-key]');
  const focusCard=focused&&node.contains(focused)?focused:undefined;
  const controls=focusCard?[...focusCard.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,[tabindex]')]:[];
  const focus=controls.indexOf(document.activeElement as HTMLElement);
  return {key:card.dataset.shelfKey!,offset:(layout==='row'?rect.left:rect.top)-edge,...(focus>=0?{focusKey:focusCard!.dataset.shelfKey!,focus}:{})};
}

export function restoreShelfPosition(node:HTMLElement,layout:'row'|'grid',position:ShelfPosition,focus=false) {
  const card=[...node.querySelectorAll<HTMLElement>('[data-shelf-key]')].find(card=>card.dataset.shelfKey===position.key);
  if(!card)return false;
  const owner=layout==='row'?node:shelfScrollOwner(node),bounds=owner.getBoundingClientRect(),rect=card.getBoundingClientRect();
  const delta=(layout==='row'?rect.left-bounds.left:rect.top-Math.max(0,bounds.top))-position.offset;
  if(Math.abs(delta)>=0.5) {
    if(layout==='row')owner.scrollLeft+=delta;
    else owner.scrollTop+=delta;
  }
  if(focus&&position.focus!==undefined) {
    const focusCard=[...node.querySelectorAll<HTMLElement>('[data-shelf-key]')].find(card=>card.dataset.shelfKey===position.focusKey)??card;
    const controls=focusCard.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,[tabindex]');
    (controls[position.focus]??controls[0])?.focus({preventScroll:true});
  }
  return true;
}
