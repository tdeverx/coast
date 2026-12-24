<!--
  Anything with a body, made of one of the materials.
  Nesting works itself out: inside a surface, the corner is the outer one minus the gap, and so is the height.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Material from '../materials/liquid-glass/Material.svelte';
  import { drawn } from '../materials/materials';
  import { inkOf, tintOf, useAnswer } from '../materials/answer.svelte';
  import { provideRoom } from '../materials/room';

  let { material = 'fill', edge = 'bottom', shape = 'corner', size = 'control', nest = false, fit = false, holds = false, label, pressed, expanded, disabled = false, busy = false, interactive, connected, onjoin, onclick, children }: {
    /** Liquid glass, the same glass without frost, progressive blur, a plain tint, or nothing until it answers, for what stands in something that has a body. */
    material?: 'glass' | 'clear' | 'blur' | 'fill' | 'none';
    /** Where the blur is strongest. Only for blur. */
    edge?: 'top' | 'right' | 'bottom' | 'left';
    /** The system's corner, a capsule, a circle, or a pill: a capsule up to a row high, and never rounder than that when it grows. */
    shape?: 'corner' | 'round' | 'circle' | 'pill';
    /** One control high, a row that can hold a control, or as tall as what is inside. */
    size?: 'control' | 'row' | 'panel';
    /** Leaves the nested gap round what is inside, for things with a shape of their own. `tight` is for what fills it side by side. */
    nest?: boolean | 'tight';
    /** As wide as what is inside. Without it, as wide as there is room. */
    fit?: boolean;
    /** For a screen reader, when there is no text inside. */
    label?: string;
    /** On or off, for anything that switches. */
    pressed?: boolean;
    /** Whether what it opens is open, for a screen reader. It looks no different: what opened shows it. */
    expanded?: boolean;
    /** Cannot be used now. */
    disabled?: boolean;
    /** Is doing it. Cannot be pressed again meanwhile. */
    busy?: boolean;
    /** Follows the hand: it stretches and gives when it is pressed or pulled, and springs back. A button does so by itself. Only for glass. */
    interactive?: boolean;
    /** On: it is one with the nearest glass in its `Group`. Off: it pulls away to its own place. Left out, it does neither. Only for glass. */
    connected?: boolean;
    /** It has just flowed into what it connects with, and cannot be seen. The moment to change what is in it. */
    onjoin?: () => void;
    /** Makes it a button. Every surface then answers the pointer the same way. */
    onclick?: (event: MouseEvent) => void;
    /** With `onclick`: it holds buttons of its own, which are pressed apart from the rest of it. */
    holds?: boolean;
    children?: Snippet;
  } = $props();
  let element = $state<HTMLElement>(), under = $state<HTMLElement>();
  const button = $derived(!!onclick && !holds);
  provideRoom({ get now() { return size === 'panel' ? 'fill' : 'fit'; } });
  const answer = useAnswer(() => !!onclick && !disabled && !busy, () => !!pressed);
  // What cannot be pressed leaves the ink as it finds it.
  const ink = $derived(onclick || disabled || busy ? inkOf(answer.steps, disabled || busy) : undefined);
  // Clear glass has no answer of its own: a tint would take its clearness away.
  const tint = $derived(material === 'glass' ? tintOf(answer.steps, element) : undefined);
  $effect(() => { const pressed = holds ? under : element; return pressed && onclick ? answer.watch(pressed) : undefined; });
  const as = $derived(button ? 'button' as const : 'div' as const);
  // Busy keeps the keyboard where it is, so it is not `disabled` for the browser.
  const press = $derived(onclick && ((event: MouseEvent) => { if (!busy) onclick(event); }));
  const nested = $derived(nest === true ? '' : nest || undefined);
  // Spelled out twice on purpose: spreading an object into Material resets the element it holds, and the glass goes with it.
</script>

<!-- A button cannot hold buttons, so there it lies under what is inside. -->
{#snippet inside()}{#if onclick && holds}<button class="under" type="button" data-lg-whole bind:this={under} aria-label={label} aria-pressed={pressed} aria-expanded={expanded} aria-busy={busy || undefined} aria-disabled={busy || undefined} {disabled} onclick={press}></button>{/if}<span class="inside" data-ends={nest ? (size === 'panel' ? 'all' : '') : undefined} data-ink={ink}>{@render children?.()}</span>{/snippet}

{#if material !== 'fill' && material !== 'none'}
  <Material {as} bind:element class="coastal-surface" data-body data-material={material} data-shape={shape} data-size={size} data-nest={nested} data-fit={fit ? '' : undefined}
    data-holds={holds ? '' : undefined} data-press={button ? '' : undefined} aria-label={holds ? undefined : label} aria-pressed={holds ? undefined : pressed} aria-expanded={holds ? undefined : expanded} aria-busy={busy || undefined} aria-disabled={busy || undefined} disabled={(button && disabled) || undefined} onclick={button ? press : undefined} press={interactive ?? !!onclick} {connected} {onjoin} data-answer={answer.steps || undefined} options={drawn(material, edge, undefined, tint)}>{@render inside()}</Material>
{:else}
  <svelte:element this={as} bind:this={element} data-answer={answer.steps || undefined} class="coastal-surface" data-body data-corner data-material={material} data-shape={shape} data-size={size} data-nest={nested} data-fit={fit ? '' : undefined}
    data-holds={holds ? '' : undefined} data-press={button ? '' : undefined} aria-label={holds ? undefined : label} aria-pressed={holds ? undefined : pressed} aria-expanded={holds ? undefined : expanded} aria-busy={busy || undefined} aria-disabled={busy || undefined} disabled={(button && disabled) || undefined} onclick={button ? press : undefined} role={button ? 'button' : undefined} type={button ? 'button' : undefined}>{@render inside()}</svelte:element>
{/if}

<style>
  :global(.coastal-surface) {
    --corner: var(--outer-corner, var(--radius));
    --height: var(--outer-height, var(--size-control));
    --side: var(--height);
    /* How far in from its side text and icons stand. See tokens/ends.css. */
    --gone: 0px;
    --ink-in: calc(var(--space-gap) - var(--gone));
    position: relative;
    display: block;
    pointer-events: auto;
    width: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: var(--corner);
    background: none;
    color: inherit;
    /* What the glass gives its text over something light. */
    --lg-label-light: var(--canvas);
    font: inherit;
    text-align: inherit;
  }
  /* Without a body of its own, what is round it already counts. */
  :global(.coastal-surface[data-material='none']) { --gone: var(--outer-gap, 0px); }
  :global(.coastal-surface[data-fit]) { width: max-content; max-width: 100%; }
  :global(.coastal-surface[data-size='row']) { --height: var(--height-row); }
  :global(.coastal-surface[data-shape='round']) { --ink-in: calc(var(--space-gap) - var(--gone) + max(0px, (var(--height) - var(--size-control)) / 2)); }
  :global(.coastal-surface[data-size='panel']) { --height: 0px; --side: var(--size-panel); }
  :global(.coastal-surface:is([data-shape='round'], [data-shape='circle'])) { --corner: var(--radius-round); }
  :global(.coastal-surface[data-shape='pill']) { --corner: min(var(--outer-corner, var(--radius-round)), calc(var(--height-row) / 2)); --ink-in: calc(var(--space-gap) + (var(--height-row) - var(--size-control)) / 2); }
  :global(.coastal-surface[data-shape='circle']) { flex: none; width: var(--height); }
  :global(.coastal-surface[data-material='fill']) { background: var(--fill-quiet); }
  /* Until the renderer is ready, or when there is none. */
  :global(.coastal-surface[data-lg-fallback]) { background: var(--fill-shade); }
  :global(.coastal-surface[data-press]) { cursor: pointer; }
  :global(.coastal-surface:disabled) { cursor: default; }
  /* Pulling at it is not selecting its text. */
  :global(.coastal-surface[data-lg-flex]) { user-select: none; -webkit-user-select: none; }

  .inside {
    display: flex;
    align-items: center;
    gap: var(--space-nest);
    min-height: var(--height);
    padding-inline: var(--ink-in);
    --outer-gap: 0px;
    --outer-ink: 0px;
    border-radius: inherit;
    corner-shape: inherit;
    /* Whatever stands in here is that much less round than this. */
    --outer-corner: max(0px, calc(var(--corner) - var(--space-nest)));
    transition: background var(--motion);
  }
  .under { position: absolute; inset: 0; padding: 0; border: 0; border-radius: inherit; corner-shape: inherit; background: none; cursor: pointer; }
  :global(.coastal-surface[data-holds]) > .inside { position: relative; pointer-events: none; }
  /* Only what is a button itself is pressed instead of it. */
  :global(.coastal-surface[data-holds] .coastal-surface:not([data-press], [data-holds])) { pointer-events: none; }
  /* While one thing gives way to a shorter one, what is left of it ends at the edge of the glass. */
  .inside:has(> :global(.swap), > :global(* > .swap)) { overflow: clip; }
  :global(.coastal-surface[data-shape='circle']) > .inside { justify-content: center; padding: 0; }
  :global(.coastal-surface[data-size='panel']) > .inside { --outer-corner: max(0px, calc(var(--corner) - var(--space-gap))); display: grid; grid-template-columns: minmax(0, 1fr); padding: var(--space-gap); }
  :global(.coastal-surface[data-nest]) > .inside {
    --outer-corner: max(0px, calc(var(--corner) - var(--space-nest)));
    --outer-height: calc(var(--height) - 2 * var(--space-nest));
    --outer-ink: calc(var(--ink-in) - var(--space-nest));
    padding: var(--space-nest);
  }
  :global(.coastal-surface[data-nest='tight']) > .inside {
    --outer-gap: calc(var(--gone) + var(--space-tight));
    --outer-ink: calc(var(--ink-in) - var(--space-tight));
    gap: var(--space-tight);
    --outer-corner: max(0px, calc(var(--corner) - var(--space-tight)));
    --outer-height: calc(var(--height) - 2 * var(--space-tight));
    padding: var(--space-tight);
  }
  /* What stands alone in a circle is in the middle of it. */
  :global(.coastal-surface[data-nest][data-shape='circle']) > .inside { --outer-ink: 0px; }
  :global(.coastal-surface[data-nest][data-size='panel']) > .inside { --outer-height: var(--size-control); }
  /* Glass is tinted in the glass itself. What has no glass is tinted here, by the same steps. */
  :global(.coastal-surface:is([data-material='fill'], [data-material='none'], [data-material='glass'][data-lg-fallback])[data-answer]) > .inside { background: color-mix(in srgb, var(--ink) calc(var(--steps) * var(--opacity-hover)), transparent); }
  :global(.coastal-surface[data-answer='1']) { --steps: 1; }
  :global(.coastal-surface[data-answer='2']) { --steps: 2; }
  :global(.coastal-surface[data-answer='3']) { --steps: 3; }
</style>
