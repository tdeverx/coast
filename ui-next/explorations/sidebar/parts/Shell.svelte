<!-- NEW. A sidebar you can hold. The progressive blur Coast already has, on the
     exploration's spring: drag it from the edge, throw it shut, and it gives a little when pulled too far. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { Spring } from '../../../system/spring.svelte';
  import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte';
  import { Nav, setNav, useHub } from '../system/hub.svelte';
  import { reduced, useMoves } from '../../../system/feel';
  import Pager from './Pager.svelte';
  let { onpage, side = 'right', label, children, foot, blur = true, tint = .9, pages = true, still = false, nav: given }: { onpage?: (page: import('../system/hub.svelte').Page, e?: Event) => void; side?: 'left' | 'right'; label: string; children: Snippet; foot?: Snippet; blur?: boolean; tint?: number; pages?: boolean; still?: boolean; nav?: Nav } = $props();
  const hub = useHub(), moves = useMoves(), nav = given ?? new Nav();
  setNav(nav); hub.nav[side] = nav; if (onpage) nav.go = onpage;
  const open = $derived(hub[side]);
  const at = new Spring(0, moves.spring); // 0 is away, 1 is open
  const dir = $derived(side === 'right' ? 1 : -1);
  $effect(() => { const want = open ? 1 : 0; untrack(() => at.set(want, { instant: reduced() })); });
  $effect(() => { const v = Math.max(0, Math.min(1, at.current)); untrack(() => { hub.amount[side] = v; }); });
  let panel: HTMLElement, held = false, live = false, startX = 0, startY = 0, from = 0, last = 0, speed = 0;
  function down(e: PointerEvent) {
    const w = window.innerWidth, edge = side === 'right' ? w - e.clientX < 22 : e.clientX < 22;
    const inside = panel?.contains(e.target as Node) && !(e.target as HTMLElement).closest('.strip, .ask, input, [data-own-drag], .segmented-control');
    if (!(open && inside) && !(edge && !open)) return;
    held = true; live = false; startX = last = e.clientX; startY = e.clientY; from = at.current; speed = 0;
  }
  function move(e: PointerEvent) {
    if (!held) return;
    const d = (startX - e.clientX) * dir;
    if (!live) { if (Math.abs(e.clientY - startY) > 10) { held = false; return; } if (Math.abs(d) < 8) return; live = true; panel.style.pointerEvents = 'none'; }
    speed = (last - e.clientX) * dir; last = e.clientX;
    let v = from + d / panel.offsetWidth; if (v > 1) v = 1 + (v - 1) * .16;
    at.set(v, { instant: true });
  }
  function up() {
    if (!held) return; held = false; if (!live) return; live = false; panel.style.pointerEvents = '';
    const stay = at.current + speed / 30 > .5; hub[side] = stay; at.target = stay ? 1 : 0;
  }
</script>
<svelte:window onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onkeydown={e => { if (e.key === 'Escape' && open) { if (nav.page) nav.back(); else hub[side] = false; } }} />
{#if open || at.current > .002}
  <aside class="shell" class:still data-side={side} aria-label={label} inert={!open} bind:this={panel} style:--off={`${(1 - Math.min(1, at.current)) * 104 * dir}%`} style:--over={Math.max(0, at.current - 1)}>
    {#if blur && !(hub.dashed && innerWidth >= 768)}
      <div class="veil"><ProgressiveBlur edge={side} size="100%" radius={16} steps={5} trimBands /><ProgressiveBlur edge={side} size="100%" radius={0} tint="black" tintOpacity={tint} /></div>
    {/if}
    <div class="inside">{#if pages}<Pager {side} {foot}>{@render children()}</Pager>{:else}{@render children()}{/if}</div>
  </aside>
{/if}
<style>
  .shell { position: fixed; z-index: 20; inset-block: 0; width: min(100%, var(--hub-width)); color: #fff; }
  [data-side=right] { right: 0; --to: left; } [data-side=left] { left: 0; --to: right; }
  .veil::before { content: ""; position: absolute; inset: 0; background: linear-gradient(to var(--to), rgb(0 0 0 / .6), rgb(0 0 0 / .52) 40%, transparent 84%); } .veil { position: absolute; inset-block: 0; width: var(--veil, 200%); transform: translateX(var(--off)); pointer-events: none; }
  [data-side=right] .veil { right: 0; } [data-side=left] .veil { left: 0; }
  .inside { position: absolute; inset: 0; transform: translateX(var(--off)) scaleX(calc(1 + var(--over) * .35)); transform-origin: right; } [data-side=left] .inside { transform-origin: left; }
  /* Under the page: it does not travel, it is uncovered. */
  .still { z-index: 0; } .still .inside { transform: none; }
  @media (max-width: 767px) { .shell { --hub-gutter: 16px; } .veil { width: 100%; background: rgb(4 5 9 / .62); backdrop-filter: blur(22px) saturate(1.4); } }
</style>
