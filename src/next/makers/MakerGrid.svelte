<!-- Everything of a network or a studio on the library's grid. What is in the library is chosen from like any other shelf. What is not comes in pages, for as long as there is more. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Page } from 'coastal';
  import type { MakerKind, MakerPart } from '#lib/media/makers.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { Known } from '../card/known.svelte';
  import Grid from '../library/Grid.svelte';
  import { settingsOf } from '../library/sentence';
  import { makerOf } from '../library/shelf.svelte';
  import { keptOn } from '../narrows.svelte';
  import type { Setting } from '../narrow';
  import Rest from './Rest.svelte';
  import { everythingOf, parts } from './makers';
  let { kind, name }: { kind: MakerKind; name: string } = $props();
  const known = new Known(() => ({ friends: !!page.data.capabilities.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);
  const who = untrack(() => page.data.user?.id ?? ''), shelf = untrack(() => makerOf(kind, name, who)), set = untrack(() => keptOn<{ which: MakerPart }>(`${kind} ${name}`, who, { which: 'here' }));
  const revision = $derived(contentRevisionKey(page.data, ['tracking']));
  $effect(() => { void revision; untrack(() => void shelf.load()); });
  const which = $derived<Setting>({ key: 'which', label: 'Which', icon: 'library', value: set.said.which, choices: parts, plain: 'here', set: set.set('which') });
</script>

<Page>
  {#if set.said.which === 'here'}<Grid {shelf} name={`Everything from ${name}`} settings={[which, ...settingsOf(shelf, { genres: shelf.now?.genres, servers: shelf.now?.servers })]} all="Show all of it" none="None of it is in your library" onclear={set.clear} {known} />
  {:else}<Rest list={everythingOf(kind, name, set.said.which)} settings={[which]} onclear={set.clear} none={set.said.which === 'away' ? 'You have all of it' : 'Nothing is known of it'} {known} />{/if}
</Page>
