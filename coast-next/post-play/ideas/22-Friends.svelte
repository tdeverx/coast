<!-- 22. Your friends were here before you. What each of them gave it and said about it waits for the moment you have seen it too, and yours goes beside theirs. Whoever is further along says nothing about what is to come. -->
<script module lang="ts">
  export const idea = { group: 'With other people', name: 'Friends were here', says: 'What your friends gave it and said, kept for the moment you have seen it too. Yours goes beside theirs.' };
</script>
<script lang="ts">
  import { Avatar, Button, Rating, Stack, Surface, Text } from '../../../coastal';
  import { Back, Next, friends, you, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it);
</script>

<Back art={it.still} dark />
<div class="page">
  <Stack gap="nest"><Text quiet>{it.kind === 'episode' ? `${it.title.name}, ${it.line}` : 'Movie'}</Text><Text as="h2" role="hero">{friends.length} friends saw {it.name}</Text><Text quiet>They gave it {(friends.reduce((sum, { stars }) => sum + stars, 0) / friends.length).toFixed(1)} stars between them</Text></Stack>
  <div class="said">
    {#each friends as { name, art, stars, said, ahead } (name)}
      <Surface material="glass" size="panel" nest><div class="one"><Avatar {name} {art} /><Stack gap="tight"><Stack across gap="nest"><Text>{name}</Text><Text quiet counts>{stars} stars</Text></Stack><Text role="read">{said}</Text>{#if ahead}<Text role="small" quiet>{ahead}. What they said about those stays closed</Text>{/if}</Stack></div></Surface>
    {/each}
    <Surface material="glass" size="panel" nest tinted><div class="one"><Avatar name={you.name} art={you.art} /><Stack gap="nest"><Text>And you?</Text><Rating label="Your rating" bind:value={now.stars} /><Stack across gap="nest"><Button size="small" icon="pencil" label="Say something" onclick={() => {}} /><Button size="small" material="none" icon="eyeOff" label="Keep it to yourself" onclick={() => {}} /></Stack></Stack></div></Surface>
  </div>
  <div class="foot"><Next {now} /><Button material="none" icon="party" label="Watch the next one with Mira, who is online" onclick={() => {}} /></div>
</div>

<style>
  .page { position: absolute; inset: var(--top) var(--space-edge) var(--space-edge); display: grid; grid-template-rows: auto minmax(0, 1fr) auto; gap: var(--space-section); }
  .said { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-content: center; gap: var(--space-gap); }
  .one { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--space-gap); padding: var(--space-nest); }
  .foot { display: flex; align-items: center; justify-content: space-between; gap: var(--space-gap); }
</style>
