<!--
  The frame rate now, and the longest pause of the last ten seconds. For building, so index.ts leaves it out. An app has it only as a setting someone turns on for themselves.
  With `all`, every number there is, each with a colour for how bad it is. With `pauses`, also the worst pauses since the page opened and what ran in them.
  Put it next to Frame and not in it. The glass redraws for anything that changes inside Frame, and this changes all the time.
-->
<script lang="ts">
  import Text from '../elements/Text.svelte';
  import Dot from '../elements/Dot.svelte';
  import { counting } from './counting';
  import { frameCounter, pauseRecord, told, type Pause } from './frames';
  import { PAUSE, readings, type Reading } from './severity';
  let { all = false, pauses = false }: {
    /** Every number, coloured by how bad it is: frames, pauses, glass, requests, pictures and the film that plays. */
    all?: boolean;
    /** Writes down the worst pauses and what ran in them, for a freeze on a device no tool reaches. It times every frame's script, so only while looking for one. */
    pauses?: boolean;
  } = $props();
  const REFRESH = 500;
  let now = $state.raw({ fps: 0, longest: 0 }), worst = $state.raw<Pause[]>([]), numbers = $state.raw<Reading[]>([]);

  $effect(() => {
    const counter = frameCounter(), record = pauses ? pauseRecord() : undefined, count = all ? counting() : undefined;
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
      count?.frame(at);
      record?.frame(at);
      if (at - shown < REFRESH) return;
      shown = at;
      const read = counter.read();
      if (read.fps !== now.fps || read.longest !== now.longest) now = read;
      if (count) numbers = readings(count.read(at));
      if (record && record.read() !== worst) worst = record.read();
    });
    const away = () => { counter.restart(); count?.restart(); record?.restart(); };
    document.addEventListener('visibilitychange', away);
    return () => {
      cancelAnimationFrame(frame);
      count?.stop();
      document.removeEventListener('visibilitychange', away);
      if (record) {
        window.requestAnimationFrame = ask;
        for (const name of heard) window.removeEventListener(name, hear, { capture: true });
      }
    };
  });
</script>

{#if all}
  <!-- Whole when it wants a look. The colour only helps. -->
  <div class="all" data-corner aria-hidden="true">{#each numbers as { id, tone, said } (id)}<div class="one"><Dot {tone} /><Text role="small" quiet={tone === 'success'} counts>{said}</Text></div>{/each}</div>
{/if}
{#if !all || worst.length}
  <!-- Whole when there was a pause you can see. -->
  <div class="rate" aria-hidden="true">{#each worst as pause (pause.at)}<div class="on"><Text role="small" counts>{told(pause)}</Text></div>{/each}{#if !all}<div class="on"><Text role="small" quiet={now.longest <= PAUSE} counts>{now.fps} fps, longest pause {now.longest} ms</Text></div>{/if}</div>
{/if}

<style>
  /* In the margin along the foot, the one strip nothing else stands in. */
  .rate { position: fixed; inset: auto 0 0; min-height: var(--space-edge); display: grid; gap: var(--space-tight); place-items: center; align-content: center; pointer-events: none; contain: layout style; }
  .on { padding-inline: var(--space-nest); border-radius: var(--radius-round); background: var(--fill-shade); }
  /* In the one corner nothing of the frame stands in, above the row along the bottom, which takes the whole width on a phone. All of the page's own dark, or what scrolls under it would run through the numbers. */
  .all { position: fixed; inset: auto auto calc(var(--space-edge) + var(--height-row) + var(--space-gap)) var(--space-edge); display: grid; gap: var(--space-tight); min-width: var(--width-half); padding: var(--space-nest); --corner: var(--radius); --side: var(--width-half); background: var(--canvas); pointer-events: none; contain: layout style; }
  .one { display: flex; align-items: center; gap: var(--space-nest); }
</style>
