<!-- 1. Today's screen, with one more line: your stars for what just ended stand over the buttons, and step back once they are given. -->
<script module lang="ts">
  export const idea = { group: 'Rating it', name: 'Stars in the hero', says: 'Today’s screen and one line more: the stars for what just ended, over the buttons.' };
</script>
<script lang="ts">
  import { Button, Hero, Rating, Stack, Text } from '../../../coastal';
  import { lead } from '../lib/data';
  import type { Now } from '../lib/now.svelte';
  let { now }: { now: Now } = $props();
</script>

<Hero full titles={[lead(now.it, now.starts)]}>
  {#snippet actions()}
    <Button material="clear" icon="play" label="Play now" onclick={now.again} />
    <Stack across gap="nest"><Text quiet>{now.stars ? 'You gave it' : `How was ${now.it.name}?`}</Text><Rating label="Your rating" bind:value={now.stars} /></Stack>
  {/snippet}
</Hero>
