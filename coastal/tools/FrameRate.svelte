<!--
  For building, never for an app, so index.ts leaves it out. The frame rate now, and the longest pause of the last ten seconds.
  With `pauses`, also the worst pauses since the page opened and what ran in them.
  Put it next to Frame and not in it. The glass redraws for anything that changes inside Frame, and this changes all the time.
-->
<script lang="ts">
  import Text from '../elements/Text.svelte';
  import { frameCounter, pauseRecord, told, type Pause } from './frames';
  let { pauses = false }: {
    /** Writes down the worst pauses and what ran in them, for a freeze on a device no tool reaches. It times every frame's script, so only while looking for one. */
    pauses?: boolean;
  } = $props();
  /** Longer than this is a pause you can see. */
  const VISIBLE = 50, REFRESH = 500;
  let now = $state.raw({ fps: 0, longest: 0 }), worst = $state.raw<Pause[]>([]);

  $effect(() => {
    const counter = frameCounter(), record = pauses ? pauseRecord() : undefined;
    let shown = 0;
    // Every frame's script is timed by standing in for the browser's own call. What the page saw is heard on its way down, since a lost drawing surface does not come back up.
    const ask = window.requestAnimationFrame, heard = ['scroll', 'resize', 'touchstart', 'webglcontextlost', 'webglcontextrestored'];
    const said: Record<string, string> = { scroll: 'scrolled', resize: 'resized', touchstart: 'touched', webglcontextlost: 'drawing lost', webglcontextrestored: 'drawing back' };
    const hear = (event: Event) => record?.saw(said[event.type]);
    if (record) {
      window.requestAnimationFrame = (run) => ask((at) => {
        const from = performance.now();
        try { run(at); } finally { record.ran(at, performance.now() - from, run.name); }
      });
      for (const name of heard) window.addEventListener(name, hear, { capture: true, passive: true });
    }
    let frame = requestAnimationFrame(function tick(at) {
      frame = requestAnimationFrame(tick);
      counter.frame(at);
      record?.frame(at);
      if (at - shown < REFRESH) return;
      shown = at;
      const read = counter.read();
      if (read.fps !== now.fps || read.longest !== now.longest) now = read;
      if (record && record.read() !== worst) worst = record.read();
    });
    const away = () => { counter.restart(); record?.restart(); };
    document.addEventListener('visibilitychange', away);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', away);
      if (record) {
        window.requestAnimationFrame = ask;
        for (const name of heard) window.removeEventListener(name, hear, { capture: true });
      }
    };
  });
</script>

<!-- Whole when there was a pause you can see. -->
<div class="rate" aria-hidden="true">{#each worst as pause (pause.at)}<div class="on"><Text role="small" counts>{told(pause)}</Text></div>{/each}<div class="on"><Text role="small" quiet={now.longest <= VISIBLE} counts>{now.fps} fps, longest pause {now.longest} ms</Text></div></div>

<style>
  /* In the margin along the foot, the one strip nothing else stands in. */
  .rate { position: fixed; inset: auto 0 0; min-height: var(--space-edge); display: grid; gap: var(--space-tight); place-items: center; align-content: center; pointer-events: none; contain: layout style; }
  .on { padding-inline: var(--space-nest); border-radius: var(--radius-round); background: var(--fill-shade); }
</style>
