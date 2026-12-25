<!-- How someone new gets in: the invites that are still open, and an account made by hand. Stands beside the rules for joining, on the People tab. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Cell, Cells } from 'coastal';
  import { about, nameOf, usedOf } from './joining';
  import type { Joining } from './joined.svelte';
  let { joining, onopen }: {
    joining: Joining;
    /** To a page in this tab: all invites, one of them, or a form. */
    onopen: (...path: string[]) => void;
  } = $props();
  const open = $derived(joining.open);
  /** At hand are the few still open. All of them have a page. */
  const most = 3;
  $effect(() => untrack(() => void joining.open.load()));
</script>

<Cells title="Invites">
  {#if open.stage === 'failed'}<Cell icon="warning" tone="warning" label="Open invites didn’t load" line="Try again" onclick={() => open.load()} />{/if}
  {#each open.items.slice(0, most) as one (one.id)}<Cell icon="mail" label={nameOf(one)} line={about(one)} value={usedOf(one)} opens onclick={() => onopen('invites', one.id)} />{/each}
  <Cell icon="plus" label="Invite someone" opens onclick={() => onopen('invite')} />
  <Cell icon="list" label="All invites" value={open.items.length ? `${open.items.length}${open.next ? '+' : ''} open` : undefined} opens onclick={() => onopen('invites')} />
</Cells>
<Cells title="By hand"><Cell icon="user" label="Make an account" opens onclick={() => onopen('account')} /></Cells>
