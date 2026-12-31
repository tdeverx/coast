<!-- Looking for subtitles that are not there yet, with everything a search can be narrowed by. Goes in the dialog of a title, and one page into the subtitles of what plays. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { Button, Cell, Cells, Empty, Field, Picker, Stack, Swap, Switch } from 'coastal';
  import Trouble from '../../Trouble.svelte';
  import type { Subtitles } from './subtitles.svelte';
  import { narrowed, subtitleLine } from './words';
  let { subtitles, tongue, material }: { subtitles: Subtitles; /** The language to start in. Without one, the one from your settings. */ tongue?: string; /** What its lines stand on, where that is no glass. */ material?: 'fill' } = $props();
  let filter = $state(''), exact = $state(false), spoken = $state(false);
  let language = $state(untrack(() => tongue ?? subtitles.preferred ?? ''));
  const look = async () => {
    if (!language) { await subtitles.open(); language ||= subtitles.preferred ?? ''; }
    if (language) await subtitles.look(language);
  };
  onMount(() => subtitles.hold());
  // Looks again when what plays loads anew under this page, as with another sound track: what was found belongs to the stream before.
  $effect(() => { void subtitles.place; untrack(() => void look()); });
  const failed = $derived(subtitles.failed || subtitles.searchFailed), all = $derived(subtitles.results && narrowed(subtitles.results, { name: filter, exact, spoken }));
  const shows = $derived(failed ? 'failed' : subtitles.options && !subtitles.searchable ? 'cannot' : !all ? 'busy' : all.length ? 'found' : 'none');
</script>

<Stack>
  <Cells {material} label="What to look for">
    <Picker icon="globe" label="Language" bind:value={language} options={subtitles.languages.map(({ code, label }) => ({ value: code, label }))} onchange={() => void look()} />
    <Cell icon="search" label="Release"><Field kind="search" bind:value={filter} placeholder="Any" /></Cell>
    <Cell icon="check" label="Exact matches only"><Switch bind:on={exact} /></Cell>
    <Cell icon="chat" label="Hide forced tracks" line="Those only translate what is in another language" long><Switch bind:on={spoken} /></Cell>
  </Cells>
  <Swap fit="high" id={shows} what={{ shows, all: all ?? [] }}>
    {#snippet children({ shows, all })}
      {#if shows === 'busy'}<Cells {material} title="Found"><Cell icon="search" label="Searching" busy /></Cells>
      {:else if shows === 'found'}
        <Cells {material} title="Found" state={subtitles.refused ? 'wrong' : undefined} message={subtitles.refused ?? 'From OpenSubtitles'}>
          {#each all as one (one.id)}
            {@const has = subtitles.has(one)}
            {@const getting = subtitles.downloading === one.id}
            <Cell icon="file" label={one.name} line={subtitleLine(one)}><Button bare size="small" icon={has ? 'check' : 'download'} label={has ? 'Selected' : 'Download'} disabled={has || (!!subtitles.downloading && !getting)} busy={getting} whenBusy={{ label: 'Downloading' }} onclick={() => void subtitles.download(one)} /></Cell>
          {/each}
        </Cells>
      {:else if shows === 'failed'}<Trouble dialog={material === 'fill'} what="Subtitles" line={failed} onretry={() => void look()} />
      {:else if shows === 'cannot'}<Empty icon="subtitles" title="Can’t look for subtitles" line={subtitles.unavailable} />
      {:else}<Empty icon="subtitles" title="No subtitles found" line="Try another language, or leave the release open." />{/if}
    {/snippet}
  </Swap>
</Stack>
