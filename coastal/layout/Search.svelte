<!--
  The search in the middle of the top: the line you type in, made like the one of a `Chat`. At rest it is as large and one button, with only what it is for in it.
  Pressed, you type in it, and a button of glass comes up at its end that clears and closes it.
  What is found splits off below it. Away from where you started, a way back splits off on its left, and the two stand in the middle as one.
  It decides nothing: what is found, and what the keys do, is up to the page.
-->
<script lang="ts" generics="T extends object">
  import { tick, type Snippet } from 'svelte';
  import Button from '../elements/Button.svelte';
  import Icon from '../elements/Icon.svelte';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Group from '../materials/Group.svelte';
  import Swap from '../materials/Swap.svelte';
  import { screen } from '../tokens/screen';
  let { open, label, about, said, query, hint, path = [], list, view, active, before, small = false, room, input = $bindable(), element = $bindable(), onopen, onclose, ontype, onback, onreturn, onkeydown, children }: {
    open: boolean;
    /** What it does, for a screen reader. */
    label: string;
    /** What is in the list, for a screen reader. */
    about: string;
    /** Stands there for a moment in place of the `hint`, like what they just did. */
    said?: string;
    query: string;
    /** Stands in the empty line, also at rest. */
    hint: string;
    /** What was picked on the way, each a step back. */
    path?: { id: string; name: string }[];
    /** What it found, below it. Handed on to what draws it, also while it leaves. Without it there is only the line to type in. */
    list?: T;
    /** Which list that is. Another one swaps, the same one only changes. */
    view: string;
    /** The id of the one the keys are on, for a screen reader. The page keeps it in sight. */
    active?: string;
    /** The page you came from. With it a button back to there stands on the left. */
    before?: string;
    /** At rest only the magnifying glass, for where something else stands beside it and there is little room. */
    small?: boolean;
    /** How wide it can be at most, in px, with the way back beside it. A `Dock` hands it to its `middle`. */
    room?: number;
    input?: HTMLInputElement;
    /** The button it is at rest, to hand the keys back to. */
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
  const id = $props.id(), { focus, follow, share } = useMotion();
  let root = $state<HTMLElement>(), glass = $state<HTMLElement>(), found = $state<HTMLElement>();
  // On a phone the open field needs the whole width.
  const apart = $derived(!!before && !(open && screen.phone)), shows = $derived(open && list !== undefined), tiny = $derived(small && !open);
  /** What was found is only there from then until it has flowed back in. On the way back it gets lower too, so a long list goes up into the field and not to its own middle. */
  let out = $state(false);
  $effect.pre(() => { if (shows) out = true; });
  $effect(() => { element = root?.querySelector<HTMLElement>('.bar button.under') ?? undefined; });
  $effect(() => { if (open && active) document.getElementById(active)?.parentElement?.scrollIntoView({ block: 'nearest' }); });
  /** Whoever went back with the keyboard goes on from here once the button is gone. */
  const goes = async (event: MouseEvent) => { onreturn?.(); await tick(); if (!before && event.detail === 0) element?.focus({ preventScroll: true }); };
  const within = (event: Event, ...parts: (HTMLElement | undefined)[]) => event.target instanceof Node && parts.some((part) => part?.contains(event.target as Node));
  const press = (event: PointerEvent) => { if (open && !within(event, glass, found)) onclose(); };
</script>

<!-- A press anywhere else closes it. One in it leaves the caret where it is, so you can go on typing. -->
<svelte:window onpointerdown={press} onmousedown={(event) => { if (open && input && document.activeElement === input && event.target !== input && within(event, glass, found)) event.preventDefault(); }} />

<div class="search" class:phone={screen.phone} bind:this={root} {@attach share('--apart', () => apart)} {@attach share('--full', () => !tiny)}>
<Group gap={screen.phone ? 'nest' : 'gap'}>
  <div class="back"><Button bare icon="left" label={before ? `Back to ${before}` : 'Back'} connected={!apart} onclick={goes} /></div>
  <div class="bar"><Surface material="glass" size="panel" shape="pill" nest holds {label} expanded={open} bind:element={glass} onclick={() => (open ? input?.focus() : onopen())}>
    <div class="in" {@attach share('--beside', () => apart)} {@attach share('--line', () => !tiny)} {@attach follow('--given', () => room, 'push')}>
      <div class="write" inert={!open} {@attach focus(() => !tiny)}>
        <Swap id={path.map((step) => step.id).join(' ') || 'none'} what={path} fit>{#snippet children(path)}<div class="steps">{#each path.slice(-3) as step (step.id)}<span class="step"><Surface material="glass" shape="round" fit label="Back from {step.name}" onclick={() => { onback(); input?.focus(); }}><Text>{step.name}</Text></Surface></span>{/each}</div>{/snippet}</Swap>
        <div class="line">
          <div class="hint" class:over={query || path.length} role="status"><Swap id={said || hint} what={said || hint}>{#snippet children(text)}<Text lines={1}>{text}</Text>{/snippet}</Swap></div>
          <input bind:this={input} value={query} aria-label={label} autocomplete="off" spellcheck="false" enterkeyhint="go"
            role="combobox" aria-expanded={shows} aria-controls={shows ? `${id}-list` : undefined} aria-activedescendant={active}
            oninput={(event) => ontype(event.currentTarget.value)} {onkeydown} />
        </div>
      </div>
      {#if small}<span class="start" {@attach focus(() => tiny)}><Icon name="search" /></span>{/if}
      <div class="end" inert={!open} {@attach focus(() => open, 'push')}><Button bare icon="close" label={query ? 'Clear' : 'Close'} onclick={() => { if (query) { ontype(''); input?.focus(); } else onclose(); }} /></div>
    </div>
  </Surface></div>
  <div class="found" bind:this={found}><Surface material="glass" size="panel" nest="tight" connected={!shows} from={glass} onjoin={() => { if (!shows) out = false; }}>
    {#if out}<Swap id={shows ? view : undefined} what={shows ? list : undefined}>{#snippet children(list, now)}<div class="list" data-corner id={now ? `${id}-list` : undefined} role="listbox" aria-label={about}>{@render children(list, now)}</div>{/snippet}</Swap>{/if}
  </Surface></div>
</Group>
</div>

<style>
  .search {
    --apart: 0; --full: 1; --off: var(--space-gap);
    /* What the way back takes. */
    --room: calc(var(--apart) * (var(--size-control) + var(--off)));
    position: relative; width: max-content; pointer-events: auto;
    /* It is higher than what stands beside it, and has its middle at the same height. */
    margin-block-start: calc(-1 * var(--full) * var(--space-nest));
  }
  .phone { --off: var(--space-nest); }
  .back { position: absolute; inset-block: 0; left: 0; display: grid; align-items: center; }
  .bar { width: max-content; margin-inline-start: var(--room); }
  /* As high and as round as the line of a `Chat`, and what is in it goes in as far. Small it is one control, round, with its icon in the middle. */
  .in {
    --line: 1; --beside: 0; --given: calc(100vw - 2 * var(--space-edge));
    --wide: min(calc(var(--size-panel) + 2 * var(--space-section)), calc(var(--given) - var(--beside) * (var(--size-control) + var(--off))));
    position: relative; width: calc(var(--size-control) + var(--line) * (var(--wide) - var(--size-control)) - 2 * var(--space-nest)); height: calc(var(--size-control) - (1 - var(--line)) * 2 * var(--space-nest));
  }
  .write { display: flex; align-items: center; height: 100%; padding-inline: var(--space-gap) calc(var(--size-control) + var(--space-nest)); }
  .line { flex: 1; position: relative; min-width: 0; height: 100%; }
  .hint { position: absolute; inset: 0; display: grid; align-items: center; pointer-events: none; }
  .over { opacity: 0; }
  .start { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; }
  .end { position: absolute; inset: 0 0 auto auto; --outer-height: var(--size-control); opacity: 0; visibility: hidden; }
  input { position: relative; width: 100%; height: 100%; padding: 0; border: 0; background: none; color: inherit; font: var(--text-body); outline: none; pointer-events: auto; }
  .steps { display: flex; align-items: center; gap: var(--space-nest); }
  .steps:not(:empty) { padding-right: var(--space-nest); }
  .step { flex: none; --outer-height: calc(var(--size-control) - 2 * var(--space-tight)); }
  /* As far under it as what splits off from the `Pill`. Its place is kept, out or not, and takes no room. */
  .found { position: absolute; top: calc(100% + var(--off)); left: var(--room); right: 0; }
  .found > :global([data-lg-piece] > *) { flex: 1; min-width: 0; }
  .list { max-height: calc(100svh - 2 * var(--space-edge) - var(--height-row) - var(--off) - 2 * var(--space-tight)); --corner: var(--outer-corner); --side: var(--size-panel); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; }
</style>
