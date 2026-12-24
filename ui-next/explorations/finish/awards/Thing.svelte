<!-- One of Coast's awards, in three dimensions. Built while the credits roll, so it's there when it's wanted.
     Drag it round. `act` is the one thing that happens to it. -->
<script lang="ts">
  import { coinView, bakeMaps, strike, type AwardView } from '../../../../renderers/awards/index.js'; import { make, type Made } from './make'; import type { Award } from '../cases'; import { reduced } from '../../../system/feel';
  let { award, art, of, live = false, onready }: { award: Award; art: string; of: string; live?: boolean; onready?: () => void } = $props();
  let host: HTMLDivElement, view: AwardView | undefined, made: Made | undefined, failed = $state(false), pending = false;
  export function act() { if (!made?.after) return; if (!view) { pending = true; return; } view.setStyle(made.form, made.after); if (['weekly', 'passport', 'postcard'].includes(made.form) && !reduced()) host.animate([{ transform: 'scale(1.05)' }, { transform: 'scale(.975)', offset: .35 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,0,.2,1)' }); }
  export function turn() { view?.flip(); }
  $effect(() => {
    let gone = false; const a = award, picture = art, name = of;
    const wait = setTimeout(async () => { try {
      made = await make(a, picture, name); if (gone) return; const coin = made.form === 'coin', dies = coin ? strike(made.inscription) : [], bases = dies.map((_, i) => bakeMaps(null, i, dies)); if (gone) return;
      view = coinView(host, bases); view.setMotion(false); view.illuminate(20); view.setStyle(made.form, made.before);
      if (coin) { view.setWear([.05, .03]); for (const [k, v] of Object.entries({ base: 1, rim: .5, inscription: 1, front: .4, back: .6 })) view.setFinish(k, k === 'rim' ? 'reverse' : 'proof', v, 1); view.showFace(1);
        view.refresh([made.before.front, made.before.scene].map((x, index) => { const m = bakeMaps(x, index, dies); return { index, map: m.normal, height: m.height, mask: m.mask }; })); }
      if (live && !reduced()) view.setMotion(true); if (pending) act(); onready?.();
    } catch (e) { console.error('Award', e); failed = true; } }, 60);
    return () => { gone = true; clearTimeout(wait); view?.destroy(); view = undefined; };
  });
  $effect(() => { const on = live && !reduced(); view?.setMotion(on); });
</script>
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="thing" bind:this={host} role="region" aria-label={`${award.name}. Drag or use the arrow keys to turn it.`} tabindex={live ? 0 : -1} data-own-drag><canvas aria-hidden="true"></canvas>{#if failed}<p>This device can’t draw awards in 3D</p>{/if}</div>
<style>.thing { position: absolute; inset: 0; touch-action: none; cursor: grab; } .thing:active { cursor: grabbing; } .thing:focus-visible { outline-offset: -10px !important; border-radius: 24px; } canvas { display: block; width: 100%; height: 100%; } p { position: absolute; inset: 46% 0 auto; text-align: center; font: var(--detail); }</style>
