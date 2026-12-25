<!--
  A round button of glass that turns into what it holds. Pressed, the same glass grows from where it stands, over what is beside and below it, and back into the button on the way out.
  Away from where you started, a way back splits off on its left.
  A press anywhere else, Escape and going on somewhere else close it.
-->
<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import Button from '../elements/Button.svelte';
  import Icon, { type IconName } from '../elements/Icon.svelte';
  import Surface from '../elements/Surface.svelte';
  import Group from '../materials/Group.svelte';
  import Swap from '../materials/Swap.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { screen } from '../tokens/screen';
  let { icon, label, open = $bindable(false), before, onreturn, children: holds }: {
    icon: IconName;
    /** What it holds, for a screen reader and as its hint. */
    label: string;
    open?: boolean;
    /** The page you came from. With it a button back to there stands on the left. */
    before?: string;
    /** Back to the page before this one. */
    onreturn?: () => void;
    /** What it holds, like a `Stack` of `Cell`s. Hears how to close it. */
    children: Snippet<[leave: () => void]>;
  } = $props();
  const { share } = useMotion();
  let glass = $state<HTMLElement>();
  const button = () => glass?.querySelector<HTMLElement>('button.under');
  const leave = () => { if (glass?.contains(document.activeElement)) button()?.focus({ preventScroll: true }); open = false; };
  /** Opened with the keyboard, that goes along. */
  const press = async (event: MouseEvent) => { if (open) return; open = true; if (event.detail === 0) { await tick(); glass?.querySelector<HTMLElement>('nav button, nav a')?.focus({ preventScroll: true }); } };
  /** Whoever went back with the keyboard goes on from here once that button is gone. */
  const goes = async (event: MouseEvent) => { onreturn?.(); await tick(); if (!before && event.detail === 0) button()?.focus({ preventScroll: true }); };
  const elsewhere = (event: Event) => { if (open && event.target instanceof Node && !glass?.contains(event.target)) open = false; };
  const escape = (event: KeyboardEvent) => { if (event.key !== 'Escape' || !open) return; event.preventDefault(); event.stopPropagation(); leave(); };
</script>

<svelte:window onpointerdown={elsewhere} onfocusin={elsewhere} onkeydowncapture={escape} />

<div class="fold" class:phone={screen.phone} {@attach share('--apart', () => !!before)}>
<Group gap={screen.phone ? 'nest' : 'gap'}>
  <div class="back"><Button bare icon="left" label={before ? `Back to ${before}` : 'Back'} connected={!before} onclick={goes} /></div>
  <div class="button"><div class="stands"><Surface material="glass" size="panel" shape={open ? 'corner' : 'pill'} nest="tight" holds {label} hint={open ? undefined : label} expanded={open} bind:element={glass} onclick={press}>
    <Swap id={open ? 'open' : 'rest'} what={{ open }} fit>{#snippet children(what)}{#if what.open}<nav aria-label={label}>{@render holds(leave)}</nav>{:else}<span class="icon" data-body><Icon name={icon} /></span>{/if}{/snippet}</Swap>
  </Surface></div></div>
</Group>
</div>

<style>
  .fold {
    --apart: 0; --off: var(--space-gap);
    /* What the way back takes. */
    --room: calc(var(--apart) * (var(--size-control) + var(--off)));
    position: relative; width: max-content; pointer-events: auto;
  }
  .phone { --off: var(--space-nest); }
  .back { position: absolute; inset: 0 auto auto 0; }
  /* Its place stays that of the button, so nothing moves when it grows. */
  .button { position: relative; width: var(--size-control); height: var(--size-control); margin-inline-start: var(--room); }
  .stands { position: absolute; inset: 0 auto auto 0; width: max-content; }
  .icon { display: grid; place-items: center; width: calc(var(--size-control) - 2 * var(--space-tight)); height: calc(var(--size-control) - 2 * var(--space-tight)); }
  nav { width: calc(var(--width-half) + var(--size-control)); }
</style>
