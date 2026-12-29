<!-- What of someone's is in the library, on its grid. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Page } from 'coastal';
  import type { PersonDetails } from '#lib/media/details.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { Known } from '../card/known.svelte';
  import Grid from '../library/Grid.svelte';
  import { partsIn, settingsOf } from '../library/sentence';
  import { personOf } from '../library/shelf.svelte';
  import { useBar } from '../search/bar.svelte';
  import { Asked } from './asked.svelte';
  import { inOf } from './makers';
  let { id, onname }: { id: number; /** Hears whose it is, for the name of the tab. */ onname?: (name: string) => void } = $props();
  const known = new Known(() => ({ friends: !!page.data.capabilities.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);
  const bar = useBar(), shelf = untrack(() => personOf(id, page.data.user?.id ?? '')), revision = $derived(contentRevisionKey(page.data, ['tracking'])), asked = untrack(() => new Asked<Omit<PersonDetails, 'credits'>>(`people/${id}`));
  $effect(() => { void revision; untrack(() => void shelf.load()); });
  $effect(() => { untrack(() => void asked.load()); return asked.stop; });
  $effect(() => { const name = asked.answer?.name; if (name) untrack(() => { onname?.(name); bar.person = name; }); });
  const as = (item: ShelfItem, id: string) => inOf({ ...item, captionSubtitle: shelf.all?.as.get(id) });
</script>

<Page><Grid {shelf} name="In your library" settings={settingsOf(shelf, { genres: shelf.now?.genres, servers: shelf.now?.servers, parts: partsIn(shelf.now?.titles ?? []) })} all="Show all of it" none="Nothing of theirs is in your library" {as} {known} /></Page>
