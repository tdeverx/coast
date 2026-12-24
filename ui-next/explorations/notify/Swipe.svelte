<!-- Hold a note and throw it. Right is yes and left is no when it asks something; otherwise either way sends it off. -->
<script lang="ts">
  import type { Snippet } from 'svelte'; import { Spring } from '../../system/spring.svelte'; import { reduced, useMoves } from '../../system/feel';
  let { asks = false, ongo, children }: { asks?: boolean; ongo: (right: boolean) => void; children: Snippet } = $props();
  const moves = useMoves(), x = new Spring(0, moves.spring); let on = false, moved = false, sx = 0, sy = 0, last = 0, speed = 0, swallow = false;
  function down(e: PointerEvent) { if (e.button) return; on = true; moved = false; sx = last = e.clientX; sy = e.clientY; speed = 0; }
  function move(e: PointerEvent) {
    if (!on) return; const d = e.clientX - sx;
    if (!moved) { if (Math.abs(e.clientY - sy) > 10) { on = false; return; } if (Math.abs(d) < 8) return; moved = true; }
    speed = e.clientX - last; last = e.clientX; x.set(Math.sign(d) * Math.min(Math.abs(d), 110 + Math.max(0, Math.abs(d) - 110) * .3), { instant: true });
  }
  function up() {
    if (!on) return; on = false; if (!moved) return; swallow = true; setTimeout(() => swallow = false, 40);
    const right = x.current > 0; if (!(Math.abs(x.current) > 90 || Math.abs(speed) > 14 && Math.abs(x.current) > 24)) { x.target = 0; return; }
    if (asks) { x.target = 0; ongo(right); } else { x.target = right ? 520 : -520; setTimeout(() => ongo(right), reduced() ? 0 : 130); }
  }
</script>
<svelte:window onpointermove={move} onpointerup={up} onpointercancel={() => { if (on) { on = false; x.target = 0; } }} />
<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<div class="swipe" data-own-drag onpointerdown={down} onclickcapture={e => { if (swallow) { e.stopPropagation(); e.preventDefault(); } }} ondragstart={e => e.preventDefault()}>
  {#if asks}<span class="yes" style:opacity={Math.min(1, x.current / 72)}>Accept</span><span class="no" style:opacity={Math.min(1, -x.current / 72)}>Decline</span>{/if}
  <div class="slide" style:translate={`${x.current}px 0`} style:opacity={asks ? 1 : Math.max(0, 1 - Math.abs(x.current) / 420)}>{@render children()}</div></div>
<style>.swipe { position: relative; touch-action: pan-y; } .slide { position: relative; } .yes, .no { position: absolute; inset-block: 0; display: grid; place-items: center; font: var(--heading); opacity: 0; } .yes { left: 18px; color: var(--live); } .no { right: 18px; color: var(--alert); }</style>
