<!-- A club as a feature card: behind its name lean the titles it has had, is on and might do next, as they do behind a genre or a place in the library. Pointed at, they move. -->
<script lang="ts">
  import { Button, Card, Shade, Wall } from '../../coastal';
  import { app } from './app.svelte';
  import Chats from './Chats.svelte';
  import { YOU, and, dated, faces, wallOf, type Club } from './club.svelte';
  let { club, whole = false }: { club: Club; /** On top of its own page: as wide as that, and who is in it in place of the way there. */ whole?: boolean } = $props();
  let near = $state(false);
  const night = $derived(club.next), coming = $derived(!!night?.coming.includes(YOU));
</script>

<Card across={whole} size="large" shape="wide" name={club.name} line={night ? `${dated(night.days)}, ${night.time}. ${night.line}` : club.line} badges={[{ id: 'who', label: and(club.others), faces: faces(club.others) }]} corners={{ 'top-left': ['who'] }} leads={night ? { icon: 'check', label: coming ? 'You’re coming' : 'I’m coming', pressed: coming, onclick: () => club.come(night) } : { icon: 'calendar', label: 'Plan an evening', onclick: club.plan }} onpoint={(is) => { near = is; }} onclick={whole ? undefined : () => app.open(club)}>
  {#snippet picture()}<span data-corner class:whole><Wall arts={wallOf(club)} moves={near} /><Shade edge="bottom" /></span>{/snippet}
  {#snippet does()}{#if !whole}<Button bare material="none" icon="info" label="Open the club" onclick={() => app.open(club)} />{/if}<Chats {club} />{#if whole}<Button bare material="none" icon="friends" label="Who is in it" onclick={() => { app.beside = 'people'; }} />{/if}{/snippet}
</Card>

<style>
  /* As large as the picture of a large card. */
  span { --corner: var(--radius); --side: var(--outer-card, var(--size-card)); position: relative; display: block; height: var(--side); aspect-ratio: var(--shape-wide); max-width: var(--width-page); overflow: hidden; }
  .whole { aspect-ratio: auto; width: 100%; max-width: none; }
</style>
