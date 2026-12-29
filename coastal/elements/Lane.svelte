<!--
  What comes one after another, side by side on one line, for a bar like the pill of a `Chat`: each a small picture with its name. What is over stands before the one that is on, and steps back.
  Only what is still to come can be moved: dragged along it goes before or after another, on a touchscreen after holding it, and with the keyboard by the arrows. On a phone the line has a row of its own, under what it is called.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useOpener } from '../layout/menus.svelte';
  import { useLink } from '../materials/linked.svelte';
  import { screen } from '../tokens/screen';
  import Button from './Button.svelte';
  import Media from './Media.svelte';
  import { useOrder } from './order.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  let { all, label, now, onpick, onmove, menu, onback, children }: {
    /** From first to last. One that is `off` is not there to be picked. */
    all: { id: string; name: string; line?: string; art?: string | string[]; off?: boolean }[];
    /** What they are together. On a phone it stands over them. */
    label: string;
    /** The one that is on. The line opens at it, and goes along with it. */
    now?: string;
    /** Hears which one is pressed. Without it they are only shown. */
    onpick?: (id: string) => void;
    /** Hears which one goes how many places on, so they can be put in order. Without it nobody can move them. */
    onmove?: (id: string, by: number) => void;
    /** `Cell`s for one that can be moved, on a right click, the menu key, or a finger that holds it and lets go. */
    menu?: Snippet<[id: string]>;
    /** Back to what stood in the bar before it. */
    onback?: () => void;
    /** What stands at its end, like a `Button` that adds one. */
    children?: Snippet;
  } = $props();
  const link = useLink(), at = $derived(all.findIndex(({ id }) => id === now));
  let line = $state<HTMLElement>(), about = $state<string>();
  const opener = useOpener(() => ({ label: all.find(({ id }) => id === about)?.name ?? label, menu: cells, element: line?.querySelector<HTMLElement>(`[data-id="${CSS.escape(about ?? '')}"] button`) ?? undefined }));
  const ask = (id: string, spot?: { x: number; y: number }) => { if (!menu || opener.open) return; about = id; opener.toggle(spot); };
  const order = useOrder((id, by) => onmove?.(id, by), 'x', ask);
  const asks = (id: string): Attachment<HTMLElement> => (node) => {
    const on = (event: MouseEvent) => { event.preventDefault(); if (order.held === undefined) ask(id, event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : undefined); };
    node.addEventListener('contextmenu', on);
    return () => node.removeEventListener('contextmenu', on);
  };
  /** It opens at the one that is on, with a little of what was before it in sight. */
  $effect(() => {
    void now;
    if (!line) return;
    const view = line;
    untrack(() => { const here = view.querySelector<HTMLElement>('[data-now]'), before = here?.previousElementSibling as HTMLElement | null; if (!here) return; view.scrollLeft = here.offsetLeft - Math.min(before?.offsetWidth ?? 0, view.clientWidth / 4) /* by hand: a quarter of it at the most */; link.moved([view]); });
  });
</script>

{#snippet cells()}{#if about !== undefined}{@render menu?.(about)}{/if}{/snippet}

<div class="lane" class:phone={screen.phone}>
  {#if onback}<Button bare icon="left" label="Back" onclick={onback} />{/if}
  {#if screen.phone}<span class="label"><Text>{label}</Text></span>{/if}
  <div class="most"><div class="line" role="list" aria-label={label} bind:this={line} onscroll={() => line && link.moved([line])}>
    {#each all as { id, name, line: under, art, off }, i (id)}
      {@const moves = !!onmove && i > at}
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions (the arrow keys move it) -->
      <div class="one" class:held={order.held === id} role="listitem" data-id={id} data-now={i === at || undefined} aria-current={i === at || undefined} aria-keyshortcuts={moves ? 'ArrowLeft ArrowRight' : undefined} onkeydown={moves ? order.keys(id) : undefined} {@attach moves && order.item(id)} {@attach moves && menu && asks(id)}>
        <Surface material="line" nest="tight" fit passed={i < at} disabled={off && !moves && !!onpick} onclick={onpick ? () => { if (!off) onpick(id); } : undefined}><span class="in" data-ends>
          <Media size="control" shape="square" {art} name="" icon="film" /><span class="words"><Text lines={1} quiet={off || (i < at && !onpick)}>{name}</Text>{#if under}<Text role="small" quiet lines={1}>{under}</Text>{/if}</span>
        </span></Surface>
      </div>
    {/each}
  </div></div>
  {@render children?.()}
</div>

<style>
  .lane { display: flex; align-items: center; gap: var(--space-nest); min-width: 0; }
  .most { flex: 1; min-width: 0; }
  /* What scrolls cuts off what stands out of it, so there is room for the ring round the one the keyboard is on. */
  .line { position: relative; display: flex; gap: var(--space-nest); margin: calc(-1 * var(--space-tight)); padding-block: var(--space-tight); overflow-x: auto; scrollbar-width: none; overscroll-behavior-x: contain; }
  .one { position: relative; flex: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
  .one:first-child { margin-inline-start: var(--space-tight); }
  .one:last-child { margin-inline-end: var(--space-tight); }
  .held { z-index: 1; }
  .in { display: flex; align-items: center; gap: var(--space-nest); }
  .words { display: grid; max-width: var(--width-half); text-align: start; }
  .label { flex: 1; }
  .phone { flex-wrap: wrap; }
  .phone .most { order: 1; flex-basis: 100%; }
</style>
