<!-- A row that starts where the page's words start and runs on underneath both sidebars. -->
<script lang="ts">
  import Card from '../../sidebar/parts/Card.svelte'; import Strip from '../../sidebar/parts/Strip.svelte'; import type { ComponentProps, Snippet } from 'svelte'; import { useMoves } from '../../../system/feel';
  let { title, items = [], shape = 'poster', width, i = 0, children }: { title: string; items?: (string | ComponentProps<typeof Card>)[]; shape?: ComponentProps<typeof Card>['shape']; width?: string; i?: number; children?: Snippet } = $props(); const moves = useMoves();
  const w = $derived(width ?? (shape === 'wide' ? 'var(--shelf-wide)' : 'var(--shelf-card)'));
</script>
<section aria-label={title} in:moves.arrive|global={{ i: i + 3 }}><h2>{title}</h2><Strip gap={16} bleed={false}>{#if children}{@render children()}{:else}{#each items as it}{@const c = typeof it === 'string' ? { id: it } : it}<Card {shape} width={w} {...c} />{/each}{/if}</Strip></section>
<style>section { display: grid; gap: 12px; min-width: 0; --shelf-card: clamp(128px, 12vw, 176px); --shelf-wide: clamp(232px, 21vw, 304px); } h2 { font: 800 20px/28px var(--font-sans); letter-spacing: -.02em; padding-left: calc(var(--page) + var(--slide)); } section > :global(.strip) { padding-inline: calc(var(--page) + var(--slide)) calc(var(--page) + var(--right)); scroll-padding-inline: calc(var(--page) + var(--slide)); } section :global(.mark) { font-size: 17px; } section :global(.two strong) { font-size: 15px; line-height: 20px; }</style>
