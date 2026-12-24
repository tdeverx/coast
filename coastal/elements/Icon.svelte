<!-- One size, one stroke: a little heavier than the text beside it. -->
<script module lang="ts">
  const paths = {
    search: 'M17 17l4 4M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0z',
    left: 'M15 5l-7 7 7 7',
    close: 'M6 6l12 12M18 6L6 18',
    layers: 'M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5',
  };
  export type IconName = keyof typeof paths;
</script>
<script lang="ts">
  let { name }: { name: IconName } = $props();
</script>

<svg viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>

<style>
  svg { display: block; flex: none; width: var(--size-icon); height: var(--size-icon); fill: none; stroke: currentColor; stroke-width: 2.7; stroke-linecap: round; stroke-linejoin: round; }
</style>
