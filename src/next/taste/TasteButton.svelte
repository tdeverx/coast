<!-- One private choice beside a name or in the menu of that same person. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Cell } from 'coastal';
  import Answers from './Answers.svelte';
  import { answerOf, taste, type What } from './taste.svelte';
  let { what, line = false }: { what: What; line?: boolean } = $props();
  onMount(() => { void taste.read(); });
  const now = $derived(taste.how(what.trait)), icon = $derived(now ? answerOf(now).icon : 'thumbsUp');
</script>

{#snippet menu()}<Answers {what} />{/snippet}
{#if line}<Cell {icon} label="Taste" {menu} />
{:else}<Button bare material="none" {icon} label="Taste" {menu} />{/if}
