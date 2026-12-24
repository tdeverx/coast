<!-- A row of choices in glass, with the clear drop that travels over them. The jelly physics, straight from the refactor. -->
<script lang="ts">
  import Icon, { type IconName } from '../../../coastal/elements/Icon.svelte';
  import { drawn } from '../../../coastal/materials/materials';
  import GlassSegmented from '../jelly/GlassSegmented.svelte';
  import GlassSegmentedItem from '../jelly/GlassSegmentedItem.svelte';
  let { label, value, options, short = false, wide = false, onpick }: {
    label: string; value: string; options: { value: string; label: string; icon?: IconName }[];
    /** Only the chosen one keeps its word, for a narrow screen. */
    short?: boolean;
    /** As wide as the place it stands in. */
    wide?: boolean;
    onpick: (value: string) => void;
  } = $props();
</script>

<GlassSegmented class="bar-switch" data-wide={wide ? '' : undefined} data-short={short ? '' : undefined} kind="radio" aria-label={label} {value} onValueChange={onpick} labelsInGlass={false} options={drawn('glass')}>
  {#each options as option (option.value)}
    <GlassSegmentedItem value={option.value} aria-label={option.label}>
      {#if option.icon && (short || option.value === value)}<Icon name={option.icon} />{/if}
      {#if !short || option.value === value || !option.icon}<span>{option.label}</span>{/if}
    </GlassSegmentedItem>
  {/each}
</GlassSegmented>

<style>
  :global(.bar-switch) {
    --lg-segment-selected-color: var(--ink);
    --lg-segmented-padding: var(--space-tight);
    --lg-segment-height: calc(var(--size-control) - 2 * var(--space-tight));
    --lg-segment-padding: var(--space-gap);
    --lg-segment-gap: var(--space-nest);
    flex: none;
    pointer-events: auto;
    color: var(--muted);
    font: var(--text-body);
    white-space: nowrap;
  }
  :global(.bar-switch[data-short]) { --lg-segment-padding: var(--space-nest); }
  :global(.bar-switch[data-wide]) { width: 100%; }
  :global(.bar-switch [data-lg-segment]) { flex: none; min-width: calc(var(--size-control) - 2 * var(--space-tight)); }
  :global(.bar-switch[data-wide] [data-lg-segment]) { flex: 1 1 auto; }
</style>
