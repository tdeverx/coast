<!-- The album as a record. Small, it is the cover, cut round. As it grows the cover becomes the label and the grooves
     come out, one band for each track. Turn it by hand to move through the song. -->
<script lang="ts">
  import { titles } from '../shared/data'; import { cover } from '../demo/heroes'; import { shelf } from './library';
  let { id, size, label = 0, spin = 0, i = 0, done = 0 }: { id: string; size: number; /** 0 is all cover, 1 is a record. */ label?: number; spin?: number; i?: number; done?: number } = $props();
  let canvas = $state<HTMLCanvasElement>(); const R = 300, tint = $derived(titles[id].glow), list = $derived(shelf(id).list), inset = $derived(label * 31);
  const bands = $derived.by(() => { const all = list.reduce((a, t) => a + t.length, 0), room = R * .55 - 5 * (list.length - 1); let r = R * .965; return list.map(t => { const w = t.length / all * room, b = { out: r, in: r - w }; r -= w + 5; return b; }); });
  export const reach = (k: number, f: number) => (bands[k].out - (bands[k].out - bands[k].in) * f) / R;
  $effect(() => { if (!canvas || label < .02) return; const g = canvas.getContext('2d')!; g.clearRect(0, 0, 600, 600); g.strokeStyle = tint; bands.forEach((b, k) => { const loud = .22 + .5 * Math.abs(Math.sin(k * 2.1 + 1)); for (let r = b.in; r <= b.out; r += 2) { g.globalAlpha = (k === i ? .85 : loud) * (.62 + .38 * Math.sin(r * 1.7 + k)); g.lineWidth = .9; g.beginPath(); g.arc(R, R, r, 0, 7); g.stroke(); } }); });
</script>
<span class="disc" style:width={`${size}px`} style:height={`${size}px`} style:--l={label}><span class="turn" style:rotate={`${spin}deg`}>{#if label > .02}<canvas width="600" height="600" bind:this={canvas}></canvas>{/if}<img src={cover(id)} alt="" draggable="false" style:inset={`${inset}%`} style:width={`${100 - inset * 2}%`} style:height={`${100 - inset * 2}%`} /></span>{#if label > .02}<i class="sheen"></i>{/if}<i class="hole"></i></span>
<style>
  .disc { position: relative; display: block; flex: none; border-radius: 50%; background: radial-gradient(circle, #14161c 38%, #0a0b0f 60%, #0e1015); box-shadow: 0 0 0 .5px rgb(255 255 255 / .3), 0 calc(var(--l) * 30px) calc(var(--l) * 70px) rgb(0 0 0 / .6); } .turn { position: absolute; inset: 0; } canvas { position: absolute; inset: 0; width: 100%; height: 100%; opacity: var(--l); } img { position: absolute; border-radius: 50%; object-fit: cover; max-width: none; }
  .sheen { position: absolute; inset: 1%; border-radius: 50%; opacity: var(--l); background: conic-gradient(from 28deg, transparent 0 4%, rgb(255 255 255 / .16) 9%, transparent 15% 50%, transparent 54%, rgb(255 255 255 / .16) 59%, transparent 65%); mask: radial-gradient(closest-side, transparent 39%, #000 40%); pointer-events: none; } .hole { position: absolute; inset: 0; margin: auto; width: max(4px, 2.4%); height: max(4px, 2.4%); border-radius: 50%; background: #05060a; box-shadow: 0 0 0 1px rgb(255 255 255 / .4); }
</style>
