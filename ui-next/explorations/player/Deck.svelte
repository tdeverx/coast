<!-- The controls. One bar, in one place, small or full: what is in it changes, where it is does not.
     Order and sizes are the live player's. Drag it up to open. -->
<script lang="ts">
  import Button from '../../components/Button.svelte'; import Copy from './Copy.svelte'; import Disc from './Disc.svelte'; import Time from './Time.svelte'; import Tray from './Tray.svelte'; import { slot } from './slots'; import { pull } from './pull'; import { chapters } from './library'; import { useMoves } from '../../system/feel'; import { queue, usePlayer, type Tray as Kind } from './player.svelte'; import type { IconName } from '../../components/internal/Icon.svelte';
  let { phone }: { phone: boolean } = $props(); const p = usePlayer(), moves = useMoves(), n = $derived(p.now!), film = $derived(p.film), full = $derived(p.big), window_ = $derived(p.way === 'bar' && !full);
  const out = $derived(Math.max(0, Math.min(1, p.wide.current))), gone = $derived(p.way === 'pill' && !full); let deck = $state<HTMLElement>(), shut: ReturnType<typeof setTimeout>;
  const show = (k: Kind) => p.tray = p.tray === k ? null : k;
  const near = (k: Kind, e: PointerEvent) => { if (e.pointerType === 'mouse') { clearTimeout(shut); p.tray = k; } }, far = (e: PointerEvent) => { if (e.pointerType === 'mouse' && p.tray === 'sound') { clearTimeout(shut); shut = setTimeout(() => { if (p.tray === 'sound') p.tray = null; }, 320); } };
  function wider() { if (!full) p.full_(); else if (document.fullscreenElement) void document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
</script>
<svelte:window onpointerdown={e => { if (p.tray && !deck?.contains(e.target as Node) && !(e.target as HTMLElement).closest('.stage')) p.tray = null; }} />
{#snippet tool(icon: IconName, label: string, onclick: () => void)}<Button actionSize="regular" finish="clear" iconShape="circle" contentSpec={{ icon, label }} {onclick} />{/snippet}
{#snippet play()}<Button actionSize="large" finish="clear" iconShape="circle" disabled={p.led} title={p.led ? 'Joss has the remote' : undefined} contentSpec={{ icon: n.playing ? 'pause' : 'play', label: n.playing ? 'Pause' : 'Play' }} onclick={() => p.toggle()} />{/snippet}
{#snippet picture()}{#if window_ || !film && !full && p.way !== 'pill'}<span class="slot" class:round={!film} class:away={p.flying || full} {@attach slot('home')}>{#if film}<Copy />{:else}<Disc id={n.id} size={40} spin={p.spin} />{/if}<button type="button" aria-label="Open the player" onclick={() => p.full_()}></button></span>{/if}{/snippet}
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="deck" class:full class:phone class:gone class:asleep={p.asleep} inert={gone || p.asleep} bind:this={deck} style:opacity={p.way === 'pill' ? Math.max(0, out * 2 - 1) : undefined} style:pointer-events={gone ? 'none' : undefined}
  onpointerdown={e => { if (!(e.target as HTMLElement).closest('input, .tray, .cue')) pull(e, p); }} onpointerleave={far} onpointerenter={() => clearTimeout(shut)} role="group" aria-label={`Player, ${n.track}`}>
  {#if p.cue && full}{#key p.cue}<div class="cue" in:moves.pop out:moves.pop>{#if p.cue === 'intro'}<Button actionSize="regular" contentSpec={{ text: 'Skip intro', icon: 'forward' }} onclick={() => p.seek(chapters(n.length)[2])} />{:else}<Button actionSize="regular" contentSpec={{ text: p.next!.name, icon: 'play' }} onclick={() => p.pick(n.i + 1)} />{/if}</div>{/key}{/if}
  {#if p.tray}<Tray kind={p.tray} {deck} />{/if}
  <i class="skin"></i>
  {#if phone && !full}{@render picture()}<Time look={false} onname={() => p.full_()} /><span class="tools">{@render play()}{@render tool('close', 'Stop', () => p.end())}</span>
  {:else}
    <span class="go">{@render tool(film ? 'rewind' : 'left', film ? 'Back 10 seconds' : 'Previous song', () => p.back())}{@render play()}<Button actionSize="large" finish="clear" iconShape="circle" contentSpec={{ icon: 'stop', label: 'Stop' }} onclick={() => p.end()} />{@render tool(film ? 'forward' : 'right', film ? 'Forward 30 seconds' : 'Next song', () => p.forward())}</span>
    {@render picture()}<span class="when"><Time big={phone} /></span>
    <span class="tools">{#if !(phone && full)}<span data-tray="sound" onpointerenter={e => near('sound', e)}>{@render tool(p.muted || !p.volume ? 'muted' : 'volume', p.muted ? 'Unmute' : 'Mute', () => { if (matchMedia('(hover: hover)').matches) p.muted = !p.muted; else show('sound'); })}</span>{/if}
      {#if film && full}<span data-tray="picture">{@render tool('settings05', 'Picture and sound', () => show('picture'))}</span><span data-tray="words">{@render tool('subtitles', 'Subtitles', () => show('words'))}</span>{/if}
      {#if p.shelf!.list.length > 1}{@render tool('list', 'Up next', () => { p.tray = null; if (p.right && p.side.page?.kind === 'extra') p.right = false; else p.open(queue); })}{/if}
      {#if !(phone && full)}{@render tool('fullscreen', full ? 'Fill the screen' : 'Open the player', wider)}{/if}</span>{/if}
</div>
<style>
  .deck { position: fixed; z-index: 16; left: calc((100vw - var(--hub, 0px)) / 2); bottom: calc(16px + var(--foot, 0px) + env(safe-area-inset-bottom)); translate: -50% 0; width: min(760px, calc(100vw - var(--hub, 0px) - 32px)); height: 56px; box-sizing: border-box; padding: 6px 12px 6px 8px; display: flex; align-items: center; gap: 12px; color: #fff; transition: left var(--move), width var(--move), opacity var(--action-feedback), scale var(--move); touch-action: none; user-select: none; }
  .skin { position: absolute; inset: 0; z-index: -1; border-radius: 28px; background: rgb(8 10 15 / .46); backdrop-filter: blur(20px) saturate(1.4); box-shadow: inset 0 0 0 1px rgb(255 255 255 / .09), inset 0 1px 1px -.5px rgb(255 255 255 / .4), inset 0 -1px 1px -.5px rgb(255 255 255 / .18), 0 10px 36px rgb(0 0 0 / .3); }
  .go, .tools { display: flex; align-items: center; flex: none; } .tools > span { display: block; } .when { flex: 1; min-width: 0; display: flex; } .asleep { opacity: 0; } .deck :global([data-action=large]) { width: 40px !important; min-width: 0 !important; }
  .slot { position: relative; flex: none; width: 64px; height: 36px; border-radius: 10px; overflow: hidden; background: #0b0e15; box-shadow: 0 0 0 .5px rgb(255 255 255 / .3); transition: scale var(--move); } .slot.round { width: 40px; height: 40px; border-radius: 50%; } .slot:hover { scale: 1.06; } .slot button { position: absolute; inset: 0; border: 0; background: none; cursor: pointer; border-radius: inherit; } .slot.away { opacity: 0; }
  .cue { position: absolute; right: 0; bottom: 68px; border-radius: 99px; background: rgb(8 10 15 / .6); backdrop-filter: blur(20px) saturate(1.4); }
  .phone { gap: 10px; padding-inline: 10px 6px; }
  .phone.full { height: 112px; display: grid; grid-template: 44px 44px / auto 1fr auto; gap: 4px; padding: 8px 14px; } .phone.full .when { grid-area: 1 / 1 / 2 / 4; } .phone.full .go { grid-area: 2 / 1; margin-left: -8px; } .phone.full .tools { grid-area: 2 / 3; margin-right: -8px; } .phone.full .cue { bottom: 128px; }
</style>
