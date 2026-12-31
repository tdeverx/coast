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
  import type { Catalogue } from '../card/menu/catalogue.svelte';
  import CatalogueMenu from '../card/menu/CatalogueMenu.svelte';
  import { changed } from '../card/menu/changed.svelte';
  import Opens from '../card/menu/Opens.svelte';
  import TitleMenu from '../card/menu/TitleMenu.svelte';
  import { told } from '../notes/told';
  import { taste } from '../taste/taste.svelte';
  import { collectionSays, tasteSays, whySays } from '../taste/words';
  import type { CollectionTaste } from '#lib/social/collection-taste.server.js';
  import type { TasteFor } from '#lib/social/taste-page.js';
  import { apartOf, factOf, inOrder, traitHref } from './facts';
  import type { Is } from './sheet';
  let { one, onnear }: { one: Is<'about'>; onnear?: () => void } = $props();
  const can = $derived(canOf(page.data)), { story, art, rates, fits, about, scores = [], reviews = [], details = [] } = $derived(one), { short, long } = $derived(apartOf(inOrder(details)));
  // Why it fits is only asked for once someone gets here.
  let near = $state(false);
  const answer = createResource<{ match: Match | null }>({ match: null }), asks = $derived(near && fits ? tastePath(fits.id, fits.kind as Made, false) : undefined);
  $effect(() => { const path = asks; void taste.revision; void taste.publication; void taste.settled; if (path) untrack(() => void answer.load((signal) => api(path, undefined, 'GET', { signal }))); });
  $effect(() => answer.dispose);
  // The same for a studio, a genre or someone: what they said about it, and what they gave what has it.
  const view = createResource<TasteFor>({}), views = $derived(near && about && can.suggest && can.all ? `profile/taste/for?${new URLSearchParams({ trait: about.trait })}` : undefined);
  $effect(() => { const path = views; void taste.revision; if (path) untrack(() => void view.load((signal) => api(path, undefined, 'GET', { signal }))); });
  $effect(() => view.dispose);
  const match = $derived(answer.data.match);
  const said = $derived(about ? (view.ready && views ? tasteSays(about.name, view.data) : []) : !fits || !answer.ready || !match ? [] : 'members' in match ? collectionSays(match as CollectionTaste) : !('pending' in match) ? [] : match.pending ? ['Updating your match…']
    : whySays(match.score ?? fits.score, match.reasons ?? [], ({ trait, name }, text) => ({ text, href: can.all && trait ? traitHref(trait, name) : undefined, onclick: fits.onwhy }), fits.kind));
  const rate = async (it: Catalogue, stars: number) => { const done = await it.rate(stars); if (!done.ok && done.why) told.failed(it.thing.name, new Error(done.why)); };
  const facts = $derived<FactContent[]>([
    ...(rates && can.rate ? [{ icon: 'star' as const, label: 'You', control: stars }] : []),
    ...(fits ? [{ icon: 'sparkle' as const, label: 'Match', value: `${match?.score ?? fits.score}%`, onclick: fits.onwhy }] : []),
    ...scores.map(({ from, value, href }) => ({ icon: 'globe' as const, label: from, value, href, away: !!href })),
    ...short.map(factOf),
  ]);
</script>

{#snippet stars()}{#if rates?.title.thing}{@const id = rates.title.id}<CatalogueMenu thing={rates.title.thing}>{#snippet children(_menu, _behind, _request, _screen, it)}{#if near}<Opens onopen={it.open} onclose={it.stop} />{/if}<Rating label="Your rating" value={changed.of(id).rating ?? it.now.rating ?? 0} disabled={it.busy} onchange={(rating) => void rate(it, rating)} />{/snippet}</CatalogueMenu>
{:else if rates}<TitleMenu title={rates.title} now={rates.facts} {can}>{#snippet children(_menu, _behind, _request, it)}{#if it}<Rating label="Your rating" value={rates.facts.rating ?? 0} disabled={it.working} onchange={(rating) => it.rate(rating || null)} />{/if}{/snippet}</TitleMenu>{/if}{/snippet}
{#snippet wrote()}{#each reviews as { id, by, says, value, href } (id)}<Cell label={by} line={says} long {value} {href} away={!!href} />{/each}{/snippet}

<Section title="About" list="whole" onnear={() => { near = true; onnear?.(); }}>
  <Stack>
    {#if story || facts.length}<About id={one.id} {story} {said} {facts} {art} />{/if}
    {#if reviews.length}<Cells label="Reviews"><Cell icon="chat" label="Reviews" value={String(reviews.length)} details={wrote} /></Cells>{/if}
    {#if long.length}<Cells label="Details">{#each long as line, i (i)}<Cell {...line} long />{/each}</Cells>{/if}
  </Stack>
</Section>
