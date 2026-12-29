<!-- Other subtitles for what a report is about. The one that is pressed goes in, and everyone who has the problem hears of it. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { Button, Cell, Cells, Empty, Picker, Stack, Swap, Waiting } from 'coastal';
  import { Subtitles } from '../card/asks/subtitles.svelte';
  import { subtitleLine } from '../card/asks/words';
  import type { Reports } from './reports.svelte';
  let { id, reports, onfound }: { id: string; reports: Reports; onfound: () => void } = $props();
  const one = $derived(reports.one(id)), of = $derived(one && (one.part ?? one.item.id));
  let had = false;
  const subtitles = new Subtitles({ id: () => of, edition: () => ({}), said: (_, wrong) => { had = !wrong; } });
  let language = $state('');
  const look = async () => {
    if (!language) { await subtitles.open(); language ||= subtitles.preferred ?? 'en'; }
    await subtitles.look(language);
  };
  onMount(() => {
    const letGo = subtitles.hold();
    void (async () => { if (!reports.one(id)) await reports.open(id); await look(); })();
    return letGo;
  });
  const get = async (found: Parameters<Subtitles['download']>[0]) => {
    had = false;
    await subtitles.download(found);
    if (untrack(() => had) && await reports.step(id, 'fixed', 'There are new subtitles now, have a look')) onfound();
  };
  const failed = $derived(subtitles.failed || subtitles.searchFailed), all = $derived(subtitles.results);
  const shows = $derived(failed ? 'failed' : subtitles.options && !subtitles.searchable ? 'cannot' : !all ? 'busy' : all.length ? 'found' : 'none');
</script>

<Stack>
  {#if shows !== 'cannot'}<Cells label="In which language"><Picker icon="globe" label="Language" bind:value={language} options={subtitles.languages.map(({ code, label }) => ({ value: code, label }))} onchange={() => void look()} /></Cells>{/if}
  <Swap id={shows} what={{ shows, all: all ?? [] }}>{#snippet children({ shows, all })}
    {#if shows === 'busy'}<Waiting as="tiles" many={3} />
    {:else if shows === 'found'}<Cells title="Found" message={subtitles.refused ?? 'From OpenSubtitles, for this very file first.'} state={subtitles.refused ? 'wrong' : undefined}>{#each all as one (one.id)}<Cell label={one.name} line={subtitleLine(one) || undefined} long busy={subtitles.downloading === one.id} disabled={!!subtitles.downloading} onclick={() => void get(one)} />{/each}</Cells>
    {:else if shows === 'failed'}<Empty icon="subtitles" title="The search didn’t work" line={failed}><Button icon="retry" label="Try again" onclick={() => void look()} /></Empty>
    {:else if shows === 'cannot'}<Empty icon="subtitles" title="Can’t look for subtitles" line={subtitles.unavailable} />
    {:else}<Empty icon="subtitles" title="No subtitles found" line="Try another language." />{/if}
  {/snippet}</Swap>
</Stack>
