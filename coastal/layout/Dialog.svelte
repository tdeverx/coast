<!--
  One thing to answer or fill in before going on, in the middle of the screen. Everything behind it is dark and out of reach.
  Write it down next to what opens it. `Frame` draws it in the dialog layer.
-->
<script lang="ts">
  import { onDestroy, tick, untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import { resized } from '../materials/resized';
  import Shade from '../materials/Shade.svelte';
  import Swap from '../materials/Swap.svelte';
  import { useDialogs } from './dialogs.svelte';
  import { handKeys, nobody } from './keyboard';
  import { useReturns } from './menus.svelte';

  let { open = $bindable(false), title, message, alert = false, wide = false, busy = false, actions, onsend, onclose, children }: {
    /** Also turns off by itself when someone sends it away. */
    open?: boolean;
    /** What it is about, or what it asks. */
    title: string;
    /** What happens then, in a sentence or two. */
    message?: string;
    /** Something is lost or cannot be undone. A screen reader then reads the message out at once. */
    alert?: boolean;
    /** Twice as wide, for what needs the room, like a search with its results. */
    wide?: boolean;
    /** Is doing it, and cannot be sent away meanwhile. */
    busy?: boolean;
    /** `Button`s along the foot, which stay in sight: first the way back, last the one it is about. */
    actions?: Snippet;
    /** Makes it a form: Enter in a `Field` or a `Button` with `submit` sends it. It stays open, what happens next is up to you. */
    onsend?: (what: FormData) => void;
    /** It is out of sight, whoever closed it. The moment to forget what it was about. */
    onclose?: () => void;
    /** What there is to fill in or read. It scrolls when there is more than fits. What is only there now and then goes in a `Swap`. */
    children?: Snippet;
  } = $props();

  const id = $props.id(), { slide, fade } = useMotion(), dialogs = useDialogs(), returnsTo = useReturns();
  const entry = { draw: dialog, get here() { return open; } };
  const top = $derived(open && dialogs?.top === entry);
  let box = $state<HTMLElement>(), returns: HTMLElement | undefined;
  // Drawn away first, so that it has somewhere to come from.
  let shown = $state(false);
  $effect(() => { shown = open && !!box; });
  const leave = () => { if (!busy) open = false; };
  const gone = () => { dialogs?.take(entry); untrack(() => onclose)?.(); };
  onDestroy(() => dialogs?.take(entry));

  // Before the page behind it goes out of reach and lets go of the keyboard.
  $effect.pre(() => {
    if (!open) return;
    // Nothing would show, and whoever pressed what opens it would think that is broken.
    if (!dialogs) console.error(`The dialog "${untrack(() => title)}" is written outside a Frame, so nothing draws it.`);
    untrack(() => { returns = returnsTo(); dialogs?.put(entry); });
    return () => handKeys(() => returns);
  });
  // A field cannot be used while it is sent, and has the keyboard again after that.
  let had: HTMLElement | undefined;
  $effect.pre(() => { if (busy && open) had = document.activeElement as HTMLElement; });
  $effect(() => { if (busy || !had) return; if (untrack(() => open && box?.contains(had!))) { const to = had; handKeys(() => to); } had = undefined; });
  $effect(() => {
    if (!shown || !box) return;
    const node = box;
    void tick().then(() => {
      // The first thing in it, or the first way out. A finger would only call up the keys over half of it.
      const first = node.querySelector<HTMLElement>('.body :is(input, textarea, button, a):not(:disabled, [readonly], [tabindex="-1"])') ?? node.querySelector<HTMLElement>('.foot :is(button, a):not(:disabled)');
      (first && (matchMedia('(pointer: fine)').matches || first.matches('button, a')) ? first : node).focus({ preventScroll: true });
    });
  });
  /** There is more than fits. */
  let scrolls = $state(false);
  const measure: Attachment<HTMLElement> = (node) => resized(() => { scrolls = node.scrollHeight > node.clientHeight; }, node, node.firstElementChild!);
  function key(event: KeyboardEvent) {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    leave();
  }
  /** It is still the one that is asked, whoever has the keyboard. */
  const alone = (event: KeyboardEvent) => { if (top && nobody()) key(event); };
  const send = $derived(onsend && ((event: SubmitEvent) => { event.preventDefault(); if (!busy) onsend(new FormData(event.currentTarget as HTMLFormElement)); }));
</script>

<svelte:window onkeydowncapture={alone} />

{#snippet dialog()}
  <div class="behind" {@attach fade(() => shown, 'push')}><Plane past><Shade /></Plane></div>
  <!-- A press beside it sends it away. The keyboard has Escape. -->
  <div class="beside" class:open role="presentation" onclick={leave}></div>
  <div class="place" class:wide inert={!top}>
    <div class="come" {@attach slide(() => shown, 'push', { gone })}>
      <div class="look" {@attach fade(() => shown, 'push')}>
        <Surface material="glass" size="panel" nest>
          <!-- svelte-ignore a11y_no_noninteractive_element_interactions (only Escape, for everything in it) -->
          <svelte:element this={onsend ? 'form' : 'div'} class="dialog" bind:this={box} role={alert ? 'alertdialog' : 'dialog'} tabindex="-1" aria-modal="true" aria-busy={busy || undefined} aria-labelledby="{id}-title" aria-describedby={message ? `${id}-says` : undefined} onkeydown={key} onsubmit={send}>
            <div class="head" data-ends>
              <div class="title" id="{id}-title"><Swap what={title}>{#snippet children(words)}<Text as="h2" role="title">{words}</Text>{/snippet}</Swap></div>
              <div class="close"><Button bare size="small" material="none" icon="close" label="Close" disabled={busy} onclick={leave} /></div>
            </div>
            {#if message || children}
              <!-- svelte-ignore a11y_no_noninteractive_tabindex (it scrolls, so the keyboard has to reach it) -->
              <div class="body" role={scrolls ? 'group' : undefined} aria-label={scrolls ? title : undefined} tabindex={scrolls ? 0 : undefined} {@attach measure}><div class="all" data-ends="all">
                {#if message}<div id="{id}-says"><Swap what={message}>{#snippet children(words)}<Text as="p" role="read" quiet>{words}</Text>{/snippet}</Swap></div>{/if}
                {@render children?.()}
              </div></div>
            {/if}
            {#if actions}<div class="foot">{@render actions()}</div>{/if}
          </svelte:element>
        </Surface>
      </div>
    </div>
  </div>
{/snippet}

<style>
  .behind, .look { opacity: 0; visibility: hidden; }
  .behind, .beside { position: absolute; inset: 0; }
  .beside.open { pointer-events: auto; }
  .place { position: absolute; inset: 0; padding: var(--space-edge); display: grid; place-items: center; pointer-events: none; }
  .come { width: min(100%, var(--size-panel)); visibility: hidden; translate: 0 var(--space-edge); }
  .wide > .come { width: min(100%, var(--width-wide)); }
  .dialog { display: flex; flex-direction: column; max-height: calc(100svh - 2 * var(--space-edge) - 2 * var(--space-nest) - max(0px, env(safe-area-inset-top) - var(--space-edge)) - max(0px, env(safe-area-inset-bottom) - var(--space-edge))); outline: none; }
  .head { display: flex; flex: none; align-items: flex-start; gap: var(--space-gap); min-height: var(--size-control); }
  .title { flex: 1; align-self: center; min-width: 0; padding-block: var(--space-nest); overflow-wrap: anywhere; }
  .close { flex: none; margin-block: var(--space-nest); }
  /* What scrolls cuts off what stands out of it, so there is room for the ring round what has the keyboard. It takes no space. */
  .body { min-height: 0; margin: calc(-1 * var(--space-tight)); padding: var(--space-tight); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; }
  .all { display: flex; flex-direction: column; gap: var(--space-gap); }
  /* What comes and goes in a `Swap` brings its gap along, and leaves none behind. */
  .all > :global(.swap) { margin-block-start: calc(-1 * var(--space-gap)); }
  .all > :global(.swap > .slot) { padding-block-start: var(--space-gap); }
  .foot { display: flex; flex: none; flex-wrap: wrap; justify-content: flex-end; gap: var(--space-gap); margin-block-start: var(--space-gap); }
  /* Next to each other they are as wide as each other, and where that is too narrow for their words, under each other. */
  .foot > :global(*) { flex: 1 1 0; min-width: max-content; }
  /* With room to spare they stay about as wide as in a narrow one, at the end. */
  .wide .foot > :global(*) { max-width: calc((var(--size-panel) - var(--space-gap)) / 2); }
</style>
