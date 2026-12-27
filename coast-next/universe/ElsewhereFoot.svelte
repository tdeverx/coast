<script lang="ts">
  import { Button, Dock, Tracker } from '../../coastal';
  import { other } from './other.svelte';
  import type { Verse } from './universe.svelte';
  let { verse: _ }: { /** Every idea gets one. These have nothing to do with it. */ verse: Verse } = $props();
  const kind = $derived(other.kind), at = $derived(kind.ones.indexOf(other.one));
  const what = (at: number) => { const { id, wide: art, name, line } = other.there(at), [now, rest] = kind.says(at, kind.length, kind.ones.indexOf(other.there(at)), kind.ones.length); return { id, art, name, line, at: now, rest }; };
  const step = (by: number) => (kind.ones[at + by] ? () => other.show(at + by) : undefined);
</script>

{#snippet start()}<Button bare icon={kind.verb === 'Continue' ? 'play' : 'book'} label={`${kind.verb}: ${other.now.name}`} />{/snippet}
{#snippet end()}<Button bare material="none" icon="history" label="Back to where you are" disabled={other.spot === undefined} onclick={() => (other.spot = undefined)} />{/snippet}
<Dock at="bottom" wide><Tracker label={kind.name} at={kind.at} length={kind.length} look={other.look} chapters={kind.chapters} step={kind.step} {what} onlook={(to) => { if (to !== undefined) other.spot = to; }} onback={step(-1)} onnext={step(1)} {start} {end} /></Dock>
