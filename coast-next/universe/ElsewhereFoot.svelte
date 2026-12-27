<script lang="ts">
  import { Button, Dock, Tracker } from '../../coastal';
  import { other } from './other.svelte';
  import type { Verse } from './universe.svelte';
  let { verse: _ }: { /** Every idea gets one. These have nothing to do with it. */ verse: Verse } = $props();
  const kind = $derived(other.kind);
</script>

{#snippet start()}<Button bare material="none" icon="history" label="Back to where you are" disabled={other.spot === undefined} onclick={() => (other.spot = undefined)} />{/snippet}
<Dock at="bottom" wide><Tracker label={kind.name} at={kind.at} length={kind.length} look={other.look} chapters={kind.chapters} step={kind.step} note={kind.note} says={(at) => other.there(at).name}
  glimpse={(at) => { const { wide: art, name, line } = other.there(at); return { art, name, line }; }} onlook={(to) => { if (to !== undefined) other.spot = to; }} {start} /></Dock>
