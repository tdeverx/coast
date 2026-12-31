<!-- Asks for all of what someone kept that is not here, once that is what the library shows. It stands at the foot of the page, and only counts what can still be asked for: not what is not out yet, and not what someone asked for already. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Dock, Stack } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { useFoot } from '../foot.svelte';
  import { told } from '../notes/told';
  import { many } from '../when';
  import { keptBy } from './kept.svelte';
  import { requestAll } from './request-all';
  let { ids }: { /** What the page shows. */ ids: readonly string[] } = $props();
  const later = untrack(() => keptBy(page.data.user?.id ?? '')), revision = $derived(contentRevisionKey(page.data, ['tracking']));
  $effect(() => { void revision; untrack(() => void later.load()); });
  let busy = $state(false), done = $state.raw<string[]>([]);
  const shown = $derived(new Set(ids)), missing = $derived(later.parts.away.filter(({ id }) => shown.has(id) && !done.includes(id)));
  const ask = async () => {
    busy = true;
    const { asked, full } = await requestAll(missing, (id) => { done = [...done, id]; });
    busy = false;
    told.say(asked ? { icon: 'check', title: `Requested ${many(asked, 'title')}`, line: full ? 'No requests left for now' : 'They come here once they are in' } : { icon: 'close', title: 'Nothing could be requested', line: full ? 'No requests left for now' : 'Try one from its own menu' });
  };
  useFoot(() => (missing.length || done.length ? foot : undefined));
</script>

{#snippet foot(up: boolean)}<Dock at="bottom" shown={up}><Stack center><Button icon="download" label={`Request all ${missing.length}`} {busy} pressed={!missing.length} whenOn={{ icon: 'check', label: 'Requested' }} onclick={() => void ask()} /></Stack></Dock>{/snippet}
