<script lang="ts">
  import type { Snippet } from 'svelte';
  import { quadOut, sineInOut } from 'svelte/easing';
  import { fade } from 'svelte/transition';
  import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte';
  import ModalToastHost from '#lib/ui/controls/ModalToastHost.svelte';
  import { useClient } from '#lib/ui/client-context.js';

  let { id, open, onclose, onclosed, children, dashboard, label = 'Settings', side = 'right', fullBackdrop = false }: {
    id?: string; open: boolean; onclose: () => void; onclosed?: () => void; children: Snippet<[HTMLDivElement | undefined]>;
    label?: string; side?: 'left' | 'right'; fullBackdrop?: boolean; dashboard?: Snippet;
  } = $props();
  let dialog = $state<HTMLDialogElement>();
  let previewDock = $state<HTMLDivElement>();
  const { feedback } = useClient();
  const toastHostId = $props.id();
  $effect(() => { if (open) return feedback.host(toastHostId); });

  $effect(() => {
    if (!open || !dialog || dialog.open) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  });

  function reducedMotion() {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function fadeBackdrop(_node: Element) {
    return {
      duration: reducedMotion() ? 0 : 200,
      easing: quadOut,
      css: (progress: number) => `--sidebar-blur-visibility: ${progress}`,
    };
  }

  function fadeBlurMode(_node: Element) {
    return {
      duration: reducedMotion() ? 0 : 300,
      easing: sineInOut,
      css: (progress: number) => `--sidebar-blur-mode-visibility: ${progress}`,
    };
  }

  function settleSidebar(progress: number) {
    const remaining = progress * (0.5 + 0.5 * progress) - 1;
    return 1 + remaining * remaining * (1.45 * remaining + 0.45);
  }

  function slideSidebar(_node: Element, { opening = false } = {}) {
    const reduce = reducedMotion();
    const direction = side === 'left' ? -1 : 1;
    return {
      delay: opening && !reduce ? 80 : 0,
      duration: reduce ? 0 : opening ? 340 : 210,
      easing: opening ? settleSidebar : sineInOut,
      css: (_progress: number, remaining: number) => `translate: ${100 * direction * remaining}% 0`,
    };
  }
</script>

{#if open}
  <div class="sidebar-effect" aria-hidden="true" transition:fadeBackdrop|global>
    {#if !fullBackdrop}
      <div class="progressive-mode" transition:fadeBlurMode>
        <ProgressiveBlur edge={side} size="var(--settings-backdrop-width)" radius={5} steps={2} trimBands />
      </div>
    {/if}
    {#if fullBackdrop}<div class="fullscreen-blur" transition:fadeBlurMode></div>{/if}
    <div class="sidebar-tint" transition:fade|global={{ duration: reducedMotion() ? 0 : 200, easing: quadOut }}>
      <ProgressiveBlur edge={side} size="100%" radius={0} tint="black" tintOpacity={0.9} />
    </div>
  </div>
{/if}
<dialog {id} class="sidebar-dialog" class:left={side === 'left'} aria-label={label} bind:this={dialog}
  data-sveltekit-preload-data="false" data-sveltekit-preload-code="false"
  oncancel={event => {
    // A file input inside the panel sends its own cancel event up here.
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    onclose();
  }}>
  {#if open}
    {#if dashboard}
      <div class="dashboard-dock">{@render dashboard()}</div>
    {:else}
      <button type="button" class="dismiss-area" aria-label={'Dismiss ' + label} tabindex="-1" onclick={onclose}></button>
    {/if}
    <div class="sidebar-preview" bind:this={previewDock}></div>
    <div class="sidebar-content" class:personalising={fullBackdrop} in:slideSidebar|global={{ opening: true }} out:slideSidebar
      onoutroend={() => {
        if (open) return;
        dialog?.close();
        onclosed?.();
      }}>
      {@render children(previewDock)}
    </div>
  {/if}
  <ModalToastHost id={toastHostId} />
</dialog>

<style>
  @property --sidebar-blur-mode-visibility {
    syntax: '<number>';
    inherits: true;
    initial-value: 1;
  }
  .sidebar-effect, .sidebar-dialog { --settings-sidebar-width: calc(var(--auth-width) + 2 * var(--gutter)); }
  .sidebar-effect {
    --settings-backdrop-width: min(100%, calc(2 * var(--settings-sidebar-width)));
    position: fixed;
    inset: 0;
    z-index: 91;
    overflow: clip;
    pointer-events: none;
  }
  .progressive-mode, .fullscreen-blur, .sidebar-tint { position: absolute; inset: 0; }
  .fullscreen-blur, .sidebar-effect :global(.blur-band) {
    opacity: calc(var(--sidebar-blur-visibility, 1) * var(--sidebar-blur-mode-visibility, 1));
  }
  .fullscreen-blur {
    background: rgb(0 0 0 / 0.3);
    backdrop-filter: blur(5px);
  }
  .sidebar-dialog {
    position: fixed;
    inset: 0;
    max-inline-size: none;
    max-block-size: none;
    inline-size: 100%;
    block-size: 100dvh;
    --sidebar-top-inset: max(var(--auth-gap), env(safe-area-inset-top));
    --sidebar-preview-height: clamp(112px, 32dvh, 224px);
    margin: 0;
    border: 0;
    padding: 0;
    background: transparent;
    color: var(--ink);
    overflow: clip;
  }
  .sidebar-dialog::backdrop { background: transparent; }
  .sidebar-dialog[open] {
    display: grid;
    grid-template-columns: minmax(0, 1fr) min(100%, var(--settings-sidebar-width));
  }
  .sidebar-dialog.left[open] {
    grid-template-columns: min(100%, var(--settings-sidebar-width)) minmax(0, 1fr);
  }
  .sidebar-dialog.left > .sidebar-content { grid-area: 1 / 1; }
  .sidebar-dialog.left > .dismiss-area { grid-area: 1 / 2; }
  .dismiss-area {
    border: 0;
    padding: 0;
    background: transparent;
    cursor: default;
  }
  .dismiss-area:focus { outline: none; }
  .dashboard-dock {
    grid-area: 1 / 1;
    min-inline-size: 0;
    min-block-size: 0;
    position: relative;
  }
  @media (max-width: 899px) {
    .dashboard-dock { grid-column: 1 / -1; }
    .dashboard-dock ~ .sidebar-content { display: none; }
  }
  .sidebar-content {
    position: relative;
    display: grid;
    justify-items: center;
    min-block-size: 0;
    min-inline-size: 0;
    padding-inline: max(var(--auth-gap), env(safe-area-inset-left)) max(var(--auth-gap), env(safe-area-inset-right));
    padding-block: var(--sidebar-top-inset) max(var(--auth-gap), env(safe-area-inset-bottom));
  }
  .sidebar-content > :global(.settings-frame), .sidebar-content > :global(.card-preview.in-sidebar) { grid-area: 1 / 1; }
  .sidebar-content:not(.personalising) > :global(.card-preview.in-sidebar) { visibility: hidden; }
  .sidebar-preview {
    position: absolute;
    inset-block: var(--sidebar-top-inset) max(var(--auth-gap), env(safe-area-inset-bottom));
    inset-inline: 0 min(100%, var(--settings-sidebar-width));
    display: grid;
    pointer-events: none;
  }
  @media (max-width: 767px) {
    /* The drawer fills the viewport here, including the normally clear side of the fade. */
    .sidebar-effect :global(.blur-band:first-child) { mask-image: none; }
    .sidebar-preview {
      inset-block: calc(var(--sidebar-top-inset) + var(--segment-height) + var(--auth-gap)) auto;
      inset-inline: auto 0;
      inline-size: min(100%, var(--settings-sidebar-width));
      block-size: var(--sidebar-preview-height);
      z-index: 1;
    }
  }
  @media (prefers-reduced-transparency: reduce), (forced-colors: active) {
    .sidebar-effect { display: none; }
    .sidebar-content, .sidebar-dialog:has(> .dashboard-dock) { background: var(--canvas); }
  }
</style>
