<!-- The week as it was between all of you: what most of you watched, where you don't agree, and what you keep up together. -->
<script lang="ts">
  import { Kept, Rank, Section, Stack, Text } from '../../coastal';
  import Title from '../card/Title.svelte';
  import { faces } from './feed';
  import type { Does } from './ideas';
  import { card, pick, wideOf, wides } from './pool';
  let { does, part }: { does: Does; /** One of them alone. */ part?: 'most' | 'apart' | 'kept' } = $props();
  const top = pick(['lanterns', 'practical-magic-2', 'encanto', 'gladiator', 'zootopia', 'agatha-all-along', 'the-simpsons', 'black-mirror', 'puss-in-boots', 'casper']);
  const watched = [['Joss', 'Devi', 'Mira'], ['Mira', 'Ana', 'Wren'], ['Wren', 'Theo'], ['Oskar', 'Joss'], ['Ana', 'Mira'], ['Noor', 'Ana'], ['Theo', 'Wren'], ['Mira'], ['Theo'], ['Devi']];
  const apart = pick(['wonder-woman', 'the-gilded-age', 'cyberpunk-edgerunners', 'love-death-robots', 'the-mummy-returns']).map((title, i) => ({ title, line: ['Elio 2 stars, you 4.5', 'Devi 4.5 stars, Theo 1', 'Oskar 5 stars, Ana 2.5', 'Joss 5 stars, you 2', 'You 5 stars, Wren 3'][i]!, who: [['Elio'], ['Devi', 'Theo'], ['Oskar', 'Ana'], ['Joss'], ['Wren']][i]! }));
  const arts = wides(6, 4);
</script>

{#if !part || part === 'most'}<Section title="Most watched between you" steps>{#each top as title, i (title.id)}<Rank place={i + 1} art={wideOf(title)}><Title title={card(title)} more={{ badges: [{ id: 'who', faces: faces(...watched[i]!), label: watched[i]!.join(', ') }], corners: { 'top-left': ['who'] } }} onopen={() => does.open(title.id)} /></Rank>{/each}</Section>{/if}
{#if !part || part === 'apart'}<Section title="You don’t agree about these" steps>{#each apart as { title, line, who } (title.id)}<Title wide caption title={card(title, line)} more={{ badges: [{ id: 'who', faces: faces(...who), label: who.join(', ') }], corners: { 'top-left': ['who'] } }} onopen={() => does.open(title.id)} />{/each}</Section>{/if}
{#if !part || part === 'kept'}<Section title="What you keep up together" foot steps>
  <Kept many={14} name="Movie Sundays" line="With Mira and Joss" art={wideOf(arts[1]!)} faces={faces('Mira', 'Joss')} />
  <Kept many={6} name="Parties" line="Since the summer" art={wideOf(arts[2]!)} faces={faces('Theo', 'Devi', 'Wren')} />
  <Kept many={9} name="Shows with Ana" line="In November" art={wideOf(arts[0]!)} faces={faces('Ana')} />
</Section>{/if}
