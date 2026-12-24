<script lang="ts">
  import { onDestroy } from 'svelte';
  import { makeMoves, setMoves } from '../../system/feel';
  import { Hub, setHub } from './system/hub.svelte';
  import type { Entry } from './explorations';
  import Stage from './Stage.svelte'; import Places from './directions/Places.svelte';
  let { entry, onready }: { entry: Entry; onready: (hub: Hub) => void } = $props();
  const hub = new Hub(), moves = makeMoves({ ...entry.feel });
  setHub(hub); setMoves(() => moves); onready(hub);
  const query = new URLSearchParams(location.search);
  if (query.has('quiet')) hub.setBusy(false);
  const roomy = innerWidth >= 1180, open = entry.open ?? 'right';
  requestAnimationFrame(() => { if (query.has('closed')) return; hub.right = open === 'right' || open === 'both' && roomy; hub.left = open === 'left' || open === 'both'; });
  onDestroy(() => hub.stop());
  // A phone has room for one side.
  let was = { left: false, right: false };
  $effect(() => { const { left, right } = hub; if (left && right && innerWidth < 1000) { if (was.left) hub.left = false; else hub.right = false; } was = { left: hub.left, right: hub.right }; });
  const Right = entry.right, Left = entry.left ?? Places;
</script>
<div class="exploration" data-id={entry.id} style={moves.css}><Stage {entry} /><Left /><Right /></div>
