<!-- 14. The screen belongs to what is featured, a few titles that take turns. What comes next and your stars stand in one piece of glass in the corner, with the time that is left. -->
<script module lang="ts">
  export const idea = { group: 'What comes next', name: 'Featured takes over', says: 'The screen belongs to what is featured. The next one and your stars are a piece of glass in the corner.' };
</script>
<script lang="ts">
  import { Button, Cell, Cells, Hero, Rating } from '../../../coastal';
  import { picks, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it), next = $derived(it.next);
  const featured = picks.slice(0, 4).map((one) => ({ id: one.id, name: one.name, logo: one.logo, art: one.large, tint: one.tint, path: 'Featured', facts: [one.kind === 'show' ? 'Show' : 'Movie', String(one.year), ...one.genres.slice(0, 2)], story: one.story, note: `${one.match}% match` }));
</script>

<Hero full hold={4} titles={featured}>{#snippet actions()}<Button material="clear" icon="play" label="Play" onclick={() => {}} /><Button bare material="none" icon="bookmark" label="Later" onclick={() => {}} /><Button bare material="none" icon="info" label="Learn more" onclick={() => {}} />{/snippet}</Hero>
<div class="corner">
  <Cells label="After {it.name}">
    <Cell art={next.title.wide} label={next.title.kind === 'show' ? next.name : next.title.name} line="{next.why}. {now.starts}"><Button bare size="small" icon="play" label="Play now" onclick={now.again} /></Cell>
    <Cell only label="Your rating for {it.name}"><Rating bind:value={now.stars} /></Cell>
  </Cells>
</div>

<style>
  .corner { position: absolute; inset: auto var(--space-edge) var(--space-edge) auto; width: var(--size-panel); }
</style>
