<!-- 4. Seven titles, and what you think they gave each. Then theirs, and in the end how well you know them. -->
<script lang="ts">
  import { Button, Hero, Page, Quote, Rating, Section, Surface, Swap } from '../../coastal';
  import Of from './Of.svelte';
  import { heroOf, many, said5, type Pair } from './taste.svelte';
  let { pair }: { pair: Pair } = $props();
  const MOST = 7;
  let round = $state(0);
  /** The ones it is hardest to know: where you are not alike, mixed with where you are. Another round takes the next. */
  const asked = $derived.by(() => { const all = pair.both.filter(({ back, logo }) => back && logo), apart = all.toSorted((a, b) => b.apart - a.apart), mixed = apart.flatMap((title, i) => [title, apart[apart.length - 1 - i]!]).filter((title, i, list) => list.indexOf(title) === i); const from = (round * MOST) % Math.max(1, mixed.length); return [...mixed.slice(from), ...mixed.slice(0, from)].slice(0, MOST); });
  let given = $state<number[]>([]), at = $state(0), value = $state(0);
  const title = $derived(asked[at]), known = $derived(given[at] !== undefined), over = $derived(at >= asked.length);
  const off = (i: number) => Math.abs(given[i]! - asked[i]!.them);
  const score = $derived(given.length ? Math.round(100 * (1 - given.reduce((sum, _, i) => sum + off(i), 0) / given.length / 4.5)) : 0), spot = $derived(given.filter((_, i) => !off(i)).length);
  const tell = (gap: number) => (!gap ? 'Spot on' : gap <= 0.5 ? 'Half a star off' : gap <= 1 ? 'Close' : `${gap} stars off`);
  const next = () => { value = 0; at += 1; }, again = () => { round += 1; given = []; at = 0; value = 0; };
</script>

{#snippet hero()}
  {#if over}
    <Hero full={!asked.length} titles={[{ id: `over ${round}`, name: `You know ${pair.who} ${score}%`, face: pair.face, wall: asked.map(({ tall }) => tall), facts: [`${spot} spot on`, many(asked.length, 'title')], story: score > 85 ? 'Nobody else gets this close.' : score > 65 ? 'You know them, and there is still something to find out.' : 'Time for an evening together.' }]}>{#snippet actions()}<Button material="clear" icon="replay" label="Another round" onclick={again} /><Button bare material="none" icon="share" label={`Let ${pair.who} guess yours`} onclick={() => {}} />{/snippet}</Hero>
  {:else if title}
    <Hero full={!given.length} titles={[heroOf(title, { path: `What did ${pair.who} give it?`, facts: known ? [`${pair.who} gave it ${said5(title.them)}`, tell(off(at)), `You gave it ${title.you}`] : [`${at + 1} of ${asked.length}`, `You gave it ${said5(title.you)}`], story: known && pair.words(title, 'them') ? `${pair.who}: “${pair.words(title, 'them')}”` : undefined })]}>
      {#snippet actions()}<Surface material="clear" shape="round"><Rating label={`What ${pair.who} gave it`} bind:value disabled={known} onchange={(stars) => { if (stars) given[at] = stars; }} /></Surface>{#if known}<Button material="clear" icon="right" label={at + 1 < asked.length ? 'Next' : 'How did I do?'} onclick={next} />{/if}{/snippet}
    </Hero>
  {/if}
{/snippet}
<Page {hero}>
  {#if given.length}<Section title={over ? 'What you said, and what it was' : 'So far'}>{#each asked.slice(0, given.length).map((title, i) => ({ title, i })).reverse() as { title, i } (title.id)}<Of of={title} line={off(i) ? `You said ${given[i]}, it was ${title.them}` : `${title.them}, spot on`} />{/each}</Section>{/if}
</Page>
