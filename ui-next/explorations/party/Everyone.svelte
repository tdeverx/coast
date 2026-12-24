<!-- Everyone here, on the film. The ring is a window onto it; the rest of the room is the light it throws. -->
<script lang="ts">
  import Button from '../../components/Button.svelte'; import Reactions from '../sidebar/parts/Reactions.svelte'; import { useMoves } from '../../system/feel'; import { party as film, titles } from '../shared/data'; import { large } from '../demo/heroes'; import Circles from './Circles.svelte'; import { time, useParty } from './party.svelte';
  let { phone, whole = false }: { phone: boolean; whole?: boolean } = $props(); const party = useParty(), moves = useMoves(), t = titles[film.title]; let field = $state<HTMLElement>(), glass = $state<HTMLElement>(), ring = $state<HTMLElement>(), last: [{ x: number; y: number; r: number }, boolean] | undefined;
  $effect(() => party.react(party.reacted.ferry ?? ''));
  function place(r: { x: number; y: number; r: number }, over: boolean) { last = [r, over]; if (!field || !glass || !ring) return; const x = field.offsetLeft + r.x, y = field.offsetTop + r.y; glass.style.clipPath = `circle(${r.r.toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`; ring.style.cssText = `width:${2 * r.r}px;height:${2 * r.r}px;transform:translate3d(${x - r.r}px,${y - r.r}px,0)`; ring.classList.toggle('over', over); }
  $effect(() => { if (ring && last) place(...last); });
</script>
<div class="everyone" class:whole class:phone><img class="dim" src={large(film.title)} alt="" /><i class="night"></i><img class="clear" bind:this={glass} src={large(film.title)} alt="" /><i class="ring" bind:this={ring}></i>
  <div class="field" bind:this={field}><Circles room small={phone} onring={place} /></div>
  {#if whole}<div class="back" in:moves.pop><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'arrowLeft', label: 'Back to the sidebar' }} onclick={() => party.whole = false} /></div>{/if}
  <footer in:moves.arrive|global={{ i: 2 }}><div><h1>{t.name}</h1><p class="nums">{party.everyone.length} watching, {time(party.at)} in</p></div>{#if phone || !party.right}<div class="acts" in:moves.pop out:moves.pop><div class="react"><Reactions id="ferry" /></div><Button actionSize="regular" contentSpec={{ text: 'Leave', icon: 'logout' }} onclick={() => party.leave()} /></div>{/if}</footer>
</div>
<style>
  .everyone { position: relative; height: 100dvh; min-height: 560px; overflow: hidden; background: #000; } .dim, .clear, .night { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; } .dim { filter: blur(28px) saturate(1.2); scale: 1.12; } .night { background: rgb(2 4 9 / .58); } .clear { clip-path: circle(0); } .whole { position: absolute; inset: 0; background: none; }
  .ring { position: absolute; left: 0; top: 0; border-radius: 50%; pointer-events: none; box-shadow: inset 0 0 0 1px rgb(255 255 255 / .28), inset 0 1.5px 1px rgb(255 255 255 / .45), inset 0 0 60px rgb(0 0 0 / .45), 0 24px 80px rgb(0 0 0 / .4); transition: box-shadow var(--action-feedback); } .ring:global(.over) { box-shadow: inset 0 0 0 3px #fff, inset 0 0 60px rgb(0 0 0 / .2), 0 24px 80px rgb(0 0 0 / .4); }
  .field { position: absolute; inset: 84px calc(var(--right) + 8px) 132px calc(var(--slide) + 8px); } .whole .field { inset: 84px 440px 132px 8px; }
  footer { position: absolute; left: calc(var(--page) + var(--slide)); bottom: 88px; display: flex; flex-direction: column; gap: 16px; align-items: flex-start; pointer-events: none; } footer :global(button) { pointer-events: auto; } .whole footer { left: var(--page); } h1 { font: 850 44px/48px var(--font-sans); letter-spacing: -.035em; text-shadow: 0 2px 20px rgb(0 0 0 / .5); } p { font: var(--title); color: rgb(255 255 255 / .82); } .acts { display: flex; align-items: center; gap: 8px; } .react { width: 312px; height: 56px; }
  .back { position: absolute; top: 24px; left: var(--page); }
  .phone .field, .phone.whole .field { inset: 76px 0 232px; } .phone footer { left: 16px; right: 16px; bottom: 84px; align-items: stretch; gap: 12px; } .phone h1 { font-size: 34px; line-height: 40px; } .phone .react { width: auto; flex: 1; min-width: 0; } .phone .react :global(.set button) { width: 40px; } .phone .back { top: 20px; left: 16px; }
</style>
