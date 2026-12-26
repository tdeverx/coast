<!-- 7. Drift. Every theme is a bubble made of itself, and they float about and nudge each other. Press one and it swells in the middle and is in use. They can be pushed around. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Segmented, Stack, Text, type Slot } from '../../../coastal';
  import { useLink } from '../../../coastal/materials/linked.svelte';
  import type { Themes } from '../../materials/themes.svelte';
  import Knobs from '../Knobs.svelte';
  import Made from '../Made.svelte';
  import { slots } from '../shared';
  import Tools from '../Tools.svelte';
  let { themes }: { themes: Themes } = $props();
  const link = useLink();
  type Ball = { id: string; x: number; y: number; vx: number; vy: number; r: number };
  let slot = $state<Slot>('secondary'), box = $state<HTMLElement>(), balls = $state.raw<Ball[]>([]), stop: (() => void) | undefined, held: { ball: Ball; moved: number } | undefined;
  // The ones that are worked out, and `balls` is a picture of them for the page.
  let sim: Ball[] = [];
  // by hand: sizes in shares of the width, and how hard things pull and slow. Calm on purpose: it settles in about a second and then stands still.
  const big = 0.25, little = 0.115, pull = 5, slow = 7, apart = 0.012;
  const size = (id: string) => (id === themes.now?.id ? big : little);
  // One ball for each theme, and those there already stay where they are.
  $effect(() => {
    const all = themes.all;
    untrack(() => {
      sim = all.map(({ id }, i) => sim.find((one) => one.id === id) ?? { id, x: 0.5 + 0.34 * Math.cos(i * 2.4), y: 0.5 + 0.34 * Math.sin(i * 2.4), vx: 0, vy: 0, r: little });
      balls = sim.map((one) => ({ ...one }));
      go();
    });
  });
  $effect(() => { void themes.now?.id; untrack(go); });
  function go() {
    if (stop) return;
    stop = link.run((dt) => {
      const step = Math.min(dt, 1 / 30);
      let busy = 0;
      for (const one of sim) {
        const to = size(one.id);
        one.r += (to - one.r) * Math.min(1, step * 8);
        if (held?.ball === one) continue;
        const centre = to === big ? pull * 4 : pull;
        one.vx += (0.5 - one.x) * centre * step; one.vy += (0.5 - one.y) * centre * step;
      }
      for (let i = 0; i < sim.length; i += 1) for (let j = i + 1; j < sim.length; j += 1) {
        const a = sim[i]!, b = sim[j]!, dx = b.x - a.x, dy = b.y - a.y, far = Math.hypot(dx, dy) || 0.001, over = a.r + b.r + apart - far;
        if (over <= 0) continue;
        const nx = dx / far, ny = dy / far, push = over * 20 * step;
        if (held?.ball !== a) { a.vx -= nx * push; a.vy -= ny * push; a.x -= nx * over * (held?.ball === b ? 1 : 0.5); a.y -= ny * over * (held?.ball === b ? 1 : 0.5); }
        if (held?.ball !== b) { b.vx += nx * push; b.vy += ny * push; b.x += nx * over * (held?.ball === a ? 1 : 0.5); b.y += ny * over * (held?.ball === a ? 1 : 0.5); }
      }
      for (const one of sim) {
        if (held?.ball === one) continue;
        const less = Math.exp(-slow * step);
        one.vx *= less; one.vy *= less;
        one.x = Math.min(1 - one.r, Math.max(one.r, one.x + one.vx * step)); one.y = Math.min(1 - one.r, Math.max(one.r, one.y + one.vy * step));
        busy += Math.abs(one.vx) + Math.abs(one.vy) + Math.abs(size(one.id) - one.r);
      }
      balls = sim.map((one) => ({ ...one }));
      if (busy < 0.004 && !held) { stop = undefined; return false; }
      return true;
    });
  }
  const down = (shown: Ball) => (event: PointerEvent) => { const ball = sim.find(({ id }) => id === shown.id)!; held = { ball, moved: 0 }; (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); go(); };
  const move = (event: PointerEvent) => { if (!held || !box) return; const { width } = box.getBoundingClientRect(); held.moved += Math.abs(event.movementX) + Math.abs(event.movementY); held.ball.x += event.movementX / width; held.ball.y += event.movementY / width; held.ball.vx = held.ball.vy = 0; };
  const up = () => { if (!held) return; const { ball, moved } = held; held = undefined; if (moved < 6) { const one = themes.all.find(({ id }) => id === ball.id); if (one) themes.pick(one); } go(); };
  $effect(() => () => stop?.());
</script>

<Stack>
  <div class="sea" bind:this={box}>
    {#each balls as ball (ball.id)}
      {@const one = themes.all.find(({ id }) => id === ball.id)}
      {#if one}
        {@const on = one.id === themes.now?.id}
        <div class="ball" class:on role="button" tabindex="0" aria-label={one.name} aria-pressed={on} style:--x={ball.x} style:--y={ball.y} style:--r={ball.r} onpointerdown={down(ball)} onpointermove={move} onpointerup={up} onpointercancel={up} onkeydown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); themes.pick(one); } }}>
          <Made theme={on ? themes.theme : one.theme} part="secondary" shape="circle" size="panel" fit={false}>
            <span class="in"><span class="dots"><Made theme={on ? themes.theme : one.theme} part="primary" shape="circle" size="small" /><Made theme={on ? themes.theme : one.theme} part="controls" shape="circle" size="small" /></span><Text role={on ? 'title' : 'small'} lines={1}>{one.name}</Text></span>
          </Made>
        </div>
      {/if}
    {/each}
  </div>
  <div class="which"><Segmented label="Material" options={slots.map(({ id, label }) => ({ value: id, label }))} bind:value={() => slot, (to) => (slot = to as Slot)} /></div>
  <Knobs {themes} part={slot} />
  <Tools {themes} />
</Stack>

<style>
  .sea { position: relative; container-type: inline-size; aspect-ratio: var(--shape-square); }
  .ball.on { z-index: 1; }
  .ball { position: absolute; left: 0; top: 0; width: calc(var(--r) * 200cqw); height: calc(var(--r) * 200cqw); translate: calc((var(--x) - var(--r)) * 100cqw) calc((var(--y) - var(--r)) * 100cqw); touch-action: none; cursor: grab; pointer-events: auto; border-radius: var(--radius-round); -webkit-user-select: none; user-select: none; }
  .ball:focus-visible { outline: var(--size-line) solid var(--accent); }
  .ball > :global(*) { width: 100%; height: 100%; pointer-events: none; }
  .ball :global(*) { pointer-events: none; }
  .in { display: grid; justify-items: center; align-content: center; gap: var(--space-tight); width: 100%; height: calc(var(--r) * 200cqw); min-width: 0; }
  .dots { display: flex; gap: var(--space-tight); }
  .which { display: flex; justify-content: center; }
</style>
