<!--
  A round button of glass that holds more than it shows. Pressed, what it holds splits off below it, and flows back in on the way out.
  Away from where you started, a way back splits off on its left.
  A press anywhere else, Escape and going on somewhere else close it.
-->
<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import Button from '../elements/Button.svelte';
  import Icon, { type IconName } from '../elements/Icon.svelte';
  import Surface from '../elements/Surface.svelte';
  import Group from '../materials/Group.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { screen } from '../tokens/screen';
  let { icon, label, open = $bindable(false), before, onreturn, children }: {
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
  let button = $state<HTMLElement>(), panel = $state<HTMLElement>();
  /** Only there from when it splits off until it has flowed back in. */
  let out = $state(false);
  $effect.pre(() => { if (open) out = true; });
  const leave = () => { if (panel?.contains(document.activeElement)) button?.focus({ preventScroll: true }); open = false; };
  /** Opened with the keyboard, that goes along. */
  const press = async (event: MouseEvent) => { if (open) return leave(); open = true; if (event.detail === 0) { await tick(); panel?.querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true }); } };
  /** Whoever went back with the keyboard goes on from here once that button is gone. */
  const goes = async (event: MouseEvent) => { onreturn?.(); await tick(); if (!before && event.detail === 0) button?.focus({ preventScroll: true }); };
  const elsewhere = (event: Event) => { if (open && event.target instanceof Node && !button?.contains(event.target) && !panel?.contains(event.target)) open = false; };
  const escape = (event: KeyboardEvent) => { if (event.key !== 'Escape' || !open) return; event.preventDefault(); event.stopPropagation(); leave(); };
</script>

<svelte:window onpointerdown={elsewhere} onfocusin={elsewhere} onkeydowncapture={escape} />

<div class="fold" class:phone={screen.phone} {@attach share('--apart', () => !!before)}>
<Group gap={screen.phone ? 'nest' : 'gap'}>
  <div class="back"><Button bare icon="left" label={before ? `Back to ${before}` : 'Back'} connected={!before} onclick={goes} /></div>
  <div class="button"><Surface material="glass" shape="circle" {label} hint={label} expanded={open} bind:element={button} onclick={press}><Icon name={icon} /></Surface></div>
  <div class="below" bind:this={panel}><Surface material="glass" size="panel" nest="tight" connected={!open} from={button} onjoin={() => { if (!open) out = false; }}>
    {#if out}<nav aria-label={label}>{@render children(leave)}</nav>{/if}
  </Surface></div>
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
  .button { margin-inline-start: var(--room); }
  /* So far under it that it is free of a `Search` on the same strip, also on a phone. Its place is kept, out or not, and takes no room. */
  .below { position: absolute; top: calc(100% + var(--space-gap)); left: var(--room); width: calc(var(--width-half) + var(--size-control)); }
  .below > :global([data-lg-piece] > *) { flex: 1; min-width: 0; }
</style>
