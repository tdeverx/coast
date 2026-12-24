<!-- NEW. The empty space beside a sidebar, put to use. It takes whatever room the open sides leave. -->
<script lang="ts">
  import { untrack } from 'svelte'; import Tiles, { type Tile } from '../../../system/Tiles.svelte'; import Plate from '../../../system/Plate.svelte'; import Button from '../../../components/Button.svelte'; import SegmentedControl from '../../../components/SegmentedControl.svelte'; import Icon from '../../../components/internal/Icon.svelte'; import { useMoves } from '../../../system/feel'; import { useHub, type Page } from '../system/hub.svelte'; import { catalogue, type Size } from './catalogue'; import Widget from './Widget.svelte'; import { wide } from '../../shared/data';
  let { start, about, title = 'Wednesday', line = '23 December', add = true }: { start: Tile[]; about?: Page; title?: string; line?: string; add?: boolean } = $props();
  const hub = useHub(), moves = useMoves(); let items = $state(untrack(() => start)), waiting = $state<Tile[]>([]), tray = $state(false), field = $state<Tiles>(), wide1 = $state(innerWidth);
  $effect(() => { const s = start; untrack(() => { items = s; }); });
  const phone = $derived(wide1 < 768), shown = $derived(phone ? hub.dash && (hub.right || hub.left) : hub.right || hub.left), amount = $derived(Math.max(hub.amount.right, hub.amount.left));
  const l = $derived(!phone && hub.left ? 408 : 24), r = $derived(!phone && hub.right ? 408 : 24);
  $effect(() => { hub.dashed = true; return () => hub.dashed = false; });
  const names = { '1x1': 'Small', '2x1': 'Wide', '1x2': 'Tall', '2x2': 'Large' };
  function put(id: string) { const t = items.find(i => i.id === id)!; items = [{ ...t, off: false }, ...items.filter(i => i.id !== id)]; setTimeout(() => field?.ripple(id, 1.3), moves.duration * .3); }
  function size(id: string, s: string) { const [w, h] = s.split('x').map(Number) as [1 | 2, 1 | 2]; items = items.map(i => i.id === id ? { ...i, w, h } : i); }
  const off = (id: string) => items = [...items.filter(i => i.id !== id), { ...items.find(i => i.id === id)!, off: true }];
  const close = (e: MouseEvent) => { if ((e.target as HTMLElement).closest('.tile, button, .tray')) return; hub.left = hub.right = false; };
</script>
<svelte:window bind:innerWidth={wide1} />
<div class="haze" style:opacity={phone ? (shown ? 1 : 0) : Math.min(1, amount)} class:phone style:--r={hub.amount.right} style:--l={hub.amount.left}></div>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
{#if shown}<div class="dash scroller" class:phone style:left={`${l}px`} style:right={`${r}px`} onclick={close} out:moves.pop={{ from: 1 }}>
  <header in:moves.arrive><span class="two"><h1>{title}</h1></span><span class="when">{line}</span><i></i>{#if add}<Button actionSize="regular" iconShape="circle" active={tray} activeIcon="check" contentSpec={{ icon: 'plus', label: tray ? 'Done' : 'Add widgets' }} onclick={() => tray = !tray} />{/if}</header>
  <div class="room"><Tiles cell={phone ? 170 : Math.max(136, Math.min(196, 130 + (wide1 - l - r - 600) * .06))} bind:this={field} bind:items bind:waiting name={id => catalogue[id].name} sizes={id => catalogue[id].sizes} from={hub.left && hub.right ? 'centre' : hub.left ? 'left' : 'right'}>
    {#snippet front(p)}<Widget tile={p} {about} />{/snippet}
    {#snippet back(p, done)}<Plate tint="rgb(10 12 18 / .6)"><div class="back"><strong>{catalogue[p.id].name}</strong>
      <div class="sizes" role="group" aria-label="Size">{#each catalogue[p.id].sizes as s}<button type="button" aria-pressed={`${p.w}x${p.h}` === s} aria-label={names[s]} title={names[s]} onclick={() => size(p.id, s)}><i data-s={s}></i></button>{/each}</div>
      <div class="ends"><Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'minus', label: 'Remove' }} onclick={() => { done(); setTimeout(() => off(p.id), moves.duration * .4); }} /><Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'check', label: 'Done' }} onclick={done} /></div></div></Plate>{/snippet}
  </Tiles></div>
  {#if tray}<div class="tray scroller" transition:moves.fold={{ gap: 0 }}>{#each waiting as t (t.id)}{@const c = catalogue[t.id]}<div animate:swap in:moves.pop><Plate src={c.art && wide(c.art)} fade="soft" label={`Add ${c.name}`} onclick={() => put(t.id)}><span class="chip"><Icon name={c.icon} />{c.name}</span></Plate></div>{/each}</div>{/if}
</div>{/if}
{#if phone && (hub.right || hub.left)}<div class="flip" in:moves.arrive><SegmentedControl label="Show" value={hub.dash ? 'dash' : 'hub'} onchange={v => hub.dash = v === 'dash'} options={[{ value: 'hub', label: 'You' }, { value: 'dash', label: 'Widgets' }]} /></div>{/if}
<script module lang="ts">import { flip } from 'svelte/animate'; const swap = (n: Element, r: { from: DOMRect; to: DOMRect }) => flip(n, r, { duration: 320 });</script>
<style>
  .haze { position: fixed; inset: 0; z-index: 10; pointer-events: none; background: linear-gradient(90deg, rgb(3 5 10 / .5), rgb(3 5 10 / .66)); backdrop-filter: blur(28px) saturate(1.35); }
  .haze::before, .haze::after { content: ''; position: absolute; inset-block: 0; width: 560px; } .haze::before { left: 0; opacity: var(--l); background: linear-gradient(90deg, rgb(2 3 7 / .8) 40%, transparent); } .haze::after { right: 0; opacity: var(--r); background: linear-gradient(-90deg, rgb(2 3 7 / .8) 40%, transparent); } .haze.phone { z-index: 21; background: rgb(4 5 9 / .8); transition: opacity var(--action-feedback); }
  .dash { position: fixed; inset-block: 0; z-index: 12; display: grid; grid-template-rows: 40px minmax(0, 1fr) auto; gap: 16px; padding: 24px; box-sizing: border-box; transition: left var(--move), right var(--move); overflow: visible; color: #fff; }
  .dash:not(.phone) { padding-inline: 0; } header { display: flex; align-items: center; gap: 10px; } header i { flex: 1; } h1 { font: 850 28px/32px var(--font-sans); letter-spacing: -.03em; } .when { font: 650 16px/20px var(--font-sans); color: var(--quiet-ink); align-self: end; padding-bottom: 7px; }
  .phone.dash { left: 0 !important; right: 0 !important; z-index: 22; padding: 16px 16px 96px; overflow: auto; grid-template-rows: 40px auto auto; } .flip { position: fixed; z-index: 24; bottom: calc(20px + var(--review, 0px)); left: 50%; translate: -50% 0; }
  .room { min-height: 0; }
  .back { height: 100%; box-sizing: border-box; padding: 14px; display: flex; flex-direction: column; justify-content: space-between; } .back strong { font: var(--heading); } .sizes { display: flex; gap: 8px; } .sizes button { width: 32px; height: 32px; padding: 0; border: 0; border-radius: 10px; background: rgb(255 255 255 / .1); display: grid; place-items: center; cursor: pointer; } .sizes [aria-pressed=true] { background: #fff; } .sizes i { width: 9px; height: 9px; border-radius: 3px; background: #fff; } .sizes [aria-pressed=true] i { background: #000; } [data-s='2x1'], [data-s='2x2'] { width: 19px !important; } [data-s='1x2'], [data-s='2x2'] { height: 19px !important; } .ends { display: flex; justify-content: space-between; }
  .tray { display: flex; gap: 8px; } .tray > div { flex: none; height: 56px; min-width: 128px; } .chip { display: flex; align-items: center; gap: 8px; height: 100%; padding-inline: 14px; font: var(--title); text-shadow: 0 1px 6px rgb(0 0 0 / .6); white-space: nowrap; } .chip :global(svg) { width: 16px; height: 16px; }
</style>
