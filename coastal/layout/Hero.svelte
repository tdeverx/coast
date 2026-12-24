<!--
  A picture to every edge with words standing on the foot of it, and what you can do. One title, or a few that take turns:
  its picture, its trailer without a sound, its picture once more, and on to the next.
  It waits while it is out of sight, while something covers it, and while someone is at it.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { darkFor, lightUnder } from '../elements/light';
  import Button from '../elements/Button.svelte';
  import Text from '../elements/Text.svelte';
  import Title from '../elements/Title.svelte';
  import Trailer from '../elements/Trailer.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import Material from '../materials/liquid-glass/Material.svelte';
  import { drawn } from '../materials/materials';
  import { resized } from '../materials/resized';
  import Plane from '../materials/Plane.svelte';
  import Shade from '../materials/Shade.svelte';
  import Swap from '../materials/Swap.svelte';
  import type { Featured } from './featured';
  import { useAnyMenu } from './menus.svelte';
  import { takeTurn, type Phase } from './turn';

  let { titles, shown = $bindable(0), covered = false, hold = 5, onplace, actions }: {
    /** What it shows. With more than one they take turns, in this order. */
    titles: Featured[];
    /** Which of them, counted from 0. */
    shown?: number;
    /** Something lies over it, like a film or an open search. Everything in it waits. */
    covered?: boolean;
    /** How long a picture stays, before its trailer and after it, in seconds. */
    hold?: number;
    /** Where a trailer is, in seconds, a few times a second and when it stops, to hand to the next place that shows this title. */
    onplace?: (id: string, seconds: number) => void;
    /** The `Button`s for a title: the main one first, on clear glass, then icons without glass. */
    actions?: Snippet<[title: Featured]>;
  } = $props();
  const link = useLink(), menu = useAnyMenu(), motion = useMotion();
  const title = $derived(titles[Math.min(shown, titles.length - 1)]);

  let narrow = $state(false), insight = $state(false), front = $state(true), keyed = $state(false), still = $state(link.still);
  /** Stopped by hand, or let go by hand although the person asked for less movement. */
  let stopped = $state(false), asked = $state(false), sound = $state(false);
  let phase = $state<Phase>('picture'), broken = $state<string[]>([]), failed = $state<string[]>([]);
  let turn = $state.raw<ReturnType<typeof takeTurn>>();
  const here = $derived(insight && front && !covered && (!still || asked));
  const paused = $derived(stopped || (still && !asked) || phase === 'done');
  const art = $derived(title?.art && !broken.includes(title.art) ? title.art : undefined);
  const trailer = $derived(title && !failed.includes(title.id) ? title.trailer : undefined);
  const any = $derived(titles.some((one) => one.trailer)), scenic = $derived(titles.some((one) => one.art));
  /** The line beside the buttons is there for every title or for none, so the buttons never move. */
  const aside = $derived(titles.length > 1 || any || titles.some((one) => one.note));

  /** How much dark the words need on this picture. Most need none beside the blur. */
  let dark = $state(0);
  $effect(() => {
    if (!art) return void (dark = 0);
    let mine = true;
    void lightUnder(art).then((light) => { if (mine) dark = Math.round(darkFor(light) * 10) / 10; });
    return () => { mine = false; };
  });

  // The one that counts, and one that is still on its way out.
  let loaded = $state.raw<Featured[]>([]);
  const visible = new Set<string>();
  const drop = (id: string) => { visible.delete(id); loaded = loaded.filter((one) => one.id !== id); };
  $effect(() => {
    const now = title, wanted = !!trailer?.src && here && (phase === 'picture' || phase === 'trailer');
    untrack(() => {
      const kept = loaded.filter((one) => one.id === now?.id || visible.has(one.id)).map((one) => (one.id === now?.id ? now : one));
      loaded = wanted && !kept.some((one) => one.id === now.id) ? [...kept, now] : kept;
    });
  });

  // One turn for one title. The same title with something new about it goes on.
  const which = $derived(title?.id);
  $effect(() => {
    if (which === undefined) return;
    phase = 'picture';
    const mine = takeTurn({ hold: untrack(() => hold) * 1000, trailer: () => !!(trailer?.src || trailer?.wait), phase: (now) => (phase = now), next: () => void step(1) });
    turn = mine;
    return () => mine.end();
  });
  $effect(() => turn?.running(here && !stopped && !keyed && !menu()));
  $effect(() => { if (phase === 'trailer' && !trailer?.src && !trailer?.wait) turn?.ended(); });

  // A menu or the keyboard keeps its title until it is let go.
  let later = 0, leaving = 0;
  async function step(by: number) {
    if (titles.length < 2) return;
    if (menu()) { later = by; return; }
    const mine = ++leaving, to = (shown + by + titles.length) % titles.length, next = titles[to];
    // The next one only comes when its pictures can be drawn at once.
    await Promise.all([next.art, next.logo].filter((src) => src !== undefined).map((src) => { const image = new Image(); image.src = src; return image.decode().catch(() => {}); }));
    if (mine !== leaving) return;
    if (menu()) later = by; else shown = to;
  }
  $effect(() => { if (!menu() && later) { const by = later; later = 0; untrack(() => void step(by)); } });
  $effect(() => () => { leaving++; });

  function flip() {
    if (!paused) return void (stopped = true);
    stopped = false; asked = true;
    if (phase === 'done') turn?.again();
  }

  const watch: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop, calm = matchMedia('(prefers-reduced-motion: reduce)');
    const sight = new IntersectionObserver((entries) => { const last = entries.at(-1)!; insight = last.isIntersecting && last.intersectionRatio >= 0.3; }, { threshold: [0, 0.3] });
    const size = resized(() => { narrow = node.clientWidth < 2 * parseFloat(getComputedStyle(node).getPropertyValue('--size-panel')); }, node);
    sight.observe(node);
    const look = () => { front = !document.hidden; };
    look();
    document.addEventListener('visibilitychange', look, { signal });
    calm.addEventListener('change', () => { still = calm.matches; asked = false; }, { signal });
    // Someone who got here with the keyboard has the time to press something.
    node.addEventListener('focusin', (event) => { keyed = (event.target as Element).matches(':focus-visible'); }, { signal });
    node.addEventListener('focusout', () => { keyed = false; }, { signal });
    // Two fingers sideways, or a swipe, goes to the next one.
    let far = 0, held = false, quiet: ReturnType<typeof setTimeout> | undefined, start: { x: number; y: number } | undefined;
    node.addEventListener('wheel', (event) => {
      if (titles.length < 2 || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      clearTimeout(quiet); quiet = setTimeout(() => { held = false; far = 0; }, 220);
      if (held) return;
      far += event.deltaX;
      if (Math.abs(far) > 45) { held = true; void step(Math.sign(far)); }
    }, { signal, passive: false });
    node.addEventListener('touchstart', ({ touches: [one, two] }) => { start = two ? undefined : { x: one.clientX, y: one.clientY }; }, { signal, passive: true });
    node.addEventListener('touchend', ({ changedTouches: [one] }) => {
      if (!start) return;
      const x = one.clientX - start.x, y = one.clientY - start.y;
      start = undefined;
      if (Math.abs(x) > 45 && Math.abs(x) > 2 * Math.abs(y)) void step(-Math.sign(x));
    }, { signal, passive: true });
    return () => { stop.abort(); clearTimeout(quiet); sight.disconnect(); size(); };
  };
  const focus = (at?: string): Attachment<HTMLImageElement> => (node) => { if (at) node.style.objectPosition = at; };
</script>

{#if title}
<header class:narrow aria-label={title.name} {@attach watch}>
  <!-- Under the blur and the dark, all of it only to look at. -->
  <div class="world" aria-hidden="true">
    <Swap id={title.id} what={art ? undefined : title} by="fade">{#snippet children(one)}<Shade glow tint={one.tint ?? 'var(--info)'} />{/snippet}</Swap>
    <div class="sky"><Swap id={art} what={art ? title : undefined} by="fade">{#snippet children(one)}<img src={one.art} alt="" draggable="false" onerror={() => (broken = [...broken, one.art!])} {@attach focus(one.focus)} />{/snippet}</Swap></div>
    {#each loaded as one (one.id)}
      {@const mine = one.id === title.id}
      <Trailer src={one.trailer!.src!} part={one.trailer!.part} wait={one.trailer!.wait} from={one.trailer!.from} {sound} play={mine && phase === 'trailer' && here && !stopped}
        onplay={() => { visible.add(one.id); if (mine) turn?.playing(); }} onend={() => { if (mine) turn?.ended(); }} onfail={() => { failed = [...failed, one.id]; drop(one.id); }}
        onplace={(seconds) => onplace?.(one.id, seconds)} ongone={() => { visible.delete(one.id); if (one.id !== title.id || phase === 'after' || phase === 'done') drop(one.id); }} />
    {/each}
    {#if scenic}<div class="veil"><Material class="coastal-veil" options={drawn('blur', narrow ? 'bottom' : 'left', undefined, undefined, 1, true)} /></div>{/if}
    <!-- Over the blur, on a sheet of its own, or the blur would show the dark a second time. -->
    <Plane>
      {#if scenic}<div class="dark"><Swap id={narrow ? 'foot' : `corner ${dark}`} what={narrow ? { share: 1 } : dark ? { share: dark } : undefined} by="fade">{#snippet children(one)}<Shade pool={!narrow} edge="bottom" words="foot" solid share={one.share} />{/snippet}</Swap></div>{/if}
      <div class="foot"><Shade edge="bottom" words="end" solid /></div>
      {#if narrow}<div class="foot low"><Shade edge="bottom" words="end" solid /></div>{/if}
      {#if scenic && narrow}<div class="top"><Shade edge="top" words="end" /></div>{/if}
    </Plane>
  </div>
  <Plane><div class="on">
    <div class="says"><Swap id={title.id} what={title}>{#snippet children(one)}
      <div class="words">
        {#if one.path}<Text as="p" quiet>{one.path}</Text>{/if}
        <Title name={one.name} logo={one.logo} />
        {#if one.facts?.length}<div class="facts">{#each one.facts as fact (fact)}<Text quiet>{fact}</Text>{/each}</div>{/if}
        {#if one.story && !narrow}<div class="story"><Text as="p" role="read">{one.story}</Text></div>{/if}
      </div>
    {/snippet}</Swap></div>
    <div class="does">
      {#if actions}<div class="can">{@render actions(title)}</div>{/if}
      {#if aside}<div class="aside">
      <div class="note">{#if title.note}<Text>{title.note}</Text>{/if}</div>
      {#if titles.length > 1 || any}
        <div class="turns">
          {#if titles.length > 1}<Button bare material="none" icon="left" label="Previous" onclick={() => void step(-1)} />{/if}
          <Button bare material="none" icon="pause" label="Pause" pressed={paused} whenOn={{ icon: 'play', label: 'Play' }} onclick={flip} />
          {#if any}<Button bare material="none" icon="muted" label="Sound" pressed={sound} whenOn={{ icon: 'volume', label: 'Mute' }} disabled={!trailer} onclick={() => (sound = !sound)} />{/if}
          {#if titles.length > 1}<Button bare material="none" icon="right" label="Next" onclick={() => void step(1)} />{/if}
        </div>
      {/if}
      </div>{/if}
    </div>
  </div></Plane>
</header>
{/if}

<style>
  header { --copy: calc(var(--size-panel) * 1.75); position: relative; height: var(--size-hero); }
  /* It goes on past the side of the screen where the blur is, so the blur has something real to blur there. */
  .world { position: absolute; inset: 0 0 0 calc(-1 * var(--space-section)); overflow: hidden; }
  .sky, .dark { position: absolute; inset: 0; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .veil { position: absolute; inset: 0 auto 0 0; width: calc((100% - var(--space-section)) * 0.6 + var(--space-section)); }
  .narrow .veil { inset: auto 0 0; width: 100%; height: calc(100% * 0.52); }
  .dark { left: var(--space-section); }
  .narrow .dark { top: calc(100% * 0.18); }
  .veil > :global(.coastal-veil) { width: 100%; height: 100%; }
  .foot { position: absolute; inset: auto 0 calc(-1 * var(--space-nest)); height: calc(100% * 0.42); }
  .low { height: calc(100% * 0.22); }
  /* For what stands in the bar. */
  .top { position: absolute; inset: 0 0 auto; height: calc(var(--size-control) * 2.5); }
  .on { position: absolute; inset: 0; display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr); gap: var(--space-edge); padding: var(--space-edge); }
  .says { min-height: 0; }
  .words { display: grid; align-content: end; gap: var(--space-gap); height: 100%; max-width: var(--copy); pointer-events: auto; }
  .narrow .words { gap: var(--space-nest); }
  /* One line, and whatever would start a second one is not there. */
  .facts { display: flex; flex-wrap: wrap; column-gap: var(--space-gap); font: var(--text-body); height: 1lh; overflow: hidden; }
  .facts > :global(*) { white-space: nowrap; }
  .story > :global(.text) { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; text-wrap: pretty; }
  /* Always as high, whatever the note says: beside the buttons, or on a line of its own where that is too narrow. */
  .does, .can, .aside, .turns { display: flex; align-items: center; gap: var(--space-gap); min-height: var(--size-control); }
  .does { pointer-events: auto; }
  .can, .turns { flex: none; }
  .aside, .note { flex: 1; min-width: 0; }
  .narrow .does { flex-direction: column; align-items: stretch; }
  .narrow .aside { flex: none; }
  .note > :global(.text) { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
</style>
