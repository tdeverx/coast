<!-- Everything of a network or a studio on the library's grid, what is in the library first, for as long as there is more. -->
<script lang="ts">
  import { page } from '$app/state';
  import { Page } from 'coastal';
  import type { MakerKind, MakerPart } from '#lib/media/makers.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { Known } from '../card/known.svelte';
  import ListOf from '../library/ListOf.svelte';
  import { narrows } from '../narrows.svelte';
  import { everythingOf, parts } from './makers';
  let { kind, name }: { kind: MakerKind; name: string } = $props();
  const known = new Known(() => ({ friends: !!page.data.capabilities.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);
  let which = $state<MakerPart>('here');
  narrows(() => ({ settings: [{ key: 'which', label: 'Which', icon: 'layers', value: which, choices: parts, plain: 'here', set: (to) => { which = to as MakerPart; } }], clear: () => { which = 'here'; } }));
</script>

<Page><ListOf list={everythingOf(kind, name, which)} whole alone {known} none={which === 'here' ? 'None of it is in your library' : which === 'away' ? 'You have all of it' : 'Nothing is known of it'} /></Page>
