<!-- NEW. One amount shared out between pictures: each takes the room it uses, and what is left stays empty.
     Give it a most and it is a meter. Without one the pictures fill it, and the chosen one makes room for its words. -->
<script lang="ts">
  import type { Snippet } from 'svelte'; import type { TransitionConfig } from 'svelte/transition'; import { reduced, useMoves } from './feel';
  type Part = { id: string; src: string; value: number; label: string; warn?: boolean };
  let { parts, most, height = 44, chosen, onpick, children, least = 6, grow = 0, label }: { parts: Part[]; most?: number; height?: number | string; chosen?: string; onpick?: (id: string) => void; children?: Snippet<[Part, boolean]>; least?: number; grow?: number; label: string } = $props();
  const moves = useMoves(), sum = $derived(parts.reduce((a, p) => a + p.value, 0)), left = $derived(most ? Math.max(0, most - sum) : 0);
  const share = (p: Part) => chosen === p.id && grow ? Math.max(p.value, sum * grow) : p.value;
  function slip(_n: Element): TransitionConfig { const g = parseFloat(getComputedStyle(_n).flexGrow); return { duration: reduced() ? 0 : moves.duration, css: t => { const k = Math.max(0, moves.ease(t)); return `flex-grow:${g * k};min-width:${least * k}px;opacity:${Math.min(1, t * 2)};margin-right:${(k - 1) * 4}px`; } }; }
</script>
<div class="pipe" class:meter={!!most} role="group" aria-label={label} style:height={typeof height === 'number' ? `${height}px` : height}>
  {#each parts as p (p.id)}<div class="part" class:chosen={chosen === p.id} class:warn={p.warn} style:flex-grow={share(p)} style:min-width={`${least}px`} transition:slip>
    <img src={p.src} alt="" draggable="false" />{#if children}<div class="on">{@render children(p, chosen === p.id)}</div>{/if}
    {#if onpick}<button type="button" aria-label={p.label} aria-pressed={chosen === p.id} onclick={() => onpick(p.id)}></button>{/if}</div>{/each}
  {#if most}<i style:flex-grow={left}></i>{/if}
</div>
<style>
  .pipe { position: relative; display: flex; gap: 4px; min-width: 0; } .meter { gap: 3px; border-radius: 14px; background: rgb(255 255 255 / .07); box-shadow: inset 0 0 0 1px rgb(255 255 255 / .08); overflow: hidden; }
  .part { position: relative; flex: 1 1 0; border-radius: 28px; overflow: hidden; transition: flex-grow var(--move); container-type: size; isolation: isolate; } .meter .part { border-radius: 10px; } i { flex: 0 1 0; transition: flex-grow var(--move); }
  .part::after { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; box-shadow: inset 0 0 0 1px rgb(255 255 255 / .16), inset 0 1.5px 1px -.5px rgb(255 255 255 / .45); } .warn::after { box-shadow: inset 0 0 0 2px var(--rating); }
  /* The picture keeps the size of the whole strip, so a part is a window onto it and never squeezes it. */
  img { position: absolute; left: 50%; top: 50%; translate: -50% -50%; width: max(100%, 178cqh); height: 100%; max-width: none; object-fit: cover; transition: scale var(--move), filter var(--action-feedback); } .part:not(.chosen):has(button) img { filter: brightness(.62); } .part:has(button:hover) img { filter: brightness(1); scale: 1.03; }
  button { position: absolute; inset: 0; border: 0; padding: 0; background: none; cursor: pointer; border-radius: inherit; } button:focus-visible { outline-offset: -4px; } .on { position: absolute; inset: 0; z-index: 1; pointer-events: none; } .on :global(button) { pointer-events: auto; }
</style>
