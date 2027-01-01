<!-- A club as a feature card: behind its name lean the titles it has had, is on and might do next, as they do behind a genre or a place in the library. Pointed at, they move. -->
<script lang="ts">
  import { Button, Card, Shade, Wall } from '../../coastal';
  import { app } from './app.svelte';
  import { YOU, and, dated, faces, wallOf, type Club } from './club.svelte';
  let { club }: { club: Club } = $props();
  let near = $state(false);
  const night = $derived(club.next), coming = $derived(!!night?.coming.includes(YOU));
</script>

<Card size="large" shape="wide" name={club.name} line={night ? `${dated(night.days)}, ${night.time}. ${night.line}` : club.line} badges={[{ id: 'who', label: and(club.others), faces: faces(club.others) }]} corners={{ 'top-left': ['who'] }} leads={{ icon: 'flag', label: 'Open the club' }} onpoint={(is) => { near = is; }} onclick={() => app.open(club)}>
  {#snippet picture()}<span data-corner><Wall arts={wallOf(club)} moves={near} /><Shade edge="bottom" /></span>{/snippet}
  {#snippet does()}{#if night}<Button material="none" icon={coming ? 'check' : 'plus'} label={coming ? 'You’re coming' : 'I’m coming'} pressed={coming} onclick={() => club.come(night)} />{/if}{/snippet}
</Card>

<style>
  /* As large as the picture of a large card. */
  span { --corner: var(--radius); --side: var(--outer-card, var(--size-card)); position: relative; display: block; height: var(--side); aspect-ratio: var(--shape-wide); max-width: var(--width-page); overflow: hidden; }
</style>
