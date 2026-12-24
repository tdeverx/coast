<!-- What stands beside your picture in the pill at rest: how much is new, or an invite nobody answered, with its clock. -->
<script lang="ts">
  import { Avatar, Badge, clock, Stack, Swap, Text, type NoteContent } from '../../coastal';
  let { count = 0, invite }: { count?: number; invite?: NoteContent } = $props();
</script>

{#if invite || count}<Swap fit id={invite?.id ?? 'count'} what={{ invite, count }}>{#snippet children({ invite, count })}{#if invite}<Stack across gap="nest"><Avatar art={invite.faces?.[0].art} name={invite.faces?.[0].name ?? invite.title} /><Text counts>{clock(invite.left ?? 0)}</Text></Stack>{:else}<Badge {count} />{/if}{/snippet}</Swap>{/if}
