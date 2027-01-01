<!-- 3. What to watch together. The slider stands between the two of you: in the middle it has to be good for both, and towards one of you that one counts for more. -->
<script lang="ts">
  import { Page, Section } from '../../coastal';
  import { useFoot } from './foot.svelte';
  import { Evening } from './evening.svelte';
  import Of from './Of.svelte';
  import Pick from './Pick.svelte';
  import Whose from './Whose.svelte';
  import type { Pair } from './taste.svelte';
  let { pair }: { pair: Pair } = $props();
  const evening = new Evening(() => pair);
  const seen = ({ kind }: { kind: string }) => kind === 'movie' || kind === 'show';
  const show = $derived(pair.onlyYou.filter((title) => seen(title) && title.stars.you! >= 4).map((title) => ({ title, match: pair.match(title, 'them') })).filter(({ match }) => match >= 60).sort((a, b) => b.match - a.match));
  const shown = $derived(pair.onlyThem.filter((title) => seen(title) && title.stars[pair.who]! >= 4).map((title) => ({ title, match: pair.match(title, 'you') })).sort((a, b) => b.match - a.match));
  const again = $derived(pair.both.filter((title) => seen(title) && title.you + title.them >= 9));
  useFoot(foot);
</script>

{#snippet foot()}<Whose {evening} {pair} />{/snippet}
{#snippet hero()}<Pick {evening} {pair} />{/snippet}
<Page {hero}>
  <Section title="Right behind it">{#each evening.order.slice(1) as { title, you, them } (title.id)}<Of of={title} line={`You ${you}%, ${pair.who} ${them}%`} />{/each}</Section>
  {#if shown.length}<Section title={`${pair.who} can show you`}>{#each shown as { title, match } (title.id)}<Of of={title} line={`${pair.who} gave it ${title.stars[pair.who]}, you ${match}%`} />{/each}</Section>{/if}
  {#if show.length}<Section title={`You can show ${pair.who}`}>{#each show as { title, match } (title.id)}<Of of={title} line={`You gave it ${title.stars.you}, ${pair.who} ${match}%`} />{/each}</Section>{/if}
  {#if again.length}<Section title="Loved by both, so once more">{#each again as title (title.id)}<Of of={title} line={`You ${title.you}, ${pair.who} ${title.them}`} />{/each}</Section>{/if}
</Page>
