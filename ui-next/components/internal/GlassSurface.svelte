<script lang="ts">
  import type { Snippet } from 'svelte';
  import { fade } from 'svelte/transition';
  import { motion } from './motion.js';
  import { liquidGlass } from './glass.ts';
  import { getArtworkSample } from '#lib/auth/ui/artwork-context';
  let { children, fieldSurface = false, stableFrame = false, plateBlockSize, framePadding = true, paintPlate = true, anchor = false, invite = false, expanded, resizable = false, material = true, sideActions = false }: {
    children: Snippet; fieldSurface?: boolean; stableFrame?: boolean; plateBlockSize?: number; framePadding?: boolean; paintPlate?: boolean; anchor?: boolean; invite?: boolean; expanded?: boolean; resizable?: boolean; material?: boolean; sideActions?: boolean;
  } = $props();
  const sample = getArtworkSample();
  function fadeFrame(node: Element) {
    return fade(node, motion('--fast'));
  }
</script>

{#if anchor}
  <div class="auth-anchor">{@render sample?.()}{@render children()}</div>
{:else if expanded !== undefined}
  <div class="menu-surface credential-fields expandable" class:expanded>
    {#if expanded}
      <div class="expansion-glass" transition:fadeFrame aria-hidden="true">
        {@render sample?.()}
        <div class="glass" use:liquidGlass={{variant: 'clear'}}></div>
      </div>
    {/if}
    <div class="menu-content">{@render children()}</div>
  </div>
{:else}
  <div class="credential-group" class:resizable>
    {#if material}{@render sample?.()}{/if}
    <div class="menu-surface credential-fields" data-field-surface={fieldSurface || undefined} class:flush-field={fieldSurface && !framePadding} class:glass={material && !fieldSurface} class:invite class:side-actions={sideActions}
      use:liquidGlass={{ enabled: material && !fieldSurface, variant: 'clear', renderer: resizable ? 'css' : 'auto' }}>
      {#if fieldSurface && material && paintPlate}
        <!-- Keep the filter behind the rows, not around them. Nested controls sample this painted plate. -->
        <div class="field-glass-plate glass" aria-hidden="true"
          style:block-size={plateBlockSize === undefined ? undefined : plateBlockSize + 'px'}
          use:liquidGlass={{ variant: 'clear', renderer: resizable || stableFrame ? 'css' : 'auto' }}></div>
      {/if}
      {#if resizable}
        <!-- Dropdowns own their scroll region and keep the same renderer while resizing. -->
        {@render children()}
      {:else}
        <div class="menu-content">{@render children()}</div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .auth-anchor { position: relative; width: var(--auth-anchor-width, fit-content); max-width: 100%; min-width: 0; }
  .credential-group {
    position: relative;
    --artwork-radius: var(--glass-surface-radius);
  }
  .menu-surface.credential-fields {
    position: relative;
    z-index: auto;
    width: 100%;
    min-width: 0;
    max-width: none;
    max-height: none;
  }
  .credential-fields[data-field-surface] { isolation: isolate; }
  .credential-fields > .field-glass-plate { position: absolute; inset: 0; border-radius: inherit; pointer-events: none; }
  .credential-fields[data-field-surface] > :global(.menu-content) { position: relative; z-index: 1; }
  .credential-fields.flush-field { padding-block: 0; }
  .credential-fields.flush-field > :global(.menu-content) { padding-inline: 0; }
  .resizable, .resizable > .credential-fields { block-size: 100%; }
  .resizable > .credential-fields { grid-template-rows: minmax(0, 1fr); }
  .expandable { padding-block: 0; }
  .expandable > .menu-content { position: relative; padding-inline: 0; }
  .expandable.expanded { padding-block: var(--menu-frame-inset); }
  .expandable.expanded > .menu-content { padding-inline: var(--menu-frame-inset); }
  .expansion-glass {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    --artwork-radius: var(--glass-surface-radius);
    pointer-events: none;
  }
  .expansion-glass > .glass { block-size: 100%; border-radius: inherit; }
  @media (prefers-reduced-motion: no-preference) {
    .expandable { transition: padding-block var(--motion) var(--ease); }
    .expandable > .menu-content { transition: padding-inline var(--motion) var(--ease); }
  }
  .credential-fields:is(.side-actions, :has(:global(.auth-side-action))),
  .credential-fields:is(.side-actions, :has(:global(.auth-side-action))) > .menu-content { overflow:visible; }
  .credential-fields :global(.auth-side-action) { margin-inline-start:var(--menu-frame-inset); }
  .credential-fields.invite > .menu-content::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: var(--menu-radius);
    z-index: -1;
    pointer-events: none;
    background-image:
      linear-gradient(110deg, transparent,
        color-mix(in srgb, var(--invite-gold) 2%, transparent) 12%,
        color-mix(in srgb, var(--invite-gold) 8%, transparent) 25%,
        color-mix(in srgb, var(--invite-gleam) 19%, transparent) 37%,
        color-mix(in srgb, var(--invite-gleam) 23%, transparent) 44% 56%,
        color-mix(in srgb, var(--invite-gleam) 19%, transparent) 63%,
        color-mix(in srgb, var(--invite-gold) 8%, transparent) 75%,
        color-mix(in srgb, var(--invite-gold) 2%, transparent) 88%, transparent),
      linear-gradient(115deg, color-mix(in srgb, var(--invite-amber) 60%, transparent),
        color-mix(in srgb, var(--invite-amber) 56%, transparent) 15%,
        color-mix(in srgb, var(--invite-gold) 46%, transparent) 43%,
        color-mix(in srgb, var(--invite-gold) 43%, transparent) 58%,
        color-mix(in srgb, var(--invite-gold) 40%, transparent) 72%,
        color-mix(in srgb, var(--invite-amber) 35%, transparent) 90%,
        color-mix(in srgb, var(--invite-amber) 34%, transparent));
    background-size: 200% 100%, 100% 100%;
    background-repeat: no-repeat;
    background-position: 200% center, center;
  }
  @media (prefers-reduced-transparency: reduce), (forced-colors: active) {
    .credential-fields.invite > .menu-content::before { display: none; }
  }
  @media (prefers-reduced-motion: no-preference) and (forced-colors: none) {
    .credential-fields.invite > .menu-content::before { animation: invite-shimmer 6.5s var(--ease) infinite; }
    @keyframes invite-shimmer {
      /* Oversized backgrounds move right as their position percentage decreases. */
      0%, 5% { background-position: 200% center, center; }
      96%, 100% { background-position: -100% center, center; }
    }
  }
</style>
