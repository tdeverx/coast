<!-- 9. No screen at all. The page you came from is back, and the small player has grown one piece of glass under it: your stars, and the next one with its time. -->
<script module lang="ts">
  export const idea = { group: 'Rating it', name: 'Barely there', says: 'No screen: the page you came from is back, and the small player grows one piece of glass under it.' };
</script>
<script lang="ts">
  import { Button, Card, Cell, Cells, Hero, Rating, Stack, Text } from '../../../coastal';
  import { SEEN, episodes, progress, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it), next = $derived(it.next);
</script>

<div class="page">
  <Hero titles={[{ id: it.title.id, name: it.title.name, logo: it.title.logo, art: it.title.large, tint: it.title.tint, facts: [it.title.kind === 'show' ? 'Show' : 'Movie', String(it.title.year), ...it.title.genres.slice(0, 2)], story: it.title.story, note: it.kind === 'episode' ? 'Season 1, episode 4 is next' : 'Seen just now' }]}>{#snippet actions()}<Button material="clear" icon="play" label={it.kind === 'episode' ? 'Resume' : 'Watch again'} onclick={() => {}} />{/snippet}</Hero>
  <div class="under"><Text as="h3" role="title">{it.kind === 'episode' ? 'Season 1' : 'Carry on'}</Text><div class="row">{#if it.kind === 'episode'}{#each episodes.slice(0, 6) as { name, number, art }, i (name)}<Card shape="wide" art={i <= SEEN ? art : undefined} icon="tv" {name} caption line="Episode {number}" onclick={() => {}} />{/each}{:else}{#each progress as one (one.id)}<Card shape="wide" art={one.wide} name={one.name} caption line={one.line} onclick={() => {}} />{/each}{/if}</div></div>
</div>
<div class="grown">
  <Cells label="After {it.name}">
    <Cell only label="Your rating for {it.name}"><Rating bind:value={now.stars} /></Cell>
    <Cell art={next.title.wide} label={next.title.kind === 'show' ? next.name : next.title.name} line="{next.why}. {now.starts}"><Button bare size="small" icon="play" label="Play now" onclick={now.again} /></Cell>
  </Cells>
</div>

<style>
  .page { position: absolute; inset: 0; overflow: hidden; }
  .under { display: grid; gap: var(--space-gap); padding: var(--space-gap) var(--space-edge); }
  .row { display: flex; gap: var(--space-gap); }
  .grown { position: absolute; inset: var(--mini-high) var(--space-edge) auto auto; width: var(--mini); }
</style>
