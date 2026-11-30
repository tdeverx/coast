import { collectionActive, whenCollectionChanges } from './client';

type Exposure = {node:HTMLElement; visible:boolean; timer?:ReturnType<typeof setTimeout>; done:boolean; publish:()=>void};
const targets = new Map<Element,Exposure>();
let intersections: IntersectionObserver | undefined;
let overlays: MutationObserver | undefined;
/** Verify the viewport actually presents this surface, including the native modal top layer. */
export function visibleSurface(node:Element) {
  if (document.hidden || node.closest('[inert],[hidden],[aria-hidden="true"]')) return false;
  const rect=node.getBoundingClientRect();
  if (rect.bottom<=0 || rect.right<=0 || rect.top>=innerHeight || rect.left>=innerWidth || !rect.width || !rect.height) return false;
  const x = (Math.max(0,rect.left) + Math.min(innerWidth,rect.right)) / 2;
  const y = (Math.max(0,rect.top) + Math.min(innerHeight,rect.bottom)) / 2;
  return node.contains(document.elementFromPoint(x,y));
}
function exposed(target:Exposure) {
  return target.visible && visibleSurface(target.node);
}
function reconsider(target:Exposure) {
  if (target.done) return;
  if (!exposed(target)) { clearTimeout(target.timer); target.timer = undefined; return; }
  target.timer ??= setTimeout(() => {
    target.timer = undefined;
    if (exposed(target) && collectionActive()) {target.done = true; target.publish();}
  },1000);
}
function visibilityChanged() { for (const target of targets.values()) if (target.visible) reconsider(target); }
function register(node:HTMLElement,publish:()=>void) {
  if (typeof IntersectionObserver === 'undefined') return () => {};
  if (!intersections) {
    intersections = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const target = targets.get(entry.target);
        if (target) {target.visible = entry.isIntersecting && entry.intersectionRatio >= 0.5; reconsider(target);}
      }
    },{threshold:0.5});
    document.addEventListener('visibilitychange',visibilityChanged);
    document.addEventListener('toggle',visibilityChanged,true);
    overlays = new MutationObserver(visibilityChanged);
    overlays.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open','inert','hidden','aria-hidden']});
  }
  const target = {node,publish,visible:false,done:false} as Exposure;
  targets.set(node,target); intersections.observe(node);
  return () => {
    clearTimeout(target.timer);
    if (targets.get(node)!==target) return;
    targets.delete(node); intersections?.unobserve(node);
    if (!targets.size) {
      intersections?.disconnect(); intersections = undefined;
      overlays?.disconnect(); overlays = undefined;
      document.removeEventListener('visibilitychange',visibilityChanged);
      document.removeEventListener('toggle',visibilityChanged,true);
    }
  };
}
/** Dormant while policy is off. All visible card and hero placements share one observer. */
export function observeExposure(node:HTMLElement,publish:()=>void) {
  let stop:(()=>void)|undefined;
  function sync() {stop?.(); stop = collectionActive() ? register(node,publish) : undefined;}
  sync();
  const unsubscribe = whenCollectionChanges(sync);
  return () => {unsubscribe();stop?.();};
}

/** A detail presentation counts once when its content is visible. Data reloads keep the same identity. */
export function observePresentation(node:HTMLElement,publish:()=>void) {
  let done=false, frame=0;
  function check() {
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{
      if (done || !collectionActive() || document.hidden || node.closest('[inert],[aria-hidden="true"]')) return;
      const el=node.getClientRects().length ? node : node.firstElementChild;
      if (!el || !el.getClientRects().length || el.checkVisibility?.({visibilityProperty:true}) === false) return;
      if (!visibleSurface(el)) return;
      done=true;publish();
    });
  }
  check();
  document.addEventListener('visibilitychange',check);
  document.addEventListener('toggle',check,true);
  const dispose=whenCollectionChanges(check);
  return ()=>{dispose();cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',check);document.removeEventListener('toggle',check,true);};
}
