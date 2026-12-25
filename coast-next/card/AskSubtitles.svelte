<!-- Looking for subtitles that are not there yet, with everything a search can be narrowed by. The short way is in the menu itself. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Empty, Field, Picker, Swap, Switch } from '../../coastal';
  import { LANGUAGES, found, said, type Subtitle } from './acts';
  import type { Made } from './badges';
  import { mine, type Yours } from './yours.svelte';
  let { name, id, now, tongue, onclose }: { name: string; id: string; kind: Made; now: Yours; /** The language to start in. */ tongue: string; onclose: () => void } = $props();
  let open = $state(true), language = $state(untrack(() => tongue)), filter = $state(''), exact = $state(false), spoken = $state(false), busy = $state(false), getting: string | undefined = $state();
  // Stands in for a search that takes a moment, each time the language changes.
  $effect(() => { void language; busy = true; const done = setTimeout(() => (busy = false), 900); return () => clearTimeout(done); });
  const all = $derived(found(language).filter((one) => (!exact || one.exact) && (!spoken || !one.forced) && one.name.toLowerCase().includes(filter.trim().toLowerCase())));
  const about = (one: Subtitle) => [one.format.toUpperCase(), said(one), `${one.downloads.toLocaleString('en-GB')} downloads`].filter(Boolean).join(' · ');
  const get = (one: Subtitle) => { getting = one.id; setTimeout(() => { getting = undefined; mine.set(id, { subtitles: one.name }); }, 1200); };
</script>

<Dialog bind:open wide title="Find subtitles" message={`${name}, ${now.version ?? 'Original'}. From OpenSubtitles.`} {onclose}>
  <Cells material="fill">
    <Picker icon="globe" label="Language" bind:value={language} options={LANGUAGES.map(({ code, label }) => ({ value: code, label }))} />
    <Cell icon="search" label="Release"><Field kind="search" bind:value={filter} placeholder="Any" /></Cell>
    <Cell icon="check" label="Exact matches only"><Switch bind:on={exact} /></Cell>
    <Cell icon="chat" label="Hide forced tracks" line="Those only translate what is in another language"><Switch bind:on={spoken} /></Cell>
  </Cells>
  <Swap id={busy ? 'busy' : all.length ? 'found' : 'none'} what={{ busy, all }}>
    {#snippet children({ busy, all })}
      {#if busy}<Cells material="fill" title="Found"><Cell icon="search" label="Searching" busy /></Cells>
      {:else if all.length}
        <Cells material="fill" title="Found">
          {#each all as one (one.id)}
            {@const has = now.subtitles === one.name}
            <Cell icon="file" label={one.name} line={about(one)}><Button size="small" icon={has ? 'check' : 'download'} label={has ? 'Selected' : 'Download'} disabled={has || (!!getting && getting !== one.id)} busy={getting === one.id} whenBusy={{ label: 'Downloading' }} onclick={() => get(one)} /></Cell>
          {/each}
        </Cells>
      {:else}<Empty icon="subtitles" title="No subtitles found" line="Try another language, or leave the release open." />{/if}
    {/snippet}
  </Swap>
  {#snippet actions()}<Button tinted label="Done" onclick={() => (open = false)} />{/snippet}
</Dialog>
