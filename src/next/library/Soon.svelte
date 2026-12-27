<!-- The top of Upcoming: the week that comes, and what there is to watch before something is out or back. The same rows as on For You. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { Known } from '../card/known.svelte';
  import { Asks } from '../for-you/asks';
  import Own from '../for-you/Own.svelte';
  import { keyOf, type Own as Which } from '../for-you/spread';
  import { Line } from '../for-you/visit.svelte';
  let { known, onfilled }: { known?: Known; /** Hears whether there is anything in it, once that is known. */ onfilled?: (filled: boolean) => void } = $props();
  /** by hand: the server names three at most */
  const which: Which[] = [{ row: 'week' }, ...[0, 1, 2].map((at) => ({ row: 'before' as const, at }))];
  const revision = $derived(contentRevisionKey(page.data, ['tracking']));
  let lines = $state.raw<Line[]>([]);
  $effect(() => {
    revision;
    const gone = new AbortController(), asks = new Asks('', gone.signal), all = which.map((own) => new Line(keyOf(own), own, asks, []));
    // What stands there stays until the new answer is in. The first time only the week holds its place, since most have nothing to watch before anything.
    if (!untrack(() => lines.length)) lines = all.slice(0, 1);
    void Promise.all(all.map((line) => line.load())).then(() => {
      if (gone.signal.aborted) return;
      lines = all.filter(({ filled }) => filled !== 'none');
      onfilled?.(lines.length > 0);
    });
    return () => gone.abort();
  });
</script>

{#each lines as line (line.key)}<Own {line} {known} onretry={() => void line.load()} />{/each}
