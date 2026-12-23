<script lang="ts">
  import Plate from '../../shared/Plate.svelte'; import { useHub } from '../system/hub.svelte'; import { useMoves } from '../../../system/feel';
  let { id }: { id: string } = $props(); const hub = useHub(), moves = useMoves();
  const all = ['❤️', '😂', '😮', '😢', '🔥', '👏'];
  let burst = $state<{ n: number; e: string; x: number }[]>([]), n = 0;
  function send(e: string, x: number) { hub.reacted[id] = hub.reacted[id] === e ? '' : e; if (hub.reacted[id] && !matchMedia('(prefers-reduced-motion: reduce)').matches) for (let i = 0; i < 7; i++) burst.push({ n: n++, e, x: x + (Math.random() - .5) * 30 }); setTimeout(() => burst = [], 1100); }
</script>
<Plate><div class="set">{#each all as e, i}<button type="button" aria-pressed={hub.reacted[id] === e} aria-label={`React ${e}`} onclick={ev => send(e, ev.currentTarget.offsetLeft + 24)}>{e}</button>{/each}
  {#each burst as b, i (b.n)}<span aria-hidden="true" style:left={`${b.x}px`} style:--r={`${(i - 3) * 14}px`} style:animation-delay={`${i * 26}ms`}>{b.e}</span>{/each}</div></Plate>
<style>.set { position: relative; display: flex; justify-content: space-between; padding: 6px; } button { width: 48px; height: 44px; border: 0; border-radius: 13px; background: none; font-size: 22px; line-height: 1; cursor: pointer; transition: scale var(--move), background var(--action-feedback); } button:hover { scale: 1.16; } button[aria-pressed=true] { background: rgb(255 255 255 / .16); }
  span { position: absolute; bottom: 14px; font-size: 20px; pointer-events: none; animation: up .9s cubic-bezier(.2,.7,.3,1) both; } @keyframes up { from { opacity: 1; transform: translate(-50%, 0) scale(.6); } to { opacity: 0; transform: translate(calc(-50% + var(--r)), -120px) scale(1.2); } }</style>
