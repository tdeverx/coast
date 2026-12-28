<!-- The lists someone made, each as a row, for a page that has more than them. Nothing while there are none. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { Known } from '../card/known.svelte';
  import { listsOf } from './all.svelte';
  import Row from './Row.svelte';
  import { factsOf } from './words';
  let { known, onnear, onfilled }: { known?: Known; onnear?: () => void; /** Hears whether there are any, once that is known. */ onfilled?: (filled: boolean) => void } = $props();
  const lists = untrack(() => listsOf(page.data.user?.id ?? '')), revision = $derived(contentRevisionKey(page.data, ['tracking']));
  $effect(() => { void revision; untrack(() => void lists.load()); });
  const all = $derived(lists.all ?? []);
  $effect(() => { const { all } = lists; if (all) untrack(() => { onfilled?.(all.length > 0); onnear?.(); }); });
</script>

{#each all as { id, name, many, seen, ids }, i (id)}<Row {name} href={`/lists?view=${id}`} line={factsOf(many, seen).join(', ')} {ids} after={all.slice(i + 1, i + 3).flatMap(({ ids }) => ids)} cards={lists.cards} {known} />{/each}
