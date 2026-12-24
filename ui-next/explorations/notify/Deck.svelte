<!-- Notes drop in under the pill and lie on top of each other. Point at them and they spread out; left alone, each one tucks into the pill. -->
<script lang="ts">
  import { flip } from 'svelte/animate'; import { reduced, useMoves } from '../../system/feel'; import NoteCell from './NoteCell.svelte'; import { useTalk } from './talk.svelte';
  let { phone }: { phone: boolean } = $props(); const talk = useTalk(), moves = useMoves(); // Keyboard focus spreads them too, so a newer one never lands on the one you are on.
  let fan = $state(false), keys = $state(false); const open = $derived(fan || keys); let hs = $state<Record<string, number>>({});
  const list = $derived(talk.up.slice(0, 6)), high = (i: number) => hs[list[i]?.id] ?? 56, at = (i: number) => open ? list.slice(0, i).reduce((a, n) => a + (hs[n.id] ?? 56) + 8, 0) : i ? high(0) + i * 8 - high(i) * (1 - i * .05) : 0, tall = $derived(list.length ? open ? at(list.length) : high(0) + (Math.min(3, list.length) - 1) * 8 : 0);
  $effect(() => { if (talk.up.length < 2) fan = false; if (!talk.up.length) keys = false; });
  const drop = (_: Element) => ({ duration: reduced() ? 0 : moves.duration, css: (t: number) => { const k = 1 - moves.ease(t); return `opacity:${Math.min(1, t * 3)};transform:translateY(${-56 * k}px) scale(${1 - .1 * k})`; } });
  const tuck = (_: Element) => ({ duration: reduced() ? 0 : moves.duration * .7, css: (t: number) => { const k = 1 - t * t * (3 - 2 * t); return `opacity:${Math.min(1, t * 1.6)};transform:translate(${k * 12}px,${-64 * k}px) scale(${1 - .82 * k});transform-origin:100% 0`; } });
</script>
<!-- svelte-ignore a11y_no_static_element_interactions -->
{#if talk.up.length || open}<div class="deck" class:open class:phone style:height={`${tall}px`} style:right={talk.right && !phone ? '424px' : undefined}
  onpointerenter={e => { if (e.pointerType === 'mouse') { talk.paused = true; fan = talk.up.length > 1; } }} onpointerleave={() => { talk.paused = false; fan = false; }} onfocusin={e => { if ((e.target as HTMLElement).matches(':focus-visible')) keys = true; }} onfocusout={() => keys = false}>
  {#each list as n, i (n.id)}<div class="spot" style:transform={`translateY(${at(i)}px) scale(${open ? 1 : 1 - i * .05})`} style:z-index={9 - i} class:under={i > 0 && !open} class:out={i > 2 && !open} bind:offsetHeight={hs[n.id]} inert={i > 0 && !open}><div in:drop out:tuck><NoteCell note={n} live /></div></div>{/each}
  {#if talk.up.length > 1 && !open}<button class="fan" type="button" aria-label={`Show all ${talk.up.length}`} onclick={() => { fan = true; talk.linger(); }}></button>{/if}
</div>{/if}
<style>
  .deck { position: fixed; z-index: 23; top: 80px; right: 20px; width: 392px; transition: right var(--move), height var(--move); } .phone { top: 76px; right: 16px; width: calc(100vw - 32px); } .spot { position: absolute; inset: 0 0 auto; transform-origin: 50% 0; transition: transform var(--move), opacity var(--action-feedback); } .out { opacity: 0; }
  .spot :global(.on) { transition: opacity var(--action-feedback); } .under :global(:is(.on, .under)) { opacity: 0; } .fan { position: absolute; inset: auto 0 -10px; height: 28px; border: 0; background: none; cursor: pointer; }
</style>
