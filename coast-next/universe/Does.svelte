<!-- What you can do with a title, for a hero or the foot of a page about it. -->
<script lang="ts">
  import { Button } from '../../coastal';
  import type { Title, Verse } from './universe.svelte';
  let { verse, title, about = true }: { verse: Verse; title: Title; about?: boolean } = $props();
  const state = $derived(verse.state(title)), asked = $derived(verse.asked.has(title.id));
</script>

{#if state === 'soon'}<Button material="clear" icon="bell" label="Remind me" pressed={asked} whenOn={{ icon: 'bell', label: 'Reminder set' }} onclick={() => verse.ask(title)} />
{:else if state === 'away'}<Button material="clear" icon="download" label="Request" pressed={asked} whenOn={{ icon: 'clock', label: 'Requested' }} onclick={() => verse.ask(title)} />
{:else}<Button material="clear" icon="play" label={state === 'seen' ? 'Watch again' : 'Play'} />{/if}
{#if state !== 'soon'}<Button bare material="none" icon="checkCircle" label="Seen" pressed={verse.seen.has(title.id)} onclick={() => verse.toggle(title)} />{/if}
{#if about}<Button bare material="none" icon="info" label="About" onclick={() => (verse.open = title)} />{/if}
