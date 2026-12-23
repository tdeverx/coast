<!-- NEW. The frame every widget shares: glass, one title line, and the space under it. -->
<script lang="ts">
  import type { Snippet } from 'svelte'; import Plate from './Plate.svelte'; import Icon, { type IconName } from '../components/internal/Icon.svelte';
  let { icon, title, src, fade = 'none', shade = !!src && fade === 'none', tint, label, onclick, aside, children }: { icon?: IconName; title?: string; src?: string; fade?: 'end' | 'up' | 'none' | 'soft'; shade?: boolean; tint?: string; label?: string; onclick?: (e: MouseEvent) => void; aside?: Snippet; children: Snippet } = $props();
</script>
<Plate {src} {fade} {tint} label={label ?? title} {onclick}><div class="in" class:shade>
  {#if title}<div class="cap">{#if icon}<Icon name={icon} />{/if}<span>{title}</span>{#if aside}<b class="nums">{@render aside()}</b>{/if}</div>{/if}<div class="body">{@render children()}</div></div></Plate>
<style>
  .in { height: 100%; display: flex; flex-direction: column; gap: 8px; padding: 14px; border-radius: var(--glass-surface-radius); box-sizing: border-box; overflow: hidden; } .shade { background: linear-gradient(rgb(0 0 0 / .42), transparent 40%, rgb(0 0 0 / .7)); }
  .cap { display: flex; align-items: center; gap: 6px; font: 750 12px/16px var(--font-sans); text-shadow: 0 1px 6px rgb(0 0 0 / .6); min-width: 0; } .cap span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .cap b { margin-left: auto; font: inherit; } .cap :global(svg) { width: 14px; height: 14px; flex: none; }
  .body { flex: 1; min-height: 0; min-width: 0; display: flex; flex-direction: column; justify-content: flex-end; container-type: size; position: relative; }
</style>
