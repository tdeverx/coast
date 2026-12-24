<!-- The way in, laid over home. Coming in is the picture settling into home's own place, your face going to the pill, and
     everything else turning up around them. -->
<script lang="ts">
  import { tick } from 'svelte'; import { makeMoves, reduced, setMoves } from '../../system/feel'; import { feels } from '../../system/trail.svelte'; import { Arrival, setArrival, takes, ways, type TakeId, type Way } from './arrival.svelte'; import { household } from '../shared/data';
  import Focus from './takes/Focus.svelte'; import Hub from './takes/Hub.svelte'; import Face from './takes/Face.svelte'; import Corners from './parts/Corners.svelte'; import Manage from './parts/Manage.svelte'; import Shell from './Shell.svelte'; import Controls from './Controls.svelte';
  const a = new Arrival(), moves = makeMoves(feels.push), carry = makeMoves(feels.carry), query = new URLSearchParams(location.search); setArrival(a); setMoves(() => moves);
  const [take, way] = location.hash.slice(1).split('-'); if (takes.some(t => t.id === take)) a.take = take as TakeId; a.start(ways.some(w => w.id === way) ? way as Way : 'new');
  let width = $state(innerWidth), home = $state(false), over = $state(true), root: HTMLElement; const phone = $derived(width < 768), Take = $derived({ focus: Focus, hub: Hub, face: Face }[a.take]);
  $effect.pre(() => { if (!a.landing) { home = false; over = true; return; } void arrive(); });
  async function arrive() {
    const from = (root.querySelector('[data-you]') ?? root.querySelector('[data-front]'))?.getBoundingClientRect(), slow = !reduced(), live = () => a.landing; let face: HTMLImageElement | undefined; const drop = () => { face?.remove(); delete root.dataset.flying; };
    if (from?.width && slow) {
      const inset = phone ? 22 : 26; face = Object.assign(new Image(), { src: household.find(p => p.id === a.who)!.face, alt: '' }); face.style.cssText = `position:fixed;z-index:60;left:0;top:0;width:${from.width}px;height:${from.width}px;border-radius:50%;object-fit:cover;transform-origin:0 0;pointer-events:none`; root.append(face); root.dataset.flying = '';
      const at = (x: number, y: number, k: number) => `translate(${x}px,${y}px) scale(${k})`; face.animate([{ transform: at(from.left, from.top, 1) }, { transform: at(innerWidth - inset - 36, inset, 36 / from.width) }], { duration: carry.duration * 1.25, delay: 120, easing: carry.curve, fill: 'both' });
    }
    await new Promise(r => setTimeout(r, slow ? 720 : 0)); if (!live()) return drop(); home = true; await tick(); await new Promise(r => setTimeout(r, slow ? 180 : 0)); over = false;
    await new Promise(r => setTimeout(r, slow ? 520 : 0)); drop();
  }
</script>
<svelte:window bind:innerWidth={width} onhashchange={() => { const [t, w] = location.hash.slice(1).split('-'); if (takes.some(x => x.id === t)) a.take = t as TakeId; if (ways.some(x => x.id === w)) a.start(w as Way); }} />
<div class="app" style={moves.css} bind:this={root}>
  {#if home}<Shell />{/if}
  <div class="over" class:managing={a.managing} class:through={a.landing} inert={a.landing}>{#key a.take + a.way}<div class="take" inert={a.managing}><Take {phone} gone={!over} /></div>{/key}<Corners />{#if a.managing}<Manage />{/if}</div>
  {#if !query.has('bare')}<Controls {phone} />{/if}
</div>
<style>.app { position: fixed; inset: 0; background: #000; } .over, .take { position: absolute; inset: 0; } .take { transition: opacity var(--move), filter var(--move); } .managing .take { opacity: .5; filter: blur(12px); } .over { z-index: 50; overflow: hidden; } .through { pointer-events: none; } .app:global([data-flying]) :global(:is([data-you], [data-front])) { visibility: hidden; }</style>
