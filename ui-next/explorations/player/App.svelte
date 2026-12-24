<!-- The player in Coast's frame: search top left, the pill top right, the hub behind it, and one thing playing. -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte'; import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte';
  import { reduced, makeMoves, setMoves } from '../../system/feel'; import { feels } from '../../system/trail.svelte'; import Pages from '../../system/Pages.svelte'; import Button from '../../components/Button.svelte';
  import { setHub, setNav, type Nav, type Page as Side } from '../sidebar/system/hub.svelte'; import { setCoast, takes, type Page } from '../demo/coast.svelte'; import HubSide from '../demo/frame/HubSide.svelte'; import AppPage from '../demo/pages/AppPage.svelte'; import PartyCell from '../demo/hub/PartyCell.svelte'; import { large } from '../demo/heroes';
  import { Player, setPlayer, ways, type Way } from './player.svelte'; import { picture } from './picture'; import Stage from './Stage.svelte'; import Deck from './Deck.svelte'; import Pill from './Pill.svelte'; import NowCell from './NowCell.svelte'; import Queue from './Queue.svelte'; import Find from './Find.svelte'; import Controls from './Controls.svelte';
  const p = new Player(), moves = makeMoves(feels.push), query = new URLSearchParams(location.search); picture(large);
  setCoast(p); setHub(p); setPlayer(p); setMoves(() => moves); onDestroy(() => p.stop()); p.take = { ...takes.find(t => t.id === 'tabs')!, slim: 'pill' };
  const full = (q: Side): Page => q.kind === 'title' ? { kind: 'title', id: q.id } : q.kind === 'friend' ? { kind: 'person', id: q.id } : q.kind === 'party' ? { kind: 'title', id: 'night-ferry' } : q.kind === 'inbox' ? { kind: 'activity' } : q.kind === 'profiles' ? { kind: 'person', id: p.profile } : q;
  setNav({ go: (q: Side, e?: Event) => p.app.go(full(q), e), back: () => p.app.back(), home: () => p.app.home() } as unknown as Nav);
  const read = () => { const h = location.hash.slice(1); if (ways.some(w => w.id === h)) p.way = h as Way; }; read();
  let width = $state(innerWidth), height = $state(innerHeight), top = $state(0); const phone = $derived(width < 768), hub = $derived(phone ? 0 : p.right ? 384 : 0), bare = query.has('bare');
  const lift = $derived(p.way === 'behind' && !!p.now), shelfUp = $derived(lift && p.drawer && (p.shelf?.list.length ?? 0) > 1), out = $derived(Math.max(0, p.wide.current)), tallDeck = $derived(phone && p.big);
  // Between the search and whatever is on the right.
  const mid = $derived((48 + (p.app.deep ? 52 : 0) + (p.big ? 0 : 280) + width - 20 - (p.right ? 388 : p.pill)) / 2);
  $effect(() => { const j = p.joined; untrack(() => { if (j !== p.led) p.meet(j); }); });
  const start = query.get('on') ?? 'episode'; if (start === 'episode') p.watch('kestrel-station', { small: true }); else if (start === 'album') p.play('hollow-tide'); if (query.has('full')) p.full_(); if (query.has('hub')) p.right = true;
  $effect(() => { const to = !lift ? 0 : (phone ? 176 : 168) + (shelfUp ? 100 : 0) + (phone && !bare ? 56 : 0); untrack(() => p.floor.set(to, { instant: reduced() })); });
  $effect.pre(() => { p.parts = { live, page }; });
  function keys(e: KeyboardEvent) {
    if (!p.now || (e.target as HTMLElement).closest?.('input:not([type=range]), [role=listbox]')) return; const k = e.key.toLowerCase(), on = (e.target as HTMLElement).closest?.('button, a, input');
    if (k === 'escape') { if (p.right || p.finding) return; if (p.tray) p.tray = null; else p.small(); return; } if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (k === ' ' && !on) { e.preventDefault(); p.toggle(); } if (k === 'm') p.muted = !p.muted; if (!p.big) return; p.wake(); if (on) return;
    if (k === 'arrowleft') p.seek(p.t - 10); if (k === 'arrowright') p.seek(p.t + 30); if (k === 'c' && p.film) p.words = p.words === 'Off' ? 'English' : 'Off';
  }
</script>
<svelte:window bind:innerWidth={width} bind:innerHeight={height} onhashchange={read} onkeydowncapture={keys} onpointermove={e => { if (e.pointerType === 'mouse') p.wake(); }} />
{#snippet live()}{#if p.invite || p.joined && !(p.way === 'pill' && p.led)}<div in:moves.pop out:moves.fold><PartyCell /></div>{/if}{#if p.way === 'pill' && p.now}<div in:moves.pop out:moves.fold><NowCell where="hub" /></div>{/if}{/snippet}
{#snippet page(id: string)}{#if id === 'queue'}<Queue />{/if}{/snippet}

<div class="player" class:asleep={p.asleep} data-way={p.way} style={moves.css} style:--slide="0px" style:--shift="0px" style:--right={`${hub}px`} style:--hub={`${hub}px`} style:--pill={`${p.pill}px`} style:--mid={`${mid}px`} style:--foot={phone && !bare ? '56px' : '0px'} style:--floor={`${p.floor.current}px`} style:--shelf={shelfUp ? '84px' : '0px'} style:--deck={tallDeck ? '120px' : '56px'} style:--room={`calc(100vw - 2 * var(--page) - ${hub}px)`} style:--l={0} style:--r={p.amount.right}>
  <Stage />
  <div class="sheet" class:lift inert={p.big || phone && p.right} style:--edge={`${p.floor.current * (1 - out) + out * height * 1.9}px`} style:visibility={p.big && out > .995 && !p.fresh ? 'hidden' : undefined}>
    <main><Pages trail={p.app} solid onscroll={y => top = y}>{#snippet children(q)}<AppPage page={q} {phone} />{/snippet}</Pages></main>
    {#if top > 24}<div class="haze"><ProgressiveBlur edge="top" size="100%" radius={12} steps={3} tint="black" tintOpacity={.5} /></div>{/if}
    {#if !lift && p.now && p.way === 'bar'}<div class="haze low"><ProgressiveBlur edge="bottom" size="100%" radius={10} steps={3} tint="black" tintOpacity={.55} /></div>{/if}
    <header>{#if p.app.deep}<span in:moves.pop><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'arrowLeft', label: 'Back' }} onclick={() => p.app.back()} /></span>{/if}</header>
    <Find {phone} shift={p.app.deep} />{#if lift && out < .9}<div class="melt"><ProgressiveBlur edge="bottom" size="100%" radius={16} steps={5} trimBands /></div>{/if}
  </div>
  {#if p.big && out > .5}<span class="home" class:off={p.asleep} inert={p.asleep} in:moves.pop out:moves.pop><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'home', label: 'Back to Coast, it keeps playing' }} onclick={() => p.small()} /></span>{/if}
  {#if p.now}<Deck {phone} />{/if}
  <HubSide /><Pill {phone} />{#if !bare}<Controls {phone} />{/if}
</div>
<style>
  .player { position: fixed; inset: 0; background: #000; } .asleep { cursor: none; } .player :global(.shell[data-side=right]) { --veil: 136%; }
  .sheet { position: absolute; inset: 0; z-index: 2; background: #000; overflow: hidden; } /* The page melts into the film the way it does under the hub: blurred first, then gone. */
  .lift { background: none; clip-path: inset(0 0 calc(var(--edge) * .55) 0); mask-image: linear-gradient(to top, transparent calc(var(--edge) * .55), rgb(0 0 0 / .3) calc(var(--edge) * .7), rgb(0 0 0 / .8) calc(var(--edge) * .88), #000 var(--edge)); } .lift main { background: #000; } .melt { position: absolute; inset: auto 0 0; height: calc(var(--edge) * 1.15); z-index: 12; pointer-events: none; } main { position: absolute; inset: 0; } 
  .haze { position: absolute; inset: 0 0 auto; height: 104px; z-index: 11; pointer-events: none; } .low { inset: auto 0 0; height: 120px; } header { position: absolute; z-index: 18; top: 24px; left: var(--page); } .home { position: fixed; z-index: 17; top: 24px; left: var(--page); transition: opacity var(--action-feedback); } .off { opacity: 0; }
  @media (max-width: 767px) { header, .home { top: 20px; } }
</style>
