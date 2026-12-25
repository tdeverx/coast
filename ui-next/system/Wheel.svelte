<!-- NEW. A wheel you spin. It has weight, and always lands on something. What is on it, and how it bends, is up to the caller. -->
<script lang="ts" generics="T">
  import { untrack, type Snippet } from 'svelte';
  import { Spring } from './spring.svelte'; import { reduced, useMoves } from './feel';
  let { items, at = $bindable(0), label, gap = 76, pose, item, area, name, onpress, eager = false }: {
    items: T[]; at?: number; label: string; /** How far a finger moves for one step. */ gap?: number; pose: (d: number) => string;
    item: Snippet<[T, number, boolean]>; name: (item: T) => string; /** Scrolling anywhere in here turns the wheel. */ area?: HTMLElement; onpress?: (i: number) => void; /** One press is enough, wherever on the wheel it is. */ eager?: boolean;
  } = $props();
  const moves = useMoves(), id = $props.id(), spin = new Spring(untrack(() => at), moves.spring); let mine = untrack(() => at), box = $state<HTMLElement>(), held = $state(false), moved = false, y0 = 0, base = 0, last = 0, time = 0, v = 0, rest: ReturnType<typeof setTimeout>;
  const end = $derived(items.length - 1), near = $derived(Math.max(0, Math.min(end, Math.round(spin.current)))), stretch = (x: number) => x < 0 ? x * .3 : x > end ? end + (x - end) * .3 : x;
  const land = (x: number) => spin.set(Math.max(0, Math.min(end, Math.round(x))), { instant: reduced() });
  $effect(() => { const n = near; untrack(() => { if (n !== mine) mine = at = n; }); });
  $effect(() => { const to = at; untrack(() => { if (to !== mine) { mine = to; land(to); } }); });
  $effect(() => { const node = area ?? box; if (!node) return; const turn = (e: WheelEvent) => { if ((e.target as HTMLElement).closest('[data-own-wheel]') && !box?.contains(e.target as Node)) return; e.preventDefault(); spin.set(stretch(spin.current + e.deltaY / (gap * 1.3)), { instant: true }); clearTimeout(rest); rest = setTimeout(() => land(spin.current), 90); }; node.addEventListener('wheel', turn, { passive: false }); return () => { clearTimeout(rest); node.removeEventListener('wheel', turn); }; });
  function move(e: PointerEvent) { if (!held) return; if (Math.abs(e.clientY - y0) > 4) moved = true; if (!moved) return; v = v * .5 + (e.clientY - last) / Math.max(1, e.timeStamp - time) * .5; last = e.clientY; time = e.timeStamp; spin.set(stretch(base - (e.clientY - y0) / gap), { instant: true }); }
  function up(e: PointerEvent) { if (!held) return; held = false; if (moved) land(spin.current - (e.timeStamp - time < 80 ? v : 0) * 170 / gap); }
</script>
<svelte:window onpointermove={move} onpointerup={up} onpointercancel={up} />
<div class="wheel" class:held bind:this={box} data-own-drag data-own-wheel={area ? undefined : ''} role="listbox" aria-label={label} tabindex="0" aria-activedescendant={`${id}-${near}`} onpointerdown={e => { if (e.button) return; held = true; moved = false; y0 = last = e.clientY; time = e.timeStamp; base = spin.current; v = 0; }}
  onkeydown={e => { const by = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (by) { e.preventDefault(); land(near + by); } if (e.key === 'Enter') onpress?.(near); }}>
  {#each items as it, i (i)}{@const d = i - spin.current}{#if Math.abs(d) < 5.5}<div id={`${id}-${i}`} class="on" role="option" tabindex="-1" aria-label={name(it)} aria-selected={near === i} style={pose(d)} style:z-index={50 - Math.round(Math.abs(d) * 4)} onclick={() => { if (moved) return; if (i !== near) land(i); if (i === near || eager) onpress?.(i); }} onkeydown={() => {}}>{@render item(it, i, near === i)}</div>{/if}{/each}
</div>
<style>.wheel { position: relative; height: 100%; cursor: ns-resize; touch-action: none; user-select: none; } .on { position: absolute; top: 50%; cursor: pointer; will-change: transform; } .held .on { cursor: ns-resize; } .wheel:focus-visible { outline: none; } .wheel:focus-visible [aria-selected=true] { outline: var(--focus-ring); outline-offset: 6px; border-radius: 12px; }</style>
