<!-- One season that is a show of its own: where it stands, how it is shown, and that it isn't one after all. -->
<script lang="ts">
  import { Cell, Cells, Field, Picker, Stack } from 'coastal';
  import type { SplitShow } from '#lib/server/split-shows.server.js';
  import { asker } from '../../ask.svelte';
  import { told } from '../../notes/told';
  import { many } from '../../when';
  import { shownAs, whyOf } from './splits';
  import type { Change, Splits } from './splits.svelte';
  let { one, splits, still = false, onback }: { one: SplitShow; splits: Splits; still?: boolean; onback: () => void } = $props();
  let busy = $state('');
  const linked = $derived(one.state === 'linked'), off = $derived(still || !!busy);
  async function does(what: string, run: () => Promise<unknown>) {
    if (busy) return;
    busy = what;
    try { await run(); } catch (cause) { told.failed(one.part.title, cause); } finally { busy = ''; }
  }
  const set = (what: string, change: Change) => does(what, () => splits.change(one.id, change));
  const number = (what: 'season' | 'partSeason', now: number) => (text: string) => { const to = Number(text); if (Number.isInteger(to) && to > 0 && to !== now) void set(what, { [what]: to }); };
  const drop = () => does('remove', async () => { await splits.remove(one.id); onback(); });
  const remove = () => { asker.now = { title: `Take ${one.part.title} out of ${one.root.title}?`, message: 'Both stay as TMDB has them. Coast doesn’t link them again by itself.', yes: 'Take out', danger: true, run: () => void drop() }; };
</script>

<Stack>
  <Cells label="What it is">
    <Cell icon={one.taken ? 'warning' : linked ? 'link' : 'info'} tone={one.taken ? 'warning' : linked ? 'success' : undefined} label={linked ? 'Linked' : 'May belong together'} line={whyOf(one)} long value={many(one.episodes, 'episode')} />
    {#if !linked && !still}
      <Cell icon="check" label="Link them" busy={busy === 'link'} disabled={off} onclick={() => void set('link', {})} />
      <Cell icon="close" label="They don’t belong together" busy={busy === 'remove'} disabled={off} onclick={() => void drop()} />
    {/if}
  </Cells>
  {#if linked}
    <Cells title={one.root.title} disabled={off}>
      <Picker icon="eye" label="Shown" options={shownAs(one.root.title)} busy={busy === 'shown'} value={one.shown} onchange={(shown) => void set('shown', { shown: shown as SplitShow['shown'] })} />
      <Cell icon="layers" label="Season" busy={busy === 'season'}><Field kind="number" min={1} max={999} value={String(one.root.season)} ondone={number('season', one.root.season)} /></Cell>
    </Cells>
    <Cells title={one.part.title} disabled={off}>
      {#if one.seasons > 1 || one.part.season > 1}<Cell icon="tv" label="Its own season" busy={busy === 'partSeason'}><Field kind="number" min={1} max={999} value={String(one.part.season)} ondone={number('partSeason', one.part.season)} /></Cell>{/if}
      {#if !still}<Cell icon="minusCircle" label="Take it out" danger busy={busy === 'remove'} onclick={remove} />{/if}
    </Cells>
  {/if}
</Stack>
