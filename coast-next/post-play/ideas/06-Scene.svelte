<!-- 6. Not how good, but what stays: the scene of a movie, or whoever the episode belonged to. One press, and the stars come after it. -->
<script module lang="ts">
  export const idea = { group: 'Rating it', name: 'What stays with you', says: 'Pick the scene of a movie, or whoever the episode belonged to. The stars come after that.' };
</script>
<script lang="ts">
  import { Card, Rating, Stack, Text } from '../../../coastal';
  import { Back, Next, Pic, scenes, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it);
  let kept = $state<string>();
</script>

<Back art={it.still} soft dark foot={false} />
<div class="page">
  <Stack gap="nest"><Text quiet>{it.name}</Text><Text as="h2" role="hero">{it.kind === 'movie' ? 'Which scene stays with you?' : 'Whose episode was it?'}</Text></Stack>
  {#if it.kind === 'movie'}
    <div class="scenes">{#each scenes as { name, art } (name)}<div class="scene" class:off={kept && kept !== name}><Pic {art} label={name} pressed={kept === name} onclick={() => { kept = kept === name ? undefined : name; }} /><Text role="small" quiet={kept !== name} lines={1}>{name}</Text></div>{/each}</div>
  {:else}
    <div class="faces">{#each it.faces.slice(0, 5) as { name, as, art } (name)}<div class="face" class:off={kept && kept !== name}><Card shape="circle" {art} {name} caption line={as} onclick={() => { kept = kept === name ? undefined : name; }} /></div>{/each}</div>
  {/if}
  <div class="foot">
    <Stack across gap="gap"><div class="stars"><Rating label="Your rating" bind:value={now.stars} /></div><Text quiet>{kept ? `${kept} goes in your diary with it` : 'Your stars, if you like'}</Text></Stack>
    <Next {now} bare />
  </div>
</div>

<style>
  .page { position: absolute; inset: var(--top) var(--space-edge) var(--space-edge); display: grid; grid-template-rows: auto minmax(0, 1fr) auto; grid-template-columns: minmax(0, 1fr); gap: var(--space-section); }
  .scenes { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); align-content: center; gap: var(--space-gap); }
  .scene { display: grid; gap: var(--space-nest); }
  .faces { display: flex; align-items: center; gap: var(--space-gap); min-width: 0; overflow: hidden; }
  .off { opacity: var(--opacity-off); }
  .foot { display: flex; align-items: center; justify-content: space-between; gap: var(--space-gap); }
  .stars { zoom: 1.6; }
</style>
