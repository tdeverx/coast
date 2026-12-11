import { onDestroy, tick, untrack } from 'svelte';
import type { ArtworkPriority, MediaCardArtwork, MediaCardOverlay, MediaCardShape, MediaRowStyle } from '#lib/ui/types.js';
import {captureShelfPosition,restoreShelfPosition,shelfScrollOwner,type ShelfPosition} from '../shelf-position';

type LayoutOptions = {
  size: MediaCardShape | 'panel';
  artworkStyle: MediaCardArtwork;
  artworkPriority?: ArtworkPriority;
  styleSegment?: string;
  overlay: MediaCardOverlay;
  layout: 'row' | 'grid';
  busy: boolean;
  preserveHeight: boolean;
  hasMore: boolean;
  hasPrevious?: boolean;
  onstart?: () => Promise<unknown>;
  initialItemId?: string;
  onend?: () => void;
  resetKey?: string;
  items?:readonly string[];
  restoration?:ShelfPosition;
  autoLoad?:boolean;
  error?:string;
};

/** Geometry, scroll state and user presentation choices for the single shelf rail. */
export function createShelfLayout(get: () => LayoutOptions) {
  let scroller = $state<HTMLDivElement>();
  // The rail owns temporary overrides for each segment combination it has styled.
  const segmentStyles = $state<Record<string, Partial<MediaRowStyle>>>({});
  const styleSegment = $derived(get().styleSegment ?? '');
  const overrides = $derived(segmentStyles[styleSegment]);
  function override<Key extends keyof MediaRowStyle>(key: Key, value: MediaRowStyle[Key] | null) {
    const style = { ...overrides, [key]: value ?? undefined };
    if (Object.values(style).some(value => value !== undefined)) segmentStyles[styleSegment] = style;
    else delete segmentStyles[styleSegment];
  }
  let previous = $state(false);
  let next = $state(false);
  let savedHeight = $state(0);
  let measuredWidth = 0;
  let anchoredWidth = 0;
  let frame = 0;
  let endRequested = false;
  let previousWheel = false;
  let lastGridTop = 0;
  let loadingPrevious = false;
  let lastScrollLeft = 0;
  let positionedId: string | undefined;
  let resetScroller: HTMLDivElement | undefined;
  let previousResetKey: string | undefined;
  let destroyed = false;
  const resetKey = $derived(get().resetKey);
  const initialItemId = $derived(get().initialItemId);
  const busy = $derived(get().busy);
  const layout = $derived(get().layout);
  const items = $derived(get().items);
  const restoration = $derived(get().restoration);
  const size = $derived(overrides?.shape ?? get().size);
  const style = $derived<MediaRowStyle>({
    shape: size === 'panel' ? 'poster' : size,
    artworkStyle: overrides?.artworkStyle ?? get().artworkStyle,
    overlay: overrides?.overlay ?? get().overlay,
    artworkPriority: overrides?.artworkPriority ?? get().artworkPriority,
  });

  function measure() {
    const config = get();
    if (config.busy || !scroller) return;
    const width = scroller.clientWidth;
    // Back may load while the sheet is still at its compact width. Its existing
    // expansion ResizeObserver supplies the final geometry on the same frame budget.
    if(config.layout==='grid'&&width>0&&config.restoration===restored&&restored
      &&width!==restoredWidth&&!restorationCancelled) {
      restoreShelfPosition(scroller,'grid',restored);
      restoredWidth=width;
    }
    const left = scroller.scrollLeft;
    let total = scroller.scrollWidth;
    if (config.initialItemId && config.layout === 'row') {
      if (width !== anchoredWidth) {scroller.style.setProperty('--shelf-viewport-width', `${width}px`);anchoredWidth=width;}
      const last = scroller.lastElementChild as HTMLElement | null;
      // The positioning tail lets the final episode snap to the first slot, but
      // it is not another card or a reason to defer the next lazy page.
      if (last) total = Math.max(width, last.getBoundingClientRect().right - scroller.getBoundingClientRect().left + left);
    }
    if (measuredWidth && width !== measuredWidth) {
      savedHeight = 0;
      void tick().then(schedule);
    } else if (config.preserveHeight && config.layout === 'row' && size === 'panel') {
      savedHeight = Math.max(savedHeight, scroller.getBoundingClientRect().height);
    }
    measuredWidth = width;
    previous = left > 1;
    next = left + width < total - 1;
    return { left, width, total };
  }
  function schedule() {
    if (destroyed || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (destroyed) return;
      const bounds = measure();
      const reached = endRequested;
      const backwardsWheel = previousWheel;
      endRequested = false;
      previousWheel = false;
      const config = get();
      if(config.busy){
        // A refresh can finish after the user has already hit the physical end
        // of the row. Recheck its current bounds when the pending read settles.
        endRequested = reached;
        previousWheel = backwardsWheel;
        return;
      }
      if(config.layout==='grid'&&scroller) {
        if(config.error)return;
        const rect=scroller.getBoundingClientRect(),owner=shelfScrollOwner(scroller),viewport=owner.getBoundingClientRect();
        const top=Math.max(0,viewport.top),bottom=Math.min(innerHeight,viewport.bottom);
        const offset=owner.scrollTop,start=backwardsWheel||reached&&offset<lastGridTop;
        lastGridTop=offset;
        if(start&&rect.top>=top-300&&config.hasPrevious)void prepend();
        else if(config.autoLoad&&config.hasMore&&rect.bottom<=bottom+300&&rect.top<bottom)config.onend?.();
        return;
      }
      const start=reached&&bounds&&bounds.left<lastScrollLeft;
      if(bounds)lastScrollLeft=bounds.left;
      if (bounds && (start && bounds.left <= 300 || backwardsWheel && bounds.left <= 1) && config.hasPrevious && !config.busy)
        void prepend();
      else if (reached && bounds && !config.busy && !config.error && config.hasMore && bounds.left + bounds.width >= bounds.total - 300)
        config.onend?.();
    });
  }
  function reachedEnd() {
    endRequested = true;
    schedule();
  }
  async function prepend() {
    const config = get(), node = scroller;
    if (destroyed || loadingPrevious || config.busy || !config.hasPrevious || !config.onstart || !node) return;
    loadingPrevious = true;
    try {
      await config.onstart();
      await tick();
      if (!destroyed && scroller === node) {
        lastScrollLeft = node.scrollLeft;
        schedule();
      }
    } finally { loadingPrevious = false; }
  }
  function wheel(event: WheelEvent) {
    const config=get();
    if(config.layout==='row'&&!next&&config.hasMore&&(event.deltaX>0||event.shiftKey&&event.deltaY>0)){
      reachedEnd();
      return;
    }
    if(!config.hasPrevious)return;
    if(config.layout==='grid'?event.deltaY<0:event.deltaX<0||event.shiftKey&&event.deltaY<0){
      previousWheel=true;
      schedule();
    }
  }
  function scroll(direction: number) {
    const config = get();
    if (direction < 0 && !previous && config.hasPrevious) { void prepend(); return; }
    if (direction > 0 && !next && config.hasMore && !config.busy && !config.error) config.onend?.();
    scroller?.scrollBy({
      left: direction * scroller.clientWidth * 0.8,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }
  // Preserve a panel during refreshes of the same view, never across segment changes.
  let heightScope:string|undefined;
  $effect(() => {
    const scope=JSON.stringify([size,styleSegment,resetKey]);
    if(scope===heightScope)return;
    heightScope=scope;savedHeight=0;void tick().then(schedule);
  });
  $effect(() => { if (!busy) void tick().then(schedule); });
  // Capture immediately before the keyed DOM changes, after any scroll during
  // the request. Reuse the same surviving visible card for prepend and refresh.
  let anchoredScroller:HTMLDivElement|undefined, anchoredKey:string|undefined, previousItems:readonly string[]|undefined;
  $effect.pre(()=>{
    const nextItems=items,key=resetKey,node=scroller;
    const same=anchoredScroller===node&&anchoredKey===key,oldItems=previousItems;
    anchoredScroller=node;anchoredKey=key;previousItems=nextItems;
    if(!node||!same||!nextItems)return;
    const mode=untrack(()=>get().layout);
    // A tail append leaves all existing column offsets intact. Let the current
    // gesture finish without capturing or writing a scroll position.
    if(mode==='row'&&oldItems&&nextItems.length>oldItems.length&&oldItems.every((id,index)=>id===nextItems[index]))return;
    const position=untrack(()=>captureShelfPosition(node,mode,nextItems));
    if(!position)return;
    void tick().then(()=>{
      if(!destroyed&&scroller===node&&get().resetKey===key) {
        restoreShelfPosition(node,mode,position);lastScrollLeft=node.scrollLeft;schedule();
      }
    });
  });
  let restored:ShelfPosition|undefined, restoredWidth=0, restorationCancelled=false;
  $effect(()=>{
    const position=restoration,node=scroller;
    if(!position||!node)return;
    restorationCancelled=false;
    const host=node.closest('dialog')??node;
    const intent=()=>{restorationCancelled=true;};
    for(const name of ['pointerdown','keydown','wheel'])host.addEventListener(name,intent,{passive:true,capture:true});
    return ()=>{for(const name of ['pointerdown','keydown','wheel'])host.removeEventListener(name,intent,true);};
  });
  $effect(()=>{
    const position=restoration,node=scroller,settled=!busy,visible=items;
    if(!position||!node||!settled||!visible?.length||position===restored)return;
    void tick().then(async()=>{
      if(destroyed||scroller!==node||get().restoration!==position||get().busy||restorationCancelled)return;
      if(!restoreShelfPosition(node,'grid',position,true))return;
      restored=position;
      restoredWidth=node.clientWidth;
      // Focusing a card mounts its lazy controls; resolve its original control
      // once more after that render, while preserving any intervening user intent.
      await tick();
      if(!destroyed&&scroller===node&&get().restoration===position&&!restorationCancelled)
        restoreShelfPosition(node,'grid',position,true);
    });
  });
  $effect(() => {
    const key = resetKey, node = scroller;
    if (!node || node === resetScroller && key === previousResetKey) return;
    if(node===resetScroller&&get().layout==='grid')shelfScrollOwner(node).scrollTop=0;
    if (node !== resetScroller) anchoredWidth = 0;
    resetScroller = node; previousResetKey = key; positionedId = undefined;
    previousWheel=false;endRequested=false;
    node.scrollLeft = 0; lastScrollLeft = 0;
  });
  $effect(()=>{
    const node=scroller,mode=layout;
    if(!node||mode!=='grid')return;
    const owner=shelfScrollOwner(node),target=owner===document.scrollingElement?window:owner;
    lastGridTop=owner.scrollTop;
    target.addEventListener('scroll',reachedEnd,{passive:true});
    return ()=>target.removeEventListener('scroll',reachedEnd);
  });
  $effect(() => {
    const targetId = initialItemId, key = resetKey, node = scroller;
    if (!node || !targetId || busy || layout !== 'row' || targetId === positionedId) return;
    void tick().then(() => {
      if (destroyed || scroller !== node || get().busy || get().initialItemId !== targetId || get().resetKey !== key) return;
      const target = [...node.querySelectorAll<HTMLElement>('[data-shelf-id]')].find(item => item.dataset.shelfId === targetId);
      if (!target) return;
      const padding = parseFloat(getComputedStyle(node).scrollPaddingLeft) || 0;
      node.scrollLeft += target.getBoundingClientRect().left - node.getBoundingClientRect().left - padding;
      positionedId = targetId;
      lastScrollLeft = node.scrollLeft;
      schedule();
    });
  });
  $effect(() => {
    if (!scroller) return;
    return untrack(() => {
      const resize = new ResizeObserver(schedule);
      const changes = new MutationObserver(schedule);
      resize.observe(scroller!);
      changes.observe(scroller!, { childList: true });
      measure();
      return () => { cancelAnimationFrame(frame); frame = 0; endRequested = false; previousWheel = false; resize.disconnect(); changes.disconnect(); };
    });
  });
  onDestroy(() => { destroyed = true; if (frame) cancelAnimationFrame(frame); });

  return {
    get scroller() { return scroller; }, set scroller(value) { scroller = value; },
    get overridePriority() { return overrides?.artworkPriority ?? null; }, set overridePriority(value) { override('artworkPriority',value); },
    get overrideShape() { return overrides?.shape ?? null; }, set overrideShape(value) { override('shape',value); },
    get overrideArtwork() { return overrides?.artworkStyle ?? null; }, set overrideArtwork(value) { override('artworkStyle',value); },
    get overrideOverlay() { return overrides?.overlay ?? null; }, set overrideOverlay(value) { override('overlay',value); },
    get size() { return size; },
    get style() { return style; },
    get previous() { return previous; },
    get next() { return next; },
    get savedHeight() { return savedHeight; },
    reachedEnd, scroll, wheel, loadPrevious:prepend,
  };
}
