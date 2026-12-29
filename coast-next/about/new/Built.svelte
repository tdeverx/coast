<!-- 6 and 7 as they were built: the kit's own `About`, with every fact in a square and the sentence for the match. -->
<script lang="ts">
  import { About as Panel, Rating } from '../../../coastal';
  import type { About } from '../facts';
  let { about, art = '' }: { about: About; art?: string } = $props();
  let stars = $state(4.5);
  const facts = $derived([{ icon: 'star' as const, label: 'You', control: mine }, ...about.facts.flatMap(({ icon, label, values }) => (label === 'Language' ? values.slice(0, 1) : values.slice(0, 2)).map((value) => ({ icon, label, value, ...(/Studio|Genre|Match/.test(label) && { onclick: () => {} }) })))]);
  const name = (text: string) => ({ text, onclick: () => {} });
  const said = ['A match because you love ', name('Studio Ghibli'), ' and ', name('fantasy'), '. It shares ', name('witches'), ' with ', { text: 'Howl’s Moving Castle' }, ', which you rated high. Against it, you dislike ', name('anime'), '.'];
</script>
{#snippet mine()}<Rating label="Your rating" bind:value={stars} />{/snippet}
<Panel id={about.story} story={about.story} said={about.facts.some(({ label }) => label === 'Match') ? said : []} {facts} art={art || undefined} />
