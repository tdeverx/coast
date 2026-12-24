<!-- Direction 2. The cover is the hero. Whatever sits either side of it (seasons, issues,
     parts of a set) stands beside it, and you flick through them with your hand. -->
<script lang="ts">
  import { Spring } from '../spring.svelte';
  import { fade } from 'svelte/transition';
  import Face from '../Face.svelte'; import Segment from '../../components/SegmentedControl.svelte';
  import { reduced, useMoves } from '../feel';
  import { resolve, type Hero } from './hero'; import { land } from './flight';
  import Cover from './Cover.svelte'; import Words from './Words.svelte'; import Actions from './Actions.svelte'; import Meter from './Meter.svelte';
  /** `beside`: the words stay on the left, where every other page has them, and the covers stand on the right. */
  let { hero, phone = false, beside = false, at = $bindable(hero.here ?? 0), onprimary, onaction }: { hero: Hero; phone?: boolean; beside?: boolean; at?: number; onprimary?: (e: MouseEvent) => void; onaction?: (label: string) => void } = $props();
  const moves = useMoves();
  const all = $derived(hero.near?.length ? hero.near.map((_, i) => resolve(hero, i)) : [hero]);
  let view = $state(hero.views?.[0] ?? ''), held = $state(false), step = $state(200), id = hero.id;
  // svelte-ignore state_referenced_locally
  const place = new Spring(at, moves.spring);
  $effect.pre(() => { if (hero.id === id) return; id = hero.id; at = hero.here ?? 0; view = hero.views?.[0] ?? ''; place.set(at, { instant: true }); });
  const now = $derived(all[at] ?? hero), clamp = (v: number) => Math.max(0, Math.min(all.length - 1, v));
  const go = (i: number) => { at = clamp(i); place.set(at, { instant: reduced() }); };
  let grab: { x: number; from: number; last: number; time: number; speed: number; moved: boolean } | undefined;
  function down(e: PointerEvent) { if (all.length < 2 || e.button) return; grab = { x: e.clientX, from: place.current, last: e.clientX, time: e.timeStamp, speed: 0, moved: false }; }
  function move(e: PointerEvent) {
    if (!grab) return; const dx = e.clientX - grab.x;
    if (!grab.moved) { if (Math.abs(dx) < 5) return; grab.moved = held = true; (e.currentTarget as Element).setPointerCapture(e.pointerId); }
    const dt = Math.max(1, e.timeStamp - grab.time); grab.speed = grab.speed * .6 + (e.clientX - grab.last) / dt * .4; grab.last = e.clientX; grab.time = e.timeStamp;
    const raw = grab.from - dx / step, edge = clamp(raw); // Past the ends it stretches, then springs back.
    place.set(edge + (raw - edge) * .28, { instant: true }); at = clamp(Math.round(raw)); }
  function up() { if (grab?.moved) go(Math.round(place.current - grab.speed * 160 / step)); grab = undefined; held = false; }
  const pose = (i: number) => {
    if (beside) { const d = i - place.current, gone = Math.max(0, -d), next = Math.max(0, d); return `transform:translate3d(calc(-50% + ${-gone * step * .9 + Math.min(1, next) * step * .92 + Math.max(0, next - 1) * step * .5}px),0,${-Math.min(1, next) * 150 - Math.max(0, next - 1) * 40}px) rotateY(${-Math.min(1, next) * 48 + gone * 30}deg);z-index:${50 - Math.round(Math.abs(d) * 10)};opacity:${Math.max(0, 1 - gone * 1.6)};--dim:${(Math.min(1, next) * .42).toFixed(3)}${gone > .7 ? ';pointer-events:none' : ''}`; }
    const d = i - place.current, side = Math.sign(d), far = Math.min(1, Math.abs(d)), more = Math.max(0, Math.abs(d) - 1);
    return `transform:translate3d(calc(-50% + ${side * (far * step + more * step * .5)}px),0,${-far * 150 - more * 40}px) rotateY(${-side * far * 48}deg);z-index:${50 - Math.round(Math.abs(d) * 10)};--dim:${(far * .42).toFixed(3)}`; };
</script>
<section class="hero" class:beside class:bare={!hero.cover} class:muted={hero.muted} style:--tint={now.tint} aria-label={hero.title}>
  {#key now.art ?? hero.id}<div class="world" aria-hidden="true" transition:fade|global={{ duration: moves.duration * .6 }}>{#if now.art}<img src={now.art} alt="" style:object-position={now.focus} /><i></i>{:else}<span></span>{/if}</div>{/key}
  {#if hero.cover}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
    <div class="stage" class:held data-carousel={all.length > 1 || undefined} role="group" aria-roledescription={all.length > 1 ? 'carousel' : undefined} aria-label={now.title} tabindex={all.length > 1 ? 0 : undefined} bind:clientWidth={null, w => step = Math.min(phone ? 150 : 236, (w ?? 800) * .36)}
      onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onkeydown={e => { const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (by && all.length > 1) { e.preventDefault(); go(at + by); } }}>
      {#key hero.id}{#each all as one, i (i)}{#if one.cover}
        <div class="slot" style={pose(i)}><div in:land|global={{ moves, flown: i === at, i: Math.abs(i - at) * 2 }} class="lift">
          {#if i === at}<Cover cover={one.cover} />{:else}<button type="button" tabindex="-1" aria-label={one.title} onclick={() => { if (!held) go(i); }}><Cover cover={one.cover} /></button>{/if}
          <span class="mirror" aria-hidden="true"><Cover cover={one.cover} /></span></div></div>{/if}{/each}{/key}
    </div>{/if}
  <div class="under">
    {#key hero.id + at}<Words hero={now} centre={!beside} sizes={phone ? [28, 20] : [58, 34, 28]} logoHeight={phone ? 60 : 84} story={!phone} />{/key}
    {#if now.line.state !== 'none'}<div class="state" class:ridden={!!now.line.riders}><div class="track"><Meter line={now.line} thick={4} />{#each now.line.riders ?? [] as person, i (person.id)}<span class="rider" style:left={person.at !== undefined ? `${person.at * 100}%` : `calc(${(now.line.at ?? 0) * 100}% + ${(i - 1) * 20}px)`}><Face {person} size={28} dot={false} /></span>{/each}</div>{#if now.line.text}<p>{now.line.text}</p>{/if}</div>{/if}
    <Actions hero={now} out={phone ? 2 : 3} {onprimary} {onaction} />
    {#if hero.views}<Segment label="Sections" options={hero.views.map(value => ({ value, label: value }))} bind:value={view} />{/if}
  </div>
</section>
<style>
  .under > :global(.actions) { justify-content: center; }
  .hero { --edge: 256px; --cover-radius: 14px; position: relative; isolation: isolate; color: #fff; padding: 76px 0 32px; } .bare { padding-top: 132px; }
  .world { position: absolute; inset: 0; z-index: -1; overflow: hidden; background: #000; mask-image: linear-gradient(#000 62%, transparent); isolation: isolate; }
  /* The picture becomes light in the room: soft, tinted, never competing with the cover. */
  .world img { position: absolute; inset: -60px; width: calc(100% + 120px); height: calc(100% + 120px); max-width: none; object-fit: cover; filter: blur(34px) saturate(1.25); }
  .world i { position: absolute; inset: 0; mix-blend-mode: multiply; background: linear-gradient(color-mix(in srgb, var(--night) 60%, white), var(--night) 62%); }
  .world span { position: absolute; inset: 0; background: radial-gradient(58% 72% at 50% 34%, color-mix(in oklab, var(--tint, #55617a) 74%, black), color-mix(in oklab, var(--tint, #55617a) 26%, black) 55%, transparent); }
  .muted .world, .muted .stage { filter: grayscale(1); }
  .stage { position: relative; height: 366px; perspective: 1100px; perspective-origin: 50% 46%; touch-action: pan-y; user-select: none; overflow: clip; overflow-clip-margin: 400px; }
  .stage[data-carousel] { cursor: grab; } .held { cursor: grabbing !important; } .stage:focus-visible { outline: none; } .stage:focus-visible .lift > :global(.cover) { outline: var(--focus-ring); }
  .slot { position: absolute; left: 50%; bottom: 46px; transform-style: preserve-3d; } .slot::after { content: none; }
  .slot button { display: block; padding: 0; border: 0; background: none; cursor: inherit; } .lift { position: relative; } .lift > :global(.cover), .lift > button { box-shadow: 0 30px 60px -18px rgb(0 0 0 / .7); border-radius: var(--cover-radius); } .lift > :global(.cover), .lift > button :global(.cover) { filter: brightness(calc(1 - var(--dim))); }
  .lift > :global(.cover[data-shape=circle]) { border-radius: 50%; }
  .mirror { position: absolute; top: calc(100% + 3px); left: 0; height: 52px; overflow: hidden; opacity: .4; mask-image: linear-gradient(#000, transparent); } .mirror :global(.cover) { transform: scaleY(-1); filter: brightness(calc(1 - var(--dim))); }
  .under { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 18px; padding: 4px var(--page) 0; }
  .state { display: grid; justify-items: center; gap: 12px; width: min(320px, 100%); } .state p { font: 650 14px/20px var(--font-sans); color: var(--soft-ink); font-variant-numeric: tabular-nums; } .track { position: relative; width: 100%; } .track > :global(.meter) { border-radius: 4px; overflow: hidden; }
  .ridden { gap: 24px; margin-top: 10px; }
  .rider { position: absolute; top: 50%; translate: -50% -50%; border-radius: 50%; box-shadow: 0 0 0 2px #fff; transition: left var(--move); }
  .beside .under { justify-items: start; align-content: end; } .beside .under > :global(.actions) { justify-content: flex-start; } .beside .slot { left: 34%; }
  @media (min-width: 768px) { .beside { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); align-items: end; padding-top: 120px; } .beside .under { order: -1; padding: 0 0 46px var(--page); } }
  @media (max-width: 767px) { .hero { --edge: 196px; padding: 72px 0 24px; } .bare { padding-top: 112px; } .stage { height: 290px; } .slot { bottom: 40px; } .mirror { height: 40px; } .under { gap: 16px; } }
</style>
