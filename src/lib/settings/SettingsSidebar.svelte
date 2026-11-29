<script lang="ts">
  import type { Snippet } from 'svelte';
  import { quadOut, sineInOut } from 'svelte/easing';
  import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte';
  import ModalToastHost from '#lib/ui/controls/ModalToastHost.svelte';
  import { useClient } from '#lib/ui/client-context.js';

  let { open, onclose, onclosed, children, label = 'Settings', standalone = false }: {
    open: boolean; onclose: () => void; onclosed?: () => void; children: Snippet; label?: string; standalone?: boolean;
  } = $props();
  let dialog = $state<HTMLDialogElement>();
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

  function settleSidebar(progress: number) {
    const remaining = progress * (0.5 + 0.5 * progress) - 1;
    return 1 + remaining * remaining * (1.45 * remaining + 0.45);
  }

  function slideSidebar(_node: Element, { opening = false } = {}) {
    const reduce = reducedMotion();
    return {
      delay: opening && !reduce ? 80 : 0,
      duration: reduce ? 0 : opening ? 340 : 210,
      easing: opening ? settleSidebar : sineInOut,
      css: (_progress: number, remaining: number) => `translate: ${100 * remaining}% 0`,
    };
  }
</script>

{#if open}
  <div class="sidebar-effect" aria-hidden="true" transition:fadeBackdrop|global>
    <ProgressiveBlur edge="right" size="var(--settings-blur-width)" radius={5} steps={2} trimBands />
    <ProgressiveBlur edge="right" size="var(--settings-tint-width)" radius={0}
      tint="rgb(0 0 0 / var(--sidebar-blur-visibility, 1))" tintOpacity={0.9} />
  </div>
{/if}
<dialog class="sidebar-dialog" class:standalone aria-label={label} bind:this={dialog}
  data-sveltekit-preload-data="false" data-sveltekit-preload-code="false"
  oncancel={event => { event.preventDefault(); onclose(); }}>
  {#if open}
    <button type="button" class="dismiss-area" aria-label={'Dismiss ' + label} tabindex="-1" onclick={onclose}></button>
    <div class="sidebar-content" in:slideSidebar|global={{ opening: true }} out:slideSidebar
      onoutroend={() => {
        if (open) return;
        dialog?.close();
        onclosed?.();
      }}>
      {@render children()}
    </div>
  {/if}
  <ModalToastHost id={toastHostId} />
</dialog>

<style>
  .sidebar-effect, .sidebar-dialog { --settings-sidebar-width: calc(var(--auth-width) + 2 * var(--gutter)); }
  .sidebar-effect {
    --settings-blur-width: min(100%, calc(2 * var(--settings-sidebar-width)));
    --settings-tint-width: min(100%, var(--settings-sidebar-width));
    position: fixed;
    inset: 0;
    z-index: 79;
    overflow: clip;
    pointer-events: none;
  }
  .sidebar-effect :global(.blur-band) { opacity: var(--sidebar-blur-visibility, 1); }
  .sidebar-dialog {
    position: fixed;
    inset: var(--app-header-height, 64px) 0 0;
    max-inline-size: none;
    max-block-size: none;
    inline-size: 100%;
    block-size: calc(100dvh - var(--app-header-height, 64px));
    margin: 0;
    border: 0;
    padding: 0;
    background: transparent;
    color: var(--ink);
    overflow: clip;
  }
  .sidebar-dialog::backdrop { background: transparent; }
  .sidebar-dialog.standalone { --app-header-height: 0px; }
  .sidebar-dialog[open] {
    display: grid;
    grid-template-columns: minmax(0, 1fr) min(100%, var(--settings-sidebar-width));
  }
  .dismiss-area {
    border: 0;
    padding: 0;
    background: transparent;
    cursor: default;
  }
  .dismiss-area:focus { outline: none; }
  .sidebar-content {
    position: relative;
    display: grid;
    justify-items: center;
    min-block-size: 0;
    min-inline-size: 0;
    padding-inline: max(var(--auth-gap), env(safe-area-inset-left)) max(var(--auth-gap), env(safe-area-inset-right));
    padding-block-end: max(var(--auth-gap), env(safe-area-inset-bottom));
  }
  @media (max-width: 767px) {
    .sidebar-effect { --settings-blur-width: 100%; --settings-tint-width: 100%; }
    /* The drawer fills the viewport here, including the normally clear side of the fade. */
    .sidebar-effect :global(.blur-band:first-child) { mask-image: none; }
    .sidebar-content { padding-block-end: calc(54px + var(--auth-gap) + env(safe-area-inset-bottom)); }
    .standalone .sidebar-content { padding-block-end: max(var(--auth-gap), env(safe-area-inset-bottom)); }
  }
  @media (prefers-reduced-transparency: reduce), (forced-colors: active) {
    .sidebar-effect { display: none; }
    .sidebar-content { background: var(--canvas); }
  }
</style>
