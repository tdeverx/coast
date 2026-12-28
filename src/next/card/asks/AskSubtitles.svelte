<!-- Looking for subtitles that are not there yet, with everything a search can be narrowed by. The short way is in the menu itself, and both read the same ones. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Empty, Field, Picker, Swap, Switch } from 'coastal';
  import type { Subtitles } from './subtitles.svelte';
  import { narrowed, subtitleLine } from './words';
  let { subtitles, name, tongue, onclose }: { subtitles: Subtitles; name: string; /** The language to start in. Without one, the one from your settings. */ tongue?: string; onclose: () => void } = $props();
  let open = $state(true), filter = $state(''), exact = $state(false), spoken = $state(false);
  let language = $state(untrack(() => tongue ?? subtitles.preferred ?? ''));
  const look = async () => {
    if (!language) { await subtitles.open(); language ||= subtitles.preferred ?? ''; }
    if (language) await subtitles.look(language);
  };
  onMount(() => { const letGo = subtitles.hold(); void look(); return letGo; });
  const failed = $derived(subtitles.failed || subtitles.searchFailed), all = $derived(subtitles.results && narrowed(subtitles.results, { name: filter, exact, spoken }));
  const shows = $derived(failed ? 'failed' : subtitles.options && !subtitles.searchable ? 'cannot' : !all ? 'busy' : all.length ? 'found' : 'none');
</script>

<Dialog bind:open wide title="Find subtitles" message={`${[name, subtitles.version].filter(Boolean).join(', ')}. From OpenSubtitles.`} {onclose}>
  <Cells material="fill">
    <Picker icon="globe" label="Language" bind:value={language} options={subtitles.languages.map(({ code, label }) => ({ value: code, label }))} onchange={() => void look()} />
    <Cell icon="search" label="Release"><Field kind="search" bind:value={filter} placeholder="Any" /></Cell>
    <Cell icon="check" label="Exact matches only"><Switch bind:on={exact} /></Cell>
    <Cell icon="chat" label="Hide forced tracks" line="Those only translate what is in another language"><Switch bind:on={spoken} /></Cell>
  </Cells>
  <Swap id={shows} what={{ shows, all: all ?? [] }}>
    {#snippet children({ shows, all })}
      {#if shows === 'busy'}<Cells material="fill" title="Found"><Cell icon="search" label="Searching" busy /></Cells>
      {:else if shows === 'found'}
        <Cells material="fill" title="Found" state={subtitles.refused ? 'wrong' : undefined} message={subtitles.refused}>
          {#each all as one (one.id)}
            {@const has = subtitles.has(one)}
            {@const getting = subtitles.downloading === one.id}
            <Cell icon="file" label={one.name} line={subtitleLine(one)}><Button size="small" icon={has ? 'check' : 'download'} label={has ? 'Selected' : 'Download'} disabled={has || (!!subtitles.downloading && !getting)} busy={getting} whenBusy={{ label: 'Downloading' }} onclick={() => void subtitles.download(one)} /></Cell>
          {/each}
        </Cells>
      {:else if shows === 'failed'}<Empty icon="subtitles" title="The search didn’t work" line={failed}><Button icon="retry" label="Try again" onclick={() => void look()} /></Empty>
      {:else if shows === 'cannot'}<Empty icon="subtitles" title="Can’t look for subtitles" line={subtitles.unavailable} />
      {:else}<Empty icon="subtitles" title="No subtitles found" line="Try another language, or leave the release open." />{/if}
    {/snippet}
  </Swap>
  {#snippet actions()}<Button tinted label="Done" onclick={() => (open = false)} />{/snippet}
</Dialog>
