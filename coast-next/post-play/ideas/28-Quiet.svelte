<!-- 28. For late at night: nothing moves and nothing starts by itself. The last picture stays, your stars under it, and one line says what is next when you want it. -->
<script module lang="ts">
  export const idea = { group: 'Wilder', name: 'Quiet', says: 'For late at night: nothing starts by itself. The last picture, your stars, and one line for what is next.' };
</script>
<script lang="ts">
  import { Button, Rating, Stack, Text } from '../../../coastal';
  import { Back, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it);
</script>

<Back art={it.still} dark />
<div class="foot"><Stack center gap="gap">
  <Stack center gap="tight"><Text as="h2" role="title">{it.name}</Text><Text quiet>{it.kind === 'episode' ? `${it.title.name}, ${it.line}` : String(it.title.year)}</Text></Stack>
  <Rating label="Your rating" bind:value={now.stars} />
  <Stack across center gap="gap"><Button material="none" icon="play" label={it.kind === 'episode' ? `${it.next.name} is next` : `${it.next.title.name} is next`} onclick={now.again} /><Button material="none" icon="moon" label="Good night" onclick={now.again} /></Stack>
  <Text role="small" quiet>After 23:00 nothing starts by itself</Text>
</Stack></div>

<style>
  .foot { position: absolute; inset: auto 0 var(--space-section); display: grid; justify-content: center; }
</style>
