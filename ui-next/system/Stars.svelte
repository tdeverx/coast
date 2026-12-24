<!-- NEW. Five stars in halves. Point, drag across, or use the arrow keys; press the same one again to take it back. -->
<script lang="ts">
  import Icon from '../components/internal/Icon.svelte';
  let { value = $bindable(0), size = 22, label = 'Rate it', onrate }: { value?: number; size?: number; label?: string; onrate?: (v: number) => void } = $props();
  let look = $state<number | null>(null), node: HTMLElement, before = 0; const shown = $derived(look ?? value);
  const read = (e: PointerEvent) => { const b = node.getBoundingClientRect(); return Math.max(.5, Math.min(5, Math.ceil((e.clientX - b.left) / b.width * 10) / 2)); };
  const set = (v: number) => { value = v; onrate?.(v); };
  const key = (e: KeyboardEvent) => { const d = ['ArrowRight', 'ArrowUp'].includes(e.key) ? .5 : ['ArrowLeft', 'ArrowDown'].includes(e.key) ? -.5 : 0; if (d) { e.preventDefault(); set(Math.max(0, Math.min(5, value + d))); } if (e.key === 'Delete' || e.key === 'Backspace') set(0); };
</script>
<div class="stars" bind:this={node} role="slider" tabindex="0" aria-label={label} aria-valuemin={0} aria-valuemax={5} aria-valuenow={value} aria-valuetext={value ? `${value} out of 5` : 'Not rated'} data-own-drag style:--size={`${size}px`}
  onpointerdown={e => { before = value; node.setPointerCapture(e.pointerId); look = read(e); }} onpointermove={e => { if (e.pointerType === 'mouse' || node.hasPointerCapture(e.pointerId)) look = read(e); }} onpointerup={e => { const v = read(e); set(v === before ? 0 : v); look = null; }} onpointerleave={() => look = null} onpointercancel={() => look = null} onkeydown={key}>
  {#each [1, 2, 3, 4, 5] as n}<span class:up={shown >= n - .5}><i><Icon name="star" {size} /></i><i class="lit" style:clip-path={`inset(0 ${shown >= n ? 0 : shown >= n - .5 ? 50 : 100}% 0 0)`}><Icon name="star" {size} filled /></i></span>{/each}
</div>
<style>.stars { display: flex; cursor: pointer; touch-action: pan-y; border-radius: 12px; margin-inline: -3px; } span { position: relative; display: block; padding: 10px 3px; transition: scale var(--move); } .up { scale: 1.04; } i { display: block; color: rgb(255 255 255 / .5); height: var(--size); } .lit { position: absolute; inset: 10px 3px; color: var(--rating, #ffc83d); }</style>
