<!-- A theme's little elements, real ones: a round button on a picture is its primary material, the bar under it its secondary, the knob on the bar its controls. With `onpick` each can be pressed. -->
<script lang="ts">
  import { Icon, type Slot, type Theme } from '../../coastal';
  import Made from './Made.svelte';
  let { theme, art, picked, onpick, shape = 'wide', big = false }: { theme: Theme; art?: string; picked?: Slot; onpick?: (slot: Slot) => void; shape?: 'wide' | 'square' | 'tall'; big?: boolean } = $props();
  const press = (slot: Slot) => onpick && ((event: MouseEvent) => { event.stopPropagation(); onpick(slot); });
</script>

<div class="tiny" data-shape={shape} data-corner class:bare={!art}>
  {#if art}<img src={art} alt="" draggable="false" />{/if}
  <div class="play"><Made {theme} part="primary" shape="circle" size={big ? 'control' : 'small'} label="Primary" pressed={onpick && picked === 'primary'} onclick={press('primary')}><Icon name="play" size={big ? 'normal' : 'small'} /></Made></div>
  <div class="bar"><Made {theme} part="secondary" fit={false} size={big ? 'control' : 'small'} nest label="Secondary" pressed={onpick && picked === 'secondary'} onclick={press('secondary')}><span class="track"><span class="knob"><Made {theme} part="controls" shape="circle" size="small" label="Controls" pressed={onpick && picked === 'controls'} onclick={press('controls')} /></span></span></Made></div>
</div>

<style>
  .tiny { position: relative; width: 100%; aspect-ratio: var(--shape-wide); --corner: var(--radius); --side: var(--size-control); overflow: hidden; display: grid; align-content: space-between; padding: var(--space-nest); box-sizing: border-box; background: var(--fill-quiet); }
  .bare { background: none; padding: 0; aspect-ratio: auto; gap: var(--space-gap); overflow: visible; }
  [data-shape='square'] { aspect-ratio: var(--shape-square); }
  [data-shape='tall'] { aspect-ratio: var(--shape-poster); }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .play, .bar { position: relative; display: flex; }
  .track { display: flex; flex: 1; justify-content: center; align-items: center; background: linear-gradient(var(--fill-quiet), var(--fill-quiet)) center / 100% var(--size-line) no-repeat; }
  .knob { display: flex; }
</style>
