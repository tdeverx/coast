<!-- What can be added: only what someone has seen to the end. A press puts it in or takes it out. -->
<script lang="ts">
  import { Card, Section } from '../../coastal';
  import type { Mix } from './mix.svelte';
  let { mix }: { mix: Mix } = $props();
  // What is added stays where it is, so nothing moves under the pointer.
  const all = mix.others;
</script>

<Section title="Seen to the end" list="cards" alone>{#each all as { id, name, tall, kind } (id)}<Card caption {name} art={tall} line={kind === 'movie' ? 'Movie' : 'Show'} picked={mix.has(id)} onclick={() => mix.flip(id)} />{/each}</Section>
