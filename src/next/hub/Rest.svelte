<!-- What stands beside your picture in the pill at rest: whoever you are in a party with, and how much is new. -->
<script lang="ts">
  import { Badge, Heads, Stack, Swap, type NoteContent } from 'coastal';
  let { count = 0, ongoing, upright = false }: { count?: number; ongoing?: NoteContent; /** Below your picture instead. */ upright?: boolean } = $props();
  const who = $derived(ongoing?.faces?.map(({ name }) => name).join());
</script>

{#if ongoing || count}<Swap fit id={ongoing ? `${ongoing.id} ${who} ${!!count}` : 'count'} what={{ ongoing, count }}>{#snippet children({ ongoing, count })}{#if ongoing}<Stack across={!upright} gap="nest">{#if ongoing.faces?.length}<Heads faces={ongoing.faces.map(({ name, art }) => ({ name, art }))} {upright} behind />{/if}{#if count}<Badge {count} />{/if}</Stack>{:else}<Badge {count} />{/if}{/snippet}</Swap>{/if}
