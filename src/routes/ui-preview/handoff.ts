import { getContext, setContext, tick } from 'svelte';

type Change = () => void | Promise<void>;
type Scope = 'item' | 'section';
type Run = (scope: Scope, change: Change) => Promise<void>;
const key = Symbol('reference handoff');

export function useReferenceHandoff() {
  return getContext<Run>(key);
}

export function provideReferenceHandoff(host: () => HTMLElement | undefined) {
  let current: ViewTransition | undefined;
  let version = 0;

  const run: Run = async (scope, change) => {
    const page = host();
    const request = ++version;
    current?.skipTransition();
    const commit = async () => {
      if (request !== version) return;
      await change();
      await tick();
    };
    if (!page || matchMedia('(prefers-reduced-motion: reduce)').matches) return commit();
    if (!document.startViewTransition) {
      await commit();
      if (request !== version) return;
      const selector = scope === 'section' ? '.canvas-column, .editor-options-viewport, .empty-section' : '.canvas-column';
      for (const node of page.querySelectorAll(selector)) {
        node.animate([{ opacity: 0.4, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], {duration: 180, easing: 'ease-out'});
      }
      return;
    }

    page.dataset.handoff = scope;
    const transition = document.startViewTransition(commit);
    current = transition;
    const clear = () => {
      if (current === transition) {
        delete page.dataset.handoff;
        current = undefined;
      }
    };
    void transition.finished.then(clear, clear);
    await transition.updateCallbackDone;
  };
  setContext(key, run);
  return {run, destroy() { version++; current?.skipTransition(); }};
}
