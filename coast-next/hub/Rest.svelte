<!-- What is in the pill at rest: you, how you are and how much is new. An invite nobody answered stands there instead of you. While the side is open there is only the way to close it. -->
<script lang="ts">
  import { Avatar, Badge, clock, Icon, Stack, Swap, Text, type NoteContent } from '../../coastal';
  import { people, statuses } from './people';
  let { me = 'morgan', status = 'online', count = 0, invite, open = false }: { me?: string; status?: string; count?: number; invite?: NoteContent; open?: boolean } = $props();
</script>

<Swap fit id={open && !invite ? 'close' : 'rest'} what={{ open, invite, me, status, count }}>{#snippet children(now)}{#if now.open && !now.invite}<Icon name="close" />{:else}<Stack across gap="nest">
  <Swap id={now.invite?.id ?? now.me} what={now} fit>{#snippet children({ invite, me, status })}{#if invite}<Stack across gap="nest"><Avatar art={invite.faces?.[0].art} name={invite.faces?.[0].name ?? invite.title} /><Text counts>{clock(invite.left ?? 0)}</Text></Stack>{:else}{@const you = people.find((person) => person.id === me)}<Avatar art={you?.face} name={you?.name ?? me} status={me === 'backstage' ? undefined : statuses.find(({ value }) => value === status)} />{/if}{/snippet}</Swap>
  {#if now.open || now.count}<Swap fit what={now.open ? 'close' : now.count}>{#snippet children(last)}{#if typeof last === 'number'}<Badge count={last} />{:else}<Icon name="close" />{/if}{/snippet}</Swap>{/if}
</Stack>{/if}{/snippet}</Swap>
