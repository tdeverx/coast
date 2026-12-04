// Prepare nearby ledges before the next scroll frame exposes them. Visible
// targets get the first 32 slots even in a dense sidebar or a nested carousel.
const trimSelector = '[data-seasonal-header] > .picker-container, [data-seasonal-row-segments] .picker-container';
const effectLayers = '.coast-seasonal-atmosphere, .coast-seasonal-overlay';
const decoration = '.coast-seasonal-finish, .coast-glass-grain, [data-seasonal-contact-host]';
const limit = 32;
const nearbyLimit = 8;
const canCarryFinish = element => element instanceof HTMLElement
  && !element.matches('input, textarea, select, img, video, canvas, iframe')
  && (!element.closest('.media-card .art') || element.matches('.art'));

export function observeTargets(scope, change, geometry, motion, acceptsSurface) {
  const selector = scope === 'header' ? trimSelector : '.media-card .art, .glass';
  const controller = new AbortController();
  const {signal} = controller;
  const candidates = new Set(), visible = new Set(), nearby = new Set();
  let assigned = [], assignedTrims = [], frame = 0;
  const sized = new WeakSet();
  const bounds = new ResizeObserver(entries => {
    // Existing surfaces can shift siblings. Newly mounted shelves arrive in one
    // delivery too; measure them together instead of repainting for every card.
    const first = entries[0]?.target;
    if (!first) return;
    const root = entries.length === 1 && !sized.has(first) ? first : undefined;
    for (const {target} of entries) sized.add(target);
    geometry(root);
  });
  bounds.observe(document.body);
  function publish() {
    frame = 0;
    const elements = [...visible].filter(acceptsSurface).sort((a,b) => priority(a) - priority(b)).slice(0,limit);
    if (nearby.size) elements.push(...[...nearby].filter(el => !visible.has(el) && acceptsSurface(el))
      .sort((a,b) => priority(a) - priority(b)).slice(0,nearbyLimit));
    const trims = elements.filter(el => visible.has(el) && el.matches(trimSelector));
    if (elements.length === assigned.length && elements.every((el,i) => el === assigned[i])
        && trims.length === assignedTrims.length && trims.every((el,i) => el === assignedTrims[i])) return;
    for (const el of assigned) if (!elements.includes(el)) { bounds.unobserve(el); sized.delete(el); }
    for (const el of elements) if (!assigned.includes(el)) bounds.observe(el);
    assigned = elements;
    assignedTrims = trims;
    change(elements, trims);
  }
  function priority(el) {
    if (el.matches(trimSelector)) return 0;
    if (el.closest('dialog[open]')) return 1;
    return el.matches('.art') ? 2 : 3;
  }
  function schedule() { if (!document.hidden && !frame) frame = requestAnimationFrame(publish); }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; }
    else schedule();
  }, {signal});
  function updateIntersections(entries, set) {
    let changed = false;
    for (const entry of entries) {
      const el = entry.target;
      const present = entry.isIntersecting && entry.intersectionRect.width > 0 && entry.intersectionRect.height > 0 && candidates.has(el);
      if (present === set.has(el)) continue;
      if (present) set.add(el); else set.delete(el);
      changed = true;
    }
    if (changed) schedule();
  }
  const intersections = new IntersectionObserver(entries => updateIntersections(entries,visible), {threshold:[0,.01]});
  const approach = scope === 'contacts' ? new IntersectionObserver(entries => updateIntersections(entries,nearby),
    {rootMargin:'160px', scrollMargin:'160px', threshold:[0,.01]}) : undefined;
  function register(el) {
    if (candidates.has(el) || !canCarryFinish(el)) return;
    candidates.add(el); intersections.observe(el); approach?.observe(el);
  }
  function scan(el) {
    if (el.matches(selector)) register(el);
    el.querySelectorAll(selector).forEach(register);
  }
  function remove(el) {
    intersections.unobserve(el); approach?.unobserve(el);
    candidates.delete(el);
    const wasVisible = visible.delete(el);
    if (nearby.delete(el) || wasVisible) schedule();
  }
  const tree = new MutationObserver(records => {
    const changedParents = new Set();
    let removed = false;
    for (const record of records) {
      if (record.type === 'attributes') {
        const el = record.target;
        if (el.matches(selector)) register(el);
        else if (candidates.has(el)) remove(el);
        continue;
      }
      if (record.target.closest(effectLayers)) continue;
      for (const node of record.addedNodes) {
        if (!(node instanceof HTMLElement) || node.matches(decoration)) continue;
        scan(node);
        changedParents.add(record.target);
      }
      for (const node of record.removedNodes) {
        if (!(node instanceof HTMLElement) || node.matches(decoration)) continue;
        removed = true;
        changedParents.add(record.target);
        break;
      }
    }
    if (removed) for (const el of candidates) if (!el.isConnected) remove(el);
    // A fixed panel cannot displace targets elsewhere. In normal flow siblings
    // can move too, even if the size of the viewport and its cards is unchanged.
    if (!assigned.length) return;
    const fixedRoots = new Set();
    for (let root of changedParents) {
      while (root && root !== document.body && getComputedStyle(root).position !== 'fixed') root = root.parentElement;
      if (!root || root === document.body) { geometry(); return; }
      fixedRoots.add(root);
    }
    for (const root of fixedRoots) geometry(root);
  });
  tree.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  scan(document.body);
  // Ancestor transforms move every descendant too (e.g. the settings sidebar handoff).
  const transitions = new WeakMap();
  function transition(e) {
    if (!['transform','translate','scale'].includes(e.propertyName) || !(e.target instanceof Element)) return;
    const start = e.type === 'transitionrun';
    const active = transitions.get(e.target) ?? new Set();
    if (start) active.add(e.propertyName); else active.delete(e.propertyName);
    if (active.size) transitions.set(e.target, active); else transitions.delete(e.target);
    for (const el of assigned) if (e.target.contains(el)) motion(el, !!active.size);
  }
  for (const event of ['transitionrun','transitioncancel','transitionend']) document.addEventListener(event,transition,{capture:true,signal});
  window.addEventListener('scroll',event => geometry(event.target instanceof Element ? event.target : undefined),{capture:true,passive:true,signal});
  return {
    refresh() { cancelAnimationFrame(frame); publish(); },
    destroy() {
      controller.abort(); tree.disconnect(); intersections.disconnect(); approach?.disconnect(); bounds.disconnect();
      cancelAnimationFrame(frame);
    },
  };
}
