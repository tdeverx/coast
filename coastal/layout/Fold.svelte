<!--
  A round button of glass that holds more than it shows. Pressed, what it holds splits off below it, and flows back in on the way out.
  A press anywhere else, Escape and going on somewhere else close it.
-->
<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import Icon, { type IconName } from '../elements/Icon.svelte';
  import Surface from '../elements/Surface.svelte';
  import Group from '../materials/Group.svelte';
  let { icon, label, open = $bindable(false), children }: {
    icon: IconName;
    /** What it holds, for a screen reader and as its hint. */
    label: string;
    open?: boolean;
    /** What it holds, like a `Stack` of `Cell`s. Hears how to close it. */
    children: Snippet<[leave: () => void]>;
  } = $props();
  let button = $state<HTMLElement>(), panel = $state<HTMLElement>();
  /** Only there from when it splits off until it has flowed back in. */
  let out = $state(false);
  $effect.pre(() => { if (open) out = true; });
  const leave = () => { if (panel?.contains(document.activeElement)) button?.focus({ preventScroll: true }); open = false; };
  /** Opened with the keyboard, that goes along. */
  const press = async (event: MouseEvent) => { if (open) return leave(); open = true; if (event.detail === 0) { await tick(); panel?.querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true }); } };
  const elsewhere = (event: Event) => { if (open && event.target instanceof Node && !button?.contains(event.target) && !panel?.contains(event.target)) open = false; };
  const escape = (event: KeyboardEvent) => { if (event.key !== 'Escape' || !open) return; event.preventDefault(); event.stopPropagation(); leave(); };
</script>

<svelte:window onpointerdown={elsewhere} onfocusin={elsewhere} onkeydowncapture={escape} />

<div class="fold">
<Group gap="gap">
  <Surface material="glass" shape="circle" {label} hint={label} expanded={open} bind:element={button} onclick={press}><Icon name={icon} /></Surface>
  <div class="below" bind:this={panel}><Surface material="glass" size="panel" nest="tight" connected={!open} from={button} onjoin={() => { if (!open) out = false; }}>
    {#if out}<nav aria-label={label}>{@render children(leave)}</nav>{/if}
  </Surface></div>
</Group>
</div>

<style>
  .fold { position: relative; width: max-content; pointer-events: auto; }
  /* So far under it that it is free of a `Search` on the same strip, also on a phone. Its place is kept, out or not, and takes no room. */
  .below { position: absolute; top: calc(100% + var(--space-gap)); left: 0; width: calc(var(--width-half) + var(--size-control)); }
  .below > :global([data-lg-piece] > *) { flex: 1; min-width: 0; }
</style>
