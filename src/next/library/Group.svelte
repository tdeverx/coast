<!-- One letter of the library, or one year, with its cards. They are asked for once it comes near. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Marked } from 'coastal';
  import type { Known } from '../card/known.svelte';
  import Title from '../card/Title.svelte';
  import { shownOf } from '../titles';
  import type { Lot } from './sentence';
  import type { Shelf } from './shelf.svelte';
  let { shelf, lot, known }: { shelf: Shelf; lot: Lot; known?: Known } = $props();
  const there = $derived(shelf.cards.of(shelf.near(lot)));
  $effect(() => { shelf.near(lot); untrack(() => shelf.comes(lot)); });
  $effect(() => known?.show(there.map(({ id }) => id)));
</script>

<Marked mark={lot.mark} says={lot.says} many={lot.ids.length} art={there[0] && (shownOf(there[0]).wide || undefined)} onend={shelf.further(lot)}>{#each there as item (item.id)}<Title title={shownOf(item)} {known} />{/each}</Marked>
