<!-- How far along something is, as a line round the control or the picture it stands on. -->
<script lang="ts">
  let { done }: {
    /** From 0 to 1. */
    done: number;
  } = $props();
</script>

<svg viewBox="0 0 44 44" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(done * 100)}>
  <circle cx="22" cy="22" r="21" />
  <circle class="done" cx="22" cy="22" r="21" pathLength="1" stroke-dasharray={`${done} 1`} transform="rotate(-90 22 22)" />
</svg>

<style>
  svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; fill: none; stroke: var(--fill-shade); stroke-width: var(--size-line); }
  .done { stroke: var(--ink); }
</style>
