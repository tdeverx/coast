<!-- The way to every page, and back to the one before. -->
<script lang="ts">
  import { Cell, Fold, Stack } from 'coastal';
  import { useBar } from './bar.svelte';
  let { back = true, taken, into }: {
    /** The way back stands beside it, once there is one. */
    back?: boolean;
    /** The search takes it in, and with which glass. */
    taken?: boolean;
    into?: HTMLElement;
  } = $props();
  const bar = useBar();
</script>

<Fold icon="menu" label="Pages" bind:open={bar.paged} before={back ? bar.before : undefined} onreturn={bar.return} {taken} {into}>{#snippet children(leave)}<Stack gap="tight">
  {#each bar.pages() as item (item.id)}<Cell icon={item.icon} label={item.name} pressed={bar.isHere(item)} onclick={() => { leave(); void bar.go(item.to!); }} />{/each}
</Stack>{/snippet}</Fold>
