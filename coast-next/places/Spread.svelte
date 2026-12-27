<!-- Everyone who said something, standing where their stars are, on a hill as high as how many agree. The title shows through the hill. Point at someone to hear them. -->
<script lang="ts">
  import { Avatar, Icon, Swap, Text } from './kit';
  import type { Review } from '../rows/said';
  let { all, art }: { all: Review[]; art: string } = $props();
  const id = $props.id();
  let on = $state<number>();
  const loud = $derived(on ?? all.reduce((best, one, i) => (one.value > all[best]!.value ? i : best), 0)), now = $derived(all[loud]!);
  /** From half a star to five, as a share of the width. */
  const at = (value: number) => 0.06 + ((value - 0.5) / 4.5) * 0.88;
  const high = (x: number) => all.reduce((sum, { value }) => sum + Math.exp(-(((x - at(value)) / 0.075) ** 2)), 0);
  const top = $derived(Math.max(...Array.from({ length: 60 }, (_, i) => high(i / 59))));
  const hill = $derived(`M0,1 ${Array.from({ length: 81 }, (_, i) => `L${i / 80},${1 - 0.06 - (high(i / 80) / top) * 0.9}`).join(' ')} L1,1 Z`);
  /** Those with as many stars stand on each other. */
  const stood = $derived(all.map((one, i) => ({ ...one, i, up: all.slice(0, i).filter(({ value }) => value === one.value).length })));
</script>
<div class="spread" role="presentation" onpointerleave={() => (on = undefined)}>
  <div class="said"><Swap id={String(loud)} what={now}>{#snippet children(one)}<div class="one"><Text role="long">“{one.best}”</Text><Text quiet>{one.name}, {one.value} stars</Text></div>{/snippet}</Swap></div>
  <div class="ground">
    <svg viewBox="0 0 1 1" preserveAspectRatio="none" width="0" height="0" aria-hidden="true"><clipPath {id} clipPathUnits="objectBoundingBox"><path d={hill} /></clipPath></svg>
    <img src={art} alt="" draggable="false" style:clip-path="url(#{id})" />
    {#each stood as one (one.i)}<button class="who" class:on={loud === one.i} style:left="{at(one.value) * 100}%" style:--up={one.up} aria-label="{one.name}, {one.value} stars" onpointerenter={() => (on = one.i)} onfocus={() => (on = one.i)} onclick={() => (on = one.i)}><Avatar name={one.name} art={one.face} /></button>{/each}
  </div>
  <div class="scale">{#each [1, 2, 3, 4, 5] as star (star)}<span style:left="{at(star) * 100}%"><Text counts quiet>{star}</Text><Icon name="star" size="small" on /></span>{/each}</div>
</div>
<style>
  .spread { width: calc(100vw - var(--space-edge) - max(var(--space-edge), var(--end, 0px))); }
  .said { height: calc(2 * var(--size-control) + var(--space-gap)); display: grid; align-items: start; } .one { display: grid; gap: var(--space-tight); max-width: var(--width-wide); }
  .ground { position: relative; height: var(--size-card); }
  .ground svg { position: absolute; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: var(--opacity-rest); }
  .who { position: absolute; bottom: calc(var(--space-nest) + var(--up) * (var(--size-control) + var(--space-tight))); translate: -50% 0; padding: 0; border: 0; background: none; border-radius: var(--radius-round); cursor: pointer; transition: scale var(--motion), box-shadow var(--motion); box-shadow: 0 0 0 0 var(--ink); }
  .who.on { scale: 1.18; box-shadow: 0 0 0 var(--size-line) var(--ink); z-index: 1; }
  .scale { position: relative; height: var(--space-edge); margin-top: var(--space-nest); }
  .scale span { position: absolute; translate: -50% 0; display: flex; align-items: center; gap: var(--space-tight); }
</style>
