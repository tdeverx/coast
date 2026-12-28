<!-- What was changed about people, and by whom, the newest first. -->
<script lang="ts">
  import { Cell, Cells } from 'coastal';
  import { didWords, seen, told } from './access';
  import type { People } from './roster.svelte';
  let { people }: { people: People } = $props();
  const changed = $derived(told(people.did));
</script>

<Cells label="What changed">
  {#each changed as one (one.id)}{@const words = didWords(one, people.names)!}<Cell icon="history" label={[words.label, one.subjectName].filter(Boolean).join(', ')} line={[words.line, one.actor && `by ${one.actor}`].filter(Boolean).join(', ') || undefined} long value={seen(one.createdAt)} />
  {:else}<Cell icon="check" label="Nothing yet" />{/each}
</Cells>
