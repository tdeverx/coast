<!-- How many are new. In the ink, turned round, so it is never taken for a status, which is a colour. In a filled icon it says what they are as well. -->
<script lang="ts">
  import Icon, { type IconName } from './Icon.svelte';
  import Text from './Text.svelte';
  let { count, icon }: {
    /** Above 99 it says so. Leave the badge out when there is nothing. */
    count: number;
    /** Stands in this one, filled, in place of a circle. Only one with room in it, like `chat`. It has room for two digits, and above 99 it says 99. */
    icon?: IconName;
  } = $props();
</script>

<span class="badge" data-body>{#if icon}<span class="in"><Icon name={icon} on /><span class="number"><Text role="small" counts>{Math.min(count, 99)}</Text></span></span>{:else}<span class="round" class:long={count > 99}><Text role="small" counts>{count > 99 ? '99+' : count}</Text></span>{/if}</span>

<style>
  /* Lower than what it stands beside, so it is as far in from every side as it is from above. */
  .badge { display: grid; flex: none; place-items: center; min-width: calc(var(--size-icon) + 2 * var(--space-tight)); height: calc(var(--size-icon) + 2 * var(--space-tight)); }
  .round { --share: 100%; display: grid; place-items: center; width: var(--size-icon); height: var(--size-icon); border-radius: var(--radius-round); background: var(--ink); color: var(--canvas); }
  .in { --share: 100%; display: grid; place-items: center; }
  .in > :global(*) { grid-area: 1 / 1; }
  .number { color: var(--canvas); }
  .long { width: calc(var(--size-icon) + var(--space-nest)); }
</style>
