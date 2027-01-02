<!-- 3. The stars are the play button. Whichever one you press is your rating, and the next one starts. Or go on without. -->
<script module lang="ts">
  export const idea = { group: 'Rating it', name: 'Rate to go on', says: 'The stars are the play button: the one you press is your rating, and the next one starts.' };
</script>
<script lang="ts">
  import { Button, Rating, Stack, Swap, Text } from '../../../coastal';
  import { Back, Pic, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it), next = $derived(it.kind === 'episode' ? it.next.name : it.next.title.name);
</script>

<Back art={it.still} soft dark foot={false} />
<div class="middle">
  <Stack center gap="section">
    <Stack center gap="nest"><Text quiet>{it.kind === 'episode' ? `${it.title.name}, ${it.line}` : 'Movie'}</Text><Text as="h2" role="hero">How was {it.name}?</Text></Stack>
    <div class="stars"><Rating label="Your rating, which also plays the next one" bind:value={now.stars} /></div>
    <Swap id={String(now.stars > 0)} what={now.stars > 0}>{#snippet children(rated)}<Stack center gap="nest"><Text>{rated ? `Kept. ${next} is starting` : `Any star plays ${next}`}</Text><Text role="small" quiet counts>{rated ? 'Press a star again to change it' : `Or it starts by itself in ${now.left}`}</Text></Stack>{/snippet}</Swap>
    <Stack across center gap="gap"><div class="art"><Pic art={it.next.title.wide} /></div><Button material="none" icon="skip" label="Play without rating" onclick={now.again} /><Button material="none" icon="close" label="Stop here" onclick={now.again} /></Stack>
  </Stack>
</div>

<style>
  .middle { position: absolute; inset: 0; display: grid; place-content: center; }
  .stars { zoom: 3.2; }
  .art { width: var(--width-half); }
</style>
