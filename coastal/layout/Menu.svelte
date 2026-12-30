<!--
  Choices and actions that come up next to what was pressed. `Button`, `Cell` and `Options` open one by themselves, and `Frame` draws it in the menu layer.
  A cell with a menu of its own opens that on top, as wide and in the same glass, and the one it came from goes under it.
-->
<script lang="ts">
  import { tick, untrack, type Snippet } from 'svelte';
  import Cell from '../elements/Cell.svelte';
  import Cells from '../elements/Cells.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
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
  const { slide, fade, follow } = useMotion(), link = useLink();
  /** One menu of the pile. `from` is the line that opened it, which gets the keyboard back. */
  type Level = { id: number; label: string; cells: Snippet; here: boolean; from?: HTMLElement };
  let levels = $state.raw<Level[]>(untrack(() => [{ id: 0, label, cells, here: true }])), made = 0;
  // Drawn away first, like the whole menu, so that it has somewhere to come from.
  let come = $state.raw<number[]>([0]);
  const live = $derived(levels.filter((one) => one.here)), level = $derived(live.at(-1)!);
  /** How many lie on top of it. */
  const under = (one: Level) => (one.here ? live.length - 1 - live.indexOf(one) : 0);
  let box = $state<HTMLDivElement>(), shown = $state(false), above = $state(false);
  // Drawn away first, so that it has somewhere to come from.
  $effect(() => { shown = here; });
  $effect(() => {
    if (here) return;
    if (box?.contains(document.activeElement)) returns?.focus({ preventScroll: true });
    let passed = 0;
    return link.run((dt) => { passed += dt; if (!link.still && passed < 2 * motions.carry.response) return true; ongone(); return false; }, { places: false });
  });

  const items = () => [...(box?.querySelectorAll<HTMLElement>('.sheet:not([inert]) :is([role^="menuitem"], button, a, input, [role="slider"], [role="switch"]):not(:disabled, [aria-disabled="true"], [tabindex="-1"])') ?? [])];
  /** Back to the one under it, or to one further down. What lay on top goes, and the line that opened it has the keyboard again. */
  const back = (to = live.at(-2)) => {
    if (!to || to === level) return;
    const at = live.indexOf(to), line = live[at + 1]?.from;
    levels = levels.map((one) => (one.here && live.indexOf(one) > at ? { ...one, here: false } : one));
    void tick().then(() => (line?.isConnected ? line : box?.querySelector<HTMLElement>('.sheet:not([inert]) .list'))?.focus({ preventScroll: true }));
  };
  const gone = (id: number) => { levels = levels.filter((one) => one.id !== id); come = come.filter((one) => one !== id); };
  provideInside({
    enter: (name, inner) => {
      const id = ++made, at = document.activeElement;
      levels = [...levels, { id, label: name, cells: inner, here: true, from: at instanceof HTMLElement && box?.contains(at) ? at : undefined }];
      void tick().then(() => { come = [...come, id]; return tick(); }).then(() => (items()[0] ?? box?.querySelector<HTMLElement>('.sheet:not([inert]) .list'))?.focus({ preventScroll: true }));
    },
    close: () => onleave(),
  });
  $effect(() => {
    if (!shown) return;
    // Once it can be seen: the chosen one, or the first.
    void tick().then(() => {
      const all = items();
      (all.find((item) => item.getAttribute('aria-checked') === 'true') ?? all[0] ?? box?.querySelector<HTMLElement>('.list'))?.focus({ preventScroll: true });
    });
  });

  /** Under what opened it, or over it where there is more room. What does not fit there moves over what opened it, so it is all to see for as long as the screen is high enough. */
  function place() {
    if (!box) return;
    const at = from(), style = getComputedStyle(box), edge = parseFloat(style.getPropertyValue('--space-edge'));
    const gap = 'width' in at ? parseFloat(style.getPropertyValue('--space-nest')) : 0, round = 2 * parseFloat(style.getPropertyValue('--space-tight'));
    const { x, y, width: wide, height: high } = { width: 0, height: 0, ...('width' in at ? { x: at.x, y: at.y, width: at.width, height: at.height } : at) };
    // What a phone keeps for itself counts as edge too.
    const own = getComputedStyle(box.previousElementSibling!), head = Math.max(edge, parseFloat(own.paddingTop) || 0), foot = Math.max(edge, parseFloat(own.paddingBottom) || 0);
    const under = innerHeight - y - high - gap - foot, over = y - gap - head, room = Math.max(0, innerHeight - head - foot);
    // By all there is to show: the glass is still small while it comes.
    const tall = Math.max(0, ...[...box.querySelectorAll<HTMLElement>('.layer:not([data-goes]) .list')].map((list) => list.scrollHeight)) + round;
    // Decided once, so it does not jump while it grows.
    if (opened === undefined) { above = tall > under && over > under; opened = tall; }
    // From the side of the screen it is nearer to, or from the end of a line that is wider than it.
    const end = wide > box.offsetWidth || x + wide / 2 > innerWidth / 2;
    const left = Math.max(edge, Math.min(innerWidth - edge - box.offsetWidth, end ? x + wide - box.offsetWidth : x));
    /** How far one this high stands from the side of the screen it grows away from. */
    const stands = (height: number) => Math.max(above ? foot : head, Math.min(innerHeight - (above ? head : foot) - Math.min(height, room), above ? innerHeight - y + gap : y + high + gap));
    const put = (name: string, value: number | undefined) => (value === undefined ? box!.style.removeProperty(name) : box!.style.setProperty(name, `${value}px`));
    put('left', left);
    put('top', above ? undefined : stands(opened));
    put('bottom', above ? stands(opened) : undefined);
    put('--room', room);
    // One on top that is higher glides to where it fits, and back when it goes.
    shift = (stands(tall) - stands(opened)) * (above ? -1 : 1);
  }
  let opened: number | undefined, shift = $state(0);
  $effect(() => { void live; void tick().then(place); });
  const keepPlace = (node: HTMLElement) => {
    const still = resized(place, node), stop = new AbortController();
    addEventListener('scroll', place, { capture: true, passive: true, signal: stop.signal });
    addEventListener('resize', place, { signal: stop.signal });
    // What was pressed can stop being pressable while it saves, and the browser then takes the focus out of the menu. The keys still belong to it.
    window.addEventListener('keydown', (event) => { if (here && document.activeElement === document.body) key(event); }, { signal: stop.signal });
    untrack(place);
    return () => { still(); stop.abort(); };
  };

  let typed = '', last = 0;
  function key(event: KeyboardEvent) {
    const target = event.target as HTMLElement, writes = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
    if (event.key === 'Tab') return onleave();
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    const deeper = live.length > 1;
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
    <div class="pile" {@attach follow('--shift', () => shift, 'push')}>
      {#each levels as one (one.id)}
        {@const lies = under(one)}
        <div class="layer" data-goes={one.here ? undefined : ''} {@attach slide(() => one.here && come.includes(one.id), 'push', { gone: () => gone(one.id) })}>
          <div class="arrives" {@attach fade(() => one.here && come.includes(one.id), 'push')}>
            <!-- A press on what still shows of one underneath goes back to it. What is in it is out of reach then, so the press lands here. -->
            <!-- svelte-ignore a11y_click_events_have_key_events (Escape and the left arrow go back too) -->
            <div class="lies" role="presentation" onclick={(event) => { if (lies && event.target === event.currentTarget) back(one); }} {@attach follow('--under', () => lies, 'push', '')}>
              <div class="sheet" inert={one !== level}>
                <Cells disabled={one !== level}>
                  <div class="list" role="menu" tabindex="-1" aria-label={one.label}>
                    {#if one.id}<Cell icon="left" label={one.label} keeps onclick={() => back()} />{/if}
                    {@render one.cells()}
                  </div>
                </Cells>
              </div>
            </div>
          </div>
        </div>
      {/each}
    </div>
  </div>
</div>

<style>
  .beside { position: absolute; inset: 0; padding-block: env(safe-area-inset-top) env(safe-area-inset-bottom); }
  .here { pointer-events: auto; }
  .menu { --room: 100svh; position: absolute; width: max-content; visibility: hidden; translate: 0 calc(-1 * var(--space-gap)); pointer-events: auto; }
  .above { translate: 0 var(--space-gap); }
  .come { opacity: 0; visibility: hidden; }
  /* All of them in one place, each as wide as the widest. */
  .pile { --shift: 0px; display: grid; translate: 0 var(--shift); }
  .layer { grid-area: 1 / 1; align-self: start; min-width: 0; visibility: hidden; translate: 0 var(--space-gap); }
  .above .layer { align-self: end; translate: 0 calc(-1 * var(--space-gap)); }
  .arrives { opacity: 0; visibility: hidden; }
  /* Under another it steps back towards what opened the menu, one `nest` for each on top of it, and gets a little smaller as a whole, with everything in it. Its lines are as quiet as any that cannot be used. */
  /* by hand: the smaller part is a `nest` less wide, over the width of a menu */
  .lies { --under: 0; transform-origin: top; scale: calc(1 - var(--under) * 0.035); translate: 0 calc(var(--under) * -1 * var(--space-nest)); }
  .above .lies { transform-origin: bottom; translate: 0 calc(var(--under) * var(--space-nest)); }
  /* No grid: there a row is never less than nothing high, and a `Divider` would take room between two lines. */
  .list {
    display: flex;
    flex-direction: column;
    gap: var(--space-tight);
    min-width: min(calc(var(--width-half) + var(--size-control)), var(--width-page) - 2 * var(--space-tight));
    max-width: min(var(--size-panel), var(--width-page) - 2 * var(--space-tight));
    max-height: calc(var(--room) - 2 * var(--space-tight));
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
  }
  /* The glass of a button at the end of a line is drawn a little past it, and the list would slide sideways to show that. */
  .list > :global(*) { flex-shrink: 0; overflow-x: clip; }
</style>
