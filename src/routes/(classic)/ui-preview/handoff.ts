import { getContext, setContext, tick } from 'svelte';

type Scope = 'item' | 'section';
type Run = (scope: Scope, change: () => void | Promise<void>) => Promise<void>;
const key = Symbol('reference handoff');

export function useReferenceHandoff() {
  return getContext<Run>(key);
}

export function provideReferenceHandoff(stage: () => HTMLElement | undefined, controls: () => HTMLElement | undefined) {
  let current: Animation[] = [];
  let revision = 0;
  const cancel = () => {
    revision++;
    current.forEach(animation => animation.cancel());
    current = [];
  };
  const run: Run = async (scope, change) => {
    cancel();
    const request = revision;
    await change();
    await tick();
    if (request !== revision || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const targets = [stage()?.querySelector('.canvas-content')];
    if (scope === 'section') targets.push(controls()?.querySelector('.editor-options-viewport'));
    for (const node of targets) {
      if (node) current.push(node.animate([{opacity:0.55, translate:'0 6px'}, {opacity:1, translate:'0 0'}],
        {duration:175, easing:'ease-out'}));
    }
  };
  setContext(key, run);
  return {run, destroy: cancel};
}
