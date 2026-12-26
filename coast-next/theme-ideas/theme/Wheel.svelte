<!-- 4. Wheel. The themes stand round a wheel. Spin it, it runs on and comes to rest with one at the top, and that one is in use. In the middle, on a picture, stand the pieces it is made of. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Icon, Stack, Text, type Slot } from '../../../coastal';
  import { useLink } from '../../../coastal/materials/linked.svelte';
  import type { Themes } from '../../materials/themes.svelte';
  import Chip from '../Chip.svelte';
  import { hand } from '../hand';
  import Knobs from '../Knobs.svelte';
  import { pictureFor, slots } from '../shared';
  import Tiny from '../Tiny.svelte';
  import Tools from '../Tools.svelte';
  let { themes }: { themes: Themes } = $props();
  const link = useLink();
  let slot = $state<Slot>('secondary'), turned = $state(0), held = false, speed = 0, last = 0, stop: (() => void) | undefined;
  const many = $derived(themes.all.length), step = $derived(360 / many);
  const top = $derived((((Math.round(-turned / step) % many) + many) % many)), at = $derived(themes.all.findIndex(({ id }) => id === themes.now?.id));
  // Whatever stands at the top is in use. A theme picked or made elsewhere turns the wheel to it.
  $effect(() => { const one = themes.all[top]; untrack(() => { if (one && one.id !== themes.now?.id && (held || stop)) themes.pick(one); }); });
  $effect(() => { const to = at; untrack(() => { if (to >= 0 && to !== top && !held && !stop) turned = -to * step; }); });
  const angle = (x: number, y: number) => (Math.atan2(x - 0.5, 0.5 - y) * 180) / Math.PI;
  // by hand: it slows to a tenth in a second, and under 30 degrees a second it goes to the nearest one.
  const spin = hand(({ x, y, first, last: let_go }) => {
    const now = angle(x, y);
    if (first) { stop?.(); stop = undefined; held = true; speed = 0; last = now; return; }
    const by = ((now - last + 540) % 360) - 180;
    last = now; turned += by; speed = speed * 0.5 + by * 60 * 0.5;
    if (!let_go) return;
    held = false;
    stop = link.run((dt) => {
      if (Math.abs(speed) > 30) { turned += speed * dt; speed *= Math.pow(0.1, dt); return true; }
      const to = Math.round(turned / step) * step, left = to - turned;
      if (Math.abs(left) < 0.2) { turned = to; stop = undefined; return false; }
      turned += left * Math.min(1, dt * 10);
      return true;
    });
  });
</script>

<Stack>
  <div class="wheel">
    <span class="mark"><Icon name="down" /></span>
    <div class="rim" {@attach spin}>
      {#each themes.all as one, i (one.id)}
        <button type="button" class="one" class:top={i === top} style:--turn="{i * step + turned}deg" aria-label={one.name} aria-pressed={i === top} onclick={() => { if (!stop) { turned = -i * step; themes.pick(one); } }}><Chip theme={one.theme} /></button>
      {/each}
    </div>
    <div class="middle"><img src={pictureFor(Math.max(0, at)).tall} alt="" draggable="false" /><div class="pieces"><Tiny theme={themes.theme} big picked={slot} onpick={(to) => (slot = to)} /></div></div>
  </div>
  <div class="named"><Text role="title">{themes.now?.name ?? 'Your own'}</Text><Text role="small" quiet>{slots.find(({ id }) => id === slot)!.label}</Text></div>
  <Knobs {themes} part={slot} />
  <Tools {themes} />
</Stack>

<style>
  .wheel { position: relative; container-type: inline-size; aspect-ratio: var(--shape-square); display: grid; place-items: center; }
  .mark { position: absolute; inset-block-start: 0; }
  .rim { position: absolute; inset: var(--size-icon); border-radius: var(--radius-round); touch-action: none; cursor: grab; pointer-events: auto; background: radial-gradient(closest-side, transparent 72%, var(--fill-quiet) 72%); }
  .one { --size: var(--size-control); position: absolute; left: 50%; top: 50%; width: var(--size); margin: calc(var(--size) / -2); padding: 0; border: 0; background: none; cursor: pointer; translate: calc(sin(var(--turn)) * 37cqw) calc(cos(var(--turn)) * -37cqw); }
  .one.top { --size: calc(var(--size-control) + var(--space-gap)); }
  .middle { position: relative; width: 58%; aspect-ratio: var(--shape-square); border-radius: var(--radius-round); overflow: hidden; display: grid; place-items: center; }
  .middle img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .pieces { position: relative; width: 70%; }
  .named { display: grid; justify-items: center; gap: var(--space-tight); }
</style>
