<!--
  The search in the middle of the top. It is always a pill, made like the one of a `Chat`. At rest it is one button: a magnifying glass, where
  you are and what that is part of. Pressed, the same glass opens into the line you type in, with a button of glass at its end that clears and closes it.
  What is found splits off below it. A round button on its left holds the way to every page, and those split off below that.
  Away from where you started, a way back splits off on the left of both. All of it stands in the middle as one.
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
  let { open, label, about, name, line, query, hint, path = [], list, view, active, links, linked = $bindable(false), before, small = false, input = $bindable(), element = $bindable(), onopen, onclose, ontype, onback, onreturn, onkeydown, children }: {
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
    /** What it found, below it. Handed on to what draws it, also while it leaves. Without it there is only the line to type in. */
    list?: T;
    /** Which list that is. Another one swaps, the same one only changes. */
    view: string;
    /** The id of the one the keys are on, for a screen reader. The page keeps it in sight. */
    active?: string;
    /** The way to every page, as `Cell`s: a round button on the left opens them below it. Hears how to close them. */
    links?: Snippet<[leave: () => void]>;
    /** Whether those are open. */
    linked?: boolean;
    /** The page you came from. With it a button back to there stands on the left. */
    before?: string;
    /** At rest only the magnifying glass, without the button for the pages, for where something else stands beside it and there is little room. */
    small?: boolean;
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
  const id = $props.id(), { focus, share } = useMotion();
  let root = $state<HTMLElement>(), glass = $state<HTMLElement>(), button = $state<HTMLElement>(), found = $state<HTMLElement>(), pages = $state<HTMLElement>();
  // On a phone the open field needs the whole width, and a small one has no room beside it.
  const alone = $derived(open && screen.phone), apart = $derived(!!before && !alone), beside = $derived(!!links && !alone && !small);
  const shows = $derived(open && list !== undefined), leads = $derived(linked && beside);
  /** What splits off below is only there from then until it has flowed back in. On the way back what was found gets lower too, so a long list goes up into the field and not to its own middle. */
  let out = $state(false), led = $state(false);
  $effect.pre(() => { if (shows) out = true; });
  $effect.pre(() => { if (leads) led = true; });
  $effect(() => { element = root?.querySelector<HTMLElement>('.bar button.under') ?? undefined; });
  $effect(() => { if (open) linked = false; });
  $effect(() => { if (open && active) document.getElementById(active)?.parentElement?.scrollIntoView({ block: 'nearest' }); });
  /** Whoever went back with the keyboard goes on from here once the button is gone. */
  const goes = async (event: MouseEvent) => { onreturn?.(); await tick(); if (!before && event.detail === 0) element?.focus({ preventScroll: true }); };
  const leave = () => { if (pages?.contains(document.activeElement)) button?.focus({ preventScroll: true }); linked = false; };
  /** Opened with the keyboard, that goes along. */
  const lead = async (event: MouseEvent) => { if (linked) return leave(); linked = true; if (event.detail === 0) { await tick(); pages?.querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true }); } };
  const within = (event: Event, ...parts: (HTMLElement | undefined)[]) => event.target instanceof Node && parts.some((part) => part?.contains(event.target as Node));
  function press(event: PointerEvent) {
    if (open && !within(event, glass, found)) onclose();
    if (linked && !within(event, button, pages)) linked = false;
  }
  const escape = (event: KeyboardEvent) => { if (event.key !== 'Escape' || !linked) return; event.preventDefault(); event.stopPropagation(); leave(); };
</script>

<!-- A press anywhere else closes it. One in it leaves the caret where it is, so you can go on typing. -->
<svelte:window onpointerdown={press} onkeydowncapture={escape} onmousedown={(event) => { if (open && input && document.activeElement === input && event.target !== input && within(event, glass, found)) event.preventDefault(); }} />

<div class="search" class:small class:phone={screen.phone} bind:this={root} {@attach share('--apart', () => apart)} {@attach share('--beside', () => beside)}>
<Group gap={screen.phone ? 'nest' : 'gap'}>
  <div class="back"><Button bare icon="left" label={before ? `Back to ${before}` : 'Back'} connected={!apart} onclick={goes} /></div>
  <div class="ways"><Surface material="glass" shape="circle" label="Pages" hint="Pages" expanded={linked} connected={!beside} from={glass} bind:element={button} onclick={lead}><Icon name="menu" /></Surface></div>
  <div class="bar"><Surface material="glass" size="panel" shape="pill" nest holds label={open ? label : `${label}. ${name}, ${line}`} expanded={open} bind:element={glass} onclick={() => (open ? input?.focus() : onopen())}>
    <div class="in" {@attach share('--open', () => open)}>
      <Swap id={open ? 'write' : 'rest'} what={{ open }} fit>{#snippet children({ open }, here)}
        {#if !open}<div class="rest">{#if !small}<Swap id="{name}, {line}" what={{ name, line }} fit>{#snippet children({ name, line })}<div class="name"><span role="status"><Text lines={1}>{name}</Text></span><Text role="small" quiet lines={1}>{line}</Text></div>{/snippet}</Swap>{/if}</div>
        {:else}<div class="write">
          <Swap id={path.map((step) => step.id).join(' ') || 'none'} what={path} fit>{#snippet children(path)}<div class="steps">{#each path.slice(-3) as step (step.id)}<span class="step"><Surface material="glass" shape="round" fit label="Back from {step.name}" onclick={() => { onback(); input?.focus(); }}><Text>{step.name}</Text></Surface></span>{/each}</div>{/snippet}</Swap>
          <input bind:this={input} value={query} placeholder={path.length ? undefined : hint} aria-label={label} autocomplete="off" spellcheck="false" enterkeyhint="go"
            role="combobox" aria-expanded={shows} aria-controls={here ? `${id}-list` : undefined} aria-activedescendant={active}
            oninput={(event) => ontype(event.currentTarget.value)} {onkeydown} />
        </div>{/if}
      {/snippet}</Swap>
      <span class="start"><Icon name="search" /></span>
      <div class="end" inert={!open} {@attach focus(() => open, 'push')}><Button bare icon="close" label={query ? 'Clear' : 'Close'} onclick={() => { if (query) { ontype(''); input?.focus(); } else onclose(); }} /></div>
    </div>
  </Surface></div>
  <div class="below found" bind:this={found}><Surface material="glass" size="panel" nest="tight" connected={!shows} from={glass} onjoin={() => { if (!shows) out = false; }}>
    {#if out}<Swap id={shows ? view : undefined} what={shows ? list : undefined}>{#snippet children(list, now)}<div class="list" data-corner id={now ? `${id}-list` : undefined} role="listbox" aria-label={about}>{@render children(list, now)}</div>{/snippet}</Swap>{/if}
  </Surface></div>
  <div class="below pages" bind:this={pages}><Surface material="glass" size="panel" nest="tight" connected={!leads} from={button} onjoin={() => { if (!leads) led = false; }}>
    {#if led}<nav aria-label="Pages">{@render links?.(leave)}</nav>{/if}
  </Surface></div>
</Group>
</div>

<style>
  .search {
    --apart: 0; --beside: 0; --off: var(--space-gap);
    /* What the way back takes, and that with the button beside it. */
    --one: calc(var(--size-control) + var(--off)); --first: calc(var(--apart) * var(--one)); --room: calc(var(--first) + var(--beside) * var(--one));
    --open-wide: min(calc(var(--size-panel) + 2 * var(--space-section)), calc(100vw - 2 * var(--space-edge)));
    position: relative; width: max-content; pointer-events: auto;
  }
  .phone { --off: var(--space-nest); }
  /* The bar gets higher than they are, and they stay beside its middle. */
  .back, .ways { position: absolute; inset-block: 0; left: 0; display: grid; align-items: center; }
  .ways { left: var(--first); }
  .bar { width: max-content; margin-inline-start: var(--room); }
  .in { --open: 0; position: relative; }
  /* One control high at rest, as the pill in the corner. Open it is as high and as round as the line of a `Chat`, and what is in it goes in as far. */
  .rest { display: flex; align-items: center; height: calc(var(--size-control) - 2 * var(--space-nest)); padding-inline: calc(2 * var(--space-nest) + var(--size-icon)) var(--space-nest); }
  .name { max-width: calc(100vw - 2 * var(--reach-blur) - var(--size-control)); }
  .write { display: flex; align-items: center; width: calc(var(--open-wide) - 2 * var(--space-nest)); height: var(--size-control); padding-inline: calc(var(--space-gap) + var(--size-icon) + var(--space-nest)) calc(var(--size-control) + var(--space-nest)); }
  .start { position: absolute; inset-block: 0; left: calc((1 + var(--open)) * var(--space-nest)); display: grid; align-items: center; }
  .end { position: absolute; inset: 0 0 auto auto; --outer-height: var(--size-control); opacity: 0; visibility: hidden; }
  /* Round, with its icon in the middle. */
  .small .rest { width: calc(var(--size-control) - 2 * var(--space-nest)); padding: 0; }
  .small .start { left: calc(var(--space-tight) + var(--open) * (var(--space-gap) - var(--space-tight))); }
  input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; background: none; color: inherit; font: var(--text-body); outline: none; pointer-events: auto; }
  input::placeholder { color: inherit; opacity: 1; }
  .steps { display: flex; align-items: center; gap: var(--space-nest); }
  .steps:not(:empty) { padding-right: var(--space-nest); }
  .step { flex: none; --outer-height: calc(var(--size-control) - 2 * var(--space-tight)); }
  /* As far under it as what splits off from the `Pill`. Their places are kept, out or not, and take no room. */
  .below { position: absolute; top: calc(100% + var(--off)); }
  .below > :global([data-lg-piece] > *) { flex: 1; min-width: 0; }
  .found { left: var(--room); width: var(--open-wide); }
  .pages { left: var(--first); width: calc(var(--width-half) + var(--size-control)); }
  .list { max-height: calc(100svh - 2 * var(--space-edge) - var(--height-row) - var(--off) - 2 * var(--space-tight)); --corner: var(--outer-corner); --side: var(--size-panel); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; }
</style>
