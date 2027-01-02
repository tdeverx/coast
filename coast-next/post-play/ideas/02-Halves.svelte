<!-- 2. The screen in two: what you saw on the left, to rate, and what comes next on the right, to play. Once the stars are given the left half makes room. -->
<script module lang="ts">
  export const idea = { group: 'Rating it', name: 'Two halves', says: 'What you saw on the left, what comes next on the right. Give your stars and the left half makes room.' };
</script>
<script lang="ts">
  import { Button, Rating, Stack, Text, Title } from '../../../coastal';
  import { useMotion } from '../../../coastal/materials/linked.svelte';
  import { Back, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const { share } = useMotion(), it = $derived(now.it);
</script>

<div class="halves" {@attach share('--rated', () => now.stars > 0, 'push')}>
  <section class="seen">
    <Back art={it.still} />
    <div class="words"><Stack gap="nest"><Text role="small" quiet>You just watched</Text><Text as="h2" role="title">{it.name}</Text><Text quiet>{it.kind === 'episode' ? `${it.title.name}, ${it.line}` : String(it.title.year)}</Text><div class="stars"><Rating label="Your rating" bind:value={now.stars} /></div></Stack></div>
  </section>
  <section class="next">
    <Back art={it.next.art} />
    <div class="words"><Stack gap="gap"><Text quiet>{it.next.why}</Text><div class="name"><Title as="h2" name={it.next.title.name} logo={it.next.title.logo} /></div>{#if it.kind === 'episode'}<Text role="title">{it.next.name}</Text>{/if}<Stack across gap="gap">{#each it.next.facts as fact (fact)}<Text quiet>{fact}</Text>{/each}</Stack><div class="story"><Text role="read" lines={3}>{it.next.story}</Text></div><Stack across gap="gap"><Button material="clear" icon="play" label="Play now" onclick={now.again} /><Text quiet counts>{now.starts}</Text></Stack></Stack></div>
  </section>
</div>

<style>
  .halves { --rated: 0; position: absolute; inset: 0; display: grid; grid-template-columns: calc(100% * (0.5 - 0.22 * var(--rated))) minmax(0, 1fr); gap: var(--space-tight); }
  section { position: relative; overflow: hidden; }
  .words { position: absolute; inset: auto var(--space-edge) var(--space-edge); }
  .stars { zoom: 1.6; }
  .name { max-width: var(--width-name); }
  .story { max-width: var(--width-read); }
</style>
