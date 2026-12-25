<!-- How far along something is, as an icon that fills like a pie. It stands where an icon would and is as heavy as one. -->
<script lang="ts">
  let { done, size = 'normal', by = 'slice' }: {
    /** From 0 to 1. At 1 it is whole. */
    done: number;
    size?: 'small' | 'normal' | 'large';
    /** A slice in an outline, a slice on a lighter disc, or only the outline that fills. */
    by?: 'slice' | 'disc' | 'ring';
  } = $props();
  // A little is never nothing, and nearly all is never all. by hand: a slice this thin can still be seen
  const part = $derived(done <= 0 ? 0 : done >= 1 ? 1 : Math.min(0.94, Math.max(0.06, done)));
  // by hand: parts of the square of 24 every icon is drawn on, with the weight of `Icon`
  const slice = { disc: 5.5, slice: 3.1, ring: 10.2 }, wide = { disc: 11, slice: 6.2, ring: 2.7 };
</script>

<!-- by hand: as above -->
<svg viewBox="0 0 24 24" data-share data-size={size} aria-hidden="true">
  {#if by === 'disc'}<circle class="under" cx="12" cy="12" r="11" />{:else if by === 'slice'}<circle cx="12" cy="12" r="10.2" stroke-width="2.7" />{:else}<circle class="faint" cx="12" cy="12" r="10.2" stroke-width="2.7" />{/if}
  <circle cx="12" cy="12" r={slice[by]} stroke-width={wide[by]} pathLength="1" stroke-dasharray={`${part} 1`} transform="rotate(-90 12 12)" />
</svg>

<style>
  svg { --icon: var(--size-icon); display: block; flex: none; width: var(--icon); height: var(--icon); fill: none; stroke: currentColor; }
  [data-size='small'] { --icon: var(--size-icon-small); }
  [data-size='large'] { --icon: var(--size-icon-large); }
  .under { fill: currentColor; stroke: none; fill-opacity: var(--opacity-off); }
  .faint { stroke-opacity: var(--opacity-off); }
</style>
