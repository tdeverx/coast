<!-- What stands beside your picture in the pill at rest: whoever you are in a party with and how much is new, or an invite nobody answered, with its clock. -->
<script lang="ts">
  import { Avatar, Badge, clock, Stack, Swap, Text, type NoteContent } from '../../coastal';
  let { count = 0, ongoing, upright = false }: { count?: number; ongoing?: NoteContent; /** Below your picture instead. */ upright?: boolean } = $props();
  const who = $derived(ongoing?.faces?.map(({ name }) => name).join());
</script>

{#if ongoing || count}<Swap fit id={ongoing ? `${ongoing.id} ${who} ${ongoing.left === undefined && !!count}` : 'count'} what={{ ongoing, count }}>{#snippet children({ ongoing, count })}{#if ongoing}<Stack across={!upright} gap="nest">{#each ongoing.faces ?? [] as { name, art } (name)}<Avatar {art} {name} />{/each}{#if ongoing.left !== undefined}<Text counts>{clock(ongoing.left)}</Text>{:else if count}<Badge {count} />{/if}</Stack>{:else}<Badge {count} />{/if}{/snippet}</Swap>{/if}
