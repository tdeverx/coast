<!-- What came in from Jellyfin or Trakt that Coast could not tell which title it is, and why. It is put right there, not here. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Cell, Cells, Stack } from 'coastal';
  import type { Unmatched, unmatched } from '#lib/server/unmatched.server.js';
  import { api } from '#lib/ui/client.js';
  import { told } from '../../notes/told';
  import { Reading } from './reading.svelte';
  import { nameOf, whyOf } from './unmatched';
  import Until from './Until.svelte';
  type Page = Awaited<ReturnType<typeof unmatched>>;
  const first = new Reading<Page>('admin/unmatched');
  $effect(() => untrack(() => void first.load()));
  let rest = $state.raw<Unmatched[]>([]), at = 1, more = $state<boolean>(), busy = $state(false);
  const next = async () => {
    busy = true;
    try { const page = await api<Page>(`admin/unmatched?page=${at + 1}`, undefined, 'GET'); at++; rest = [...rest, ...page.items]; more = page.more; } catch (cause) { told.failed('The rest', cause); } finally { busy = false; }
  };
  const keyOf = (one: Unmatched) => `${one.from} ${one.instanceId} ${one.kind} ${one.externalId}`;
  // One that came in while someone reads on moves the rest along, and is then in two pages.
  const all = $derived([...new Map([...(first.now?.items ?? []), ...rest].map((one) => [keyOf(one), one])).values()]);
  /** Where it is is only worth saying while that could be more than one place. */
  const places = $derived(new Set(all.map(({ instanceId }) => instanceId)).size);
</script>

<Until stage={first.stage} what="The titles" again={() => void first.load()}>
  <Stack>
    {#if all.length}
      <Cells label="Titles without a match" message="Put it right in Jellyfin or Trakt. The next time Coast reads the library, it looks again.">
        {#each all as one (keyOf(one))}<Cell icon={one.kind === 'episode' || one.kind === 'season' || one.kind === 'show' ? 'tv' : 'film'} label={nameOf(one)} line={whyOf(one)} long value={places > 1 ? one.server : undefined} />{/each}
        {#if more ?? first.now?.more}<Cell icon="down" label="Show more" {busy} onclick={() => void next()} />{/if}
      </Cells>
    {:else}<Cells label="Titles without a match"><Cell icon="check" label="Every title has its match" /></Cells>{/if}
  </Stack>
</Until>
