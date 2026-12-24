<!-- In front of Coast when you have been gone about a day. It comes into focus, and Coast does the same behind it when you leave. -->
<script lang="ts">
  import Button from '../../../components/Button.svelte'; import { makeMoves, reduced, setMoves } from '../../../system/feel'; import { feels } from '../../../system/trail.svelte'; import { useStage } from '../stage.svelte'; import Briefing from './Briefing.svelte'; import Stories from './Stories.svelte';
  let { phone }: { phone: boolean } = $props(); const stage = useStage(), focus = makeMoves(feels.focus); setMoves(() => focus);
  const refocus = (_n: Element) => ({ duration: reduced() ? 0 : focus.duration, css: (t: number) => { const k = focus.ease(t); return `opacity:${Math.min(1, t * 2.2)};filter:blur(${(1 - k) * 16}px);transform:scale(${1 + (1 - k) * .06})`; } });
</script>
<svelte:window onkeydown={e => { if (e.key === 'Escape' && !stage.right) stage.skip(); }} />
<section class="welcome" style={focus.css} aria-label="Welcome back" transition:refocus>
  {#key stage.told + stage.away + stage.profile}{#if stage.told === 'briefing'}<Briefing {phone} />{:else}<Stories {phone} covered={stage.told === 'both'} />{/if}{/key}
  <div class="skip"><Button actionSize="regular" contentSpec={{ text: 'Skip' }} onclick={() => stage.skip()} /></div>
</section>
<style>.welcome { position: fixed; inset: 0; z-index: 15; background: #000; color: #fff; overflow: hidden; } .skip { position: absolute; z-index: 4; top: 24px; left: var(--page); } @media (max-width: 767px) { .skip { top: 20px; } }</style>
