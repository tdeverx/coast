<!-- The sound of every trailer on a card, on or off. -->
<script lang="ts">
  import { Button } from '../../coastal';
  import type { Growing } from './growing.svelte';
  let { growing }: { growing: Growing } = $props();
</script>

<Button bare material="none" icon="muted" label="Sound" pressed={growing.sound} whenOn={{ icon: 'volume', label: 'Mute' }} onclick={() => (growing.sound = !growing.sound)} />
