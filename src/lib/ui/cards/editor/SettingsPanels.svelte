<script lang="ts">
  import type { Snippet } from 'svelte';
  import { cubicInOut } from 'svelte/easing';
  import { settingsPageSlide } from '#lib/settings/page-motion.js';

  let { section, direction, liveBackdrop = false, pageNavigation = false, children }: {
    section: string;
    direction: -1 | 1;
    liveBackdrop?: boolean;
    pageNavigation?: boolean;
    children: Snippet<[string]>;
  } = $props();

  function push(node: HTMLElement, entering: boolean) {
    if (pageNavigation) return settingsPageSlide(node, entering ? direction : undefined);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return { duration: 0 };
    const side = entering ? direction : -direction;
    return {
      duration: 300, easing: cubicInOut,
      // Left keeps the fixed artwork in the glass anchored to the viewport.
      css: (_progress: number, remaining: number) => `left:${side * remaining * 100}%;`,
    };
  }
</script>

<div class="section-panels fade-inline-edges" class:live-backdrop={liveBackdrop}>
  {#each [section] as panel (panel)}
    <div class="section-panel" in:push={true} out:push={false}
      onoutrostart={event => {
        event.currentTarget.inert = true;
        event.currentTarget.setAttribute('aria-hidden', 'true');
      }}
      onintrostart={event => {
        event.currentTarget.inert = false;
        event.currentTarget.removeAttribute('aria-hidden');
      }}>
      {@render children(panel)}
    </div>
  {/each}
</div>

<style>
  .section-panels {
    --edge-fade: clamp(12px, 4vw, 28px);
    position: relative;
    min-inline-size: 0;
    min-block-size: 0;
    margin-inline: calc(-1 * var(--edge-fade));
    overflow-x: clip;
  }
  /* A mask is a backdrop root. Keep the app available to Glass while the active panel is settled. */
  .section-panels.live-backdrop:not(:has(> .section-panel + .section-panel)) { mask-image: none; }
  .section-panel {
    position: absolute;
    inset: 0 auto 0 0;
    inline-size: 100%;
    box-sizing: border-box;
    display: grid;
    padding-inline: var(--edge-fade);
  }
</style>
