<!-- NEW. A dial you turn. Ticks around the edge, a value in the middle, one finger or the arrow keys. -->
<script lang="ts">
  let { value = $bindable(0), max = 60, step = 5, label, text }: { value?: number; max?: number; step?: number; label: string; text: string } = $props();
  let node: HTMLElement, last = 0, raw = 0;
  const angle = (e: PointerEvent) => { const b = node.getBoundingClientRect(); return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180 / Math.PI; };
  function down(e: PointerEvent) { node.setPointerCapture(e.pointerId); last = angle(e); raw = value; }
  function move(e: PointerEvent) { if (!node.hasPointerCapture(e.pointerId)) return; const a = angle(e); let d = a - last; if (d > 180) d -= 360; if (d < -180) d += 360; last = a; raw = Math.max(0, Math.min(max, raw + d / 360 * max)); value = Math.round(raw / step) * step; }
  const key = (e: KeyboardEvent) => { const d = ['ArrowUp', 'ArrowRight'].includes(e.key) ? step : ['ArrowDown', 'ArrowLeft'].includes(e.key) ? -step : 0; if (d) { e.preventDefault(); value = Math.max(0, Math.min(max, value + d)); } };
  const ticks = 36;
</script>
<div class="dial" bind:this={node} data-own-drag role="slider" tabindex="0" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-valuetext={text} onpointerdown={down} onpointermove={move} onkeydown={key}>
  {#each { length: ticks } as _, i}<i class:lit={i / ticks < value / max} style:rotate={`${i * 360 / ticks}deg`}></i>{/each}<b class="nums">{text}</b>
</div>
<style>.dial { position: relative; height: min(100cqw, 100cqh); aspect-ratio: 1; margin: auto; border-radius: 50%; touch-action: none; cursor: grab; display: grid; place-items: center; } .dial:active { cursor: grabbing; } i { position: absolute; inset: 0; border-radius: 50%; } i::after { content: ''; position: absolute; top: 0; left: calc(50% - 1.25px); width: 2.5px; height: 9%; border-radius: 9px; background: #fff; opacity: .22; transition: opacity var(--move), height var(--move); } .lit::after { opacity: 1; height: 13%; } b { font: 850 20px/1 var(--font-sans); letter-spacing: -.03em; }</style>
