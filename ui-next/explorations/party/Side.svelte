<!-- The pill and the sidebar are one thing at two sizes, and in one take three. The film travels with it as a single
     picture: in the pill, in the invite, across the top once you are in, and then the whole room. -->
<script lang="ts">
  import { untrack } from 'svelte'; import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte'; import Grown, { between, type Box } from '../../system/Grown.svelte'; import Pages from '../../system/Pages.svelte'; import { Spring } from '../../system/spring.svelte'; import { reduced } from '../../system/feel';
  import { setNav, type Nav } from '../sidebar/system/hub.svelte'; import HubPage from '../demo/hub/HubPage.svelte'; import { large } from '../demo/heroes'; import { party as film } from '../shared/data'; import Home from './Home.svelte'; import Everyone from './Everyone.svelte'; import { useParty } from './party.svelte';
  let { phone }: { phone: boolean } = $props(); const party = useParty(), nav = party.side as unknown as Nav; setNav(nav); let W = $state(innerWidth), H = $state(innerHeight), top = $state(0), el = $state<HTMLElement>();
  const feel = { response: .5, bounce: .16 }, open = new Spring<number>(0, feel), inside = new Spring<number>(0, { response: .6, bounce: .1 }), whole = new Spring<number>(0, { response: .56, bounce: .06 }), tall = new Spring<number>(200, { response: .5, bounce: .1 }); let inner = $state(0);
  // The panel is as tall as the party in it; a page opened inside it gets the full height.
  $effect(() => { const most = H - 32, to = party.side.now.page.kind === 'home' && inner ? Math.min(most, inner) : most; untrack(() => tall.set(to, { instant: reduced() || open.current < .05 })); });
  const follow = (s: Spring<number>, on: boolean) => untrack(() => s.set(on ? 1 : 0, { instant: reduced() }));
  $effect(() => { void follow(open, party.right); }); $effect(() => { void follow(whole, party.whole && party.right); });
  $effect(() => { const on = party.joined; untrack(() => inside.set(on ? 1 : 0, { instant: reduced() || !party.right })); });
  $effect(() => { const v = Math.max(0, Math.min(1, open.current)); untrack(() => party.amount.right = panel ? Math.min(.9, v) : v); });
  $effect(() => { if (!party.right) { party.unfolded = false; party.whole = false; if (party.amount.right < .01 && party.side.deep) { party.side.home(); party.side.still = true; } } });
  const o = $derived(open.current), k = $derived(Math.max(0, Math.min(1, o))), w = $derived(Math.max(0, Math.min(1, whole.current))), j = $derived(Math.max(0, inside.current));
  const panel = $derived(party.way.shape === 'panel' && !phone), pad = 16, strip = 68, wide = $derived(phone ? W : panel ? 392 : 408), over = $derived(phone || panel ? 0 : 160), edge = $derived(phone ? 16 : 20);
  const pill = $derived<Box>({ x: W - edge - party.pill, y: edge, w: party.pill, h: 48, r: 24 }), full = $derived<Box>({ x: 0, y: 0, w: W, h: H, r: 0 });
  const hub = $derived<Box>(panel ? { x: W - wide - pad - strip, y: pad, w: wide, h: tall.current, r: 34 } : { x: W - wide - over, y: 0, w: wide + over, h: H, r: 0 });
  const box = $derived(between(between(pill, hub, o), full, w));
  // The one picture. Without a party there is nothing to carry.
  const home = $derived(party.side.now.page.kind === 'home'), settled = $derived(o > .995 && j < .004);
  const seat = $derived.by<Box>(() => { void [o, j, top, H, W]; const r = home ? party.cell?.getBoundingClientRect() : undefined; return r?.width ? { x: r.left, y: r.top, w: r.width, h: r.height, r: 24 } : { x: hub.x, y: hub.y, w: hub.w, h: 200, r: 24 }; });
  const sky = $derived<Box>({ x: panel ? hub.x : hub.x + over * .35, y: hub.y - top * .55, w: panel ? hub.w : hub.w - over * .35, h: phone ? 320 : 372, r: 0 });
  // It fills the glass while the glass is small, then settles into its place; and fills it again on the way to the whole room.
  const art = $derived(between(between(box, between(seat, sky, j), k * k), box, Math.min(1, w * 2.5))), soft = $derived(panel ? (1 - k) * .9 : Math.max(1 - k, Math.min(1, j * 2.5)) * (1 - w)), low = $derived(Math.min(1, j) * k * (1 - w));
  const bare = $derived(!settled), seen = $derived(party.on && !settled ? home || w > .01 ? 1 : 1 - k : 0);
  const mask = $derived(`linear-gradient(to right, rgb(0 0 0 / ${1 - soft}), rgb(0 0 0 / ${1 - soft * .35}) 26%, #000 58%), linear-gradient(to top, rgb(0 0 0 / ${1 - low}), rgb(0 0 0 / ${1 - low * .62}) 34%, #000 72%)`);
  // Drag it back towards the pill, and it goes back into the pill.
  let held = false, live = false, sx = 0, sy = 0, last = 0, speed = 0, from = 0;
  function down(e: PointerEvent) { const t = e.target as HTMLElement, mine = el?.contains(t) && !t.closest('.strip, input, [data-own-drag], .segmented-control'), rim = W - e.clientX < 22; if (party.whole || !(party.right ? mine : rim)) return; held = true; live = false; sx = last = e.clientX; sy = e.clientY; from = open.current; speed = 0; }
  function move(e: PointerEvent) { if (!held) return; const d = sx - e.clientX; if (!live) { if (Math.abs(e.clientY - sy) > 10) { held = false; return; } if (Math.abs(d) < 8) return; live = true; } speed = last - e.clientX; last = e.clientX; let v = from + d / 420; if (v > 1) v = 1 + (v - 1) * .1; open.set(Math.max(0, v), { instant: true }); }
  function up() { if (!held) return; held = false; if (!live) return; live = false; const stay = open.current + speed / 30 > .55; party.right = stay; open.target = stay ? 1 : 0; addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); }, { capture: true, once: true }); setTimeout(() => live = false); }
  function keys(e: KeyboardEvent) { if (e.key !== 'Escape' || !party.right || party.picking || party.finding) return; if (party.whole && !party.side.deep) party.whole = false; else if (party.side.deep) party.side.back(); else party.right = false; }
</script>
<svelte:window bind:innerWidth={W} bind:innerHeight={H} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onkeydown={keys} />
{#if party.right || o > .002}<Grown {box} bind:el label="Your hub" inert={!party.right} glass={panel ? 1 - w : Math.max(0, 1 - k * 1.8)} edge={panel ? 1 - w : Math.max(0, 1 - k * 1.6)}>
  {#if !panel}<div class="veil" class:phone style:opacity={1}>{#if !phone}<ProgressiveBlur edge="right" size="100%" radius={16} steps={5} trimBands /><ProgressiveBlur edge="right" size="100%" radius={0} tint="black" tintOpacity={.9} />{/if}</div>{/if}
  {#if seen > .01}<div class="art" style:left={`${art.x}px`} style:top={`${art.y}px`} style:width={`${art.w}px`} style:height={`${art.h}px`} style:border-radius={`${art.r}px`} style:opacity={seen * (1 - Math.min(.7, low * top / 500))} style:mask-image={mask}><img src={large(film.title)} alt="" style:object-position={`${50 - 38 * Math.min(1, j) * k * (1 - w)}% 50%`} /></div>{/if}
  {#if w > .01}<div class="room" style:opacity={Math.max(0, w * 1.7 - .7)} inert={!party.whole}><Everyone {phone} whole /></div>{#if !phone}<i class="side" style:opacity={w}></i>{/if}{/if}
  <div class="column" class:boxed={panel} inert={phone && party.whole} style:left={`${W - wide - (panel ? pad + strip : 0)}px`} style:top={`${panel ? pad : 0}px`} style:width={`${wide}px`} style:height={`${panel ? hub.h : H}px`} style:--hub-width={`${wide}px`} style:opacity={phone ? Math.min(1, Math.max(0, (k - .2) * 2)) * (1 - w) : k > .98 ? 1 : Math.max(0, (k - .2) * 1.6)}>
    <Pages trail={party.side} onscroll={y => top = y}>{#snippet children(page)}{#if page.kind === 'home'}<div class="content" bind:offsetHeight={inner}><Home {bare} mini={panel} /></div>{:else}<HubPage {page} />{/if}{/snippet}</Pages>
    {#if top > 6}<div class="lip"><ProgressiveBlur edge="top" size="100%" radius={10} steps={3} /></div><div class="lip shade"></div>{/if}{#if !panel || inner > H - 32 || party.side.now.page.kind !== 'home'}<div class="lip low"><ProgressiveBlur edge="bottom" size="100%" radius={6} steps={2} /></div>{/if}
  </div>
</Grown>{/if}
<style>
  .veil { position: absolute; inset: 0 0 0 auto; width: 568px; pointer-events: none; } .veil::before { content: ''; position: absolute; inset: 0; background: linear-gradient(to left, rgb(0 0 0 / .6), rgb(0 0 0 / .52) 40%, transparent 84%); } .veil.phone { width: 100%; background: rgb(4 5 9 / .7); backdrop-filter: blur(22px) saturate(1.4); }
  .art { position: absolute; overflow: hidden; mask-composite: intersect; pointer-events: none; } .art img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .room { position: absolute; inset: 0; } .side { position: absolute; inset: 0 0 0 auto; width: 560px; background: linear-gradient(to left, rgb(0 0 0 / .72) 45%, transparent); pointer-events: none; }
  .column { position: absolute; overflow: hidden; --hub-gutter: 24px; } .boxed { border-radius: 34px; --hub-gutter: 16px; } @media (max-width: 767px) { .column { --hub-gutter: 16px; } }
  .content { display: grid; gap: var(--group-gap); align-content: start; padding: 24px var(--hub-gutter) 104px; min-width: 0; } .boxed .content { padding-block: 16px; } .content > :global(*) { min-width: 0; }
  .lip { position: absolute; inset: 0 0 auto; height: 76px; pointer-events: none; z-index: 1; } .low { inset: auto 0 0; height: 72px; } .shade { background: linear-gradient(rgb(0 0 0 / .5), transparent); mask-image: linear-gradient(to left, #000 72%, transparent); }
</style>
