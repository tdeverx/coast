<!-- NEW. Being given something. The lights go down, the picture you were just looking at becomes the thing,
     and when you put it away it goes to its place. It never asks what the thing is: that comes in as `object`.
     Keep it mounted while the page is up, so the thing is ready the moment it is needed. -->
<script lang="ts">
  import { tick, type Snippet } from 'svelte'; import { reduced, useMoves } from './feel';
  let { open = false, src, label, box, metal = false, seat, object, words, onheld, onleave, onkept }: {
    open?: boolean; src: string; label: string;
    /** The thing's outline inside its square stage, as parts of that square, with the turn it comes to rest at. */
    box: { w: number; h: number; r: number; turn: number };
    /** Its picture loses its colour on the way, because the thing is struck, not printed. */
    metal?: boolean;
    /** Finds the place it is kept, once that is on screen. */
    seat: () => Element | null; object: Snippet; words: Snippet<[() => void]>; onheld?: () => void; onleave?: () => void; onkept?: () => void;
  } = $props();
  const moves = useMoves();
  let stage = $state<'away' | 'falling' | 'held' | 'leaving'>('away'), plinth: HTMLElement, art = $state<HTMLImageElement>(), whole: HTMLElement;
  $effect(() => { if (open && stage === 'away') fall(); if (!open && stage !== 'away' && stage !== 'leaving') stage = 'away'; });
  const lit = $derived(stage === 'falling' || stage === 'held');
  async function fall() {
    stage = 'falling'; await tick();
    if (!reduced() && art) { const s = plinth.getBoundingClientRect(), w = s.width * box.w, h = s.width * box.h, f = metal ? 'grayscale(1) contrast(1.15) brightness(1.1)' : 'none';
      await art.animate([{ left: '0px', top: '0px', width: `${innerWidth}px`, height: `${innerHeight}px`, borderRadius: '0px', transform: 'perspective(1400px) rotateY(0deg)', filter: 'grayscale(0) contrast(1) brightness(1)' }, { left: `${s.left + (s.width - w) / 2}px`, top: `${s.top + (s.height - h) / 2}px`, width: `${w}px`, height: `${h}px`, borderRadius: `${box.r * w}px`, transform: `perspective(1400px) rotateY(${box.turn}deg) rotate(2.4deg)`, filter: f === 'none' ? 'grayscale(0) contrast(1) brightness(1)' : f }], { duration: moves.duration * 1.5, easing: moves.curve, fill: 'both' }).finished.catch(() => {}); }
    if (stage !== 'falling') return;
    stage = 'held'; await tick(); whole?.focus({ preventScroll: true }); onheld?.();
  }
  async function keep() {
    if (stage !== 'held') return; stage = 'leaving'; onleave?.(); await tick(); await new Promise(r => setTimeout(r, reduced() ? 0 : 90));
    const to = seat()?.getBoundingClientRect(), b = plinth.getBoundingClientRect();
    if (to && to.width && !reduced()) { const x = to.left + to.width / 2 - b.left - b.width / 2, y = to.top + to.height / 2 - b.top - b.height / 2, k = to.width / b.width;
      // Over, not straight there: it lifts a little before it goes, and lands without a bounce.
      await plinth.animate([{ transform: 'none', easing: 'cubic-bezier(.4,0,.7,1)' }, { transform: `translate(${x * .06}px,${y * .04 - 18}px) scale(1.03)`, offset: .18, easing: 'cubic-bezier(.45,0,.1,1)' }, { transform: `translate(${x}px,${y}px) scale(${k})` }], { duration: moves.duration * 1.15, fill: 'both' }).finished.then(run => { onkept?.(); run.cancel(); }).catch(() => {}); } else onkept?.();
    stage = 'away';
  }
</script>
<svelte:window onkeydowncapture={e => { if (stage === 'held' && e.key === 'Escape') { e.stopPropagation(); keep(); } }} />
<!-- svelte-ignore a11y_click_events_have_key_events -->
<div class="moment" class:lit class:held={stage === 'held'} class:leaving={stage === 'leaving'} class:away={stage === 'away'} inert={stage !== 'held'} role="dialog" aria-modal="true" aria-label={label} tabindex="-1" bind:this={whole} onclick={e => { if (e.target === e.currentTarget) keep(); }}>
  <i class="dark"></i><i class="beam"></i>
  <div class="plinth" bind:this={plinth}>{@render object()}</div>
  {#if stage === 'held'}<div class="words">{@render words(keep)}</div>{/if}
  {#if stage === 'falling' || stage === 'held'}<img class="art" class:gone={stage === 'held'} bind:this={art} {src} alt="" />{/if}
</div>
<style>
  .moment { position: fixed; inset: 0; z-index: 60; outline: none; color: #fff; overflow: hidden; } .away { opacity: 0; pointer-events: none; } .leaving { pointer-events: none; }
  .dark, .beam { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity calc(var(--move-time) * 1.2) ease; } .dark { background: #04050a; } .lit .dark { opacity: 1; }
  .beam { background: radial-gradient(46vmin 7vmin at 50% 59vh, rgb(255 214 190 / .26), transparent), conic-gradient(from 160deg at 50% -14vmin, transparent, rgb(255 224 206 / .18) 20deg, transparent 40deg); mask-image: linear-gradient(#000, rgb(0 0 0 / .9) 50%, transparent 78%); } .held .beam { opacity: 1; }
  .plinth { position: absolute; left: 50%; top: 5vh; width: min(100vw, 56vh); aspect-ratio: 1; margin-left: calc(min(100vw, 56vh) / -2); opacity: 0; } .held .plinth, .leaving .plinth { opacity: 1; } .held .plinth { transition: opacity .22s; }
  .art { position: absolute; object-fit: cover; max-width: none; pointer-events: none; } .gone { opacity: 0; transition: opacity .3s .08s; }
  .words { position: absolute; inset: 63vh 16px auto; display: grid; justify-items: center; text-align: center; pointer-events: none; } .words :global(:is(button, a)) { pointer-events: auto; }
  @media (max-width: 767px) { .plinth { top: calc((58vh - min(100vw, 56vh)) / 2 + 3vh); } }
  @media (prefers-reduced-motion: reduce) { .dark, .beam, .gone, .held .plinth { transition: none; } .gone { opacity: 0; } }
</style>
