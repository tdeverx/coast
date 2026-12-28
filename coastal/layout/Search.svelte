<!--
  The search of an app, on the left of the top: the line you type in, made like the one of a `Chat`. At rest it is one button, as high as any and only as wide as what it is for.
  Pressed, it opens to the line you type in, and a button of glass comes up at its end that clears and closes it.
  What is found splits off below it.
  Away from where you started, a way back splits off on its left, like that of a `Fold`. Open, this takes that in too.
  What stands `aside` is about the page, like a `Segmented` with the ways to see it. Open, this takes all of that in and has its place.
  What stands before it, like a `Fold`, is one group with it: open it takes that in, and that can open over it.
  It decides nothing: what is found, and what the keys do, is up to the page.
-->
<script lang="ts" generics="T extends object">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import Icon, { type IconName } from '../elements/Icon.svelte';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import Group from '../materials/Group.svelte';
  import { resized } from '../materials/resized';
  import Swap from '../materials/Swap.svelte';
  import { screen } from '../tokens/screen';
  let { open, label, about, said, query, hint, icon, path = [], list, view, active, small = false, room, foot = false, before, away = 'left', onreturn, aside, tools, start, over = false, input = $bindable(), element = $bindable(), onopen, onclose, ontype, onback, onkeydown, children: draws }: {
    open: boolean;
    /** What it does, for a screen reader. */
    label: string;
    /** What is in the list, for a screen reader. */
    about: string;
    /** Stands there in place of the `hint`: what they just did, or where they are. */
    said?: string;
    query: string;
    /** Stands in the empty line, also at rest. */
    hint: string;
    /** Stands before what is `said`, and alone when it is `small`. Without it that is the magnifying glass, and what is `said` has none. */
    icon?: IconName;
    /** What was picked on the way, each a step back. A phone only has room for the last one. */
    path?: { id: string; name: string }[];
    /** What it found, below it. Handed on to what draws it, also while it leaves. Without it there is only the line to type in. */
    list?: T;
    /** Which list that is. Another one swaps, the same one only changes. */
    view: string;
    /** The id of the one the keys are on, for a screen reader. The page keeps it in sight. */
    active?: string;
    /** At rest only its icon, for where something else stands beside it and there is little room. `true` takes in what stands before it, `'beside'` leaves that where it is. */
    small?: boolean | 'beside';
    /** How wide it can be at most, in px. A `Dock` hands it to what stands `beside`. */
    room?: number;
    /** It stands in something with a foot, like a `Side`. It is as wide as that has room for, and what is found ends over the foot. */
    foot?: boolean;
    /** The page you came from. With it a button back to there stands on the left. Open, this takes it in: that has its own way out. */
    before?: string;
    /** Which way the page goes when someone goes back, as `Pages` moves it. The arrow points there. With less movement it goes nowhere, and the arrow points left. */
    away?: 'left' | 'down' | 'right';
    /** Back to the page before this one. */
    onreturn?: () => void;
    /** What the page itself has, between the way back and this, like a `Segmented` and a `Button`. Its place goes while this is open. Hears whether it is taken in, and the glass that does, for their `connected` and `from`. */
    aside?: Snippet<[taken: boolean, glass: HTMLElement | undefined]>;
    /** Bare `Button`s for the page behind it, before the one that closes it, and only there while this is open. A menu of theirs leaves this open. */
    tools?: Snippet;
    /** What stands before it, on its left. Hears whether this takes it in, open or small, and the glass that does. */
    start?: Snippet<[taken: boolean, glass: HTMLElement | undefined]>;
    /** That has opened over this, like a `Fold`. Then this flows into it, and comes back out to its place after. */
    over?: boolean;
    input?: HTMLInputElement;
    /** The button it is at rest, to hand the keys back to. */
    element?: HTMLElement;
    onopen: () => void;
    onclose: () => void;
    ontype: (text: string) => void;
    /** One step back. */
    onback: () => void;
    onkeydown: (event: KeyboardEvent) => void;
    /** Draws the list, and hears whether it is still the one that counts. */
    children: Snippet<[list: T, now: boolean]>;
  } = $props();
  const id = $props.id(), { focus, follow, share } = useMotion(), link = useLink();
  let root = $state<HTMLElement>(), glass = $state<HTMLElement>(), found = $state<HTMLElement>();
  const takes = $derived(open || small === true), shows = $derived(open && list !== undefined), tiny = $derived(!!small && !open);
  /** How wide what stands aside is. */
  let broad = $state(0);
  const returns = $derived(!!before && !open);
  /** How far down it stands. What is found ends on the screen, also when it is not along the top. */
  let top = $state(0);
  $effect(() => { if (shows && root) top = root.getBoundingClientRect().top; });
  /** How wide what it stands in is. */
  let around = $state<number>();
  $effect(() => { const parent = foot ? root?.parentElement : undefined; if (parent) return resized(() => { around = parent.clientWidth; }, parent); });
  const given = $derived(room ?? around);
  /** What stands before it takes of the room. */
  let lead = $state(0);
  /** How wide what stands at its end is. */
  let ends = $state(0);
  /** How wide the words in it are at rest. */
  let words = $state<DOMRectReadOnly>();
  /** To the next whole px, or the last letter would not fit. */
  const hug = $derived(words && Math.ceil(words.width));
  /** by hand: as many of them as there is room for */
  const most = $derived(screen.phone ? 1 : 3);
  /** How wide what was picked on the way is. The line gets that much wider, so there is as much room to type as before. */
  let taken = $state(0);
  const measure: Attachment<HTMLElement> = (node) => resized(() => { taken = node.offsetWidth; }, node);
  /** What was found is only there from then until it has flowed back in. On the way back it gets lower too, so a long list goes up into the field and not to its own middle. */
  let out = $state(false);
  $effect.pre(() => { if (shows) out = true; });
  $effect(() => { element = root?.querySelector<HTMLElement>('.bar button.under') ?? undefined; });
  $effect(() => { if (open && active) document.getElementById(active)?.parentElement?.scrollIntoView({ block: 'nearest' }); });
  const within = (event: Event, ...parts: (HTMLElement | undefined)[]) => event.target instanceof Node && parts.some((part) => part?.contains(event.target as Node));
  /** A menu one of its `tools` has open stands somewhere else, but belongs to it. */
  const asks = () => !!glass?.querySelector('[aria-haspopup][aria-expanded="true"]');
  const press = (event: PointerEvent) => { if (open && !asks() && !within(event, glass, found)) onclose(); };
</script>

{#snippet rests({ said, hint }: { said?: string; hint: string })}{#if said}<span class="said">{#if icon}<Icon name={icon} />{/if}<Text lines={1}>{said}</Text></span>{:else}<Text lines={1}>{hint}</Text>{/if}{/snippet}

<!-- A press anywhere else closes it. One in it leaves the caret where it is, so you can go on typing. -->
<svelte:window onpointerdowncapture={press} onmousedown={(event) => { if (open && input && document.activeElement === input && event.target !== input && within(event, glass, found)) event.preventDefault(); }} />

<div class="search" class:phone={screen.phone} bind:this={root} {@attach share('--full', () => open)} {@attach share('--takes', () => takes)}>
<Group><div class="row">
  {#if onreturn}<div class="away" bind:offsetWidth={lead} {@attach share('--apart', () => returns)}><div class="back"><Button bare icon="left" points={link.still ? 'left' : away} label={before ? `Back to ${before}` : 'Back'} connected={!returns} from={glass} onclick={onreturn} /></div></div>{/if}
  {#if aside}<div class="aside" {@attach follow('--broad', () => broad, 'push')}><div class="stands" bind:offsetWidth={broad}>{@render aside(open, glass)}</div></div>{/if}
  {#if start}<div class="start" bind:offsetWidth={lead}><div class="lead">{@render start(takes, glass)}</div></div>{/if}
  <div class="bar"><Surface material="glass" size="panel" shape="pill" nest holds connected={over} {label} expanded={open} bind:element={glass} onclick={() => (open ? input?.focus() : onopen())}>
    <div class="in" {@attach share('--line', () => !tiny)} {@attach share('--open', () => open)} {@attach follow('--given', () => (given === undefined ? undefined : given - lead), 'push')} {@attach follow('--hug', () => hug, 'push')} {@attach follow('--more', () => (path.length ? taken : 0), 'push')} {@attach follow('--ends', () => ends || undefined, 'push')}>
      <div class="write" inert={!open} {@attach focus(() => !tiny)} {@attach share('--picked', () => path.length > 0, 'push')}>
        <Swap id={path.map((step) => step.id).join(' ') || 'none'} what={path} fit>{#snippet children(path, now)}<div class="steps" {@attach now && path.length > 0 && measure}>{#each path.slice(-most) as step (step.id)}<span class="step"><Surface material="glass" shape="round" fit label="Back from {step.name}" onclick={() => { onback(); input?.focus(); }}><Text lines={1}>{step.name}</Text></Surface></span>{/each}</div>{/snippet}</Swap>
        <div class="line">
          <span class="size" aria-hidden="true" bind:contentRect={words}>{@render rests({ said, hint })}</span>
          <div class="hint" class:over={query || path.length || tiny} role="status"><Swap id={said || hint} what={{ said, hint }}>{#snippet children(what)}{@render rests(what)}{/snippet}</Swap></div>
          <input bind:this={input} value={query} aria-label={label} autocomplete="off" spellcheck="false" enterkeyhint="go"
            role="combobox" aria-expanded={shows} aria-controls={shows ? `${id}-list` : undefined} aria-activedescendant={active}
            oninput={(event) => ontype(event.currentTarget.value)} {onkeydown} />
        </div>
      </div>
      {#if small}<span class="icon" {@attach focus(() => tiny)}><Icon name={icon ?? 'search'} /></span>{/if}
      <!-- svelte-ignore a11y_no_static_element_interactions (Escape closes it from a button in it as well) -->
      <div class="end" inert={!open} onkeydown={(event) => { if (event.key === 'Escape' && !asks()) onkeydown(event); }} bind:offsetWidth={ends} {@attach focus(() => open, 'push')}>{@render tools?.()}<Button bare icon="close" label={query ? 'Clear' : 'Close'} onclick={() => { if (query) { ontype(''); input?.focus(); } else onclose(); }} /></div>
    </div>
  </Surface>
  <div class="found" bind:this={found}><Surface material="glass" size="panel" nest="tight" connected={!shows} from={glass} onjoin={() => { if (!shows) out = false; }}>
    {#if out}<Swap id={shows ? view : undefined} what={shows ? list : undefined}>{#snippet children(list, now)}<div class="list" data-corner id={now ? `${id}-list` : undefined} role="listbox" aria-label={about} class:over-foot={foot} {@attach follow('--top', () => top, 'push')}>{@render draws(list, now)}</div>{/snippet}</Swap>{/if}
  </Surface></div></div>
</div></Group>
</div>

<style>
  .search {
    --full: 0; --takes: 0; --off: var(--space-gap);
    width: max-content; text-align: start;
    /* What stands before it keeps its height, also when this is higher. */
    height: var(--size-control);
  }
  .phone { --off: var(--space-nest); }
  .row { display: flex; }
  /* What the way back takes. At rest it is under the button. */
  .away { --apart: 0; position: relative; width: calc(var(--apart) * (var(--size-control) + var(--off))); }
  .back, .stands { position: absolute; inset: 0 auto auto 0; }
  .aside { --broad: 0px; position: relative; width: calc((1 - var(--full)) * (var(--broad) + var(--off))); }
  .stands { width: max-content; }
  /* The gap goes along with what is taken in. */
  .lead { padding-inline-end: calc((1 - var(--takes)) * var(--off)); }
  /* Open it is higher than what stands beside it, and keeps its middle at the same height. */
  .bar { position: relative; width: max-content; margin-block-start: calc(-1 * var(--full) * var(--space-nest)); }
  /* At rest one control high. Open as high and as round as the line of a `Chat`, and what is in it goes in as far. Small it is one control, round, with its icon in the middle. */
  .in {
    --line: 1; --open: 0; --hug: 0px; --more: 0px; --ends: var(--size-control); --given: var(--width-page);
    --wide: min(calc(var(--size-panel) + 2 * var(--space-section) + max(0px, var(--more) - var(--space-gap))), var(--given));
    --round: var(--size-control-small); --most: calc(var(--wide) - 2 * var(--space-nest));
    --rest: calc(var(--round) + var(--line) * (min(var(--most), var(--hug) + 2 * var(--space-nest)) - var(--round)));
    position: relative; width: calc(var(--rest) + var(--open) * (var(--most) - var(--rest))); height: calc(var(--size-control) - (1 - var(--open)) * 2 * var(--space-nest));
  }
  /* Words go in as far as any. What was picked is a button like the one at the end, so it stands right in its own end of the line, as far from the side as from above and below. */
  .write { --picked: 0; display: flex; align-items: center; height: 100%; padding-inline: calc((1 - var(--picked)) * (var(--space-nest) + var(--open) * (var(--space-gap) - var(--space-nest)))) calc(var(--space-nest) + var(--open) * var(--ends)); }
  .line { flex: 1; position: relative; min-width: 0; height: 100%; }
  /* The bounce on the way back is not a reason to cut the word off. */
  .hint { position: absolute; inset: 0; min-width: min(var(--hug), var(--most)); display: grid; align-items: center; pointer-events: none; }
  .said { display: flex; align-items: center; gap: var(--space-nest); }
  .size { position: absolute; width: max-content; visibility: hidden; }
  .over { opacity: 0; }
  .icon { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; opacity: 0; visibility: hidden; }
  .end { position: absolute; inset: 0 0 auto auto; display: flex; gap: var(--space-nest); --outer-height: var(--size-control); opacity: 0; visibility: hidden; }
  input { position: relative; width: 100%; height: 100%; padding: 0; border: 0; background: none; color: inherit; font: var(--text-body); outline: none; pointer-events: auto; }
  /* However long a name is, there is room left to type. */
  .steps { max-width: calc(var(--given) - 2 * var(--space-nest) - var(--size-control) - var(--width-least)); display: flex; align-items: center; gap: var(--space-nest); }
  .steps:not(:empty) { padding-right: var(--space-gap); }
  .step { flex: 0 1 auto; min-width: 0; --outer-height: var(--size-control); }
  /* As far under it as what splits off from the `Pill`. Its place is kept, out or not, and takes no room. */
  .found { position: absolute; top: calc(100% + var(--off)); inset-inline: 0; }
  .found > :global([data-lg-piece] > *) { flex: 1; min-width: 0; }
  .list { --top: 0px; --end: var(--space-edge); max-height: calc(100svh - max(var(--space-edge), var(--top)) - var(--end) - var(--height-row) - var(--off) - 2 * var(--space-tight)); --corner: var(--outer-corner); --side: var(--size-panel); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; }
  .over-foot { --end: calc(max(var(--space-edge), env(safe-area-inset-bottom)) + var(--size-control) + var(--space-gap)); }
</style>
