<!-- The pill and the sidebar are one thing at two sizes. The film travels with it as a single
     picture: in the pill, in the bar, and across the top of the party: the panel's first page, and See more. -->
<script lang="ts">
  import { untrack } from 'svelte'; import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte'; import Grown, { between, type Box } from '../../system/Grown.svelte'; import Pages from '../../system/Pages.svelte'; import { Spring } from '../../system/spring.svelte'; import { reduced } from '../../system/feel';
  import { setNav, type Nav } from '../sidebar/system/hub.svelte'; import HubPage from '../demo/hub/HubPage.svelte'; import { large } from '../demo/heroes'; import { party as film } from '../shared/data'; import Home from './Home.svelte'; import More from './More.svelte'; import Flight from './Flight.svelte'; import { planned, useParty, type Which } from './party.svelte';
  let { phone }: { phone: boolean } = $props(); const party = useParty(), nav = party.side as unknown as Nav; setNav(nav); let W = $state(innerWidth), H = $state(innerHeight), top = $state(0), el = $state<HTMLElement>();
  const feel = { response: .5, bounce: .16 }, open = new Spring<number>(0, feel), inside = new Spring<number>(0, { response: .6, bounce: .1 }), deep = new Spring<number>(0, { response: .6, bounce: .1 }), tall = new Spring<number>(200, { response: .5, bounce: .1 }); let inner = $state(0);
  // The panel is as tall as the party in it; a page opened inside it gets the full height.
  $effect(() => { const most = H - 32, to = party.side.now.page.kind === 'home' && inner ? Math.min(most, inner) : most; untrack(() => tall.set(to, { instant: reduced() || open.current < .05 })); });
  const follow = (s: Spring<number>, on: boolean) => untrack(() => s.set(on ? 1 : 0, { instant: reduced() }));
  $effect(() => { void follow(open, party.right); });
  $effect(() => { const on = (party.joined && panel) || party.side.now.page.kind === 'extra'; untrack(() => inside.set(on ? 1 : 0, { instant: reduced() || !party.right })); });
  // Everyone travels between the first page and a party's own, and the pages hide theirs until they land.
  let flight = $state<Flight>(), flying = $state(false), kind = 'home';
  $effect.pre(() => {
    const to = party.side.now.page.kind; if (to === kind) return; const was = kind; kind = to;
    untrack(() => { const go = (to === 'extra' && was === 'home' || to === 'home' && was === 'extra') && party.right && !reduced(); if (go) { flight?.leave(was as 'home' | 'extra'); flying = true; } deep.set(to === 'extra' ? 1 : 0, { instant: !go }); });
  });
  $effect(() => { if (flying && deep.current === deep.target) flying = false; });
  $effect(() => { const v = Math.max(0, Math.min(1, open.current)); untrack(() => party.amount.right = panel ? Math.min(.9, v) : v); });
  $effect(() => { if (!party.right) { party.unfolded = false; if (party.amount.right < .01 && party.side.deep) { party.side.home(); party.side.still = true; } } });
  const o = $derived(open.current), k = $derived(Math.max(0, Math.min(1, o))), j = $derived(Math.max(0, inside.current));
  const panel = $derived(party.way.shape === 'panel' && !phone), pad = 16, strip = 68, wide = $derived(phone ? W : panel ? 392 : 408), over = $derived(phone || panel ? 0 : 160), edge = $derived(phone ? 16 : 20);
  const pill = $derived<Box>({ x: W - edge - party.pill, y: edge, w: party.pill, h: 48, r: 24 });
  const hub = $derived<Box>(panel ? { x: W - wide - pad - strip, y: pad, w: wide, h: tall.current, r: 34 } : { x: W - wide - over, y: 0, w: wide + over, h: H, r: 0 });
  const box = $derived(between(pill, hub, o));
  // The one picture. Without a party there is nothing to carry.
  const home = $derived(party.side.now.page.kind === 'home'), more = $derived(party.side.now.page.kind === 'extra'), settled = $derived(o > .995 && j < .004);
  // `lift`: a party's own page is open, coming or going, and the picture is that party's. That page is still blurring in or out, so the picture keeps to where the card stood.
  const lift = $derived(more || !(party.joined && panel) && j > .004), other = $derived(lift && party.shown === 'planned'), art = $derived(other ? planned.title : film.title);
  // A bar shows its picture only at its end, a card all over.
  const slim = $derived(!other && (!party.joined || panel));
  const seat = $derived.by<Box>(() => { void [o, j, top, H, W]; const r = lift ? party.stood : home ? party.cell?.getBoundingClientRect() : undefined, x = slim ? .34 : 0; return r?.width ? { x: r.left + r.width * x, y: r.top, w: r.width * (1 - x), h: other ? r.height : slim ? 56 : 200, r: 24 } : { x: hub.x, y: hub.y, w: hub.w, h: 200, r: 24 }; });
  // It stays in the corner, whatever scrolls over it.
  const sky = $derived<Box>({ x: hub.x + hub.w - 568, y: hub.y, w: 568, h: 560, r: 0 });
  // From the pill straight to its place, never larger than both on the way.
  const spot = $derived(between(pill, between(seat, sky, j), k)), soft = $derived((1 - k) * (panel ? .9 : 1)), low = $derived(Math.min(1, j * 2.5) * k), end = $derived(slim ? (1 - Math.min(1, j)) * k * k : 0);
  // Said no to on its own page: there is no card to go back to, so picture and faces fade on the way.
  const gone = $derived(other && !party.going);
  const bare = $derived(!settled && !other), seen = $derived((other || party.on) && !settled ? other ? k * (gone ? Math.min(1, j) : 1) : home || more ? 1 : 1 - k : 0);
  // Once you are in, it fades from the top right corner to the opposite one, over the whole way and on the curve of the
  // progressive blur. Its two free sides run out on that curve too, so it has no edge. `most`: a little shows through even where it is brightest.
  const most = .8, curve = (t: number) => t * t * (3 - 2 * t);
  const run = (to: string, end: number, full = 1) => `linear-gradient(${to}, ${Array.from({ length: 13 }, (_, i) => `rgb(0 0 0 / ${(1 - low * (1 - full * curve(1 - i / 12))).toFixed(3)}) ${(i / 12 * end).toFixed(1)}%`).join(', ')})`;
  const back = (to: string, end: number) => `linear-gradient(${to}, ${Array.from({ length: 13 }, (_, i) => `rgb(0 0 0 / ${(1 - low * (1 - curve(i / 12))).toFixed(3)}) ${(i / 12 * end).toFixed(1)}%`).join(', ')})`;
  const mask = $derived(`linear-gradient(to right, ${[[0, 1, 0], [22, .45, .1], [60, 0, .55], [92, 0, 1]].map(([x, a, b]) => `rgb(0 0 0 / ${((1 - soft * a) * (1 - end * (1 - b))).toFixed(3)}) ${x}%`).join(', ')}), ${run('to bottom left', 100, most)}, ${back('to right', 50)}, ${back('to top', 60)}`);
  // The sidebar's black makes way under it, or there would be nothing to see through it.
  const light = $derived(`radial-gradient(circle at top right, ${Array.from({ length: 13 }, (_, i) => `rgb(0 0 0 / ${(1 - Math.min(1, j) * k * .7 * curve(1 - i / 12)).toFixed(3)}) ${(i / 12 * 560).toFixed(0)}px`).join(', ')})`);
  // The panel has no close button: a press anywhere else, Escape or a drag puts it away.
  // Drag it back towards the pill, and it goes back into the pill.
  let held = false, live = false, sx = 0, sy = 0, last = 0, speed = 0, from = 0;
  function down(e: PointerEvent) { const t = e.target as HTMLElement; if (panel && party.right && !el?.contains(t) && !t.closest('[data-own-drag]')) { party.right = false; return; } const mine = el?.contains(t) && !t.closest('.strip, input, [data-own-drag], .segmented-control'), rim = W - e.clientX < 22; if (!(party.right ? mine : rim)) return; held = true; live = false; sx = last = e.clientX; sy = e.clientY; from = open.current; speed = 0; }
  function move(e: PointerEvent) { if (!held) return; const d = sx - e.clientX; if (!live) { if (Math.abs(e.clientY - sy) > 10) { held = false; return; } if (Math.abs(d) < 8) return; live = true; } speed = last - e.clientX; last = e.clientX; let v = from + d / 420; if (v > 1) v = 1 + (v - 1) * .1; open.set(Math.max(0, v), { instant: true }); }
  function up() { if (!held) return; held = false; if (!live) return; live = false; const stay = open.current + speed / 30 > .55; party.right = stay; open.target = stay ? 1 : 0; addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); }, { capture: true, once: true }); setTimeout(() => live = false); }
  function keys(e: KeyboardEvent) { if (e.key !== 'Escape' || !party.right || party.picking || party.finding) return; if (party.side.deep) party.side.back(); else party.right = false; }
</script>
<svelte:window bind:innerWidth={W} bind:innerHeight={H} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onkeydown={keys} />
{#if party.right || o > .002}<Grown {box} bind:el label="Your hub" inert={!party.right} glass={panel ? 1 : Math.max(0, 1 - k * 1.8)} edge={panel ? 1 : Math.max(0, 1 - k * 1.6)}>
  {#if !panel}<div class="veil" class:phone style:opacity={1}>{#if !phone}<ProgressiveBlur edge="right" size="100%" radius={16} steps={5} trimBands /><div class="black" style:mask-image={light}><ProgressiveBlur edge="right" size="100%" radius={0} tint="black" tintOpacity={.9} /></div>{/if}</div>{/if}
  {#if seen > .01}<div class="art" style:left={`${spot.x}px`} style:top={`${spot.y}px`} style:width={`${spot.w}px`} style:height={`${spot.h}px`} style:border-radius={`${spot.r}px`} style:opacity={seen} style:mask-image={mask}><img src={large(art)} alt="" decoding="sync" style:object-position={`${other ? 50 : 50 - 11 * Math.min(1, j) * k}% 50%`} /></div>{/if}
  <div class="column" data-flying={flying ? party.shown : undefined} class:boxed={panel} style:left={`${W - wide - (panel ? pad + strip : 0)}px`} style:top={`${panel ? pad : 0}px`} style:width={`${wide}px`} style:height={`${panel ? hub.h : H}px`} style:--hub-width={`${wide}px`} style:opacity={phone ? Math.min(1, Math.max(0, (k - .2) * 2)) : k > .98 ? 1 : Math.max(0, (k - .2) * 1.6)}>
    <Pages trail={party.side} onscroll={y => top = y}>{#snippet children(page)}{#if page.kind === 'home'}<div class="content" data-page="home" bind:offsetHeight={inner}><Home {bare} away={other} mini={panel} /></div>{:else if page.kind === 'extra'}<div class="content" data-page="extra"><More which={page.id as Which} /></div>{:else}<HubPage {page} />{/if}{/snippet}</Pages>
    {#if top > 6}<div class="lip"><ProgressiveBlur edge="top" size="100%" radius={10} steps={3} /></div><div class="lip shade"></div>{/if}{#if !panel || inner > H - 32 || party.side.now.page.kind !== 'home'}<div class="lip low"><ProgressiveBlur edge="bottom" size="100%" radius={6} steps={2} /></div>{/if}
  </div>
  <Flight bind:this={flight} which={party.shown} at={deep.current} deeper={more} {gone} bind:on={flying} />
</Grown>{/if}
<style>
  .veil { position: absolute; inset: 0 0 0 auto; width: 568px; pointer-events: none; } .black { position: absolute; inset: 0; } .black::before { content: ''; position: absolute; inset: 0; background: linear-gradient(to left, rgb(0 0 0 / .6), rgb(0 0 0 / .52) 40%, transparent 84%); } .veil.phone { width: 100%; background: rgb(4 5 9 / .7); backdrop-filter: blur(22px) saturate(1.4); }
  .art { position: absolute; overflow: hidden; mask-composite: intersect; pointer-events: none; } .art img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .column { position: absolute; overflow: hidden; --hub-gutter: 24px; } .boxed { border-radius: 34px; --hub-gutter: 16px; } @media (max-width: 767px) { .column { --hub-gutter: 16px; } }
  .content { display: grid; gap: var(--group-gap); align-content: start; padding: 24px var(--hub-gutter) 104px; min-width: 0; } .boxed .content { padding-block: 16px; } .content > :global(*) { min-width: 0; }
  [data-flying] :global([data-body] .ball > :is(.who, .rim)), [data-flying=party] :global([data-page=home] [data-party=party] [data-face]), [data-flying=planned] :global([data-page=home] [data-party=planned] [data-face]) { opacity: 0; }
  .lip { position: absolute; inset: 0 0 auto; height: 76px; pointer-events: none; z-index: 1; } .low { inset: auto 0 0; height: 72px; } .shade { background: linear-gradient(rgb(0 0 0 / .5), transparent); mask-image: linear-gradient(to left, #000 72%, transparent); }
</style>
