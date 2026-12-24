<!-- Puts any round instrument or badge on the dash. Small shows only the object; more room adds its number and a note.
     Inside a widget it is read, not turned, so the widget itself can be pressed and dragged. -->
<script lang="ts">
  import './widget.css'; import type { Snippet } from 'svelte';
  let { big, note, children }: { big: string; note?: string; children: Snippet } = $props();
</script>
<div class="piece"><div class="in" role="img" aria-label={`${big}${note ? `, ${note}` : ''}`}><div class="thing" inert>{@render children()}</div><div class="words"><span class="big">{big}</span>{#if note}<span class="note">{note}</span>{/if}</div></div></div>
<style>
  .in { height: 100%; display: flex; flex-direction: column; justify-content: space-between; gap: 10px; } .thing { flex: none; align-self: center; width: min(100cqw, 100cqh - 60px); aspect-ratio: 1; display: grid; place-items: center; }
  @container (max-width: 180px) and (max-height: 180px) { .thing { width: min(100cqw, 100cqh); } .words { display: none; } }
  @container (min-width: 181px) and (max-height: 180px) { .in { flex-direction: row; align-items: center; justify-content: flex-start; gap: 18px; } .thing { width: 100cqh; } .words { align-content: center; flex: 1; } }
</style>
