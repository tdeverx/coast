import { onDestroy, untrack } from 'svelte';
import { useLink } from '../materials/linked.svelte';
import { createSpring, springSet, springTo, stepSpring } from '../materials/liquid-glass/vendor';
import { springOf } from '../tokens/motion';

/** Numbers that go where they should be on a push, in step with the glass. */
export function useGlide(want: () => number[]) {
  const link = useLink(), feel = springOf('push', 'px'), all: ReturnType<typeof createSpring>[] = [];
  let now = $state.raw(untrack(want)), stop = () => {};
  $effect(() => {
    const to = want();
    untrack(() => {
      stop();
      to.forEach((n, i) => { if (!all[i]) { all[i] = createSpring(); springSet(all[i]!, now[i] ?? n); } });
      all.length = to.length;
      if (link.still) { all.forEach((one, i) => springSet(one, to[i]!)); now = to; return; }
      all.forEach((one, i) => springTo(one, to[i]!, feel));
      now = all.map(({ value }) => value);
      stop = link.run((dt) => { const on = all.map((one) => stepSpring(one, dt)).some(Boolean); now = on ? all.map(({ value }) => value) : to; return on; });
    });
  });
  onDestroy(() => stop());
  return { get now() { return now; } };
}
