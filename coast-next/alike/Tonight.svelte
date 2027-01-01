<!-- 3. What to watch together. The slider stands between the two of you: in the middle it has to be good for both, and towards one of you that one counts for more. -->
<script lang="ts">
  import { Avatar, Button, Hero, Page, Section, Slider, Surface } from '../../coastal';
  import { useFoot } from './foot';
  import Of from './Of.svelte';
  import { heroOf, type Pair } from './taste.svelte';
  let { pair }: { pair: Pair } = $props();
  let lean = $state(50);
  const all = $derived(pair.neither.filter(({ kind }) => kind === 'movie' || kind === 'show').map((title) => ({ title, you: pair.match(title, 'you'), them: pair.match(title, 'them') })));
  /** In the middle whoever likes it least decides. Further out it is more and more only the one who is there. */
  const order = $derived.by(() => { const far = Math.abs(lean - 50) / 50, mine = lean < 50; return all.map((one) => ({ ...one, worth: (1 - far) * Math.min(one.you, one.them) + far * (mine ? one.you : one.them) })).sort((a, b) => b.worth - a.worth); });
  const first = $derived(order[0]!), says = $derived(lean < 20 ? 'Your evening' : lean > 80 ? `${pair.who}’s evening` : lean < 40 ? 'A little more you' : lean > 60 ? `A little more ${pair.who}` : 'Fair for both');
  const seen = ({ kind }: { kind: string }) => kind === 'movie' || kind === 'show';
  const show = $derived(pair.onlyYou.filter((title) => seen(title) && title.stars.you! >= 4).map((title) => ({ title, match: pair.match(title, 'them') })).filter(({ match }) => match >= 60).sort((a, b) => b.match - a.match));
  const shown = $derived(pair.onlyThem.filter((title) => seen(title) && title.stars[pair.who]! >= 4).map((title) => ({ title, match: pair.match(title, 'you') })).sort((a, b) => b.match - a.match));
  const again = $derived(pair.both.filter((title) => seen(title) && title.you + title.them >= 9));
  useFoot(foot);
</script>

{#snippet foot()}<div class="whose"><Surface material="glass" shape="round"><span class="between"><Avatar name="You" art={pair.you.art} label="All you" onclick={() => { lean = 0; }} /><Slider label="Whose evening it is" says={() => says} bind:value={lean} /><Avatar name={pair.who} art={pair.face.art} label={`All ${pair.who}`} onclick={() => { lean = 100; }} /></span></Surface></div>{/snippet}
{#snippet hero()}
  <Hero titles={[heroOf(first.title, { path: says, facts: [`You ${first.you}%`, `${pair.who} ${first.them}%`, first.title.kind === 'movie' ? 'Movie' : 'Show', 'New to both'], story: first.title.story })]}>
    {#snippet actions()}<Button material="clear" icon="play" label={`Watch it with ${pair.who}`} onclick={() => {}} /><Button bare material="none" icon="calendar" label="Plan an evening" onclick={() => {}} /><Button bare material="none" icon="bookmark" label="Keep for later" onclick={() => {}} />{/snippet}
  </Hero>
{/snippet}
<Page {hero}>
  <Section title="Right behind it">{#each order.slice(1) as { title, you, them } (title.id)}<Of of={title} line={`You ${you}%, ${pair.who} ${them}%`} />{/each}</Section>
  {#if shown.length}<Section title={`${pair.who} can show you`}>{#each shown as { title, match } (title.id)}<Of of={title} line={`${pair.who} gave it ${title.stars[pair.who]}, you ${match}%`} />{/each}</Section>{/if}
  {#if show.length}<Section title={`You can show ${pair.who}`}>{#each show as { title, match } (title.id)}<Of of={title} line={`You gave it ${title.stars.you}, ${pair.who} ${match}%`} />{/each}</Section>{/if}
  {#if again.length}<Section title="Loved by both, so once more">{#each again as title (title.id)}<Of of={title} line={`You ${title.you}, ${pair.who} ${title.them}`} />{/each}</Section>{/if}
</Page>

<style>
  .whose { width: max-content; max-width: 100%; }
  .between { display: flex; align-items: center; gap: var(--space-gap); width: min(var(--size-panel), var(--width-page)); }
</style>
