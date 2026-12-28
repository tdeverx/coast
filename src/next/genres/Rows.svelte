<!-- Discover, for one genre: rows of it, what is in the library and what is not, for each of the types that have genres. The same page as For You, with other rows. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { Known } from '../card/known.svelte';
  import Feed from '../Feed.svelte';
  import type { Kind, Own } from '../for-you/spread';
  import { visitOf } from '../for-you/visit.svelte';
  import { useBar } from '../search/bar.svelte';
  let { name }: { name: string } = $props();
  const may = $derived(page.data.capabilities), bar = useBar();
  const known = new Known(() => ({ friends: !!may.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);
  /** What is in the library first, then what there is to find, for movies and for shows in turn, and then the other types. */
  const rows = (): Own[] => {
    const has = (type: string) => bar.places.some((place) => place.type === type), screen = (['movie', 'show'] as const).filter(has), others = (['book', 'comic', 'game'] as const).filter(has);
    const of = (kind: Kind): Own[] => [{ row: 'genre', genre: name, kind, here: true }, { row: 'genre', genre: name, kind }, { row: 'found', kind, variant: 'provider-popular', genre: name }, { row: 'found', kind, variant: 'provider-rated', genre: name }, { row: 'found', kind, variant: 'provider-upcoming', genre: name }];
    const lists = screen.map(of);
    return [...Array.from({ length: 5 }, (_, i) => lists.flatMap((list) => list[i] ?? [])).flat(), ...others.map((kind): Own => ({ row: 'genre', genre: name, kind }))];
  };
  const visit = untrack(() => visitOf(page.data.user?.id ?? '', !!may.personalisation, `genre ${name.toLowerCase()}`, { rows }));
</script>

<Feed visits={[visit]} {known} />
