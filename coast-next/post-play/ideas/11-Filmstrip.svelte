<!-- 11. The season as one strip across the screen. What you saw has your stars under it, the one that just ended asks for them, the next one is the large one, and what comes after stays out of focus. -->
<script module lang="ts">
  export const idea = { group: 'What comes next', name: 'Filmstrip', says: 'The season as one strip: your stars under what you saw, the next one large, the rest out of focus.' };
</script>
<script lang="ts">
  import { Blurred, Button, Rating, Stack, Text } from '../../../coastal';
  import { Back, Pic, SEEN, episodes, given, saga, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it);
  type Part = { name: string; line: string; art: string; stars?: number };
  const parts = $derived<Part[]>(it.kind === 'episode' ? episodes.slice(0, 6).map(({ name, number, art }, i) => ({ name, line: `Episode ${number}`, art, stars: given[i] })) : saga.map(({ name, year, wide }, i) => ({ name: name.replace('Avengers: ', ''), line: String(year), art: wide, stars: [4.5][i] })));
  const at = $derived(it.kind === 'episode' ? SEEN - 1 : 1);
</script>

<Back art={it.next.art} soft dark foot={false} />
<div class="page">
  <Stack gap="nest"><Text quiet>{it.kind === 'episode' ? `${it.title.name}, season 1` : 'The Avengers'}</Text><Text as="h2" role="hero">{at + 1} down, {parts.length - at - 1} to go</Text></Stack>
  <div class="strip">
    {#each parts as { name, line, art, stars }, i (name)}
      <div class="part" class:next={i === at + 1} class:now={i === at}>
        {#if i <= at + 1}<Pic {art} />{:else}<div class="sealed" data-corner><Blurred {art} hides /></div>{/if}
        <Stack gap="tight">
          <Text role={i === at + 1 ? 'title' : 'body'} lines={1} quiet={i > at + 1}>{name}</Text>
          {#if i < at}<Text role="small" quiet>{line}, {stars} stars</Text>
          {:else if i === at}<Stack across gap="nest"><Rating label="Your rating for {name}" bind:value={now.stars} /></Stack>
          {:else if i === at + 1}<Stack across gap="gap"><Button material="clear" icon="play" label="Play now" onclick={now.again} /><Text quiet counts>{now.starts}</Text></Stack>
          {:else}<Text role="small" quiet>{line}</Text>{/if}
        </Stack>
      </div>
    {/each}
  </div>
</div>

<style>
  .page { position: absolute; inset: var(--top) 0 var(--space-edge) var(--space-edge); display: grid; grid-template-rows: auto minmax(0, 1fr); gap: var(--space-gap); }
  .strip { display: flex; align-items: center; gap: var(--space-gap); overflow: hidden; }
  .part { flex: none; display: grid; gap: var(--space-nest); width: calc(var(--size-card) * 0.9); }
  .now { width: calc(var(--size-card) * 1.2); }
  .next { width: calc(var(--size-card) * 2); }
  .sealed { --corner: var(--radius); --side: var(--size-card); position: relative; aspect-ratio: var(--shape-wide); overflow: hidden; }
</style>
