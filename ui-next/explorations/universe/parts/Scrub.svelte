<!-- The whole universe in one thin line. Every title is a tick in its strand's colour; drag along it to travel. -->
<script lang="ts">
  import { useVerse, type Title } from '../verse.svelte';
  let { list, from, to, onseek }: { list: Title[]; from: number; to: number; onseek: (at: number) => void } = $props(); const v = useVerse(); let el: HTMLElement, held = false;
  const go = (e: PointerEvent) => { const r = el.getBoundingClientRect(); onseek(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))); };
</script>
<div class="scrub" bind:this={el} role="slider" tabindex="0" aria-label="Travel along the timeline" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((from + to) * 50)} onpointerdown={e => { held = true; el.setPointerCapture(e.pointerId); go(e); }} onpointermove={e => { if (held) go(e); }} onpointerup={() => held = false} onpointercancel={() => held = false} onkeydown={e => { const by = e.key === 'ArrowRight' ? .04 : e.key === 'ArrowLeft' ? -.04 : 0; if (by) { e.preventDefault(); e.stopPropagation(); onseek(Math.max(0, Math.min(1, (from + to) / 2 + by))); } }}>
  <span class="window" style:left={`${from * 100}%`} style:width={`${(to - from) * 100}%`}></span>{#each list as t (t.id)}<i class:seen={v.seen.has(t.id)} class:off={!v.lit.has(t.id)} class:big={t.weight === 'essential'} style:background={v.hue(t.strand)}></i>{/each}
</div>
<style>
  .scrub { position: relative; display: flex; align-items: center; height: 36px; cursor: ew-resize; touch-action: none; } i { flex: 1; margin-inline: 1px; max-width: none; height: 8px; border-radius: 4px; opacity: .38; pointer-events: none; transition: opacity var(--move), height var(--move); } .big { height: 18px; } .seen { opacity: 1; } .off { opacity: .1; }
  .window { position: absolute; inset-block: 0; min-width: 12px; border-radius: 12px; background: rgb(255 255 255 / .12); box-shadow: inset 0 0 0 1px rgb(255 255 255 / .3); pointer-events: none; }
</style>
