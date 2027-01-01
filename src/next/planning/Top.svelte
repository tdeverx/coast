<!-- What stands in the header of the sidebar while something to watch is picked: the search, at hand however far the lists scroll. -->
<script lang="ts">
  import { Stack } from 'coastal';
  import Finds from '../search/Finds.svelte';
  import type { Finder } from '../search/finder';
  import type { Planning } from './planning.svelte';
  let { planning }: { planning: Planning } = $props();
  /** For what everyone who is picked could watch, hear or read. */
  const finder: Finder = {
    label: 'Search for something to put on', about: 'What could be on',
    get finding() { return !!planning.draft?.finding; }, set finding(on) { if (planning.draft) planning.draft.finding = on; },
    get found() { return planning.found?.titles; }, get failed() { return planning.failed; }, get key() { return planning.draft?.who.join(); },
    look: (query, signal) => planning.look(planning.draft?.who ?? [], query, signal), clear: () => { planning.found = undefined; },
    has: ({ id }) => !!planning.draft?.titles.some((one) => one.id === id),
    pick(title, name) { planning.draft?.shows(title); return finder.has(title) ? `${name} is on` : `${name} is off`; },
  };
  $effect(() => () => { if (planning.draft) planning.draft.finding = false; });
</script>

{#if planning.draft}<Stack center><Finds {finder} /></Stack>{/if}
