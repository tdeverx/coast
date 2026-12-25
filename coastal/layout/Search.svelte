<!--
  The search along the top. It is always a pill. At rest it is one button: a magnifying glass, where you are and what that is part of.
  Pressed, the same pill gets wider where it stands and is the field you type in, and everything you can reach splits off below it, as
  glass of its own. Closed, that flows back in. The magnifying glass never moves.
  Away from where you started, a way back splits off to its left, and it makes room for that.
  It decides nothing: what is found, and what the keys do, is up to the page.
-->
<script lang="ts" generics="T extends object">
  import { tick, type Snippet } from 'svelte';
  import Button from '../elements/Button.svelte';
  import Icon from '../elements/Icon.svelte';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import { inkOf, tintOf, useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Material from '../materials/liquid-glass/Material.svelte';
  import { drawn } from '../materials/materials';
  import { provideRoom } from '../materials/room';
  import Group from '../materials/Group.svelte';
  import Swap from '../materials/Swap.svelte';
  import { screen } from '../tokens/screen';
  let { open, label, about, name, line, query, hint, path = [], list, view, active, before, small = false, input = $bindable(), element = $bindable(), onopen, onclose, ontype, onback, onreturn, onkeydown, children }: {
    open: boolean;
    /** What it does, for a screen reader, in front of where you are. */
    label: string;
    /** What is in the list, for a screen reader. */
    about: string;
    /** Where you are. */
    name: string;
    /** What that is part of. */
    line: string;
    query: string;
    /** Stands in the empty field. */
    hint: string;
    /** What was picked on the way, each a step back. */
    path?: { id: string; name: string }[];
    /** What it opens to. Handed on to what draws it, also while it leaves. */
    list: T;
    /** Which list that is. Another one swaps, the same one only changes. */
    view: string;
    /** The id of the one the keys are on, for a screen reader. The page keeps it in sight. */
    active?: string;
    /** The page you came from. With it a button back to there stands on the left. */
    before?: string;
    /** At rest only the magnifying glass, for where something else stands beside it and there is little room. */
    small?: boolean;
    input?: HTMLInputElement;
    /** The glass, to hand the keys back to. */
    element?: HTMLElement;
    onopen: () => void;
    onclose: () => void;
    ontype: (text: string) => void;
    /** One step back. */
    onback: () => void;
    /** Back to the page before this one. */
    onreturn?: () => void;
    onkeydown: (event: KeyboardEvent) => void;
    /** Draws the list, and hears whether it is still the one that counts. */
    children: Snippet<[list: T, now: boolean]>;
  } = $props();
  const id = $props.id(), { focus, share, widen } = useMotion();
  // On a phone the open field needs the whole width.
  const apart = $derived(!!before && !(open && screen.phone));
  const answer = useAnswer(() => !open, () => false);
  const tint = $derived(tintOf(answer.steps, element)), said = $derived({ name, line });
  // Closed it answers as one button. Open, only what is in it does.
  const ink = $derived(open ? undefined : inkOf(answer.steps));
  provideRoom({ now: 'fill' });
  $effect(() => (element ? answer.watch(element) : undefined));
  widen(() => element, () => open);
  /** What it opens to is only there from when it splits off until it has flowed back in. On the way back it gets lower too, so a long list goes up into the field and not to its own middle. */
  let out = $state(false), below = $state<HTMLElement>();
  $effect.pre(() => { if (open) out = true; });
  const joined = () => { if (!open) out = false; };
  $effect(() => { if (open && active) document.getElementById(active)?.parentElement?.scrollIntoView({ block: 'nearest' }); });
  /** Whoever went back with the keyboard goes on from here once the button is gone. */
  const goes = async (event: MouseEvent) => { onreturn?.(); await tick(); if (!before && event.detail === 0) element?.focus({ preventScroll: true }); };
  const inside = (event: Event) => event.target instanceof Node && !!(element?.contains(event.target) || below?.contains(event.target));
</script>

<!-- A press anywhere else closes it. One in it leaves the caret where it is, so you can go on typing. -->
<svelte:window onpointerdown={(event) => { if (open && !inside(event)) onclose(); }} onmousedown={(event) => { if (open && input && document.activeElement === input && event.target !== input && inside(event)) event.preventDefault(); }} />

<div class="search" class:small {@attach share('--apart', () => apart)}>
<Group gap={screen.phone ? 'nest' : 'gap'} at="top">
<span class="back"><Button bare icon="left" label={before ? `Back to ${before}` : 'Back'} connected={!apart} onclick={goes} /></span>
<Material bind:element moves class="coastal-search" data-open={open ? '' : undefined} options={drawn('glass', undefined, undefined, tint)}
  role={open ? undefined : 'button'} tabindex={open ? undefined : 0} aria-label={open ? undefined : `${label}. ${name}, ${line}`}
  onclick={open ? undefined : onopen}
  onkeydown={(event: KeyboardEvent) => { if (!open && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); onopen(); } }}>
  <div class="field" data-ink={ink}>
    <Icon name="search" />
    <!-- Both start in the column the words below start in. -->
    <div class="words">
      <div class="where" class:away={open} {@attach focus(() => !open)}>
        <Swap id="{name}, {line}" what={said} fit>{#snippet children({ name, line })}<div class="name"><span role="status"><Text lines={1}>{name}</Text></span><Text role="small" quiet lines={1}>{line}</Text></div>{/snippet}</Swap>
      </div>
      <div class="type" class:away={!open} inert={!open} {@attach focus(() => open)}>
        <Swap id={path.map((step) => step.id).join(' ') || 'none'} what={path} fit>{#snippet children(path)}<div class="steps">{#each path.slice(-3) as step (step.id)}<span class="step"><Surface material="glass" shape="round" fit label="Back from {step.name}" onclick={() => { onback(); input?.focus(); }}><Text>{step.name}</Text></Surface></span>{/each}</div>{/snippet}</Swap>
        {#if !query}<span class="hint" aria-hidden="true"><Swap what={path.length ? undefined : hint} fit>{#snippet children(hint)}<Text quiet>{hint}</Text>{/snippet}</Swap></span>{/if}
        <input bind:this={input} value={query} aria-label={label} autocomplete="off" spellcheck="false" enterkeyhint="go"
          role="combobox" aria-expanded={open} aria-controls="{id}-list" aria-activedescendant={active}
          oninput={(event) => ontype(event.currentTarget.value)} {onkeydown} />
        <span class="end"><Button bare material="none" icon="close" label={query ? 'Clear' : 'Close'} onclick={() => { if (query) { ontype(''); input?.focus(); } else onclose(); }} /></span>
      </div>
    </div>
  </div>
</Material>
<div class="below" class:phone={screen.phone} bind:this={below}>
  <Surface material="glass" size="panel" nest="tight" connected={!open} onjoin={joined}>
    {#if out}<Swap id={open ? view : undefined} what={open ? list : undefined}>{#snippet children(list, now)}<div class="list" data-corner id={now ? `${id}-list` : undefined} role="listbox" aria-label={about}>{@render children(list, now)}</div>{/snippet}</Swap>{/if}
  </Surface>
</div>
</Group>
</div>

<style>
  .search { --apart: 0; --room: calc(var(--apart) * (var(--size-control) + var(--space-gap))); --open: min(calc(var(--size-panel) + 2 * var(--space-section)), calc(100vw - 2 * var(--space-edge))); position: relative; width: max-content; }
  .back { position: absolute; }
  :global(.coastal-search) {
    position: relative;
    width: max-content;
    max-width: min(var(--size-panel), calc(100vw - 2 * calc(var(--reach-blur) - var(--space-edge)) - var(--room)));
    margin-inline-start: var(--room);
    border-radius: var(--radius-round);
    overflow: clip;
    pointer-events: auto;
    cursor: pointer;
  }
  :global(.coastal-search[data-open]) { width: var(--open); max-width: none; cursor: auto; }
  :global(.coastal-search[data-lg-fallback]) { background: var(--fill-shade); }
  .field { display: flex; align-items: center; gap: var(--space-nest); min-width: 0; height: var(--size-control); padding-inline: var(--space-gap); }
  /* Round, with its icon in the middle. */
  .small :global(.coastal-search:not([data-open]) .field) { padding-inline: calc((var(--size-control) - var(--size-icon)) / 2); }
  .small :global(.coastal-search:not([data-open]) .words) { position: absolute; width: 0; overflow: hidden; }
  .words { position: relative; display: grid; flex: 1; align-items: center; min-width: 0; height: 100%; }
  .where, .type { opacity: 0; visibility: hidden; }
  .name { max-width: calc(100vw - 2 * var(--reach-blur)); }
  .type { display: flex; align-items: center; min-width: 0; height: 100%; }
  /* The one that is not there takes no room. */
  .away { position: absolute; left: 0; }
  .type.away { inset: 0; }
  input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; background: none; color: inherit; font: var(--text-body); outline: none; }
  .hint { position: absolute; left: 0; pointer-events: none; }
  .steps { display: flex; align-items: center; gap: var(--space-nest); }
  .steps:not(:empty) { padding-right: var(--space-nest); }
  .step { flex: none; --outer-height: calc(var(--size-control) - 2 * var(--space-tight)); }
  /* As near the glass as anything nested, with its icon as far from the edge as the magnifying glass. */
  .end { --outer-height: calc(var(--size-control) - 2 * var(--space-tight)); flex: none; margin-inline-end: calc((var(--size-icon) - var(--outer-height)) / 2); }
  /* As wide as the field, and as far under it as what splits off from the `Pill`. Its place is kept, out or not, and takes no room. */
  .below { --off: var(--space-gap); position: absolute; top: calc(100% + var(--off)); left: var(--room); width: var(--open); }
  .phone { --off: var(--space-nest); }
  .below > :global([data-lg-piece] > *) { flex: 1; min-width: 0; }
  .list { max-height: calc(100svh - 2 * var(--space-edge) - var(--size-control) - var(--off) - 2 * var(--space-tight)); --corner: var(--outer-corner); --side: var(--size-panel); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; }
</style>
