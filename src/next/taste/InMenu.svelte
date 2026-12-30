<!-- The match badge opens just the explanation. The full menu also has the title's own answer. -->
<script lang="ts">
  import { Cell } from 'coastal';
  import TasteButton from './TasteButton.svelte';
  import { taste, type About } from './taste.svelte';
  let { about, match, only = false }: { about: About; match?: number; only?: boolean } = $props();
</script>

{#if match !== undefined}<Cell icon="sparkle" label="Why this one" value={`${match}%`} opens onclick={() => taste.open?.('why', about)} />{/if}
{#if !only}<TasteButton what={about} line />{/if}
