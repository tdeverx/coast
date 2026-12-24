<!-- The same dial with the whole screen to itself. -->
<script lang="ts">
  import { feels } from '../../../system/trail.svelte'; import { makeMoves, reduced } from '../../../system/feel'; import Button from '../../../components/Button.svelte'; import Who from '../hub/Who.svelte'; import Scene from '../hub/Scene.svelte'; import { useCoast } from '../coast.svelte';
  const coast = useCoast(), focus = makeMoves(feels.focus); let at = $state(0), size = $state(Math.min(200, innerWidth * .4));
  const refocus = (_n: Element) => ({ duration: reduced() ? 0 : focus.duration, css: (t: number) => { const k = focus.ease(t); return `opacity:${Math.min(1, t * 2.2)};filter:blur(${(1 - k) * 16}px);transform:scale(${1 + (1 - k) * .06})`; } });
  const done = () => coast.picking = false;
</script>
<svelte:window onkeydowncapture={e => { if (e.key === 'Escape') { e.stopPropagation(); done(); } }} />
<div class="picker" role="dialog" aria-modal="true" aria-label="Who’s here" transition:refocus><Scene {at} big /><i class="shade"></i>
  <div class="mid"><Who {size} bind:at ondone={done} /></div>
  <div class="ends"><Button actionSize="regular" contentSpec={{ text: 'Done', icon: 'check' }} onclick={done} /><Button actionSize="regular" contentSpec={{ text: 'Log out', icon: 'logout' }} /></div></div>
<style>.picker { position: fixed; inset: 0; z-index: 40; background: #000; overflow: hidden; color: #fff; } .shade { position: absolute; inset: 0; background: linear-gradient(rgb(0 0 0 / .25), rgb(0 0 0 / .72)); } .mid { position: absolute; inset: 0; display: grid; align-content: center; } .ends { position: absolute; inset: auto 0 calc(48px + env(safe-area-inset-bottom)); display: flex; justify-content: center; gap: 8px; }</style>
