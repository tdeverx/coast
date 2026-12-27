<!--
  Anything with a body, made of one of the materials.
  Nesting works itself out: inside a surface, the corner is the outer one minus the gap, and so is the height.
-->
<script lang="ts">
  import { unbroken } from '../materials/unbroken';
  import type { Snippet } from 'svelte';
  import Fade from '../materials/Fade.svelte';
  import Shade from '../materials/Shade.svelte';
  import Soft from '../materials/Soft.svelte';
  import Swap from '../materials/Swap.svelte';
  import Material from '../materials/liquid-glass/Material.svelte';
  import { blurs, drawn } from '../materials/materials';
  import { light } from '../materials/light.svelte';
  import { useTheme } from '../materials/theme';
  import { deepOf, inkOf, tintOf, useAnswer } from '../materials/answer.svelte';
  import { provideRoom } from '../materials/room';

  let { material = 'fill', edge = 'bottom', shape = 'corner', size = 'control', nest = false, fit = false, leads = false, holds = false, label, hint, pressed, passed = false, expanded, disabled = false, busy = false, danger = false, tinted, answers = false, pointed = false, interactive, anchored = false, connected, from, onjoin, much = 1, frosts = 0, gives = 0, lit = false, href, submit = false, form, tells = {}, element = $bindable(), art, whole, onclick, children }: {
    /** Liquid glass, the same glass without frost, progressive blur, a plain tint, a line in a list that is only tinted while it answers, or nothing. A button is glass or nothing: without glass only what it says answers. */
    material?: 'glass' | 'clear' | 'blur' | 'fill' | 'line' | 'none';
    /** Where the blur is strongest. Only for blur. */
    edge?: 'top' | 'right' | 'bottom' | 'left';
    /** The system's corner, a capsule, a circle, or a pill: a capsule up to a row high, and never rounder than that when it grows. */
    shape?: 'corner' | 'round' | 'circle' | 'pill';
    /** One control high, as high as what stands nested in one, a row that can hold a control, or as tall as what is inside. */
    size?: 'small' | 'control' | 'row' | 'panel';
    /** Leaves the nested gap round what is inside, for things with a shape of their own. `tight` is for what fills it side by side. */
    nest?: boolean | 'tight';
    /** As wide as what is inside. Without it, as wide as there is room. */
    fit?: boolean;
    /** An icon stands first in it, with words after it. In a small round one it goes in the middle of the round end. */
    leads?: boolean;
    /** For a screen reader, when there is no text inside. */
    label?: string;
    /** A few words more, shown when a pointer rests on it. */
    hint?: string;
    /** On or off, for anything that switches. */
    pressed?: boolean;
    /** Another one beside it is picked. What it says steps back until it is pointed at. For things without a second look, like an emoji. */
    passed?: boolean;
    /** Whether what it opens is open, for a screen reader. It looks no different: what opened shows it. */
    expanded?: boolean;
    /** Cannot be used now. */
    disabled?: boolean;
    /** Is doing it. Cannot be pressed again meanwhile. */
    busy?: boolean;
    /** Takes something away or cannot be undone. What it says and how it answers are in `--danger`. */
    danger?: boolean;
    /** Holds a tint of its own, for what is asked for most: in the ink, or in the colour of a tone, and then what it says is in that colour too, on a little shade that keeps it readable on any picture. */
    tinted?: boolean | 'success' | 'warning' | 'info' | 'danger';
    /** Lights up under a pointer although it is not a button, for a line that hands a press on to what is in it. */
    answers?: boolean;
    /** Someone points at something that stands on it, which it cannot see itself. */
    pointed?: boolean;
    /** Follows the hand: it stretches and gives when it is pressed or pulled, and springs back. A button does so by itself. Only for glass. */
    interactive?: boolean;
    /** Other glass never moves it: what splits off it or flows into it bounces as ever, and it stays where it is, also when it grows or shrinks. It still answers a hand. The one approved exception to how glass bounces, for the bar of a `FullPlayer`. Only for glass. */
    anchored?: boolean;
    /** On: it is one with the nearest glass in its `Group`. Off: it pulls away to its own place. A number is a finger that holds it between the two. Left out, it does neither. Only for glass. */
    connected?: boolean | number;
    /** The glass in its `Group` it is one with while `connected`, when that is not the nearest. */
    from?: HTMLElement;
    /** It has just flowed into what it connects with, and cannot be seen. The moment to change what is in it. */
    onjoin?: () => void;
    /** How much of the glass there is, from 0 to 1, while it comes and goes: it starts to bend, then it is there. Hand it what `share` or `focus` hears. Only for glass. */
    much?: number;
    /** For clear glass: how far it is on its way to `glass`, from 0 to 1. What frosts over as something else moves goes with it, share by share. */
    frosts?: number;
    /** How far it is held down, from 0 to 1, for a large piece like a card: the glass gets stronger. See `pressed` in `tokens/materials.ts`. */
    gives?: number;
    /** For clear glass over a whole picture: a bright one stays as bright as it is. Not where something has to be read on it. */
    lit?: boolean;
    /** Makes it a link. */
    href?: string;
    /** Makes it the button that sends a form. */
    submit?: boolean;
    /** The id of that form, when it does not stand in it. */
    form?: string;
    /** What it is beyond a button, for a screen reader: what it opens, whether that is open, and its part in a menu or a list of choices. `named`: its words already tell whether it is on. `ticked`: a tick does, so it takes no tint for it. */
    tells?: { ticked?: boolean; role?: 'menuitem' | 'menuitemradio' | 'menuitemcheckbox' | 'radio'; checked?: boolean; opens?: 'menu' | 'dialog'; open?: boolean; controls?: string; about?: string; named?: boolean };
    /** The element itself, for what has to stand next to it. */
    element?: HTMLElement;
    /** A picture that lies in it: whole at the end, and nothing left of it under the words at the start. */
    art?: string;
    /** With `art`: all of the picture, darker towards the words. `false` for one that may show it. */
    whole?: boolean;
    /** Makes it a button. Every surface then answers the pointer the same way. */
    onclick?: (event: MouseEvent) => void;
    /** With `onclick`: it holds buttons of its own, which are pressed apart from the rest of it. */
    holds?: boolean;
    children?: Snippet;
  } = $props();
  let under = $state<HTMLElement>();
  const here = useTheme();
  const does = $derived(!!onclick || !!href || submit), button = $derived(does && !holds);
  // Without glass a button never has a background, whatever it was given.
  const made = $derived(does && material === 'fill' ? 'none' : material);
  // Someone may want a plain blur in its place, or none at all and only the dark. Neither is for the glass to draw.
  const plain = $derived(made === 'blur' && (blurs.none || !blurs.progressive));
  const on = $derived(!!(pressed ?? tells.checked ?? tells.open));
  const answer = useAnswer(() => (does || answers) && !disabled && !busy, () => on && !tells.ticked);
  // A line that only hands a press on is pointed at or not. What is in it answers for itself.
  const steps = $derived(Math.max(Number(pointed), does ? answer.steps : Math.min(1, answer.steps)));
  provideRoom({ get now() { return size === 'panel' ? 'fill' : 'fit'; } });
  const tone = $derived(typeof tinted === 'string' ? tinted : undefined), deep = $derived(tinted ? deepOf(steps, !!tone, disabled || busy) : steps);
  // What cannot be pressed leaves the ink as it finds it.
  const ink = $derived(does || answers || disabled || busy ? inkOf(Math.max(steps, Number(on)), disabled || busy || (passed && !steps && !on), !!tone) : undefined);
  // Clear glass has no answer of its own: a tint would take its clearness away, unless a tint is what it is there for.
  // A colour stands on a little shade, so that red still reads on something red and what is behind it still comes through.
  // Over something as light as paper all glass has that shade.
  const shade = $derived(light.on && material === 'glass' && element ? getComputedStyle(element).getPropertyValue('--fill-shade').trim() : undefined);
  const tint = $derived(material === 'glass' || (material === 'clear' && tinted) ? tintOf(deep, element, tone && `var(--${tone})`, tone || shade ? 'color-mix(in srgb, var(--fill-shade), transparent)' : undefined) ?? shade : undefined);
  $effect(() => { const pressed = holds ? under : element; return pressed && (does || answers) ? answer.watch(pressed) : undefined; });
  const link = $derived(href && !disabled && !busy ? href : undefined);
  const as = $derived(!button ? 'div' as const : href ? 'a' as const : 'button' as const);
  // Busy keeps the keyboard where it is, so it is not `disabled` for the browser.
  const press = $derived(does ? (event: MouseEvent) => { if (busy || disabled) event.preventDefault(); else onclick?.(event); } : undefined);
  const nested = $derived(nest === true ? '' : nest || undefined);
  const type = $derived(as === 'button' ? (submit ? 'submit' as const : 'button' as const) : undefined);
  const off = $derived(busy || (href && disabled) || undefined);
  // Under a whole picture there is nothing left of what the glass is made of, so the words have the ink every picture has.
  const looks = $derived.by(() => { const it = drawn(made as Parameters<typeof drawn>[0], edge, undefined, tint, made === 'blur' ? 1 : much, { frosts, gives, lit, of: here() }); return art && whole && it.ink ? { ...it, ink: 'light' as const } : it; });
  // Spelled out twice on purpose: spreading an object into Material resets the element it holds, and the glass goes with it.
</script>

<!-- A button cannot hold buttons, so there it lies under what is inside. -->
{#snippet inside()}{#if art}<span class="art"><Fade edge="left"><Fade edge="left"><img {@attach unbroken} src={art} alt="" draggable="false" /></Fade></Fade>{#if whole !== undefined}<Swap by="fade" fit={false} what={whole ? art : undefined}>{#snippet children(art)}<img {@attach unbroken} src={art} alt="" draggable="false" /><Shade edge="left" /><Shade edge="bottom" />{/snippet}</Swap>{/if}</span>{/if}{#if onclick && holds}<button class="under" type="button" data-lg-whole bind:this={under} aria-label={label} aria-pressed={pressed} aria-expanded={expanded ?? tells.open} aria-busy={busy || undefined} aria-disabled={off} disabled={disabled || undefined} onclick={press}></button>{/if}<span class="inside" data-ends={nest ? (size === 'panel' ? 'all' : '') : undefined} data-ink={ink}>{@render children?.()}</span>{/snippet}

{#if made !== 'fill' && made !== 'line' && made !== 'none' && !plain}
  <Material {as} bind:element class="coastal-surface" data-body data-lg-anchored={anchored ? '' : undefined} data-material={made} data-shape={shape} data-size={size} data-nest={nested} data-fit={fit ? '' : undefined} data-leads={leads ? '' : undefined}
    data-holds={holds ? '' : undefined} data-press={button ? '' : undefined} data-danger={danger ? '' : undefined} data-tinted={tinted ? tone ?? '' : undefined} title={hint} href={link} {type} {form} role={tells.role} aria-checked={tells.checked} aria-haspopup={tells.opens} aria-expanded={holds ? undefined : expanded ?? tells.open} aria-controls={tells.controls} aria-describedby={tells.about} aria-label={holds ? undefined : label} aria-pressed={!button || tells.named || tells.opens ? undefined : pressed} aria-busy={busy || undefined} aria-disabled={off} disabled={(as === 'button' && disabled) || undefined} onclick={button ? press : undefined} press={interactive ?? does} {connected} {from} {onjoin} data-answer={steps || undefined} options={looks}>{@render inside()}</Material>
{:else}
  <svelte:element this={as} bind:this={element} data-answer={steps || undefined} class="coastal-surface" data-body data-corner data-material={made} data-shape={shape} data-size={size} data-nest={nested} data-fit={fit ? '' : undefined} data-leads={leads ? '' : undefined}
    data-holds={holds ? '' : undefined} data-press={button ? '' : undefined} data-danger={danger ? '' : undefined} data-tinted={tinted ? tone ?? '' : undefined} title={hint} href={link} {type} {form} role={tells.role} aria-checked={tells.checked} aria-haspopup={tells.opens} aria-expanded={holds ? undefined : expanded ?? tells.open} aria-controls={tells.controls} aria-describedby={tells.about} aria-label={holds ? undefined : label} aria-pressed={!button || tells.named || tells.opens ? undefined : pressed} aria-busy={busy || undefined} aria-disabled={off} disabled={(as === 'button' && disabled) || undefined} onclick={button ? press : undefined}>{#if plain}{#if blurs.none}<Shade edge={edge ?? 'bottom'} />{:else}<Soft edge={edge ?? 'bottom'} />{/if}{/if}{@render inside()}</svelte:element>
{/if}

<style>
  /* What it stands in may be answering, and it does not until it is asked itself. */
  :global(:where(.coastal-surface)) { --steps: 0; }
  :global(.coastal-surface) {
    --corner: var(--outer-corner, var(--radius));
    --height: var(--outer-height, var(--size-control));
    --side: var(--height);
    /* The tint it holds. How far it answers comes on top. */
    --deep: 0;
    /* How far in from its side text and icons stand. See tokens/ends.css. */
    --gone: 0px;
    --ink-in: calc(var(--space-gap) - var(--gone));
    --ink-first: var(--ink-in);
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
  :global(.coastal-surface:is([data-material='line'], [data-material='none'])) { --gone: var(--outer-gap, 0px); }
  :global(.coastal-surface[data-fit]) { width: max-content; max-width: 100%; }
  :global(.coastal-surface[data-size='small']) { --height: calc(var(--size-control) - 2 * var(--space-nest)); }
  /* A finger gets a whole control's height all the same. */
  :global(.coastal-surface[data-size='small'][data-press])::after { content: ''; position: absolute; inset: calc(-1 * var(--space-nest)) calc(-1 * var(--space-tight)); }
  :global(.coastal-surface[data-size='row']) { --height: var(--height-row); }
  :global(.coastal-surface[data-shape='round']) { --ink-in: calc(var(--space-gap) - var(--gone) + max(0px, (var(--height) - var(--size-control)) / 2)); }
  /* Lower than a control, so its ends are nearer too. */
  :global(.coastal-surface[data-size='small']) { --ink-in: var(--space-nest); }
  /* An icon stands in the middle of the round end, as far from the curve as from above and below. */
  :global(.coastal-surface[data-size='small'][data-leads]) { --ink-first: calc((var(--height) - var(--size-icon-small)) / 2); }
  /* As long as what it says, so it can be as short as it is high. Then it is a circle too, unless it is nested and follows what it stands in. */
  :global(.coastal-surface[data-fit]) { --corner: var(--outer-corner, max(var(--radius), calc(var(--height) / 2))); }
  :global(.coastal-surface[data-size='panel']) { --height: 0px; --side: var(--size-panel); }
  :global(.coastal-surface:is([data-shape='round'], [data-shape='circle'])) { --corner: var(--radius-round); }
  :global(.coastal-surface[data-shape='pill']) { --corner: min(var(--outer-corner, var(--radius-round)), calc(var(--height-row) / 2)); --ink-in: calc(var(--space-gap) + (var(--height-row) - var(--size-control)) / 2); }
  /* As high as it is wide, whatever stands in it and however little room there is. */
  :global(.coastal-surface[data-shape='circle']) { flex: none; width: var(--side); height: var(--side); max-width: none; }
  /* What stands in for a blur has its corners. */
  :global(.coastal-surface[data-material='blur'] > :is(.shade, .soft)) { border-radius: inherit; corner-shape: inherit; }
  :global(.coastal-surface[data-material='fill']) { background: var(--fill-quiet); }
  /* Until the renderer is ready, or when there is none. */
  :global(.coastal-surface[data-lg-fallback]) { background: var(--fill-shade); }
  /* Its own ink from here on: the words, the tint and the shimmer all take it. */
  :global(.coastal-surface[data-danger]) { --ink: var(--danger); color: var(--ink); }
  :global(.coastal-surface[data-tinted='success']) { --ink: var(--success); color: var(--ink); }
  :global(.coastal-surface[data-tinted='warning']) { --ink: var(--warning); color: var(--ink); }
  :global(.coastal-surface[data-tinted='info']) { --ink: var(--info); color: var(--ink); }
  :global(.coastal-surface[data-tinted='danger']) { --ink: var(--danger); color: var(--ink); }
  :global(.coastal-surface[data-press]) { cursor: pointer; text-decoration: none; }
  :global(.coastal-surface:is(:disabled, [aria-disabled='true'])) { cursor: default; }
  /* Pulling at it is not selecting its text. */
  :global(.coastal-surface[data-lg-flex]) { user-select: none; -webkit-user-select: none; }

  .inside {
    display: flex;
    align-items: center;
    gap: var(--space-nest);
    /* Never narrower than it is high, however little it says. There a round end is a half circle, so it is a circle. */
    min-width: var(--height);
    min-height: var(--height);
    padding-inline: var(--ink-first) var(--ink-in);
    --outer-gap: 0px;
    --outer-ink: 0px;
    border-radius: inherit;
    corner-shape: inherit;
    /* Whatever stands in here is that much less round than this. */
    --outer-corner: max(0px, calc(var(--corner) - var(--space-nest)));
    transition: background var(--motion);
  }
  :global(.coastal-surface[data-size='small']) > .inside { gap: var(--space-tight); }
  /* What says less than that stands in the middle. */
  :global(.coastal-surface[data-fit]) > .inside { justify-content: safe center; }
  /* Under everything else, and inside the corner. It takes no part in what is pressed. */
  .art { position: absolute; inset: 0; border-radius: inherit; corner-shape: inherit; overflow: clip; pointer-events: none; }
  .art img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .art ~ .inside { position: relative; }
  /* On a picture a light tint can disappear, so there a body is a shade. */
  .art ~ .inside :global(.coastal-surface[data-material='fill']) { background: var(--fill-shade); }
  .under { position: absolute; inset: 0; padding: 0; border: 0; border-radius: inherit; corner-shape: inherit; background: none; cursor: pointer; }
  :global(.coastal-surface[data-holds]) > .inside { position: relative; pointer-events: none; }
  /* Only what is a button itself is pressed instead of it. */
  :global(.coastal-surface[data-holds] .coastal-surface:not([data-press], [data-holds])) { pointer-events: none; }
  /* While one thing gives way to a shorter one, what is left of it ends at the edge of the glass. */
  .inside:has(> :global(.swap), > :global(* > .swap)) { overflow: clip; }
  :global(.coastal-surface[data-shape='circle']) > .inside { justify-content: center; height: 100%; min-height: 0; padding: 0; }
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
  /* Glass is tinted in the glass itself. A fill and a line are tinted here, by the same steps. */
  :global(.coastal-surface:is([data-material='fill'], [data-material='line'], [data-material='glass']:is([data-lg-fallback], [data-plain]), [data-plain][data-tinted]):is([data-answer], [data-tinted])) > .inside { background: color-mix(in srgb, var(--ink) calc((var(--deep) + var(--steps)) * var(--opacity-hover)), transparent); }
  /* No colour can be read on a body as light as paper. There the colour is the button, and what it says has the dark ink all else there has. */
  :global(.coastal-surface[data-plain][data-inked='dark'][data-tinted]:not([data-tinted='']):not(:disabled):not([aria-disabled='true']):not([aria-busy='true']) > .inside) { background: color-mix(in srgb, var(--ink) calc(var(--opacity-rest) + var(--steps) * var(--opacity-hover)), transparent); }
  :global(.coastal-surface[data-plain][data-inked='dark'][data-tinted]:not([data-tinted='']) > .inside), :global(.coastal-surface[data-plain][data-inked='dark'][data-tinted]:not([data-tinted='']) > .inside [data-tone]) { color: var(--canvas); }
  :global(.coastal-surface[data-plain][data-inked='dark'][data-tinted]:not([data-tinted='']) > .inside > *) { --ink: var(--canvas); }
  /* by hand: as many steps as being held down, see tokens/ink.css */
  :global(.coastal-surface[data-tinted]) { --deep: 3; }
  /* by hand: one step less, as its colour adds to it */
  :global(.coastal-surface[data-tinted]:not([data-tinted=''])) { --deep: 2; }
  :global(.coastal-surface[data-tinted]:is(:disabled, [aria-disabled='true'], [aria-busy='true'])) { --deep: 1; }
</style>
