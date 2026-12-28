<!-- A movie or a show in a row. What isn't in the library has its picture marked, so it can be black and white, and can be asked for instead of played. -->
<script lang="ts">
  import { greyed } from '../../coastal/plain';
  import Title from '../card/Title.svelte';
  import * as pool from '../row-styles/pool';
  import { isHere } from './here';
  let { title, line = pool.factsOf(title), seen, large = false, aired = false, caption = true }: { title: (typeof pool.screen)[number]; line?: string; /** Among the parts of one thing, so having seen it or not is worth knowing. */ seen?: boolean; large?: boolean; /** On television or coming out, see `Spec`. */ aired?: boolean; caption?: boolean } = $props();
  const here = $derived(aired || isHere('screen', title.id)), card = $derived(pool.card(title, line, seen ? { watched: true } : {})), art = $derived((of: string | null | undefined) => (of && !here ? greyed(of) : of));
</script>

<Title title={{ ...card, wide: art(card.wide), tall: art(card.tall) } as typeof card} kind={title.kind === 'show' ? 'series' : 'film'} away={!here} wide={aired} guide={seen !== undefined} {large} {caption} />
