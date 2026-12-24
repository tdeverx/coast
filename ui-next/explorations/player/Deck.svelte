<!-- The controls. In one place, small or full: what is in them changes, where they are does not.
     Order and sizes are the live player's, and every piece is the glass the rest of Coast's buttons are made of.
     Bar: three pieces of glass in a row, and the middle one is a hub row with the film set into it.
     Behind: no box at all. Like the hub, the pieces sit straight on a soft edge. -->
<script lang="ts">
  import Button from '../../components/Button.svelte'; import Plate from '../../system/Plate.svelte'; import Copy from './Copy.svelte'; import Disc from './Disc.svelte'; import Time from './Time.svelte'; import Tray from './Tray.svelte'; import Drawer from './Drawer.svelte'; import { slot } from './slots'; import { pull } from './pull'; import { chapters } from './library'; import { useMoves } from '../../system/feel'; import { queue, usePlayer, type Tray as Kind } from './player.svelte'; import type { IconName } from '../../components/internal/Icon.svelte';
  let { phone }: { phone: boolean } = $props(); const p = usePlayer(), moves = useMoves(), n = $derived(p.now!), film = $derived(p.film), full = $derived(p.big), open = $derived(p.way === 'behind'), rich = $derived(!phone || full);
  const out = $derived(Math.max(0, Math.min(1, p.wide.current))), gone = $derived(p.way === 'pill' && !full); let deck = $state<HTMLElement>(), shut: ReturnType<typeof setTimeout>;
  const show = (k: Kind) => p.tray = p.tray === k ? null : k;
  const near = (k: Kind, e: PointerEvent) => { if (e.pointerType === 'mouse') { clearTimeout(shut); p.tray = k; } }, far = (e: PointerEvent) => { if (e.pointerType === 'mouse' && p.tray === 'sound') { clearTimeout(shut); shut = setTimeout(() => { if (p.tray === 'sound') p.tray = null; }, 320); } };
  function wider() { if (!full) p.full_(); else if (document.fullscreenElement) void document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
  function follow() { p.tray = null; if (open) p.drawer = !p.drawer; else if (p.right && p.side.page?.kind === 'extra') p.right = false; else p.open(queue); }
</script>
<svelte:window onpointerdown={e => { if (p.tray && !deck?.contains(e.target as Node) && !(e.target as HTMLElement).closest('.stage')) p.tray = null; }} />
{#snippet skin()}{#if !open}<span class="skin"><Plate radius="28px" /></span>{/if}{/snippet}
{#snippet tool(icon: IconName, label: string, onclick: () => void, glass = open)}<Button actionSize="regular" finish={glass ? 'glass' : 'clear'} iconShape="circle" contentSpec={{ icon, label }} {onclick} />{/snippet}
{#snippet play()}<Button actionSize="large" finish={open ? 'glass' : 'clear'} iconShape="circle" disabled={p.led} title={p.led ? 'Joss has the remote' : undefined} contentSpec={{ icon: n.playing ? 'pause' : 'play', label: n.playing ? 'Pause' : 'Play' }} onclick={() => p.toggle()} />{/snippet}
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="deck" class:full class:phone class:gone class:open class:small={!rich} class:asleep={p.asleep} inert={gone || p.asleep} bind:this={deck} style:opacity={p.way === 'pill' ? Math.max(0, out * 2 - 1) : undefined} style:pointer-events={gone ? 'none' : undefined}
  onpointerdown={e => { if (!(e.target as HTMLElement).closest('input, .tray, .cue')) pull(e, p); }} onpointerleave={far} onpointerenter={() => clearTimeout(shut)} role="group" aria-label={`Player, ${n.track}`}>
  {#if p.cue && full}{#key p.cue}<div class="cue" in:moves.pop out:moves.pop><span class="skin"><Plate radius="28px" /></span>{#if p.cue === 'intro'}<Button actionSize="regular" finish="clear" contentSpec={{ text: 'Skip intro', icon: 'forward' }} onclick={() => p.seek(chapters(n.length)[2])} />{:else}<Button actionSize="regular" finish="clear" contentSpec={{ text: p.next!.name, icon: 'play' }} onclick={() => p.pick(n.i + 1)} />{/if}</div>{/key}{/if}
  {#if p.tray}<Tray kind={p.tray} {deck} />{/if}
  {#if rich}<span class="piece go">{@render skin()}{@render tool(film ? 'rewind' : 'left', film ? 'Back 10 seconds' : 'Previous song', () => p.back(), false)}{@render play()}<Button actionSize="large" finish="clear" iconShape="circle" contentSpec={{ icon: 'stop', label: 'Stop' }} onclick={() => p.end()} />{@render tool(film ? 'forward' : 'right', film ? 'Forward 30 seconds' : 'Next song', () => p.forward(), false)}</span>{/if}
  <span class="piece when" class:song={!film}>{@render skin()}
    {#if p.way === 'bar' && !full && film}<span class="set" class:away={p.flying} {@attach slot('home')}><Copy /></span>{:else if !film && !full && p.way !== 'pill'}<span class="round" class:away={p.flying} {@attach slot('home')}><Disc id={n.id} size={44} spin={p.spin} /></span>{/if}
    {#if !full}<button type="button" class="whole" aria-label="Open the player" onclick={() => p.full_()}></button>{/if}<Time look={rich} big={phone && full} onname={full ? undefined : () => p.full_()} /></span>
  <span class="piece tools">{@render skin()}{#if !rich}{@render play()}{@render tool('close', 'Stop', () => p.end(), false)}{:else}{#if !phone}<span data-tray="sound" onpointerenter={e => near('sound', e)}>{@render tool(p.muted || !p.volume ? 'muted' : 'volume', p.muted ? 'Unmute' : 'Mute', () => { if (matchMedia('(hover: hover)').matches) p.muted = !p.muted; else show('sound'); })}</span>{/if}
    {#if film && full}<span data-tray="picture">{@render tool('settings05', 'Picture and sound', () => show('picture'))}</span><span data-tray="words">{@render tool('subtitles', 'Subtitles', () => show('words'))}</span>{/if}
    {#if p.shelf!.list.length > 1}{@render tool('list', 'Up next', follow)}{/if}{#if !phone}{@render tool('fullscreen', full ? 'Fill the screen' : 'Open the player', wider)}{/if}{/if}</span>
  {#if open && p.drawer && p.shelf!.list.length > 1}<Drawer />{/if}
</div>
<style>
  .deck { position: fixed; z-index: 16; left: calc((100vw - var(--hub, 0px)) / 2); bottom: calc(20px + var(--foot, 0px) + var(--shelf, 0px) + env(safe-area-inset-bottom)); translate: -50% 0; width: min(820px, calc(100vw - var(--hub, 0px) - 40px)); display: flex; align-items: center; gap: 8px; color: #fff; transition: left var(--move), width var(--move), bottom var(--move), opacity var(--action-feedback); touch-action: none; user-select: none; }
  .piece { position: relative; display: flex; align-items: center; height: 56px; padding-inline: 8px; flex: none; box-sizing: border-box; isolation: isolate; } .piece > :global(:not(.skin, .whole, .set)) { position: relative; } .skin { position: absolute; inset: 0; z-index: -1; } .tools > span:not(.skin) { display: block; }
  .deck :global([data-action=large]) { width: 40px !important; min-width: 0 !important; }
  .when { flex: 1; min-width: 0; gap: 12px; padding-inline: 20px; } .when.song:not(:has(.whole)) { padding-left: 20px; } .song:has(.round) { padding-left: 6px; }
  /* The film set into the glass the way a hub row holds its artwork. */
  .set { position: absolute; inset: 0 0 0 auto; width: 52%; z-index: -1; overflow: hidden; border-radius: 0 28px 28px 0; mask-image: linear-gradient(90deg, transparent, rgb(0 0 0 / .1) 16%, rgb(0 0 0 / .6) 56%, #000 90%); transition: opacity var(--action-feedback); } .set :global(canvas) { width: 100%; height: 100%; object-fit: cover; } .round { flex: none; border-radius: 50%; } .away { opacity: 0; transition: none; }
  .whole { position: absolute; inset: 0; z-index: 0; border: 0; background: none; border-radius: 28px; cursor: pointer; } .asleep { opacity: 0; }
  .cue { position: absolute; right: 0; bottom: calc(100% + 12px); padding: 4px; isolation: isolate; }
  .open { width: calc(100vw - var(--hub, 0px) - 2 * var(--page)); gap: 20px; } .open .piece { padding-inline: 0; } .open .go { gap: 4px; } .open .tools { gap: 8px; } .open.deck :global(.time) { height: 56px; } .open :global(.time strong) { font: 800 20px/24px var(--font-sans); letter-spacing: -.03em; }
  .phone { width: calc(100vw - 32px); } .phone.full { display: grid; grid-template: 56px 56px / auto auto; justify-content: space-between; gap: 8px; } .phone.full .when { grid-area: 1 / 1 / 2 / 3; width: calc(100vw - 32px); } .phone.full .piece:not(.when) { padding-inline: 4px; } .phone.full .tools { gap: 0; } .open.phone { gap: 8px; }
</style>
