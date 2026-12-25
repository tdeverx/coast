<!-- Sets two groups of lines apart: a line that runs out to both sides on the curve of the blur. With nothing before or after it, it is not there. -->
<script lang="ts">
  import { middle } from '../materials/materials';
</script>

<div class="divider" role="separator" style:background={middle('var(--fill-quiet)')}></div>

<style>
  .divider { height: var(--size-line); }
  /* A group may turn out empty. Then only one of the lines round it is left, and none at the start or the end. */
  .divider:not(:global(:not(.divider)) ~ .divider), .divider:not(:has(+ :global(:not(.divider)))) { display: none; }
</style>
