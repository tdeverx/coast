<!-- Concept piece, not in the kit: the paper of a `Stub`, as wide as the side, with a stub that is torn off to send it. -->
<script lang="ts">
  import { Blurred, Button, Stack, Text } from '../../../coastal';
  import { taken } from './hand';
  let { art, name, what, left, disabled = false, onsend }: { art: string; name: string; what: string; /** How many more there are. */ left: number; disabled?: boolean; onsend: () => void } = $props();
  let torn = $state(false);
  const tear = () => { if (disabled || torn) return false; torn = true; setTimeout(onsend, 420); return true; };
</script>

<div class="all">
  {#each { length: Math.min(3, Math.max(0, left - 1)) } as _, i (i)}<span class="behind" style:--i={i + 1}></span>{/each}
  <div class="ticket">
    <div class="main"><img src={art} alt="" draggable="false" /></div>
    <div class="stub" class:torn {@attach taken('y', 48, tear)}>
      <span class="paper"><Blurred {art} from="bottom" /><i></i></span>
      <div class="said"><Stack gap="tight"><Text role="title">{name}</Text><Text quiet>{what}</Text></Stack><Button bare icon="down" label="Tear it off" {disabled} onclick={tear} /></div>
    </div>
  </div>
</div>

<style>
  .all { position: relative; padding-top: calc(3 * var(--space-nest)); }
  .behind { position: absolute; inset: calc((3 - var(--i)) * var(--space-nest)) calc(var(--i) * var(--space-gap)) auto; height: 50%; border-radius: var(--radius); background: color-mix(in srgb, var(--ink) calc(26% - var(--i) * 6%), var(--canvas)); z-index: calc(-1 * var(--i)); }
  .all { isolation: isolate; }
  .main, .stub { --hole: var(--space-nest); position: relative; overflow: hidden; }
  .main { border-radius: var(--radius) var(--radius) 0 0; aspect-ratio: 4 / 5; mask-image: radial-gradient(circle at 0 100%, transparent var(--hole), #000 calc(var(--hole) + 0.5px)), radial-gradient(circle at 100% 100%, transparent var(--hole), #000 calc(var(--hole) + 0.5px)); mask-composite: intersect; }
  .main img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .main::after { content: ''; position: absolute; inset: auto var(--space-gap) 0; height: var(--size-line); background: repeating-linear-gradient(to right, var(--canvas) 0 var(--space-tight), transparent 0 var(--space-nest)); }
  .stub { --by: 0; touch-action: none; cursor: grab; border-radius: 0 0 var(--radius) var(--radius); mask-image: radial-gradient(circle at 0 0, transparent var(--hole), #000 calc(var(--hole) + 0.5px)), radial-gradient(circle at 100% 0, transparent var(--hole), #000 calc(var(--hole) + 0.5px)); mask-composite: intersect; transform-origin: top left; transform: translateY(calc(var(--by) * 1px)) rotate(calc(var(--by) * 0.0004turn)); transition: transform var(--motion); }
  .stub:global([data-held]) { transition: none; cursor: grabbing; }
  .stub.torn { transform: translateY(60vh) rotate(0.06turn); opacity: 0; transition: transform 420ms cubic-bezier(0.5, 0, 0.9, 0.6), opacity 420ms ease-in; }
  .paper { position: absolute; inset: 0; }
  i { position: absolute; inset: 0; background: color-mix(in srgb, color-mix(in srgb, var(--ink) 24%, var(--canvas)) 45%, transparent); }
  .said { position: relative; display: flex; align-items: center; justify-content: space-between; gap: var(--space-gap); padding: var(--space-gap); }
  @media (prefers-reduced-motion: reduce) { .stub, .stub.torn { transition: none; } }
</style>
