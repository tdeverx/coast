<!-- The clubs someone is in, as the first row of Friends: each a large card with its titles behind it. Before those, who asks them into another. -->
<script lang="ts">
  import { Button, Card, Empty, Section } from 'coastal';
  import type { ClubAsk, ClubTile } from '#lib/clubs/model.js';
  import { useHub } from '../hub/hub.svelte';
  import { face } from '../together/words';
  import Feature from './Feature.svelte';
  import { people } from './words';
  let { clubs, asks, onnear }: { clubs: ClubTile[]; asks: ClubAsk[]; onnear?: () => void } = $props();
  const hub = useHub();
  const answer = ({ id }: ClubAsk, join: boolean) => void hub.clubs.tell(id, { action: 'answer', join }, 'That answer');
</script>

{#snippet start()}<Button icon="plus" label="New club" onclick={() => hub.clubs.open('new')} />{/snippet}
{#snippet none()}<Empty sky="dusk" title="Start a club" line="Watch, read and play together, each at your own pace."><Button material="clear" icon="plus" label="New club" onclick={() => hub.clubs.open('new')} /></Empty>{/snippet}
<Section title="Your clubs" size="large" end={clubs.length || asks.length ? start : undefined} instead={clubs.length || asks.length ? undefined : none} {onnear}>
  {#each asks as ask (ask.id)}
    {#snippet no()}<Button bare material="none" icon="close" label="No thanks" disabled={hub.clubs.busy} onclick={() => answer(ask, false)} />{/snippet}
    <Card size="large" shape="wide" icon="friends" name={ask.name} line={`${ask.by ? `${ask.by.username} asks you in` : 'You are asked in'}. ${people(ask.people)}`}
      badges={ask.by ? [{ id: 'who', label: ask.by.username, faces: [face(ask.by)] }] : []} corners={{ 'top-left': ['who'] }}
      leads={{ icon: 'check', label: 'Join' }} does={no} onclick={() => answer(ask, true)} />
  {/each}
  {#each clubs as club (club.id)}<Feature {club} />{/each}
</Section>
