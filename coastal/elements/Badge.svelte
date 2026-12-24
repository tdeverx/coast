<!-- How many are new. In the ink, turned round, so it is never taken for a status, which is a colour. -->
<script lang="ts">
  import Text from './Text.svelte';
  let { count }: {
    /** Above 99 it says so. Leave the badge out when there is nothing. */
    count: number;
  } = $props();
</script>

<span class="badge" data-body><span class="round" class:long={count > 99}><Text role="small" counts>{count > 99 ? '99+' : count}</Text></span></span>

<style>
  /* Lower than what it stands beside, so it is as far in from every side as it is from above. */
  .badge { display: grid; flex: none; place-items: center; min-width: calc(var(--size-icon) + 2 * var(--space-tight)); height: calc(var(--size-icon) + 2 * var(--space-tight)); }
  .round { --share: 100%; display: grid; place-items: center; width: var(--size-icon); height: var(--size-icon); border-radius: var(--radius-round); background: var(--ink); color: var(--canvas); }
  .long { width: calc(var(--size-icon) + var(--space-nest)); }
</style>
