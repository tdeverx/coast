<!-- The same answer beside a title or person and inside their menu. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Cell } from 'coastal';
  import Answers from './Answers.svelte';
  import { answerOf, taste, type About, type What } from './taste.svelte';
  let { what, line = false }: { what: What | About; line?: boolean } = $props();
  onMount(() => { void taste.read(); });
  const now = $derived(taste.choice(what));
  const icon = $derived(now === 'not' ? 'eyeOff' : now ? answerOf(now).icon : 'thumbsUp');
</script>

{#snippet menu()}<Answers {what} />{/snippet}
{#if line}<Cell {icon} label="Taste" {menu} />
{:else}<Button bare material="none" {icon} label="Taste" pressed={!!now} {menu} />{/if}
