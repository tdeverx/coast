<!-- Every time a title was watched, read, listened to or played, each of which can be taken out on its own. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Empty } from '../../coastal';
  import { heard, paged, pastOf } from './acts';
  import type { Made } from './badges';
  import { mine, type Past, type Yours } from './yours.svelte';
  let { name, id, kind, now, onclose }: { name: string; id: string; kind: Made; now: Yours; onclose: () => void } = $props();
  let open = $state(true), going = $state.raw<Past>();
  const past = $derived(pastOf(now, kind));
  const title = $derived(kind === 'game' ? 'Play sessions' : paged(kind) ? 'Reading history' : heard(kind) ? 'Listening history' : 'Your history');
  const when = ({ when, from, note }: Past) => [when ? when.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Date unknown', from, note].filter(Boolean).join(' · ');
  const remove = () => { mine.set(id, { past: past.filter((one) => one !== going) }); going = undefined; };
</script>

<Dialog bind:open {title} message={`${name}. Taking one out leaves where you are in it as it is.`} {onclose}>
  {#if past.length}
    <Cells material="fill">
      {#each past as one (one.id)}<Cell icon={kind === 'game' ? 'gamepad' : 'clock'} label={one.what} line={when(one)}><Button bare size="small" material="none" icon="close" label="Remove from history" onclick={() => (going = one)} /></Cell>{/each}
    </Cells>
  {:else}<Empty icon="history" title="No history yet" />{/if}
  {#snippet actions()}<Button tinted label="Done" onclick={() => (open = false)} />{/snippet}
</Dialog>
<Dialog bind:open={() => !!going, (is) => { if (!is) going = undefined; }} alert title="Remove this from your history?" message={`Only this one goes.${heard(kind) ? ' What other services know stays with them.' : ''}`}>
  {#snippet actions()}<Button label="Cancel" onclick={() => (going = undefined)} /><Button tinted danger label="Remove" onclick={remove} />{/snippet}
</Dialog>
