<!-- Everyone who said something, standing where their stars are, before a hill as high as how many agree. The title shows through the hill. By hand: the hill is worked out from the stars, so no picture from the library can stand in for it. Point at someone to hear them, and the others step back. -->
<script lang="ts">
  import { Avatar, Icon, Look, Swap, Text, pointed, put, useMotion } from './kit';
  import type { Review } from '../rows/said';
  let { all, art }: { all: Review[]; art: string } = $props();
  const id = $props.id(), { share } = useMotion();
  let on = $state<number>(), last = $state<number>();
  const loud = $derived(last ?? all.reduce((best, one, i) => (one.value > all[best]!.value ? i : best), 0)), now = $derived(all[loud]!);
  /** by hand: from half a star to five, clear of both edges by half a face. */
  const at = (value: number) => 0.06 + ((value - 0.5) / 4.5) * 0.88;
  /** by hand: a face of this many stars lifts the ground this far to both sides. */
  const high = (x: number) => all.reduce((sum, { value }) => sum + Math.exp(-(((x - at(value)) / 0.075) ** 2)), 0);
  /** by hand: looked at in this many places. */
  const top = $derived(Math.max(...Array.from({ length: 60 }, (_, i) => high(i / 59))));
  /** by hand: smooth enough, never quite flat, and never up to the top. */
  const hill = $derived(`M0,1 ${Array.from({ length: 81 }, (_, i) => `L${i / 80},${0.94 - (high(i / 80) / top) * 0.9}`).join(' ')} L1,1 Z`);
  /** Those with as many stars stand on each other. */
  const stood = $derived(all.map((one, i) => ({ ...one, i, up: all.slice(0, i).filter(({ value }) => value === one.value).length })));
  /** by hand: whole stars only, or the line gets too full. */
  const marks = [1, 2, 3, 4, 5];
  const point = (i: number) => (node: HTMLElement) => pointed(node, (is) => { if (is) on = last = i; else if (on === i) on = undefined; });
</script>
<div class="spread">
  <div class="said"><Swap id={String(loud)} what={now}>{#snippet children(one)}<div class="one"><Text role="long" lines={2}>{one.best}</Text><Text quiet>{one.name}, {one.value} stars</Text></div>{/snippet}</Swap></div>
  <div class="ground">
    <svg width="0" height="0" aria-hidden="true"><clipPath {id} clipPathUnits="objectBoundingBox"><path d={hill} /></clipPath></svg>
    <span class="hill" {@attach (node) => { node.style.clipPath = `url(#${id})`; }}><img src={art} alt="" draggable="false" /><span class="shade" {@attach share('--aside', () => on !== undefined, 'refocus')}></span></span>
    {#each stood as one (one.i)}<span class="who" {@attach put({ '--at': at(one.value), '--up': one.up })} {@attach point(one.i)}><Look small shape="circle" aside={on !== undefined && on !== one.i}><Avatar name={one.name} art={one.face} label="{one.name}, {one.value} stars" onclick={() => (last = one.i)} /></Look></span>{/each}
  </div>
  <div class="scale">{#each marks as star (star)}<span class="star" {@attach put({ '--at': at(star) })}><Text counts quiet>{star}</Text><Icon name="star" size="small" tone="warning" on /></span>{/each}</div>
</div>
<style>
  .spread { width: calc(100vw - var(--space-edge) - max(var(--space-edge), var(--end, 0px))); display: grid; gap: var(--space-nest); }
  /* Room for the longest, so nothing under it moves. */
  .said { height: var(--width-least); }
  .one { display: grid; gap: var(--space-tight); max-width: var(--width-wide); }
  .ground { position: relative; height: var(--size-card); }
  .ground > svg { position: absolute; }
  .hill, .shade { position: absolute; inset: 0; }
  .shade { --aside: 0; background: color-mix(in srgb, var(--canvas) calc((0.3 + var(--aside) * 0.3) * 100%), transparent); } /* by hand: the shade, half of it at rest, so faces stand out from it */
  img { width: 100%; height: 100%; object-fit: cover; }
  .who { --at: 0; --up: 0; position: absolute; left: calc(var(--at) * 100%); bottom: calc(var(--space-nest) + var(--up) * (var(--size-control) + var(--space-tight))); translate: calc(-100% / 2); }
  .scale { position: relative; height: var(--size-icon); }
  .star { --at: 0; position: absolute; left: calc(var(--at) * 100%); translate: calc(-100% / 2); display: flex; align-items: center; gap: var(--space-tight); }
</style>
