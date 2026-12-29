<!-- One page of the panel, by its name. -->
<script lang="ts">
  import { Cell, Picker } from '../../coastal';
  import { findable, sizes, tracks, type Demo, type Page } from './demo.svelte';
  import Looks from './Looks.svelte';
  import Rows from './Rows.svelte';
  let { demo, page }: { demo: Demo; page: Page } = $props();
</script>

{#snippet more()}{#each findable as language (language)}
  {#snippet results()}{#each demo.finds(language) as one (one.id)}<Cell label={one.name} line={one.line} pressed={demo.got.includes(one.id)} keeps busy={demo.getting === one.id} onclick={() => demo.fetch(one.id, language)} />{:else}<Cell label="No subtitles found" disabled onclick={() => {}} />{/each}{/snippet}
  <Cell label={language} menu={results} />
{/each}{/snippet}

{#if page === 'queue'}<Rows {demo} />
{:else}<div class="lines">
  {#if page === 'subtitles'}<Picker icon="subtitles" label="Subtitles" options={demo.tongues.map((one) => ({ value: one, label: one }))} bind:value={() => demo.language, (to) => (demo.language = to as string)} />{#if demo.language !== 'Off'}<Looks {demo} />{/if}<Cell icon="search" label="Find more" menu={more} />
  {:else if page === 'sound'}{#each tracks as one (one)}<Cell label={one} pressed={one === demo.track} onclick={() => (demo.track = one)} />{/each}
  {:else}{#each sizes as one (one)}<Cell label={one} pressed={one === demo.sharp} onclick={() => (demo.sharp = one)} />{/each}{/if}
</div>{/if}

<style>.lines { display: flex; flex-direction: column; gap: var(--space-tight); }</style>
