<!-- Looking for subtitles that are not there yet, as the lines of a menu: every language, and the best few that were found in it. What plays looks for them in the side instead, see `FindSubtitles`. -->
<script lang="ts">
  import { Cell, Divider } from 'coastal';
  import Again from '../../Again.svelte';
  import Opens from '../menu/Opens.svelte';
  import type { Subtitles } from './subtitles.svelte';
  import { subtitleLine } from './words';
  let { subs, onsearch }: { subs: Subtitles; /** Someone wants the long way, in this language. */ onsearch: (language: string) => void } = $props();
</script>

<Opens onopen={() => void subs.open()} onclose={subs.close} />
{#if subs.busy}<Cell label="Looking which languages there are" busy disabled onclick={() => {}} />
{:else if subs.failed}<Again what="Subtitles" keeps onretry={() => void subs.open()} />
{:else if subs.searchable}
  {#each subs.languages as language (language.code)}
    {#snippet results()}
      <Opens onopen={() => void subs.look(language.code)} onclose={() => subs.leave(language.code)} />
      {#if subs.language !== language.code || subs.searching}<Cell label="Looking for subtitles" busy disabled onclick={() => {}} />
      {:else if subs.searchFailed}<Again what="Subtitles" keeps onretry={() => void subs.look(language.code)} />
      {:else}{#each (subs.results ?? []).slice(0, 5) as one (one.id)}<Cell label={one.name} line={subtitleLine(one) || undefined} pressed={subs.has(one)} keeps busy={subs.downloading === one.id} disabled={!!subs.downloading} onclick={() => subs.download(one)} />{:else}<Cell label="No subtitles found" disabled onclick={() => {}} />{/each}{/if}
      <Divider />
      <Cell icon="search" label="Advanced search" opens onclick={() => onsearch(language.code)} />
    {/snippet}
    <Cell label={language.label} value={language.code === subs.preferred ? 'Yours' : undefined} menu={results} />
    {#if language.code === subs.preferred}<Divider />{/if}
  {/each}
{:else if subs.unavailable}<Cell icon="info" label={subs.unavailable} disabled onclick={() => {}} />{/if}
