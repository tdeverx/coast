<!--
  Choices and actions that come up next to what was pressed. `Button`, `Cell` and `Options` open one by themselves, and `Frame` draws it in the menu layer.
  A cell with a menu of its own goes one deeper in the same glass, which glides to its new size.
-->
<script lang="ts">
  import { tick, untrack, type Snippet } from 'svelte';
  import Cell from '../elements/Cell.svelte';
  import Cells from '../elements/Cells.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import Swap from '../materials/Swap.svelte';
  import { motions } from '../tokens/motion';
  import { waits } from '../tokens/hands';
  import { provideInside } from './menus.svelte';
  import { resized } from '../materials/resized';

  let { label, cells, from, here, returns, onleave, ongone }: {
    /** For a screen reader. */
    label: string;
    /** What is in it: `Cell`s, and a line of `Button`s in one. */
    cells: Snippet;
    /** What it stands next to, or a point. */
    from: () => DOMRect | { x: number; y: number };
    /** It is wanted. Without it, it goes. */
    here: boolean;
    /** Gets the keyboard back. */
    returns?: HTMLElement;
    /** Something was chosen, or it was sent away. */
    onleave: () => void;
    /** It is out of sight. */
    ongone: () => void;
  } = $props();
  const { slide, fade } = useMotion(), link = useLink();
  type Level = { label: string; cells: Snippet };
  let levels = $state.raw<Level[]>(untrack(() => [{ label, cells }]));
  const level = $derived(levels.at(-1)!);
  let box = $state<HTMLDivElement>(), shown = $state(false), above = $state(false);
  // Drawn away first, so that it has somewhere to come from.
  $effect(() => { shown = here; });
  $effect(() => {
    if (here) return;
    if (box?.contains(document.activeElement)) returns?.focus({ preventScroll: true });
    let passed = 0;
    return link.run((dt) => { passed += dt; if (!link.still && passed < 2 * motions.carry.response) return true; ongone(); return false; }, { places: false });
  });

  const items = () => [...(box?.querySelectorAll<HTMLElement>('.slot:not([inert]) :is([role^="menuitem"], button, a, input, [role="slider"], [role="switch"]):not(:disabled, [aria-disabled="true"], [tabindex="-1"])') ?? [])];
  const back = () => { levels = levels.slice(0, -1); };
  provideInside({ enter: (name, inner) => { levels = [...levels, { label: name, cells: inner }]; }, close: () => onleave() });
  $effect(() => {
    if (!shown) return;
    // Once it can be seen: the chosen one, or the first.
    void tick().then(() => {
      const all = items();
      (all.find((item) => item.getAttribute('aria-checked') === 'true') ?? all[0] ?? box?.querySelector<HTMLElement>('.list'))?.focus({ preventScroll: true });
    });
  });

  /** Under what opened it, or over it where there is more room, and always on the screen. */
  function place() {
    if (!box) return;
    const at = from(), style = getComputedStyle(box), edge = parseFloat(style.getPropertyValue('--space-edge'));
    const gap = 'width' in at ? parseFloat(style.getPropertyValue('--space-nest')) : 0;
    const { x, y, width: wide, height: high } = { width: 0, height: 0, ...('width' in at ? { x: at.x, y: at.y, width: at.width, height: at.height } : at) };
    const under = innerHeight - y - high - gap - edge, over = y - gap - edge;
    // Decided once, so it does not jump while it grows.
    // By all there is to show: the glass is still small while it comes.
    if (!placed) above = (box.querySelector('.list')?.scrollHeight ?? 0) + 2 * parseFloat(style.getPropertyValue('--space-tight')) > under && over > under;
    placed = true;
    // From the side of the screen it is nearer to, or from the end of a line that is wider than it.
    const end = wide > box.offsetWidth || x + wide / 2 > innerWidth / 2;
    const left = Math.max(edge, Math.min(innerWidth - edge - box.offsetWidth, end ? x + wide - box.offsetWidth : x));
    const put = (name: string, value: number | undefined) => (value === undefined ? box!.style.removeProperty(name) : box!.style.setProperty(name, `${value}px`));
    put('left', left);
    put('top', above ? undefined : y + high + gap);
    put('bottom', above ? innerHeight - y + gap : undefined);
    put('--room', Math.max(0, above ? over : under));
  }
  let placed = false;
  const keepPlace = (node: HTMLElement) => {
    const still = resized(place, node), stop = new AbortController();
    addEventListener('scroll', place, { capture: true, passive: true, signal: stop.signal });
    addEventListener('resize', place, { signal: stop.signal });
    place();
    return () => { still(); stop.abort(); };
  };

  let typed = '', last = 0;
  function key(event: KeyboardEvent) {
    const target = event.target as HTMLElement, writes = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
    if (event.key === 'Tab') return onleave();
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    const deeper = levels.length > 1;
    if (event.key === 'Escape' || (event.key === 'ArrowLeft' && deeper && !writes && !event.defaultPrevented)) {
      if (deeper) back(); else onleave();
    } else if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    else if (step) {
      const all = items(), at = all.indexOf(target);
      all[(at + step + all.length) % all.length]?.focus();
    } else if (writes) return;
    else if (event.key === 'Home') items()[0]?.focus();
    else if (event.key === 'End') items().at(-1)?.focus();
    else if (event.key === 'ArrowRight' && target.getAttribute('aria-haspopup')) target.click();
    else if (event.key.length === 1 && event.key !== ' ') {
      // Typing goes to what starts with it.
      typed = event.timeStamp - last > waits.settles ? event.key : typed + event.key;
      last = event.timeStamp;
      items().find((item) => item.textContent?.trim().toLowerCase().startsWith(typed.toLowerCase()))?.focus();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }
</script>

<!-- The first press beside it only sends it away. -->
<div class="beside" class:here role="presentation" onpointerdown={onleave} oncontextmenu={(event) => { event.preventDefault(); onleave(); }}></div>
<div class="menu" class:above role="presentation" bind:this={box} inert={!here} onkeydown={key} {@attach keepPlace} {@attach slide(() => shown, 'carry')}>
  <div class="come" {@attach fade(() => shown, 'carry')}>
    <Cells>
      <Swap id={String(levels.length)} what={level} fit>
        {#snippet children(now)}
          <div class="list" role="menu" tabindex="-1" aria-label={now.label}>
            {#if now !== levels[0]}<Cell icon="left" label={now.label} keeps onclick={back} />{/if}
            {@render now.cells()}
          </div>
        {/snippet}
      </Swap>
    </Cells>
  </div>
</div>

<style>
  .beside { position: absolute; inset: 0; }
  .here { pointer-events: auto; }
  .menu { --room: 100svh; position: absolute; width: max-content; visibility: hidden; translate: 0 calc(-1 * var(--space-gap)); pointer-events: auto; }
  .above { translate: 0 var(--space-gap); }
  .come { opacity: 0; visibility: hidden; }
  .list {
    display: grid;
    gap: var(--space-tight);
    width: max-content;
    min-width: min(calc(var(--width-half) + var(--size-control)), 100vw - 2 * var(--space-edge) - 2 * var(--space-tight));
    max-width: min(var(--size-panel), 100vw - 2 * var(--space-edge) - 2 * var(--space-tight));
    max-height: calc(var(--room) - 2 * var(--space-tight));
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
  }
</style>
