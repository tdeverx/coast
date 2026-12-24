<!--
  For building, never for an app, so index.ts leaves it out. The frame rate now, and the longest pause of the last ten seconds.
  Put it next to Frame and not in it. The glass redraws for anything that changes inside Frame, and this changes all the time.
-->
<script lang="ts">
  import Text from '../elements/Text.svelte';
  import { frameCounter } from './frames';
  /** Longer than this is a pause you can see. */
  const VISIBLE = 50, REFRESH = 500;
  let now = $state.raw({ fps: 0, longest: 0 });

  $effect(() => {
    const counter = frameCounter();
    let shown = 0;
    let frame = requestAnimationFrame(function tick(at) {
      frame = requestAnimationFrame(tick);
      counter.frame(at);
      if (at - shown < REFRESH) return;
      shown = at;
      const read = counter.read();
      if (read.fps !== now.fps || read.longest !== now.longest) now = read;
    });
    const away = () => counter.restart();
    document.addEventListener('visibilitychange', away);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', away);
    };
  });
</script>

<!-- Whole when there was a pause you can see. -->
<div class="rate" aria-hidden="true"><div class="on"><Text role="small" quiet={now.longest <= VISIBLE} counts>{now.fps} fps, longest pause {now.longest} ms</Text></div></div>

<style>
  /* In the margin along the foot, the one strip nothing else stands in. */
  .rate { position: fixed; inset: auto 0 0; height: var(--space-edge); display: grid; place-items: center; pointer-events: none; contain: strict; }
  .on { padding-inline: var(--space-nest); border-radius: var(--radius-round); background: var(--fill-shade); }
</style>
