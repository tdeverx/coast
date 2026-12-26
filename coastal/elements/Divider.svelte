<!-- Sets two groups of lines apart: a line that runs out to both sides on the curve of the blur. With nothing before or after it, it is not there. -->
<script lang="ts">
  import { middle } from '../materials/materials';
</script>

<div class="divider" role="separator" style:background={middle('color-mix(in srgb, var(--ink) var(--opacity-line), transparent)')}></div>

<style>
  /* It lies in the space there is between two lines and takes none of its own, so every line is as far from the next, in a group or not.
     by hand: half a line thick, and drawn in by half of what it and one more space would add */
  .divider { --thick: calc(var(--size-line) / 2); height: var(--thick); margin-block: calc((var(--space-tight) + var(--thick)) / -2); pointer-events: none; }
  /* A group may turn out empty. Then only one of the lines round it is left, and none at the start or the end. */
  .divider:not(:global(:not(.divider)) ~ .divider), .divider:not(:has(+ :global(:not(.divider)))) { display: none; }
</style>
