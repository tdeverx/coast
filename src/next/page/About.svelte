<!-- What there is to know about it: the whole story, as the top only has room for its first lines, why it fits whoever looks, and what is always true, each in a square. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { About, Cell, Cells, Rating, Section, Stack, type FactContent } from 'coastal';
  import { api } from '#lib/ui/client.js';
  import { createResource } from '#lib/ui/resource.svelte.js';
  import { tastePath, type Match } from '../card/asks/words';
  import type { Made } from '../card/badges';
  import { canOf } from '../card/menu/can';
  import TitleMenu from '../card/menu/TitleMenu.svelte';
  import { taste } from '../taste/taste.svelte';
  import { whySays } from '../taste/words';
  import { apartOf, factOf, traitHref } from './facts';
  import type { Is } from './sheet';
  let { one, onnear }: { one: Is<'about'>; onnear?: () => void } = $props();
  const can = $derived(canOf(page.data)), { story, art, rates, fits, scores = [], reviews = [], details = [] } = $derived(one), { short, long } = $derived(apartOf(details));
  // Why it fits is only asked for once someone gets here.
  let near = $state(false);
  const answer = createResource<{ match: Match | null }>({ match: null }), asks = $derived(near && fits ? tastePath(fits.id, fits.kind as Made, false) : undefined);
  $effect(() => { const path = asks; void taste.revision; void taste.publication; void taste.settled; if (path) untrack(() => void answer.load((signal) => api(path, undefined, 'GET', { signal }))); });
  $effect(() => answer.dispose);
  const match = $derived(answer.data.match);
  const said = $derived(!fits || !answer.ready || !match || !('pending' in match) ? [] : match.pending ? ['Updating your match…']
    : whySays(match.score ?? fits.score, match.reasons ?? [], ({ trait, name }, text) => ({ text, href: can.all && trait ? traitHref(trait, name) : undefined, onclick: fits.onwhy })));
  const facts = $derived<FactContent[]>([
    ...(rates && can.rate ? [{ icon: 'star' as const, label: 'You', control: stars }] : []),
    ...(fits ? [{ icon: 'sparkle' as const, label: 'Match', value: `${match?.score ?? fits.score}%`, onclick: fits.onwhy }] : []),
    ...scores.map(({ from, value, href }) => ({ icon: 'globe' as const, label: from, value, href, away: !!href })),
    ...short.map(factOf),
  ]);
</script>

{#snippet stars()}{#if rates}<TitleMenu title={rates.title} now={rates.facts} {can}>{#snippet children(_menu, _behind, _request, it)}{#if it}<Rating label="Your rating" value={rates.facts.rating ?? 0} disabled={it.working} onchange={(rating) => it.rate(rating || null)} />{/if}{/snippet}</TitleMenu>{/if}{/snippet}
{#snippet wrote()}{#each reviews as { id, by, says, value, href } (id)}<Cell label={by} line={says} long {value} {href} away={!!href} />{/each}{/snippet}

<Section title="About" list="whole" onnear={() => { near = true; onnear?.(); }}>
  <Stack>
    {#if story || facts.length}<About id={one.id} {story} {said} {facts} {art} />{/if}
    {#if reviews.length}<Cells label="Reviews"><Cell icon="chat" label="Reviews" value={String(reviews.length)} details={wrote} /></Cells>{/if}
    {#if long.length}<Cells label="Details">{#each long as line, i (i)}<Cell {...line} long />{/each}</Cells>{/if}
  </Stack>
</Section>
