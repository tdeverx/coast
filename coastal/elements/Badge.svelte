<!-- How many are new. In the ink, turned round, so it is never taken for a status, which is a colour. In a filled icon it says what they are as well. -->
<script lang="ts">
  import Icon, { type IconName } from './Icon.svelte';
  let { count, icon }: {
    /** Above 99 it says so. Leave the badge out when there is nothing. */
    count: number;
    /** Stands in this one, filled, in place of a circle. Only one with room in it, like `chat`. It has room for two digits, and above 99 it says 99. */
    icon?: IconName;
  } = $props();
  const cut = $props.id();
</script>

<!-- The number is cut out, so what it stands on shows through, whatever that is. -->
{#snippet number(most: number)}<text x="50%" y="50%">{count > most ? `${most}${icon ? '' : '+'}` : count}</text>{/snippet}
<!-- by hand: no more than two digits -->
<span class="badge" data-body><svg class="round" class:long={!icon && count > 99} role="img" aria-label={String(count)}>
  <!-- by hand: the same -->
  <mask id={cut} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><rect width="100%" height="100%" />{@render number(99)}</mask>
  <g mask="url(#{cut})">{#if icon}<Icon name={icon} on />{:else}<rect class="shape" width="100%" height="100%" />{/if}</g>
</svg></span>

<style>
  /* Lower than what it stands beside, so it is as far in from every side as it is from above. */
  .badge { --share: 100%; display: grid; flex: none; place-items: center; min-width: calc(var(--size-icon) + 2 * var(--space-tight)); height: calc(var(--size-icon) + 2 * var(--space-tight)); }
  .round { display: block; width: var(--size-icon); height: var(--size-icon); fill: currentColor; }
  .long { width: calc(var(--size-icon) + var(--space-nest)); }
  .shape { rx: calc(var(--size-icon) / 2); }
  /* In a mask what is white stays and what is black goes, whichever of the two the ink is. */
  mask rect { fill: white; }
  text { fill: black; font: var(--text-small); font-variant-numeric: tabular-nums; text-anchor: middle; dominant-baseline: central; }
</style>
