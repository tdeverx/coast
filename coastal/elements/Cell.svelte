<!--
  One line in `Cells`: what it is on the left, what it says or does on the right. A control at its end takes its name from it, and a press anywhere on the line.
-->
<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import { useInside, useOpener } from '../layout/menus.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import { inkOf } from '../materials/answer.svelte';
  import Shimmer from '../effects/Shimmer.svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import { provideLine, useLines } from './line';
  import Button from './Button.svelte';
  import Cell from './Cell.svelte';
  import Media from './Media.svelte';
  import Stack from '../layout/Stack.svelte';
  import Swap from '../materials/Swap.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  let { label, icon, art, number, plays, line, long = false, value, heading = false, opens = false, pressed, disabled: off = false, busy = false, danger, tone, hint, href, away = false, menu, keeps = false, one = false, only = false, details, open = $bindable(false), onreset, onclick, children }: {
    label: string;
    icon?: IconName;
    /** A small picture in front, in place of the icon. */
    art?: string;
    /** Which one it is, in place of the icon, like a song on its record. While it is pointed at, or has the keyboard, it makes way for a sign that says a press plays it. */
    number?: number;
    /** With a `number`: this one is what plays, or it is on hold. Then its sign stays, and says what a press does. */
    plays?: 'now' | 'held';
    /** One line under the label. */
    line?: string;
    /** The line under it may take as many lines as it needs, for a few words of help. */
    long?: boolean;
    /** What it is set to, quietly on the right. */
    value?: string;
    /** Only names the lines under it, up to the next heading. */
    heading?: boolean;
    /** Leads to more, and says so with an arrow. While that stands next to it, set `open` and the line stays lit. */
    opens?: boolean;
    /** The one chosen in a list. It gets a tick, and no tint. */
    pressed?: boolean;
    disabled?: boolean;
    busy?: boolean;
    /** Takes something away or cannot be undone. */
    danger?: boolean;
    /** How it went, in its icon. Only next to words that say it too. */
    tone?: 'success' | 'warning' | 'info' | 'danger';
    /** A few words more, shown when a pointer rests on it. */
    hint?: string;
    /** Goes there: a real link. */
    href?: string;
    /** That is outside the app, and it says so. */
    away?: boolean;
    /** `Cell`s that come up next to it. In a menu they take its place, with a way back. */
    menu?: Snippet;
    /** In a menu: it stays open after this, for something that is ticked on and off. */
    keeps?: boolean;
    /** The buttons at its end exclude each other: once one is on, the others step back. */
    one?: boolean;
    /** Only what is at its end shows, spread evenly over the line: a row of stars, or of things to tick. The label is still read out. */
    only?: boolean;
    /** More lines that open right under it, in the same glass. */
    details?: Snippet;
    /** Whether they are open, or what it `opens`. */
    open?: boolean;
    /** Brings back what it was set to at first. Hand it over only while it is set to something else: a button for it then comes up beside the label, or a line on top of its `menu`. */
    onreset?: () => void;
    /** Makes the whole line one button. Leave it out when the line holds a control of its own. */
    onclick?: (event: MouseEvent) => void;
    /** A control of its own, at the end. */
    children?: Snippet;
  } = $props();
  const id = $props.id(), { focus, follow } = useMotion(), link = useLink();
  let element = $state<HTMLElement>(), high = $state(0), control = $state.raw<() => void>(), works = $state(false), more = $state<HTMLElement>();
  const inside = useInside(), lines = useLines(), disabled = $derived(off || !!lines?.disabled);
  const opener = useOpener(() => ({ label, menu: menu && (onreset ? choices : menu), element }));
  provideLine({ id: `${id}-label`, get label() { return label; }, get disabled() { return disabled; }, get busy() { return busy; }, get alone() { return only; }, holds: (press) => { control = press; return () => { control = undefined; }; }, works: (now) => { works = now; } });

  let over = $state(false), keyed = $state(false);
  /** What stands where its number is: what a press does to it, once someone is at it or it is on. */
  const acts = $derived<IconName | undefined>(number === undefined || disabled ? undefined : plays === 'now' ? 'pause' : plays === 'held' || over || keyed ? 'play' : undefined);
  $effect(() => {
    if (number === undefined || !element) return;
    const node = element, stop = new AbortController(), { signal } = stop, past = pointed(node, (is) => { over = is; });
    node.addEventListener('focusin', () => { keyed = node.matches(':focus-visible'); }, { signal });
    node.addEventListener('focusout', () => { keyed = false; }, { signal });
    return () => { stop.abort(); past(); };
  });
  const does = $derived(!!onclick || !!menu || !!details);
  const press = $derived(does || (href && inside) ? (event: MouseEvent) => {
    onclick?.(event);
    if (details) open = !open;
    else if (menu) opener.toggle();
    else if (!keeps) inside?.close();
  } : undefined);
  /** Where the line itself answers, that sets the ink. Otherwise it rests, so all lines in one glass read the same. */
  const ink = $derived(does || href || control || disabled || busy ? undefined : inkOf(0));
  /** What it does, at the very end. */
  const sign = $derived<IconName | undefined>(pressed ? 'check' : details ? 'right' : away ? 'external' : menu && !inside ? 'choose' : opens || menu ? 'right' : undefined);
  const role = $derived(!inside || children || !(does || href) ? undefined : pressed === undefined ? 'menuitem' as const : keeps ? 'menuitemcheckbox' as const : 'menuitemradio' as const);
  const tells = $derived({
    ticked: pressed !== undefined, role, checked: role && role !== 'menuitem' ? pressed : undefined,
    opens: menu ? 'menu' as const : undefined, open: menu ? opener.open : details ? open : (opens && open) || undefined, controls: details ? `${id}-more` : undefined,
  });
  /** On the line beside the control. What can be pressed itself does that itself. */
  const hand = (event: MouseEvent) => { if (!disabled && !busy && !(event.target as Element).closest('button, a, input, textarea, [role="slider"]')) control?.(); };
  /** Something under it is not filled in right, and nobody can see it: it opens, and the first of those gets the keyboard. */
  async function reveal(event: Event) {
    if (open) return;
    const field = event.target as HTMLInputElement;
    event.preventDefault();
    if (more?.querySelector(':is(input, textarea):invalid') !== field) return;
    open = true;
    await tick();
    // It is out of sight until the first step of its movement, and cannot have the keyboard before.
    let tries = 0;
    link.run(() => {
      field.focus();
      if (document.activeElement !== field) return ++tries < 60;
      field.reportValidity();
      return false;
    }, { places: false });
  }
  /** Several buttons at the end are one row to the arrow keys. */
  function along(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key], all = [...(event.currentTarget as Element).querySelectorAll<HTMLElement>('button:not(:disabled), a')];
    const at = all.indexOf(event.target as HTMLElement);
    if (!step || event.defaultPrevented || at < 0 || all.length < 2) return;
    event.preventDefault();
    all[(at + step + all.length) % all.length].focus();
  }
</script>

{#snippet choices()}<Cell icon="retry" label="Back to the default" onclick={onreset} />{@render menu?.()}{/snippet}

{#snippet name()}<Stack across gap="nest">{#if art}<Media size="control" shape="square" {art} name="" />{:else if number !== undefined}<span class="number"><Swap id={acts ?? 'number'} what={acts ?? number}>{#snippet children(what)}{#if typeof what === 'number'}<Text quiet counts>{what}</Text>{:else}<Icon name={what} />{/if}{/snippet}</Swap></span>{:else if icon}<Icon name={icon} {tone} />{/if}<span class="words" class:long><Text lines={long ? undefined : 1}>{label}</Text>{#if line}<Text role="small" quiet lines={long ? undefined : 1}>{line}</Text>{/if}</span></Stack>{/snippet}

{#if heading}<div class="heading" data-ends="all"><Text role="small" quiet>{label}</Text></div>{:else}
<Surface material="line" nest="tight" pressed={role ? undefined : pressed} {disabled} {busy} {danger} {hint} {href} {tells} answers={!!control} onclick={press} bind:element>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the control itself is there for the keyboard) -->
  <span class="cell" data-ends data-ink={ink} class:held={!!control && !disabled} onclick={control && hand}>
    <span class="name" class:lone={!does && !href} class:heard={only} id="{id}-label">{#if does || href}<Shimmer>{@render name()}</Shimmer>{:else if busy || works}<Shimmer on>{@render name()}</Shimmer>{:else}{@render name()}{/if}</span>
    {#if !does && !href}<span class="reset"><Swap fit id={onreset && 'reset'} what={onreset}>{#snippet children(reset)}<Button bare size="small" material="none" icon="retry" label={`${label} back to the default`} {disabled} onclick={(event) => { event.preventDefault(); reset(); }} />{/snippet}</Swap></span>{/if}
    {#if value}<span class="value"><Swap what={value}>{#snippet children(word)}<Text quiet lines={1}>{word}</Text>{/snippet}</Swap></span>{/if}
    <!-- svelte-ignore a11y_no_static_element_interactions (only moves between the buttons in it) -->
    {#if children}<span class="end" class:one class:spread={only} data-body={only || undefined} onkeydown={along}>{@render children()}</span>{/if}
    {#if sign || pressed !== undefined}<Swap what={sign}>{#snippet children(name)}<Icon {name} turned={details ? open : undefined} />{/snippet}</Swap>{/if}
  </span>
</Surface>
{#if details}
  <div class="more" id="{id}-more" bind:this={more} role="group" oninvalidcapture={reveal} aria-labelledby="{id}-label" inert={!open} {@attach follow('--high', () => (open ? high : 0), 'push')}><div class="lines" bind:offsetHeight={high} {@attach focus(() => open, 'push')}>{@render details()}</div></div>
{/if}
{/if}

<style>
  /* What it holds stays one control high, and the cell grows round it. */
  .cell { --outer-height: var(--size-control); display: flex; align-items: center; align-self: stretch; gap: var(--space-nest); width: 100%; min-width: 0; }
  /* A press right at the top or the bottom counts too. */
  .held { margin-block: calc(-1 * var(--space-tight)); padding-block: var(--space-tight); cursor: pointer; }
  .name { flex: 1 1 auto; min-width: 0; }
  /* As wide as an icon or as two digits, so every name begins at the same place and nothing moves when one takes the place of the other. */
  .number { display: grid; flex: none; place-items: center; width: var(--size-icon); }
  .lone { flex: 0 1 auto; }
  /* Beside the label, so that what is set stays where it is. */
  .reset { display: flex; flex: none; margin-inline: calc(-1 * var(--space-nest)) auto; }
  .words { min-width: 0; }
  .words.long { padding-block: var(--space-nest); overflow-wrap: anywhere; }
  .heading { padding-block: var(--space-nest) var(--space-tight); }
  /* Up to half a panel it is there whole, and so is the sign after it. The name gives way. */
  .value, .cell > :global(.swap) { flex: none; }
  .value :global(.slot) { max-width: var(--width-half); }
  /* What someone fills in gets the room, the label only what it needs. by hand: the label keeps the other two thirds */
  .cell:has(:global([data-fills])) > .end { flex: 1 1 0; min-width: calc(var(--size-panel) / 3); }
  .end { display: flex; flex: none; align-items: center; justify-content: flex-end; min-width: 0; }
  .end:not(.spread) { gap: var(--space-nest); }
  /* Only heard: what is at the end says it to the eye, and still takes its name from here. */
  .heard { display: none; }
  /* Each gets the same share of the whole line, from side to side and from top to bottom, so the line is no higher than the ones round it and there is nowhere to miss. */
  .end.spread { flex: 1 1 0; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); justify-items: center; margin: calc(-1 * var(--space-tight)); }
  /* Closed, it leaves no gap behind. */
  .more { --high: 0px; margin-block-start: calc(-1 * var(--space-tight)); height: var(--high); overflow: clip; }
  /* They belong to the line above, so they start where its words do. */
  .lines { opacity: 0; visibility: hidden; display: grid; grid-template-columns: var(--size-icon) minmax(0, 1fr); row-gap: var(--space-tight); column-gap: var(--space-nest); padding-block-start: var(--space-tight); }
  .lines > :global(*) { grid-column: 2; }
</style>
