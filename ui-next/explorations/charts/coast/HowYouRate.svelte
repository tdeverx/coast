<script lang="ts">
  import Card from './Card.svelte'; import Piles, { type Tile } from '../kit/Piles.svelte'; import Keys from '../kit/Keys.svelte'; import Icon from '../../../components/internal/Icon.svelte'; import { Scrub } from '../kit/scrub.svelte'; import { count } from '../kit/scale'; import { media, type Amount } from './media'; import { ratings, stars } from './data';
  let { amount = 'normal' }: { amount?: Amount } = $props(); const scrub = new Scrub(); let only = $state<string | null>(null), chosen = $state<Tile | null>(null);
  const all = $derived(ratings(amount)), tiles = $derived(all.tiles.filter(t => !only || t.kind === only)), mean = $derived(tiles.length ? tiles.reduce((a, t) => a + +stars[t.pile], 0) / tiles.length : 0), at = $derived(scrub.at), here = $derived(at === null ? 0 : tiles.filter(t => t.pile === at).length * all.each);
  const one = (n: number) => `${count(n)} ${n === 1 ? 'title' : 'titles'}`;
</script>
<Card title="How you rate" value={at === null ? mean.toFixed(1) : one(here)} note={at === null ? `on average, across ${one(tiles.length * all.each)}` : chosen && all.each === 1 ? `${chosen.name}, ${stars[at]} ${stars[at] === '1' ? 'star' : 'stars'}` : `with ${stars[at]} ${stars[at] === '1' ? 'star' : 'stars'}`} empty={amount === 'none' ? 'Rate something and it lands here' : undefined} table={{ head: ['Stars', ...media.map(m => m.name), 'All'], rows: stars.map((s, p) => [s, ...media.map(m => count(all.tiles.filter(t => t.pile === p && t.kind === m.id).length * all.each)), count(all.tiles.filter(t => t.pile === p).length * all.each)]) }}>
  <Piles {tiles} piles={stars} each={all.each} {scrub} bind:chosen label="Titles by star rating" />
  {#snippet foot()}{#if all.each > 1}<p class="quiet each">One cover is {all.each} titles</p>{/if}<Keys items={[...media]} values={media.map(m => all.tiles.filter(t => t.kind === m.id && (at === null || t.pile === at)).length * all.each)} format={count} bind:only>{#snippet icon(m)}<Icon name={m.icon} />{/snippet}</Keys>{/snippet}
</Card>
<style>.each { margin: 0 0 10px; }</style>
