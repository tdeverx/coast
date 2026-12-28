<!-- What of someone's is in the library, on its grid. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Page } from 'coastal';
  import type { PersonDetails } from '#lib/media/details.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { Known } from '../card/known.svelte';
  import ListOf from '../library/ListOf.svelte';
  import { useBar } from '../search/bar.svelte';
  import { Asked } from './asked.svelte';
  import { creditsOf, inOf } from './makers';
  let { id, onname }: { id: number; /** Hears whose it is, for the name of the tab. */ onname?: (name: string) => void } = $props();
  const known = new Known(() => ({ friends: !!page.data.capabilities.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);
  const bar = useBar(), asked = untrack(() => new Asked<Omit<PersonDetails, 'credits'>>(`people/${id}`));
  $effect(() => { untrack(() => void asked.load()); return asked.stop; });
  $effect(() => { const name = asked.answer?.name; if (name) untrack(() => { onname?.(name); bar.person = name; }); });
</script>

<Page><ListOf list={creditsOf(id, 'here')} whole alone {known} as={inOf} none="Nothing of theirs is in your library" /></Page>
