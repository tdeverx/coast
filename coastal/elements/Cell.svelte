<!--
  One line in `Cells`: what it is on the left, what it says or does on the right. A control at its end takes its name from it, and a press anywhere on the line.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useInside, useOpener } from '../layout/menus.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Shimmer from '../materials/Shimmer.svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import { provideLine } from './line';
  import Media from './Media.svelte';
  import Stack from '../layout/Stack.svelte';
  import Swap from '../materials/Swap.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  let { label, icon, art, line, value, opens = false, pressed, disabled = false, busy = false, danger, tone, hint, href, away = false, menu, keeps = false, one = false, details, open = $bindable(false), onclick, children }: {
    label: string;
    icon?: IconName;
    /** A small picture in front, in place of the icon. */
    art?: string;
    /** One line under the label. */
    line?: string;
    /** What it is set to, quietly on the right. */
    value?: string;
    /** Leads to more, and says so with an arrow. */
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
    /** More lines that open right under it, in the same glass. */
    details?: Snippet;
    /** Whether they are open. */
    open?: boolean;
    /** Makes the whole line one button. Leave it out when the line holds a control of its own. */
    onclick?: (event: MouseEvent) => void;
    /** A control of its own, at the end. */
    children?: Snippet;
  } = $props();
  const id = $props.id(), { focus, follow } = useMotion();
  let element = $state<HTMLElement>(), high = $state(0), control = $state.raw<() => void>();
  const inside = useInside(), opener = useOpener(() => ({ label, menu, element }));
  provideLine({ id: `${id}-label`, get label() { return label; }, get disabled() { return disabled; }, get busy() { return busy; }, holds: (press) => { control = press; return () => { control = undefined; }; } });

  const does = $derived(!!onclick || !!menu || !!details);
  const press = $derived(does || (href && inside) ? (event: MouseEvent) => {
    onclick?.(event);
    if (details) open = !open;
    else if (menu) opener.toggle();
    else if (!keeps) inside?.close();
  } : undefined);
  /** What it does, at the very end. */
  const sign = $derived<IconName | undefined>(pressed ? 'check' : details ? 'right' : away ? 'external' : menu && !inside ? 'choose' : opens || menu ? 'right' : undefined);
  const role = $derived(!inside || children || !(does || href) ? undefined : pressed === undefined ? 'menuitem' as const : keeps ? 'menuitemcheckbox' as const : 'menuitemradio' as const);
  const tells = $derived({
    ticked: pressed !== undefined, role, checked: role && role !== 'menuitem' ? pressed : undefined,
    opens: menu ? 'menu' as const : undefined, open: menu ? opener.open : details ? open : undefined, controls: details ? `${id}-more` : undefined,
  });
  /** On the line beside the control. What can be pressed itself does that itself. */
  const hand = (event: MouseEvent) => { if (!disabled && !busy && !(event.target as Element).closest('button, a, input, textarea, [role="slider"]')) control?.(); };
  /** Several buttons at the end are one row to the arrow keys. */
  function along(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key], all = [...(event.currentTarget as Element).querySelectorAll<HTMLElement>('button:not(:disabled), a')];
    const at = all.indexOf(event.target as HTMLElement);
    if (!step || event.defaultPrevented || at < 0 || all.length < 2) return;
    event.preventDefault();
    all[(at + step + all.length) % all.length].focus();
  }
</script>

{#snippet name()}<Stack across gap="nest">{#if art}<Media size="control" shape="square" {art} name="" />{:else if icon}<Icon name={icon} {tone} />{/if}<span class="words"><Text>{label}</Text>{#if line}<Text role="small" quiet>{line}</Text>{/if}</span></Stack>{/snippet}

<Surface material="none" nest="tight" pressed={role ? undefined : pressed} {disabled} {busy} {danger} {hint} {href} {tells} answers={!!control} onclick={press} bind:element>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the control itself is there for the keyboard) -->
  <span class="cell" data-ends class:held={!!control && !disabled} onclick={control && hand}>
    <span class="name" id="{id}-label">{#if does || href}<Shimmer>{@render name()}</Shimmer>{:else if busy}<Shimmer on>{@render name()}</Shimmer>{:else}{@render name()}{/if}</span>
    {#if value}<span class="value"><Swap what={value}>{#snippet children(word)}<Text quiet>{word}</Text>{/snippet}</Swap></span>{/if}
    <!-- svelte-ignore a11y_no_static_element_interactions (only moves between the buttons in it) -->
    {#if children}<span class="end" class:one onkeydown={along}>{@render children()}</span>{/if}
    {#if sign || pressed !== undefined}<Swap what={sign}>{#snippet children(name)}<Icon {name} turned={details ? open : undefined} />{/snippet}</Swap>{/if}
  </span>
</Surface>
{#if details}
  <div class="more" id="{id}-more" role="group" aria-labelledby="{id}-label" inert={!open} {@attach follow('--high', () => (open ? high : 0), 'push')}><div class="lines" bind:offsetHeight={high} {@attach focus(() => open, 'push')}>{@render details()}</div></div>
{/if}

<style>
  /* What it holds stays one control high, and the cell grows round it. */
  .cell { --outer-height: var(--size-control); display: flex; align-items: center; align-self: stretch; gap: var(--space-nest); width: 100%; min-width: 0; }
  /* A press right at the top or the bottom counts too. */
  .held { margin-block: calc(-1 * var(--space-tight)); padding-block: var(--space-tight); cursor: pointer; }
  .name { flex: 1 1 auto; min-width: 0; }
  .words { min-width: 0; }
  .words > :global(.text), .value :global(.text) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .value { flex: 0 1 auto; min-width: 0; }
  .value :global(.slot) { max-width: calc(var(--size-panel) / 2); }
  /* What someone fills in gets the room, the label only what it needs. */
  .cell:has(:global([data-fills])) > .name { flex: 0 1 auto; }
  .cell:has(:global([data-fills])) > .end { flex: 1 1 calc(var(--size-panel) / 2); }
  .end { display: flex; flex: 0 1 auto; align-items: center; justify-content: flex-end; gap: var(--space-nest); min-width: 0; }
  /* Closed, it leaves no gap behind. */
  .more { --high: 0px; margin-block-start: calc(-1 * var(--space-tight)); height: var(--high); overflow: clip; }
  /* They belong to the line above, so they start where its words do. */
  .lines { opacity: 0; visibility: hidden; display: grid; grid-template-columns: var(--size-icon) minmax(0, 1fr); row-gap: var(--space-tight); column-gap: var(--space-nest); padding-block-start: var(--space-tight); }
  .lines > :global(*) { grid-column: 2; }
</style>
