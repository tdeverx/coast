<!-- Sets two groups of lines apart: a line that runs out to both sides on the curve of the blur. With nothing before or after it, it is not there. -->
<script lang="ts">
  import { middle } from '../materials/materials';
</script>

<div class="divider" role="separator" style:background={middle('var(--fill-quiet)')}></div>

<style>
  /* by hand: half a line, it only sets apart and is never pressed or held on to */
  .divider { height: calc(var(--size-line) / 2); }
  /* A group may turn out empty. Then only one of the lines round it is left, and none at the start or the end. */
  .divider:not(:global(:not(.divider)) ~ .divider), .divider:not(:has(+ :global(:not(.divider)))) { display: none; }
</style>
