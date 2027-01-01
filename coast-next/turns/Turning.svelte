<!--
  The hero of the kit with one thing changed: how one title goes to the next. The dark under the words, the words, the buttons and
  the turns are the kit's. Picture and words go by one number from 0 to 1, so a finger, a trackpad or the mouse can hold it anywhere.
-->
<script lang="ts">
  import { tick, untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { Arrow, Button, Card, Plane, Shade, Swap, Text, Title, Trailer, type Featured } from '../../coastal';
  import { solidOf } from '../../coastal/elements/solid';
  import { useAnyMenu } from '../../coastal/layout/menus.svelte';
  import { factSays } from '../../coastal/layout/featured';
  import { takeTurn, type Phase } from '../../coastal/layout/turn';
  import { springClock, useLink, useMotion, type Clock } from '../../coastal/materials/linked.svelte';
  import { useMaterialScene } from '../../coastal/materials/liquid-glass/scene-context';
  import { blurs, letting, onPicture } from '../../coastal/materials/materials';
  import { resized } from '../../coastal/materials/resized';
  import Soft from '../../coastal/materials/Soft.svelte';
  import { moves, waits } from '../../coastal/tokens/hands';
  import { painter, type Shot, type Sign } from './painter';
  import { takes, type Put, type Take } from './takes';

  let { titles, take, slow = false, trailers = false, hold = 2.5, shown = $bindable(0), actions }: {
    titles: Featured[]; take: Take; slow?: boolean; /** Each title has one, to see it leave in the middle of it. */ trailers?: boolean;
    /** How long a picture stays, before its trailer and after it, in seconds. Shorter than in Coast. */
    hold?: number; shown?: number; actions: Snippet<[title: Featured]>;
  } = $props();
  const link = useLink(), motion = useMotion(), menu = useAnyMenu(), glass = useMaterialScene(), { dark } = onPicture;
  const at = (i: number) => ((i % titles.length) + titles.length) % titles.length;
  const way = $derived(link.still ? takes[0]! : take);
  const title = $derived(titles[shown]!);

  /** On its way: to which one, and which way round. */
  let going = $state.raw<{ to: number; d: 1 | -1 }>(), past = $state(false), ready = $state(false), narrow = $state(false), insight = $state(false), keyed = $state(false), stopped = $state(link.still), phase = $state<Phase>('picture');
  const near = $derived(going && past ? titles[going.to]! : title), next = $derived(titles[at(shown + 1)]!);
  const slots = $derived(going ? [title, titles[going.to]!] : [title]);

  let header = $state<HTMLElement>(), canvas = $state<HTMLCanvasElement>(), corner: HTMLElement | undefined, veil = $state<HTMLElement>();
  let paint: ReturnType<typeof painter>, p = 0, card: number[] | undefined, sign: (Sign & { box: number[] }) | undefined, held: Shot | undefined;
  const shots = new Map<string, Shot>(), signs = new Map<string, Sign>(), age = new Map<string, number>();

  const load = (src: string) => { const image = new Image(); image.src = src; return image.decode().then(() => image); };
  async function open(one: Featured) {
    const art = await load(one.art as string);
    shots.set(one.id, paint!.shot(art, art.naturalWidth, art.naturalHeight));
    if (one.logo) {
      const logo = await load(one.logo); solidOf(logo);
      signs.set(one.id, paint!.sign(logo, logo.naturalWidth, logo.naturalHeight));
    } else {
      // A name in letters is a window as well.
      const room = new OffscreenCanvas(1024, 256), pen = room.getContext('2d')!; await document.fonts.ready;
      pen.font = '800 200px Inter'; const size = Math.min(200, (200 * 1000) / pen.measureText(one.name).width); pen.font = `800 ${size}px Inter`; pen.textBaseline = 'middle'; pen.fillStyle = 'white'; pen.fillText(one.name, 0, 128);
      signs.set(one.id, paint!.sign(room, 1024, 256));
    }
  }

  const put = (node: HTMLElement | null | undefined, { x = 0, y = 0, there, blur = 0, scale = 1 }: Put) => {
    if (!node) return;
    const { style } = node, still = there >= 1 && !x && !y && scale === 1;
    style.opacity = still ? '' : there.toFixed(4); style.translate = x || y ? `${x.toFixed(2)}px ${y.toFixed(2)}px` : ''; style.scale = scale === 1 ? '' : scale.toFixed(4); style.filter = blur > 0.05 && there > 0 ? `blur(${blur.toFixed(2)}px)` : '';
    style.visibility = there <= 0 ? 'hidden' : '';
  };
  const words = (id: string) => header?.querySelector<HTMLElement>(`[data-words="${CSS.escape(id)}"]`);
  const write = (id: string, [name, rest]: readonly [Put, Put]) => { const on = words(id); put(on?.querySelector<HTMLElement>('.name'), name); put(on?.querySelector<HTMLElement>('.rest'), rest); };

  /** The logo that comes, where it will stand. Asked until it is there: a slow page draws it a moment later. */
  function find(id: string) {
    const on = words(id)?.querySelector('.name'), own = signs.get(id); if (!on || !own) return;
    const logo = on.querySelector('img') ?? on, [x, y, w, h] = boxOf(logo) as [number, number, number, number]; if (w < 2) return;
    return { ...own, box: logo === on ? [x, y + h / 2 - w / 8, w, w / 4] : [x, y, w, h] };
  }
  /** Everything as it is at this moment. */
  function draw() {
    if (!paint || !canvas || !header || !ready) return;
    const from = titles[shown]!, d = going?.d ?? 1, to = titles[going?.to ?? at(shown + 1)]!, of = (i: number) => shots.get(titles[at(i)]!.id)!;
    if (going && way.shader === 'name') sign ??= find(to.id);
    paint.draw({
      shader: way.shader, p: going ? p : 0, d, from: held ?? shots.get(from.id)!, to: shots.get(to.id)!, behind: of(shown - d), beyond: of(shown + 2 * d),
      ground: getComputedStyle(header).getPropertyValue('--canvas').trim(), corner: 20, card, ages: [age.get(from.id) ?? 0, age.get(to.id) ?? 0], sign,
      // by hand: more than this and nobody sees it in something that moves
    }, Math.min(devicePixelRatio, 1.5));
    if (going) { const now = way.words(p, d, header.clientWidth); write(from.id, now.old); write(to.id, now.next); if (past !== p > 0.5) past = p > 0.5; }
    if (veil) veil.style.opacity = going && way.veil ? way.veil(p).toFixed(4) : '';
  }

  let halt: (() => void) | undefined, queue = 0, clock: Clock | undefined, ends = 1;
  const boxOf = (node: Element) => { const a = node.getBoundingClientRect(), b = canvas!.getBoundingClientRect(); return [a.left - b.left, a.top - b.top, a.width, a.height]; };
  /** Gets ready to go that way. Nothing has moved yet. */
  function begin(d: 1 | -1) {
    const film = header?.querySelector<HTMLVideoElement>('.film video');
    // The last frame of its trailer is what leaves.
    if (film && phase === 'trailer' && film.readyState > 1 && film.currentTime > 0 && paint) held = paint.shot(film, film.videoWidth, film.videoHeight, title.trailer?.part);
    card = corner ? boxOf(corner) : undefined;
    going = { to: at(shown + d), d }; p = 0; past = false; sign = undefined; phase = 'picture';
    const to = titles[going.to]!; age.set(to.id, 0);
    void tick().then(draw);
    draw();
  }
  function done(there: boolean) {
    halt?.(); halt = undefined; clock = undefined;
    const old = going; if (held) { paint?.drop(held); held = undefined; }
    if (there && old) { write(titles[old.to]!.id, [{ there: 1 }, { there: 1 }]); shown = old.to; } else write(title.id, [{ there: 1 }, { there: 1 }]);
    going = undefined; p = 0; past = false; draw();
    if (queue) { const d = Math.sign(queue) as 1 | -1; queue -= d; go(d); } else if (way.live) alive();
  }
  /** Lets go of it, to there or back again. */
  function run(to: 0 | 1, speed = 0) {
    halt?.(); ends = to;
    const { on } = way;
    if (typeof on === 'string') { clock = springClock(on); clock.set(p); clock.to(to, canvas!, speed); }
    halt = link.run((dt) => {
      if (!going) return false;
      const by = dt * (slow ? 0.2 : 1) * (queue ? 2.5 : 1); let more: boolean;
      if (clock) { more = clock.step(by); p = clock.value; } else { p += ((ends ? 1 : -1) * by) / (on as number); more = ends ? p < 1 : p > 0; p = Math.min(1, Math.max(0, p)); }
      older(by);
      if (!more) { halt = undefined; queueMicrotask(() => done(!!ends)); p = ends; }
      draw();
      return more;
    }, { places: false });
  }
  function go(d: 1 | -1) { if (!ready) return; if (going) { if (ends && halt) queue = Math.max(-2, Math.min(2, queue + d)); return; } halt?.(); begin(d); run(1); }
  /** by hand: as long as the slow camera needs to get all the way in, in seconds */
  const IN = 14;
  const older = (dt: number) => { if (way.live) for (const one of slots) age.set(one.id, (age.get(one.id) ?? 0) + dt / IN); };
  function alive() { halt?.(); halt = link.run((dt) => { if (going || !way.live) return false; if (insight && !stopped) { older(dt); draw(); } return true; }, { places: false }); }

  // By hand. Halfway it turns round without letting go.
  let far = 0;
  function hand(by: number) {
    if (!ready || !header || halt && going) return;
    far += by; const d = far < 0 ? 1 : -1; if (!far) return;
    if (!going || going.d !== d) { halt?.(); halt = undefined; begin(d); }
    p = Math.min(1, Math.abs(far) / (header.clientWidth * (way.shader === 'strip' ? 1 : 0.7))); draw();
  }
  function letGo(speed: number) {
    if (!going || halt) { far = 0; return; }
    // by hand: a third of the way, or a quick flick
    const on = Math.sign(-far) === going.d ? -Math.sign(far) * speed * Math.sign(going.d) : 0, wide = header!.clientWidth;
    far = 0; run(p > 0.33 || on > 350 ? 1 : 0, on / wide);
  }

  const watch: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop, sight = new IntersectionObserver(([one]) => { insight = one!.intersectionRatio >= 0.3; }, { threshold: [0, 0.3] });
    const size = resized(() => { const style = getComputedStyle(node); narrow = node.clientWidth < 2 * parseFloat(style.getPropertyValue('--size-panel')) + parseFloat(style.getPropertyValue('--space-section')); requestAnimationFrame(draw); }, node);
    sight.observe(node);
    node.addEventListener('focusin', (event) => { keyed = (event.target as Element).matches(':focus-visible'); }, { signal });
    node.addEventListener('focusout', () => queueMicrotask(() => { if (!node.contains(document.activeElement)) keyed = false; }), { signal });
    let down: { x: number; y: number; id: number; last: number; time: number; speed: number; drags: boolean } | undefined;
    node.addEventListener('pointerdown', (event) => { if (event.button || (event.target as Element).closest('button, a, [data-next]')) return; down = { x: event.clientX, y: event.clientY, id: event.pointerId, last: event.clientX, time: event.timeStamp, speed: 0, drags: false }; }, { signal });
    node.addEventListener('pointermove', (event) => {
      if (!down || event.pointerId !== down.id) return;
      if (!down.drags) { const x = Math.abs(event.clientX - down.x); if (x < moves.swipes || x < Math.abs(event.clientY - down.y)) return; down.drags = true; down.last = event.clientX; node.setPointerCapture(down.id); }
      const by = event.clientX - down.last, dt = Math.max(1, event.timeStamp - down.time);
      down.speed = 0.6 * down.speed + (0.4 * by * 1000) / dt; down.last = event.clientX; down.time = event.timeStamp; hand(by);
    }, { signal });
    for (const end of ['pointerup', 'pointercancel'] as const) node.addEventListener(end, (event) => { if (down?.drags) letGo(event.timeStamp - down.time > waits.rests ? 0 : down.speed); down = undefined; }, { signal });
    let quiet: ReturnType<typeof setTimeout> | undefined, rests: ReturnType<typeof setTimeout> | undefined, spent = false;
    node.addEventListener('wheel', (event) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault(); clearTimeout(quiet); quiet = setTimeout(() => { spent = false; }, waits.quiet);
      if (spent || (going && halt)) { spent = true; return; }
      hand(-event.deltaX);
      const over = () => { spent = true; letGo(0); };
      clearTimeout(rests); if (going && p > 0.45) over(); else rests = setTimeout(over, waits.opens);
    }, { signal, passive: false });
    return () => { stop.abort(); sight.disconnect(); size(); clearTimeout(quiet); clearTimeout(rests); };
  };
  const source: Attachment<HTMLCanvasElement> = (node) => untrack(() => {
    canvas = node; paint = painter(node); let here = true;
    const leave = glass?.()?.addSource(node, () => {});
    void Promise.all(titles.map(open)).then(() => { if (!here) return; ready = true; draw(); if (way.live) alive(); });
    return () => { here = false; halt?.(); leave?.(); };
  });
  $effect(() => { void way; untrack(() => { if (!ready) return; if (going) { queue = 0; done(false); } age.clear(); draw(); if (way.live) alive(); }); });

  // Whose turn it is, as the kit has it.
  let turn = $state.raw<ReturnType<typeof takeTurn>>();
  $effect(() => { void shown; phase = 'picture'; const mine = takeTurn({ hold: untrack(() => hold) * 1000, trailer: () => trailers, phase: (now) => (phase = now), next: () => go(1) }); turn = mine; return () => mine.end(); });
  $effect(() => turn?.running(ready && insight && !stopped && !keyed && !going && !menu()));
</script>

{#snippet wide(along: 'to right')}
  <div class="dark" style:background={letting('to top', dark.wide.start)}></div>
  <div class="dark" style:background={letting('to top', dark.wide.middle)} style:mask-image={letting(along, dark.across.middle)}></div>
  <div class="dark" style:background={letting('to top', dark.wide.end)} style:mask-image={letting(along, dark.across.end)}></div>
{/snippet}

<header class:narrow bind:this={header} aria-label={title.name} {@attach watch}>
  <div class="scene">
    <div class="world" aria-hidden="true">
      <canvas {@attach source}></canvas>
      {#if trailers && title.trailer && !going}{#key title.id}<Trailer src={title.trailer.src!} part={title.trailer.part} play={phase === 'trailer' && insight && !stopped} onplay={() => turn?.playing()} onend={() => turn?.ended()} onfail={() => turn?.ended()} />{/key}{/if}
    </div>
    <div class="veil" bind:this={veil}>
      <div class="haze"><div class="veiled">{#if blurs.none}<Shade edge={narrow ? 'bottom' : 'left'} />{:else}<Soft edge={narrow ? 'bottom' : 'left'} words />{/if}</div></div>
      <Plane>{#if narrow}<div class="dark" style:background={letting('to top', dark.foot)}></div>{:else}{@render wide('to right')}{/if}</Plane>
    </div>
  </div>
  <Plane>
    <div class="on">
      <div class="says">{#each slots as one (one.id)}
        <div class="words" data-words={one.id} inert={one.id !== title.id} style:visibility={one.id === title.id || ready ? undefined : 'hidden'}>
          <div class="name"><Title name={one.name} logo={one.logo} as="h1" /></div>
          <div class="rest">
            {#if one.facts?.length}<div class="facts">{#each one.facts as fact (factSays(fact))}<Text quiet>{factSays(fact)}</Text>{/each}</div>{/if}
            {#if one.story && !narrow}<Text as="p" role="read" lines={2}>{one.story}</Text>{/if}
          </div>
        </div>
      {/each}</div>
      <div class="does">
        <div class="can">{@render actions(near)}</div>
        <div class="aside">
          <div class="note"><Swap id={near.note && near.id} what={near.note}>{#snippet children(note)}<Text lines={2}>{note}</Text>{/snippet}</Swap></div>
          <div class="turns"><Arrow way="back" label="Previous" onclick={() => go(-1)} /><Button bare material="none" icon="pause" label="Pause" pressed={stopped} whenOn={{ icon: 'play', label: 'Play' }} onclick={() => { stopped = !stopped; }} /><Arrow way="on" label="Next" onclick={() => go(1)} /></div>
        </div>
      </div>
    </div>
    {#if way.waits && ready}<div class="next" data-next style:opacity={going ? 0 : 1} inert={!!going}><div {@attach motion.focus(() => !going || going.d < 0)}><div {@attach (node) => { corner = node; return () => { corner = undefined; }; }}><Card shape="wide" size="small" art={next.art} name={`Next: ${next.name}`} onclick={() => go(1)} /></div></div></div>{/if}
  </Plane>
</header>

<!-- As in the kit's Hero, but for the corner. -->
<style>
  header { position: relative; height: var(--size-hero); touch-action: pan-y; cursor: grab; user-select: none; -webkit-user-select: none; }
  header:active { cursor: grabbing; }
  .scene { position: absolute; inset: 0; }
  .world { position: absolute; inset: 0 0 0 calc(-1 * var(--space-section)); overflow: hidden; }
  canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; }
  .on { position: absolute; inset: 0; display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr); gap: var(--space-edge); padding: var(--space-edge); pointer-events: none; }
  .says { min-height: 0; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
  .words { grid-area: 1 / 1; display: grid; align-content: end; gap: var(--space-gap); max-width: var(--width-read); }
  .name { transform-origin: 0 100%; }
  .rest { display: grid; gap: var(--space-gap); }
  .narrow :is(.words, .rest) { gap: var(--space-nest); }
  .facts { display: flex; flex-wrap: wrap; gap: var(--space-gap); font: var(--text-body); height: 1lh; overflow: hidden; }
  .facts > :global(*) { white-space: nowrap; }
  .does, .can, .aside, .turns { display: flex; align-items: center; gap: var(--space-gap); min-height: var(--size-control); }
  .does { pointer-events: auto; }
  .can, .turns { flex: none; }
  .aside, .note { flex: 1; min-width: 0; }
  .narrow .does { flex-direction: column; align-items: stretch; }
  .narrow .can { gap: var(--space-nest); }
  .narrow .aside { flex: none; }
  .veil { position: absolute; inset: 0 0 0 calc(-1 * var(--space-section)); pointer-events: none; }
  .haze { --over: var(--space-section); position: absolute; inset: 0 auto 0 0; width: calc((100% - var(--space-section)) * 0.6 + var(--space-section)); }
  .narrow .haze { --over: 0px; inset: auto 0 0; width: 100%; height: calc(100% * 0.52); }
  .veiled { position: absolute; inset: 0 0 0 var(--over); }
  .narrow .veiled { inset: 0; }
  .dark { position: absolute; inset: 0 0 calc(-1 * var(--space-nest)) var(--space-section); }
  .next { position: absolute; inset: auto var(--space-edge) calc(var(--space-edge) + var(--size-control) + var(--space-edge)) auto; }
  .narrow .next { inset: calc(2 * var(--space-edge) + var(--size-control)) var(--space-edge) auto auto; }
</style>
