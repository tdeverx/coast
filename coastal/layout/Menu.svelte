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
  /** How high the one on top is, which no one under it goes past. Each also knows how high it was when it was on top itself, to glide back to. */
  let high = $state(0), free = $state.raw<number[]>([0]);
  const own = new Map<number, number>();
  const listOf = (id: number) => box?.querySelector<HTMLElement>(`[data-level="${id}"] .list`);
  const keep = () => { const list = listOf(level.id); if (list) own.set(level.id, list.offsetHeight); };
  const loose = (id: number) => { if (!free.includes(id)) free = [...free, id]; };
  $effect(() => {
    const id = level.id;
    void tick().then(() => { const list = listOf(id); if (!list) return; high = list.scrollHeight; if (list.offsetHeight === list.scrollHeight) loose(id); });
  });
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
    keep();
    const at = live.indexOf(to), line = live[at + 1]?.from;
    levels = levels.map((one) => (one.here && live.indexOf(one) > at ? { ...one, here: false } : one));
    void tick().then(() => (line?.isConnected ? line : box?.querySelector<HTMLElement>('.sheet:not([inert]) .list'))?.focus({ preventScroll: true }));
  };
  const gone = (id: number) => { levels = levels.filter((one) => one.id !== id); come = come.filter((one) => one !== id); free = free.filter((one) => one !== id); own.delete(id); };
  provideInside({
    enter: (name, inner) => {
      const id = ++made, at = document.activeElement;
      keep();
      free = free.filter((one) => one !== level.id);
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
    <div class="pile">
      {#each levels as one (one.id)}
        {@const lies = under(one)}
        <div class="layer" {@attach slide(() => one.here && come.includes(one.id), 'push', { gone: () => gone(one.id) })}>
          <div class="arrives" {@attach fade(() => one.here && come.includes(one.id), 'push')}>
            <!-- A press on what still shows of one underneath goes back to it. What is in it is out of reach then, so the press lands here. -->
            <!-- svelte-ignore a11y_click_events_have_key_events (Escape and the left arrow go back too) -->
            <div class="lies" role="presentation" onclick={(event) => { if (lies && event.target === event.currentTarget) back(one); }} {@attach follow('--under', () => lies, 'push', '')}>
              <div class="sheet" class:held={one !== level || !free.includes(one.id)} data-level={one.id} inert={one !== level} {@attach follow('--high', () => (one === level ? own.get(one.id) ?? high : high) || undefined, 'push', 'px', { there: () => { if (one === level) loose(one.id); } })}>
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
  .beside { position: absolute; inset: 0; }
  .here { pointer-events: auto; }
  .menu { --room: 100svh; position: absolute; width: max-content; visibility: hidden; translate: 0 calc(-1 * var(--space-gap)); pointer-events: auto; }
  .above { translate: 0 var(--space-gap); }
  .come { opacity: 0; visibility: hidden; }
  /* All of them in one place, each as wide as the widest. */
  .pile { display: grid; }
  .layer { grid-area: 1 / 1; align-self: start; min-width: 0; visibility: hidden; translate: 0 var(--space-gap); }
  .above .layer { align-self: end; translate: 0 calc(-1 * var(--space-gap)); }
  .arrives { opacity: 0; visibility: hidden; }
  /* Under another it steps back towards what opened the menu, one `nest` for each on top of it, and its lines are as quiet as any that cannot be used. */
  .lies { --under: 0; translate: 0 calc(var(--under) * -1 * var(--space-nest)); }
  .above .lies { translate: 0 calc(var(--under) * var(--space-nest)); }
  /* Under another it is no higher than that one, so nothing of it shows past the foot. It glides there, and back when it is on top again. */
  .held .list { max-height: min(var(--high), var(--room) - 2 * var(--space-tight)); overflow: hidden; }
  .list {
    display: grid;
    gap: var(--space-tight);
    min-width: min(calc(var(--width-half) + var(--size-control)), 100vw - 2 * var(--space-edge) - 2 * var(--space-tight));
    max-width: min(var(--size-panel), 100vw - 2 * var(--space-edge) - 2 * var(--space-tight));
    max-height: calc(var(--room) - 2 * var(--space-tight));
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
  }
</style>
