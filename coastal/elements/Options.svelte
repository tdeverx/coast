<!-- Gives whatever is in it a menu of its own, on a right click, a long press or the menu key. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { useOpener } from '../layout/menus.svelte';
  import { moves, waits } from '../tokens/hands';
  let { label, menu, onopen, children }: {
    /** For a screen reader. */
    label: string;
    /** `Cell`s. The same ones as behind the button that opens them, if there is one. */
    menu: Snippet;
    /** Hears that it opened, or that it is gone, for what should stay as it is meanwhile. */
    onopen?: (is: boolean) => void;
    children: Snippet;
  } = $props();
  let element = $state<HTMLElement>();
  const opener = useOpener(() => ({ label, menu, element: element?.querySelector<HTMLElement>('button, a') ?? element }));
  $effect(() => { const is = opener.open; untrack(() => onopen?.(is)); });
  // Some phones never ask for a menu, so a finger that stays put does. Heard on the way in, as what is in it may keep a press to itself.
  let wait: ReturnType<typeof setTimeout> | undefined, from = { x: 0, y: 0 }, opened = false;
  const ask = (at?: { x: number; y: number }) => { if (!opener.open) opener.toggle(at); };
  const drop = () => clearTimeout(wait);
  /** Something in it may have a menu of its own, like a card in the row of a `Hero`. Then only that one opens. */
  const other = ({ target }: Event) => (target as Element).closest('.options') !== element;
  const menuKey = (event: MouseEvent) => { if (other(event)) return; event.preventDefault(); drop(); ask(event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : undefined); };
  const down = (event: PointerEvent) => {
    opened = false;
    drop();
    if (event.pointerType !== 'touch' || other(event)) return;
    from = { x: event.clientX, y: event.clientY };
    wait = setTimeout(() => { opened = true; ask(from); }, waits.holds);
  };
  const move = (event: PointerEvent) => { if (Math.hypot(event.clientX - from.x, event.clientY - from.y) > moves.swipes) drop(); };
  // The finger that asked for the menu presses nothing when it leaves. The menu can come up right under it, so the press is taken back before the browser looks for what it lands on.
  const leave = (event: TouchEvent) => { if (opened && event.cancelable) event.preventDefault(); };
  const click = (event: MouseEvent) => { if (opened) { event.preventDefault(); event.stopPropagation(); } opened = false; };
  $effect(() => drop);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions (a shortcut to what a button offers as well) -->
<div class="options" bind:this={element} oncontextmenu={menuKey} onpointerdowncapture={down} onpointermovecapture={move} onpointerupcapture={drop} onpointercancelcapture={drop} ontouchendcapture={leave} onclickcapture={click}>{@render children()}</div>

<style>
  .options { -webkit-touch-callout: none; }
  /* A finger that stays put asks for the menu, not for the words under it. */
  @media (pointer: coarse) { .options { user-select: none; -webkit-user-select: none; } }
</style>
