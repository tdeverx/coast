<!--
  Something that opens over the page, like the page of a title. The page under it is never left: it stays as far down as it was, and closing this shows it again.
  How it opens is one option, from the whole screen to a small one that comes out of what was pressed. Put one over another to go further in.
-->
<script module lang="ts">
  /** `focus` comes into focus where it is. `push` comes from the right, `sheet` from the foot. `window` stands in the middle. `grow` and `peek` come out of what was pressed, one to the whole screen and one to a card with room for a row. */
  export type OpensAs = 'focus' | 'push' | 'sheet' | 'window' | 'grow' | 'peek';
</script>
<script lang="ts" generics="T extends string | number | boolean | object">
  import { onMount, tick, untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import { resized } from '../materials/resized';
  import Shade from '../materials/Shade.svelte';
  import Swap from '../materials/Swap.svelte';
  import { motions } from '../tokens/motion';
  import { screen } from '../tokens/screen';
  import Edge from './Edge.svelte';
  import { handKeys } from './keyboard';
  let { as, open, label, id, what, covered = false, above = false, half = false, reel, from, art, list, foot, onclose, onback, onstep, ongone, children }: {
    as: OpensAs;
    /** While it goes back it is still drawn, until `ongone`. */
    open: boolean;
    /** What it is about, for a screen reader. */
    label: string;
    /** Which one it shows. Another one slides in over it, and one it came past goes back. How far down each was is kept. */
    id: string;
    /** What is handed to `children`, `list` and `foot`. */
    what: T;
    /** Something further in lies over it. It waits, and steps back where the way it opens has that. */
    covered?: boolean;
    /** Leaves the strip along the foot free, for what stands there in another layer. */
    above?: boolean;
    /** For `sheet`: it comes up to the middle of the screen, and goes on to the top once someone scrolls in it or presses its grip. */
    half?: boolean;
    /** Each thing in it is one screen, like a `full` `Hero`, and it always comes to rest on one. It starts `at` this one, counted from 0, and `onreach` hears where it came to rest. */
    reel?: { at: number; onreach: (at: number) => void };
    /** For `grow` and `peek`: the picture that was pressed. It is asked again on the way back, since it may have moved. Without it this comes up where it is. */
    from?: () => HTMLElement | null | undefined;
    /** The picture on top of it, which the small one turns into on the way. */
    art?: string;
    /** Stands down the left side and scrolls by itself, like the row it came out of. Not on a phone. */
    list?: Snippet<[what: T]>;
    /** Stays put along the foot, and the rest scrolls away under it. */
    foot?: Snippet<[what: T]>;
    /** Someone wants back to what is under it: a press beside it, a finger that pushes it away, or its button. */
    onclose: () => void;
    /** It shows something further in: the way back in its corner. */
    onback?: () => void;
    /** For `window`: the one before and the one after, with a button on either side. */
    onstep?: (by: number) => void;
    /** It is out of sight. The moment to take it off the stage. */
    ongone?: () => void;
    /** Draws one, the hero first. Hears whether it is the one that counts. */
    children: Snippet<[what: T, here: boolean]>;
  } = $props();
  const { share, fade, focus, follow, swipe } = useMotion(), link = useLink(), { over, under } = motions.push;
  const springs = $derived(as === 'grow' || as === 'peek'), whole = $derived(as === 'focus' || as === 'push' || as === 'grow');
  let element = $state<HTMLElement>(), home = $state<HTMLElement>(), body = $state<HTMLElement>(), flier = $state<HTMLElement>();
  // It is made away first, so that it has somewhere to come from.
  let set = $state(false), pulled = $state(0), there = $state(false), small = $state.raw<string>();
  const here = $derived(set && open ? 1 - pulled : 0);
  /** The one that shows it small gives way while this is out. */
  let gave: HTMLElement | null | undefined;
  const give = (to: HTMLElement | null | undefined) => { if (gave && gave !== to) gave.style.opacity = ''; if (to) to.style.opacity = '0'; gave = to; };
  onMount(() => {
    const before = document.activeElement as HTMLElement | null, at = from?.();
    small = at?.querySelector('img')?.currentSrc;
    if (at && home?.parentElement) {
      // A small one opens round what was pressed, and stays there.
      const { x, y, width, height } = at.getBoundingClientRect();
      home.parentElement.style.setProperty('--x', `${(x + width / 2).toFixed(2)}px`);
      home.parentElement.style.setProperty('--y', `${(y + height / 2).toFixed(2)}px`);
    }
    queueMicrotask(() => { set = true; });
    handKeys(() => element, () => open);
    return () => { give(undefined); if (before?.isConnected) handKeys(() => before); };
  });

  /** It came all the way up. */
  let raised = $state(false), low = 0;
  let out = 0, back = 0;
  const clamp = (share: number) => Math.min(1, Math.max(0, share));
  /** Written down in the same step as everything else that moves, or the glass would see it a moment later. */
  function place() {
    if (!body || !home || as === 'focus') return;
    const { style } = body;
    style.visibility = out ? 'visible' : '';
    if (as === 'push') { style.opacity = '1'; style.translate = `${(((1 - out) * over - back * under) * 100).toFixed(3)}%`; return; }
    if (as === 'sheet') {
      style.opacity = '1';
      // One under another steps up and gets a little smaller, like a menu does.
      // by hand: about the middle, since its own foot is past the screen
      style.translate = `0 calc(${((1 - out + out * low * 0.4) * 100).toFixed(3)}% - ${back.toFixed(4)} * var(--space-gap))`;
      // by hand: the same as in Menu
      style.scale = back ? (1 - back * 0.035).toFixed(4) : '';
      return;
    }
    if (as === 'window') { style.opacity = clamp(out).toFixed(4); style.translate = `0 calc(${(1 - out).toFixed(4)} * var(--space-edge))`; return; }
    const at = from?.(), room = home.getBoundingClientRect(), first = at?.isConnected && at.offsetWidth ? at.getBoundingClientRect() : undefined;
    give(out > 0 && first ? at : undefined);
    // All there after a quarter of the way when nothing shows it small, or it would only pop up.
    style.opacity = clamp(first ? 1 : out).toFixed(4);
    if (!first || out === 1) for (const name of ['left', 'top', 'right', 'bottom', 'width', 'height']) style.removeProperty(name);
    else {
      const box = home.parentElement!.getBoundingClientRect(), way = (from: number, to: number) => `${(from + (to - from) * out).toFixed(2)}px`;
      style.right = style.bottom = 'auto';
      style.left = way(first.x - box.x, room.x - box.x);
      style.top = way(first.y - box.y, room.y - box.y);
      style.width = way(first.width, room.width);
      style.height = way(first.height, room.height);
    }
    if (!flier) return;
    const top = body.querySelector<HTMLElement>('header')?.offsetHeight ?? room.height;
    flier.style.height = first ? `${(first.height + (top - first.height) * clamp(out)).toFixed(2)}px` : '';
    // by hand: it turns into the large picture in the first half, and makes way for the words in the last third
    flier.style.opacity = first ? clamp((1 - out) * 3).toFixed(4) : '0';
    const large = flier.lastElementChild as HTMLElement;
    large.style.opacity = clamp(out * 2).toFixed(4);
  }
  const gone = () => { if (set && !open) { give(undefined); ongone?.(); } };
  const comes = share('--out', () => here, 'push', { gone, hear: (now) => { out = now; there = now > 0.5; place(); } });
  const rises = share('--low', () => half && !raised, 'push', { hear: (now) => { low = now; place(); } });
  const steps = share('--back', () => covered, 'push', { hear: (now) => { back = now; place(); } });
  const sharp = focus(() => set && open, 'refocus', { came: () => { there = true; }, gone });
  const away = $derived(swipe((far) => { pulled = far; }, () => (onback ?? onclose)(), 'right')), down = $derived(swipe((far) => { pulled = far; }, () => onclose(), 'down'));

  /** How far down each one was. */
  const tops = new Map<string, number>();
  let views: HTMLElement[] = [];
  const keep = (): Attachment<HTMLElement> => (node) => {
    const mine = untrack(() => id), stop = new AbortController();
    views.push(node);
    const first = untrack(() => reel?.at ?? 0), screens = [...node.children] as HTMLElement[];
    node.scrollTop = tops.get(mine) ?? (first ? (screens[first]?.offsetTop ?? 0) : 0);
    let was = first;
    node.addEventListener('scroll', () => {
      if (!node.checkVisibility({ visibilityProperty: true })) return;
      tops.set(mine, node.scrollTop);
      if (node.scrollTop > 0) raised = true;
      if (!reel) return;
      const now = [...node.children].findIndex((one) => one instanceof HTMLElement && Math.abs(one.offsetTop - node.scrollTop) < one.offsetHeight / 2);
      if (now >= 0 && now !== was) reel.onreach(was = now);
    }, { passive: true, signal: stop.signal });
    return () => { stop.abort(); views = views.filter((one) => one !== node); };
  };
  /** Goes up to its hero, for when something further down changed what that shows. */
  export const top = () => void tick().then(() => { const view = views.at(-1); if (view) link.glideTo(view, () => 0); });

  let wide = $state(0), high = $state(0), stands = $state(0);
  const room: Attachment<HTMLElement> = (node) => resized(() => { wide = node.offsetWidth; high = node.offsetHeight; }, node);
  const measure: Attachment<HTMLElement> = (node) => { const stop = resized(() => { stands = node.offsetHeight; }, node); return () => { stop(); stands = 0; }; };
</script>

<section aria-label={label} tabindex="-1" inert={!open || covered} bind:this={element}>
  <Plane past><div class="behind" {@attach fade(() => here, 'push')}><Shade /></div></Plane>
  <!-- A press beside it goes back. The keyboard has Escape. -->
  <div class="beside" role="presentation" onclick={onclose}></div>
  <Plane past>
    <div class="screen" class:phone={screen.phone} class:above class:half data-as={as}>
      <div class="home" bind:this={home} {@attach room}></div>
      <div class="body" class:whole data-corner bind:this={body} {@attach as === 'focus' ? sharp : comes} {@attach steps} {@attach as === 'sheet' && rises} {@attach whole && away} {@attach follow('--full-wide', () => (wide || undefined), 'push')} {@attach follow('--full-high', () => (high || undefined), 'push')}>
        <div class="all" class:lists={list && !screen.narrow} class:footed={foot} {@attach follow('--stands', () => stands, 'push')}>
          {#if list && !screen.narrow}<div class="list">{@render list(what)}</div>{/if}
          <div class="levels"><Swap {id} {what} by="push">{#snippet children(what, now)}
            <!-- svelte-ignore a11y_no_noninteractive_tabindex (it scrolls, so the keyboard has to reach it) -->
            <div class="column" class:reels={reel} role="group" aria-label={label} tabindex="0" {@attach keep()}>{@render children(what, now && open && !covered)}</div>
          {/snippet}</Swap></div>
        </div>
        {#if springs && small && art}<div class="flier" aria-hidden="true" bind:this={flier}><img src={small} alt="" draggable="false" /><img class="large" src={art} alt="" draggable="false" /></div>{/if}
        {#if !whole}
          <div class="hand" role="presentation" onclick={() => { if (half) raised = !raised; }} {@attach down}><div class="grip"></div></div>
          <div class="corner"><Button bare material="clear" icon="close" label="Close" onclick={onclose} /></div>
          <div class="corner start" inert={!onback} {@attach focus(() => !!onback)}><Button bare material="clear" icon="left" label="Back" onclick={() => onback?.()} /></div>
        {/if}
      </div>
    </div>
  </Plane>
  {#if foot}
    <Edge at="bottom" by="focus" shade shown={open && there} {stands} />
    <Plane><div class="foot" class:above inert={!there} {@attach measure} {@attach focus(() => open && there)}>{@render foot(what)}</div></Plane>
  {/if}
  {#if onstep && !screen.narrow}<Plane><div class="steps" {@attach focus(() => open && there)}><Button bare icon="left" label="Previous" onclick={() => onstep(-1)} /><Button bare icon="right" label="Next" onclick={() => onstep(1)} /></div></Plane>{/if}
</section>

<style>
  section { position: absolute; inset: 0; outline: none; }
  .behind { position: absolute; inset: 0; opacity: 0; visibility: hidden; }
  .beside { position: absolute; inset: 0; pointer-events: auto; }
  /* The sheet goes on past the screen. What is on it keeps to the screen. */
  .screen { --x: calc(100% / 2); --y: calc(100% / 2); --clear: 0px; position: absolute; inset: var(--space-section); }
  .screen.above, .foot.above { --clear: calc(var(--size-control) + var(--space-gap)); --outer-foot: calc(var(--space-edge) + var(--clear)); }
  .home { visibility: hidden; }
  .home, .body { position: absolute; inset: 0; }
  .body {
    --out: 0; --low: 0; --full-wide: 100%; --full-high: 100%; --corner: var(--radius); --side: var(--size-panel);
    overflow: clip;
    background: var(--canvas);
    opacity: 0;
    visibility: hidden;
    pointer-events: auto;
    transform-origin: top;
    touch-action: pan-y;
  }
  /* The whole screen has no corners. */
  .whole { --corner: 0px; }
  [data-as='grow'] .body { --corner: calc(var(--radius) * max(0, 1 - var(--out))); }
  /* Under the strip along the top, so where you came from can be seen behind it. */
  [data-as='sheet'] > :is(.home, .body) { inset: var(--reach-blur) var(--space-section) calc(-1 * var(--space-section)); }
  [data-as='sheet'].phone > :is(.home, .body) { inset-inline: 0; }
  /* The room on either side is for its buttons. */
  [data-as='window'] > :is(.home, .body) { inset: var(--reach-blur) max(var(--reach-blur), (100% - var(--width-wide) - var(--size-panel)) / 2) calc(var(--space-section) + var(--clear)); }
  [data-as='window'].phone > :is(.home, .body) { inset: var(--reach-blur) var(--space-edge) calc(var(--space-edge) + var(--clear)); }
  /* With a picture as high as a large card, and room under that for a row. Round what was pressed, as far as the screen lets it. */
  [data-as='peek'] > :is(.home, .body) {
    --wide: min(100% - 2 * var(--space-edge), var(--size-panel) * var(--shape-wide));
    --high: min(100% - var(--reach-blur) - var(--space-edge) - var(--clear), var(--size-panel) + 2 * var(--size-dial) + var(--space-gap));
    inset: clamp(var(--reach-blur), var(--y) - var(--high) / 2, 100% - var(--high) - var(--space-edge) - var(--clear)) auto auto clamp(var(--space-edge), var(--x) - var(--wide) / 2, 100% - var(--wide) - var(--space-edge));
    width: var(--wide);
    height: var(--high);
  }
  /* The seasons stand under the name there, so a row is higher. */
  [data-as='peek'].phone > :is(.home, .body) { --high: min(100% - var(--reach-blur) - var(--space-edge) - var(--clear), var(--size-panel) + 2 * var(--size-dial) + var(--space-section) + var(--space-gap)); }
  /* As large as it will be from the start, and what it stands in shows more and more of it. */
  .all { --stands: 0px; position: absolute; inset: 0 auto auto calc(100% / 2); translate: calc(-100% / 2); width: var(--full-wide); height: var(--full-high); }
  /* Its hero ends where the foot begins, so no button of it is under that or in its blur. */
  .footed { --outer-hero: min(var(--size-hero), 100svh - var(--stands) - var(--space-section)); }
  /* What comes after the hero starts under the foot, so nothing shows through that until someone scrolls. */
  .footed .column > :global(header) { margin-block-end: var(--stands); }
  .levels, .list { position: absolute; inset: 0; overflow: clip; }
  .lists > .levels { left: var(--width-side); }
  .list { right: auto; width: var(--width-side); padding: var(--reach-blur) var(--space-edge); overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: none; box-sizing: border-box; }
  .column {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    gap: var(--space-section);
    padding-block-end: calc(var(--reach-blur) + var(--stands) + var(--clear));
    overflow: hidden auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
    touch-action: pan-y;
  }
  .screen:is([data-as='window'], [data-as='sheet']) .column { padding-block-end: calc(var(--space-section) + var(--clear)); }
  [data-as='sheet'].half .column { --outer-hero: var(--size-panel); padding-block-end: calc(2 * var(--space-section) + var(--clear)); }
  .screen .reels { display: block; padding-block-end: 0; scroll-snap-type: y mandatory; }
  .reels > :global(*) { scroll-snap-align: start; scroll-snap-stop: always; }
  /* A row in a small one is as low as in a side, so all of it is there. */
  [data-as='peek'] .column { --outer-card: var(--size-dial); --outer-hero: var(--size-panel); padding-block-end: var(--space-section); gap: var(--space-gap); }
  .flier { position: absolute; inset: 0 0 auto; height: 100%; overflow: hidden; pointer-events: none; }
  .flier img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  /* A hero goes on past its left side, for its blur, and so does this. */
  .flier .large { left: calc(-1 * var(--space-section)); width: calc(100% + var(--space-section)); }
  /* Only the strip along its top takes a finger, but it can be pulled as far as all of it is high. */
  .hand { position: absolute; inset: 0; clip-path: inset(0 0 calc(100% - var(--size-control)) 0); touch-action: none; }
  .grip { width: var(--size-control); height: var(--space-tight); margin: var(--space-nest) auto; border-radius: var(--radius-round); background: color-mix(in srgb, var(--ink) var(--opacity-rest), transparent); }
  .corner { position: absolute; top: var(--space-gap); right: var(--space-gap); }
  .start { right: auto; left: var(--space-gap); opacity: 0; visibility: hidden; }
  .foot { position: absolute; inset: auto 0 0; padding-block-end: calc(var(--space-edge) + var(--clear, 0px)); opacity: 0; visibility: hidden; pointer-events: auto; }
  .steps { position: absolute; inset: 0 max(var(--space-edge), (100% - var(--width-wide) - var(--size-panel)) / 2 - var(--size-control) - var(--space-gap)); display: flex; align-items: center; justify-content: space-between; opacity: 0; visibility: hidden; }
</style>
