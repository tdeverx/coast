<script lang="ts">
  import { Button, Card, Section } from 'coastal';
  import { syncedPlayer } from '#lib/playback/synced/client.svelte.js';
  import type { Known } from '../hub/friends.svelte';
  import { useHub } from '../hub/hub.svelte';
  import { told } from '../notes/told';
  let { people, onProfile, onnear }: { people: Known[]; onProfile?: boolean; onnear?: () => void } = $props();
  const hub = useHub();
  const active = $derived(hub.going.inside);
  let busy = $state(false);
  async function start() {
    // The same questions as every other way to a party. Without them it starts empty, and whoever is in one goes to that.
    if (!active && hub.planning.can) return hub.planning.begin();
    if (busy) return;
    busy = true;
    try {
      const room = active ?? await hub.going.start();
      if (!active) await hub.going.read('parties');
      hub.party(room.id);
      hub.open = true;
    } catch (cause) {
      told.failed('Starting a party', cause);
    } finally {
      busy = false;
    }
  }
</script>

{#snippet party()}
  <Button icon="party" label={active ? 'Your party' : 'Start a party'} tinted={!!active} busy={busy || syncedPlayer.busy} onclick={start} />
{/snippet}
<Section title="Watching now" steps end={!onProfile && hub.may().parties ? party : undefined} {onnear}>
  {#each people as friend (friend.id)}
    {@const doing = friend.doing!}
    {@const join = () => friend.joins ? void hub.going.along(friend.id) : hub.meet(friend.id)}
    {@const action = hub.may().parties ? { icon: 'party' as const, label: friend.joins ? `Join ${friend.name}` : `Watch with ${friend.name}`, onclick: join } : undefined}
    <Card shape="wide" caption name={doing.name} art={doing.art} icon={doing.sign} href={doing.href} line={onProfile ? undefined : friend.name}
      badges={[{ id: 'who', faces: [friend], label: friend.name }]} corners={{ 'top-left': ['who'] }} {action} />
  {/each}
</Section>
