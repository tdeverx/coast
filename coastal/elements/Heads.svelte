<!-- Several people as one: each a little behind the one before, with a clear edge between the two. The first is in front. -->
<script lang="ts">
  import type { Face } from './note';
  import Avatar from './Avatar.svelte';
  let { faces, upright = false, behind = false, small = false }: {
    faces: Face[];
    /** Under each other instead of side by side. */
    upright?: boolean;
    /** Someone stands right before them, as an `Avatar` as high as they are: the first goes behind that one too. */
    behind?: boolean;
    /** As high as an icon, to stand in a line of small text. */
    small?: boolean;
  } = $props();
</script>

<span class="heads" class:upright class:behind class:small>{#each faces as face (face.name)}<span class="one"><Avatar {...face} /></span>{/each}</span>

<style>
  .heads { --high: var(--outer-height, var(--size-control)); --over: var(--space-nest); --from: calc(var(--over) - var(--high) / 2); --clear: calc(var(--high) / 2 + var(--size-line)); display: flex; flex: none; }
  .small { --high: var(--size-icon); --outer-height: var(--size-icon); --over: var(--space-tight); }
  .one { display: block; flex: none; }
  /* Cut out round the one before, and round the dot that may stand on its edge. */
  .one + .one, .behind > .one {
    --middle: calc(var(--high) / 2);
    --dot: calc(var(--space-nest) / 2 + var(--size-line));
    --near: calc(var(--over) - var(--space-nest) / 2);
    --far: calc(var(--high) - var(--space-nest) / 2);
    margin-inline-start: calc(-1 * var(--over));
    /* by hand: a soft edge as thin as a hair, so the cut does not look torn */
    mask:
      radial-gradient(circle at var(--from) var(--middle), transparent var(--clear), var(--canvas) calc(var(--clear) + var(--size-line) / 4)),
      radial-gradient(circle at var(--near) var(--far), transparent var(--dot), var(--canvas) calc(var(--dot) + var(--size-line) / 4));
    mask-composite: intersect;
  }
  .upright { flex-direction: column; }
  .upright > .one + .one, .upright.behind > .one {
    margin-inline-start: 0;
    margin-block-start: calc(-1 * var(--over));
    /* by hand: a soft edge as thin as a hair, so the cut does not look torn */
    mask-image:
      radial-gradient(circle at var(--middle) var(--from), transparent var(--clear), var(--canvas) calc(var(--clear) + var(--size-line) / 4)),
      radial-gradient(circle at var(--far) var(--near), transparent var(--dot), var(--canvas) calc(var(--dot) + var(--size-line) / 4));
  }
  /* A line of small text has no dots. by hand: a soft edge as thin as a hair, so the cut does not look torn */
  .small > .one + .one { mask-image: radial-gradient(circle at var(--from) var(--middle), transparent var(--clear), var(--canvas) calc(var(--clear) + var(--size-line) / 4)); }
  /* And over the room there is between that one and them. */
  .behind > .one:first-child { margin-inline-start: calc(-1 * (var(--over) + var(--space-nest))); }
  .upright.behind > .one:first-child { margin-inline-start: 0; margin-block-start: calc(-1 * (var(--over) + var(--space-nest))); }
</style>
