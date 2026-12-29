<!-- What of a network or a studio is not in the library, or everything of it: it comes in pages from outside, so there is less to choose it by. -->
<script lang="ts">
  import type { Known } from '../card/known.svelte';
  import ListOf from '../library/ListOf.svelte';
  import type { List } from '../library/lists';
  import type { Setting } from '../narrow';
  import { narrows } from '../narrows.svelte';
  let { list, settings, none, known, onclear }: { list: List; settings: Setting[]; /** What it says when there is nothing in it. */ none: string; known?: Known; onclear: () => void } = $props();
  narrows(() => ({ settings, clear: onclear }));
</script>

<ListOf {list} whole alone {known} {none} />
