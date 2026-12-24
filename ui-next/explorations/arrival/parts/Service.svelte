<!-- A service you can connect, in its own colours, like today. -->
<script lang="ts">
  import type { Snippet } from 'svelte'; import Plate from '../../../system/Plate.svelte'; import Icon from '../../../components/internal/Icon.svelte';
  let { id, note, on, spinning = false, open, onclick, children }: { id: 'jellyfin' | 'trakt'; note: string; on: boolean; spinning?: boolean; open?: boolean; onclick?: (e: MouseEvent) => void; children?: Snippet } = $props();
  const name = $derived({ jellyfin: 'Jellyfin', trakt: 'Trakt' }[id]);
</script>
<div class="service" data-id={id}><Plate radius="24px" tint="linear-gradient(115deg, color-mix(in srgb, var(--from) var(--much), transparent), color-mix(in srgb, var(--to) var(--much), transparent))" label={`${name}, ${note}`} {onclick}>
  <div class="row"><Icon name={id} size={20} /><strong>{name}</strong><span>{note}</span>{#if on}<b><Icon name="checkCircle" size={18} /></b>{:else if spinning}<b class="spin"><Icon name="refresh" size={18} /></b>{:else if onclick}<b class="turn" class:open><Icon name="right" size={16} /></b>{/if}</div>
</Plate></div>
{#if open && !on}<div class="inside">{@render children?.()}</div>{/if}
<style>
  .service { --much: 38%; } [data-id=jellyfin] { --from: var(--jellyfin-purple); --to: var(--jellyfin-blue); } [data-id=trakt] { --from: var(--trakt-purple); --to: var(--trakt-purple); } .service:hover { --much: 52%; }
  .row { display: flex; align-items: center; gap: 12px; height: 56px; padding-inline: 18px; } strong { flex: 1; font: var(--title); } span { font: var(--detail); color: rgb(255 255 255 / .78); } b { display: grid; } .turn { opacity: .6; transition: rotate var(--move); } .open { rotate: 90deg; } .spin { animation: spin 1s linear infinite; } @keyframes spin { to { rotate: 360deg; } }
  @media (prefers-reduced-motion: reduce) { .spin { animation-duration: 4s; } }
</style>
