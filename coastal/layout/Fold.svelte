<!--
  A round button of glass that turns into what it holds. With `says` it is a pill that says where you are. Pressed, the same glass grows from where it stands, over what is beside and below it, and back into the button on the way out.
  Away from where you started, a way back splits off on its left.
  Something beside it that opens can take it in, like a `Search`: it flows into that glass and its place goes along.
  A press anywhere else, Escape and going on somewhere else close it. A step in, Escape goes a step back first, like in a `Menu`.
-->
<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import Button from '../elements/Button.svelte';
  import Icon, { type IconName } from '../elements/Icon.svelte';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import Group from '../materials/Group.svelte';
  import Swap from '../materials/Swap.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { screen } from '../tokens/screen';
  let { icon, label, says, logo, pressed, open = $bindable(false), before, onreturn, onback, taken = false, into, children: holds }: {
    icon: IconName;
    /** What it holds, for a screen reader and as its hint. */
    label: string;
    /** Stands beside the icon at rest, like where you are. Without it the button is round. */
    says?: string;
    /** The same as a picture, see-through round it, like the logo of a franchise. It takes the place of the icon and the words, which are still what a screen reader says. */
    logo?: string;
    /** What it holds is not as it was at first, like something being left out. It looks like any button that is on. */
    pressed?: boolean;
    open?: boolean;
    /** The page you came from. With it a button back to there stands on the left. */
    before?: string;
    /** Back to the page before this one. */
    onreturn?: () => void;
    /** What it holds is a step in: a step back, for Escape and the left arrow. Without it Escape closes it. */
    onback?: () => void;
    /** What stands beside it has opened and takes it in. On a phone the way back goes along, else that stays. */
    taken?: boolean;
    /** The glass that takes it in, in the same `Group`. */
    into?: HTMLElement;
    /** What it holds, like a `Stack` of `Cell`s. Hears how to close it. */
    children: Snippet<[leave: () => void]>;
  } = $props();
  const { follow, share } = useMotion();
  let glass = $state<HTMLElement>();
  /** How wide what it says is at rest. Its place goes along, and stays that wide while it is open. */
  let hug = $state<number>();
  const returns = $derived(!!before && !(taken && screen.phone));
  const button = () => glass?.querySelector<HTMLElement>('button.under');
  const leave = () => { if (glass?.contains(document.activeElement)) button()?.focus({ preventScroll: true }); open = false; };
  /** Opened with the keyboard, that goes along. */
  const press = async (event: MouseEvent) => { if (open) return; open = true; if (event.detail === 0) { await tick(); glass?.querySelector<HTMLElement>('nav button, nav a')?.focus({ preventScroll: true }); } };
  /** Whoever went back with the keyboard goes on from here once that button is gone. */
  const goes = async (event: MouseEvent) => { onreturn?.(); await tick(); if (!before && event.detail === 0) button()?.focus({ preventScroll: true }); };
  const elsewhere = (event: Event) => { if (open && event.target instanceof Node && !glass?.contains(event.target)) open = false; };
  const escape = (event: KeyboardEvent) => { if (event.key !== 'Escape' || !open) return; event.preventDefault(); event.stopPropagation(); if (onback) onback(); else leave(); };
  /** The arrows walk over it like over a `Menu`. */
  const walk = (event: KeyboardEvent) => {
    if (event.key === 'ArrowLeft' && onback) { event.preventDefault(); return onback(); }
    const all = [...(glass?.querySelectorAll<HTMLElement>('nav :is(button, a):not(:disabled, [inert] *)') ?? [])], at = all.findIndex((one) => one === event.target);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: -1 }[event.key];
    if (to === undefined || !all.length) return;
    event.preventDefault();
    all[(to + all.length) % all.length]!.focus({ preventScroll: true });
  };
</script>

<svelte:window onpointerdown={elsewhere} onfocusin={elsewhere} onkeydowncapture={escape} />

<div class="fold" class:phone={screen.phone} {@attach share('--apart', () => returns)} {@attach share('--taken', () => taken)}>
<Group gap={screen.phone ? 'nest' : 'gap'}>
  <div class="back"><Button bare icon="left" label={before ? `Back to ${before}` : 'Back'} connected={!returns} onclick={goes} /></div>
  <div class="button" {@attach follow('--hug', () => (says ? hug : undefined), 'push')}><div class="stands"><Surface material="glass" size="panel" shape={open ? 'corner' : 'pill'} nest="tight" holds label={says ? `${label}, ${says}` : label} hint={open || says ? undefined : label} expanded={open} pressed={pressed && !open ? true : undefined} connected={taken} from={into} bind:element={glass} onclick={press}>
    <Swap id={open ? 'open' : logo ?? says ?? 'rest'} what={{ open, says, icon, logo }} fit>{#snippet children(what, now)}{#if what.open}<!-- svelte-ignore a11y_no_noninteractive_element_interactions (only the arrows, what is in it is what gets pressed) --><nav aria-label={label} onkeydown={walk}>{@render holds(leave)}</nav>{:else if what.says}<span class="says" data-body bind:offsetWidth={null, (width) => { if (now && width) hug = width; }}>{#if what.logo}<img class="logo" src={what.logo} alt="" draggable="false" />{:else}<Icon name={what.icon} /><Text lines={1}>{what.says}</Text>{/if}</span>{:else}<span class="icon" data-body><Icon name={what.icon} on={pressed} /></span>{/if}{/snippet}</Swap>
  </Surface></div></div>
</Group>
</div>

<style>
  .fold {
    --apart: 0; --taken: 0; --off: var(--space-gap);
    /* What the way back takes. */
    --room: calc(var(--apart) * (var(--size-control) + var(--off)));
    position: relative; width: max-content; pointer-events: auto;
  }
  .phone { --off: var(--space-nest); }
  .back { position: absolute; inset: 0 auto auto 0; }
  /* Its place stays that of the button, so nothing moves when it grows. Taken in there is none. */
  .button { --hug: calc(var(--size-control) - 2 * var(--space-tight)); position: relative; width: calc((1 - var(--taken)) * (var(--hug) + 2 * var(--space-tight))); height: var(--size-control); margin-inline-start: var(--room); }
  .stands { position: absolute; inset: 0 auto auto 0; width: max-content; }
  .icon { display: grid; place-items: center; width: calc(var(--size-control) - 2 * var(--space-tight)); height: calc(var(--size-control) - 2 * var(--space-tight)); }
  .says { display: flex; align-items: center; gap: var(--space-nest); width: max-content; height: calc(var(--size-control) - 2 * var(--space-tight)); padding-inline: calc(var(--space-gap) - var(--space-tight)); }
  .logo { display: block; height: calc(var(--size-control) - 2 * var(--space-nest)); }
  /* Never past the end of the screen. What is longer goes on inside. */
  nav { width: calc(var(--width-half) + var(--size-control)); max-height: calc(100svh - 2 * var(--space-edge) - 2 * var(--space-tight)); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; }
</style>
