<!--
  A picture to every edge with words standing on the foot of it, and what you can do. One title, or a few that take turns:
  its picture, its trailer without a sound, its picture once more, and on to the next.
  It waits while it is out of sight, while something covers it or a side is open, and while someone is at it.
  It also stands further down between the rows: across the whole page, or as a card, a few of them in a row.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import Look from '../elements/Look.svelte';
  import { firstOf, missed } from '../elements/missing';
  import Options from '../elements/Options.svelte';
  import Text from '../elements/Text.svelte';
  import Title from '../elements/Title.svelte';
  import Trailer from '../elements/Trailer.svelte';
  import Waiting from '../elements/Waiting.svelte';
  import { useAnswer } from '../materials/answer.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { nearScreen } from '../materials/near';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import { softened } from '../materials/softer';
  import Material from '../materials/liquid-glass/Material.svelte';
  import { blurs, drawn, fade, letting, onPicture } from '../materials/materials';
  import Plane from '../materials/Plane.svelte';
  import Shade from '../materials/Shade.svelte';
  import Soft from '../materials/Soft.svelte';
  import Sky from '../effects/Sky.svelte';
  import Swap from '../materials/Swap.svelte';
  import { useWhole } from '../materials/whole.svelte';
  import { moves, lasts, waits } from '../tokens/hands';
  import { useAside } from './aside.svelte';
  import { useDialogs } from './dialogs.svelte';
  import type { Featured } from './featured';
  import { useAnyMenu } from './menus.svelte';
  import { useRow } from './row.svelte';
  import { takeTurn, type Phase } from './turn';

  let { titles, shown = $bindable(0), place = 'top', covered = false, full = false, hold = lasts.glance, menu: offers, onopen, onplace, actions, row }: {
    /** What it shows. With more than one they take turns, in this order. */
    titles: Featured[];
    /** Which of them, counted from 0. */
    shown?: number;
    /** On top of the page, or between its rows. `across` runs to both edges of the page and is for one title. A `card` stands in a `Section`, alone or with others, and answers like every `Card`: glass eases in over it, it lifts, and the ones beside it step back. Between the rows only pictures are shown, no trailers. */
    place?: 'top' | 'across' | 'card';
    /** Something lies over it, like a film or an open search. Everything in it waits. */
    covered?: boolean;
    /** As high as the screen, for a page that has nothing under it, like one that did not load. */
    full?: boolean;
    /** How long a picture stays, before its trailer and after it, in seconds. */
    hold?: number;
    /** `Cell`s, on a right click or a long press. The same ones as behind the More button in `actions`. */
    menu?: Snippet;
    /** What a press anywhere on it does, for one between the rows. The same as its main button. */
    onopen?: (title: Featured) => void;
    /** Where a trailer is, in seconds, a few times a second and when it stops, to hand to the next place that shows this title. */
    onplace?: (id: string, seconds: number) => void;
    /** The `Button`s for a title: the main one first, on clear glass, then icons without glass. */
    actions?: Snippet<[title: Featured]>;
    /** A row of its own at its foot, on the same picture: a `Section` with `Card`s, like the episodes or more like it. For `across`, which grows by it. */
    row?: Snippet;
  } = $props();
  const link = useLink(), menu = useAnyMenu(), dialogs = useDialogs(), motion = useMotion(), side = useAside();
  const title = $derived(titles[Math.min(shown, titles.length - 1)]);

  // Between the rows it answers like a card. One that runs off both sides of the page has no edge to lift by, so it stays as it is, and only what is on it answers.
  const top = $derived(place === 'top'), card = $derived(place === 'card'), pressed = $derived(!top && !!onopen);
  const whole = useWhole(() => card && pressed), answer = useAnswer(() => pressed, () => false);
  let over = $state(false), near = $state(false), offered = $state(false);
  /** Glass costs for as long as it is there, so further down it only is when it is about to be seen. */
  const made = $derived(top || near);
  /** Hears how far the blur under the words goes on past the picture, see `drawn`. */
  let spill = $state(0);
  const past = (node: HTMLElement) => resized(() => { spill = parseFloat(getComputedStyle(node).getPropertyValue('--over')) || 0; }, node);
  const { dark } = onPicture;
  const attend: Attachment<HTMLElement> = (node) => { const past = pointed(node, (is) => { over = is; }), gone = nearScreen(node, (is) => { near = is; }); return () => { past(); gone(); }; };

  let narrow = $state(false), insight = $state(false), front = $state(true), keyed = $state(false), still = $state(link.still);
  // A card has the look of every card. Its menu has the pointer while it is open, so the card stays as it was until that is gone.
  const id = $props.id(), beside = useRow();
  const used = $derived(card && pressed && (over || keyed || offered)), back = $derived(card && beside?.at !== undefined && beside.at !== id);
  $effect(() => { const is = used; untrack(() => beside?.point(id, is)); });
  $effect(() => () => beside?.point(id, false));
  /** Stopped by hand, or let go by hand although the person asked for less movement. */
  let stopped = $state(false), asked = $state(false), sound = $state(false);
  let phase = $state<Phase>('picture'), broken = $state<string[]>([]), failed = $state<string[]>([]);
  let turn = $state.raw<ReturnType<typeof takeTurn>>();
  const here = $derived(insight && front && !covered && !side.near && (!still || asked));
  const paused = $derived(stopped || (still && !asked) || phase === 'done');
  const artsOf = (one?: Featured) => (typeof one?.art === 'string' ? [one.art] : one?.art ?? []);
  /** The first of its pictures that is not known to be missing. `broken` is read so that one that fails here moves it on. */
  const art = $derived.by(() => { void broken.length; const all = title?.sky ? [] : artsOf(title); return all[firstOf(all)]; });
  /** The title with the one picture that is shown of it. */
  const pictured = $derived(title && { ...title, art });
  const trailer = $derived(top && title && !failed.includes(title.id) ? title.trailer : undefined);
  const any = $derived(top && titles.some((one) => one.trailer)), scenic = $derived(titles.some((one) => artsOf(one).length || one.sky));
  /** The line beside the buttons is there for every title or for none, so the buttons never move. */
  const aside = $derived(titles.length > 1 || any || (!card && titles.some((one) => one.note)));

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
  $effect(() => turn?.running(here && !stopped && !keyed && !(menu() || !!dialogs?.top)));
  $effect(() => { if (phase === 'trailer' && !trailer?.src && !trailer?.wait) turn?.ended(); });

  // A menu or the keyboard keeps its title until it is let go.
  let later = 0, leaving = 0;
  async function step(by: number) {
    if (titles.length < 2) return;
    if ((menu() || !!dialogs?.top)) { later = by; return; }
    const mine = ++leaving, to = (shown + by + titles.length) % titles.length, next = titles[to];
    // The next one only comes when its pictures can be drawn at once.
    await Promise.all([artsOf(next)[firstOf(artsOf(next))], next.logo].filter((src) => src !== undefined).map((src) => { const image = new Image(); image.src = src; return image.decode().catch(() => {}); }));
    if (mine !== leaving) return;
    if ((menu() || !!dialogs?.top)) later = by; else shown = to;
  }
  $effect(() => { if (!(menu() || !!dialogs?.top) && later) { const by = later; later = 0; untrack(() => void step(by)); } });
  $effect(() => () => { leaving++; });

  function flip() {
    if (!paused) return void (stopped = true);
    stopped = false; asked = true;
    if (phase === 'done') turn?.again();
  }

  const watch: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop, calm = matchMedia('(prefers-reduced-motion: reduce)');
    // by hand: less of it in sight and nobody is looking at it
    const sight = new IntersectionObserver((entries) => { const last = entries.at(-1)!; insight = last.isIntersecting && last.intersectionRatio >= 0.3; }, { threshold: [0, 0.3] });
    const size = resized(() => { const style = getComputedStyle(node); narrow = node.clientWidth < 2 * parseFloat(style.getPropertyValue('--size-panel')) + parseFloat(style.getPropertyValue('--space-section')); }, node);
    sight.observe(node);
    const look = () => { front = !document.hidden; };
    look();
    document.addEventListener('visibilitychange', look, { signal });
    calm.addEventListener('change', () => { still = calm.matches; asked = false; }, { signal });
    // Someone who got here with the keyboard has the time to press something.
    node.addEventListener('focusin', (event) => { keyed = (event.target as Element).matches(':focus-visible'); }, { signal });
    // A button that goes away while it has the keyboard says so in the middle of being taken down, so this waits for that.
    node.addEventListener('focusout', () => queueMicrotask(() => { if (!node.contains(document.activeElement)) keyed = false; }), { signal });
    // Two fingers sideways, or a swipe, goes to the next one.
    let far = 0, held = false, quiet: ReturnType<typeof setTimeout> | undefined, start: { x: number; y: number } | undefined;
    node.addEventListener('wheel', (event) => {
      if (titles.length < 2 || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      clearTimeout(quiet); quiet = setTimeout(() => { held = false; far = 0; }, waits.quiet);
      if (held) return;
      far += event.deltaX;
      if (Math.abs(far) > moves.turns) { held = true; void step(Math.sign(far)); }
    }, { signal, passive: false });
    node.addEventListener('touchstart', ({ touches: [one, two] }) => { start = two ? undefined : { x: one.clientX, y: one.clientY }; }, { signal, passive: true });
    node.addEventListener('touchend', ({ changedTouches: [one] }) => {
      if (!start) return;
      const x = one.clientX - start.x, y = one.clientY - start.y;
      start = undefined;
      if (Math.abs(x) > moves.turns && Math.abs(x) > 2 * Math.abs(y)) void step(-Math.sign(x));
    }, { signal, passive: true });
    return () => { stop.abort(); clearTimeout(quiet); sight.disconnect(); size(); };
  };
  /** How high the row in it is. */
  const holds: Attachment<HTMLElement> = (node) => {
    const on = node.closest('header')!, stop = resized(() => on.style.setProperty('--more', `${node.offsetHeight}px`), node);
    return () => { stop(); on.style.removeProperty('--more'); };
  };
  const focus = (at?: string): Attachment<HTMLImageElement> => (node) => { if (at) node.style.objectPosition = at; };
</script>

{#snippet veil()}
  {#if made}
  <!-- The blur and the dark the words stand on, as in Everyday Coast's hero. Under the words the picture keeps its light, loses its detail and ends in a sharp edge. On the other side it runs into the page. -->
  <div class="veil">
    {#if scenic}<div class="haze" {@attach past}>{#if blurs.none || !blurs.progressive}<div class="veiled">{#if blurs.none}<Shade edge={narrow ? 'bottom' : 'left'} />{:else}<Soft edge={narrow ? 'bottom' : 'left'} words />{/if}</div>{:else}<Material class="coastal-veil" options={drawn('blur', narrow ? 'bottom' : 'left', undefined, undefined, 1, { words: true, over: spill })} />{/if}</div>{/if}
    <!-- Over the blur, on a sheet of its own, or the blur would show the dark a second time. -->
    <Plane>
      {#if card}<div class="dark" style:background={fade('bottom', 'var(--fill-shade)')}></div>
      {:else if !scenic}<div class="dark" style:background={letting('to top', dark.none)}></div>
      {:else if narrow}<div class="dark" style:background={letting('to top', dark.foot)}></div>
      {:else}
        <div class="dark" style:background={letting('to top', dark.wide.start)}></div>
        <div class="dark" style:background={letting('to top', dark.wide.middle)} style:mask-image={letting('to right', dark.across.middle)}></div>
        <div class="dark" style:background={letting('to top', dark.wide.end)} style:mask-image={letting('to right', dark.across.end)}></div>
      {/if}
    </Plane>
  </div>
  {/if}
{/snippet}

{#snippet scene()}
  <div class="scene" data-corner={card ? '' : undefined} data-body={card ? '' : undefined} data-lg-rides={card ? '' : undefined}>
  <!-- Under the blur and the dark, all of it only to look at. A picture is told it may wait before it is told where it is: Safari's engine starts on the address at once. -->
  <div class="world" aria-hidden="true">
    <Swap id={title.id} what={art || title.sky ? undefined : title} by="fade">{#snippet children(one)}<Shade glow={one.tint ?? 'var(--info)'} />{/snippet}</Swap>
    <div class="sky"><Swap id={title.sky ? 'sky' : art} what={art || title.sky ? pictured : undefined} by="fade">{#snippet children(one)}{#if one.sky}<Sky weather={one.sky} moves={!side.near} />{:else}<img loading={top ? undefined : 'lazy'} decoding="async" src={one.art} alt="" draggable="false" onerror={() => { missed(one.art!); broken = [...broken, one.art!]; }} {@attach focus(one.focus)} {@attach softened} />{/if}{/snippet}</Swap></div>
    {#each loaded as one (one.id)}
      {@const mine = one.id === title.id}
      <Trailer src={one.trailer!.src!} part={one.trailer!.part} wait={one.trailer!.wait} from={one.trailer!.from} {sound} play={mine && phase === 'trailer' && here && !stopped} stays={mine && phase === 'trailer' && !stopped && side.near && !side.there}
        onplay={() => { visible.add(one.id); if (mine) turn?.playing(); }} onend={() => { if (mine) turn?.ended(); }} onfail={() => { failed = [...failed, one.id]; drop(one.id); }}
        onplace={(seconds) => onplace?.(one.id, seconds)} ongone={() => { visible.delete(one.id); if (one.id !== title.id || phase === 'after' || phase === 'done') drop(one.id); }} />
    {/each}
  </div>
  {#if !card}{@render veil()}{/if}
  </div>
{/snippet}

{#snippet body()}
<header class:narrow class:railed={side.rail} data-place={place} aria-label={title!.name} {@attach watch} {@attach !top && attend} {@attach card && whole} {@attach motion.share('--full', () => full, 'refocus')}>
  {#if card}<Look shape="wide" near={used} held={answer.steps > 2} aside={back} under={veil}>{@render scene()}</Look>{:else}{@render scene()}{/if}
  <Plane>
  {#if pressed}<button class="open" type="button" data-corner={card ? '' : undefined} data-lg-whole data-tint={card ? '' : undefined} data-answer={card ? undefined : Math.max(answer.steps, Number(over))} {@attach answer.watch} aria-label={title!.name} tabindex={actions ? -1 : undefined} onclick={() => onopen!(title!)}></button>{/if}
  <div class="on">
    <div class="says"><Swap id={title.id} what={title}>{#snippet children(one)}
      <div class="words">
        {#if one.loading}<Waiting as="words" label={one.name} />{:else}
        {#if one.path}<Text as="p" quiet>{one.path}</Text>{/if}
        <Title name={one.name} logo={one.logo} as={top ? 'h1' : card ? 'h3' : 'h2'} />
        {#if one.facts?.length}<div class="facts">{#each one.facts as fact (fact)}<Text quiet>{fact}</Text>{/each}</div>{/if}
        <!-- by hand: lines of the story -->
        {#if one.story && (!narrow || one.sky)}<div class="story"><Text as="p" role="read" lines={3}>{one.story}</Text></div>{/if}
        {/if}
      </div>
    {/snippet}</Swap></div>
    <div class="does">
      {#if title.loading}<div class="can"><Waiting as="buttons" label={title.name} /></div>{:else if actions}<div class="can">{#if made}{@render actions(title)}{/if}</div>{/if}
      {#if aside}<div class="aside">
      <div class="note"><Swap id={title.note && title.id} what={title.note}>{#snippet children(note)}<Text lines={2}>{note}</Text>{/snippet}</Swap></div>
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
  </div>
  {#if row && place === 'across'}<div class="more" {@attach holds}>{@render row()}</div>{/if}</Plane>
</header>
{/snippet}

{#if title}{#if offers}<Options label={title.name} menu={offers} onopen={(is) => (offered = is)}>{@render body()}</Options>{:else}{@render body()}{/if}{/if}

<style>
  header { --copy: var(--width-copy); --more: 0px; --full: 0; position: relative; height: calc(var(--size-hero) + max(0px, 100svh - var(--size-hero)) * var(--full)); }
  [data-place='across'] { height: calc(var(--width-name) + var(--more)); }
  /* As wide as a wide card would be at that height, and never wider than the page has room for. */
  [data-place='card'] { --outer-card: var(--size-panel); --wide: min(100vw - 2 * var(--space-edge), var(--size-panel) * var(--shape-wide)); width: var(--wide); height: var(--size-panel); pointer-events: auto; }
  /* In a `Look`, which is as wide as what stands in it. */
  [data-place='card'] .scene { position: relative; inset: auto; width: var(--wide); height: var(--size-panel); }
  .scene { position: absolute; inset: 0; }
  .scene[data-corner], .open { --corner: var(--radius); --side: var(--size-panel); }
  .scene[data-corner] { overflow: hidden; }
  .open { position: absolute; inset: 0; padding: 0; border: 0; cursor: pointer; pointer-events: auto; }
  .open:not([data-tint]) { background: none; }
  /* It goes on past the side of the screen where the blur is, so the blur has something real to blur there. */
  .world { position: absolute; inset: 0 0 0 calc(-1 * var(--space-section)); overflow: hidden; }
  .sky { position: absolute; inset: 0; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .on { position: absolute; inset: 0 0 var(--more); display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr); gap: var(--space-edge); padding: var(--space-edge); pointer-events: none; }
  /* As far from the foot as from the sides, and from the buttons, which keep that themselves. */
  .more { position: absolute; inset: auto 0 0; padding-block-end: var(--space-edge); pointer-events: auto; }
  /* Clear of a `Rail`, which the picture goes on under. */
  .railed .on { padding-inline-end: calc(2 * var(--space-edge) + var(--size-control)); }
  [data-place='card'] .on { gap: var(--space-gap); padding: var(--space-gap); }
  .says { min-height: 0; }
  .words { display: grid; align-content: end; gap: var(--space-gap); height: 100%; max-width: var(--copy); pointer-events: auto; }
  /* What is under the words and between the buttons is pressed. */
  .open ~ .on :is(.words, .does) { pointer-events: none; }
  .open ~ .on .can > :global(*) { pointer-events: auto; }
  .narrow .words { gap: var(--space-nest); }
  /* One line, and whatever would start a second one is not there. */
  .facts { display: flex; flex-wrap: wrap; column-gap: var(--space-gap); font: var(--text-body); height: 1lh; overflow: hidden; }
  .facts > :global(*) { white-space: nowrap; }
  .story { text-wrap: pretty; }
  /* Always as high, whatever the note says: beside the buttons, or on a line of its own where that is too narrow. */
  .does, .can, .aside, .turns { display: flex; align-items: center; gap: var(--space-gap); min-height: var(--size-control); }
  .does { pointer-events: auto; }
  .can, .turns { flex: none; }
  .aside, .note { flex: 1; min-width: 0; }
  .narrow .does { flex-direction: column; align-items: stretch; }
  .narrow .aside { flex: none; }
  /* The blur goes on past the left of the picture by a section's space, and so does the picture, so there is something real to blur there. */
  .veil { position: absolute; inset: 0 0 0 calc(-1 * var(--space-section)); pointer-events: none; }
  /* by hand: as far as the words of a hero reach, measured from Everyday Coast */
  .haze { --over: var(--space-section); position: absolute; inset: 0 auto 0 0; width: calc((100% - var(--space-section)) * 0.6 + var(--space-section)); }
  /* by hand: the same, on a phone */
  .narrow .haze { --over: 0px; inset: auto 0 0; width: 100%; height: calc(100% * 0.52); }
  /* The card cuts it off, so it goes on past every side, or a lifted card shows a sharp line where the blur ends first. */
  [data-place='card'].narrow .haze { --over: var(--space-nest); right: calc(-1 * var(--space-nest)); bottom: calc(-1 * var(--space-nest)); width: auto; }
  /* The dark or the plain blur in its place: all of its curve is in sight, so it leaves out what is past the screen. */
  .veiled { position: absolute; inset: 0 0 0 var(--over); }
  .narrow .veiled { inset: 0; }
  .haze > :global(.coastal-veil) { width: 100%; height: 100%; }
  /* It goes on a little under the picture, or a blur over both picks up a line of light where they end together. */
  .dark { position: absolute; inset: 0 0 calc(-1 * var(--space-nest)) var(--space-section); }
</style>
