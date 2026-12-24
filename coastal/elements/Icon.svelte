<!-- One size, one stroke: a little heavier than the text beside it. -->
<script module lang="ts">
  const paths = {
    search: 'M17 17l4 4M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0z',
    left: 'M15 5l-7 7 7 7',
    close: 'M6 6l12 12M18 6L6 18',
    bell: 'M6 10a6 6 0 0 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7zM10 20.5h4',
    key: 'M11 13l9-9M16 8l3 3M12 16.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0z',
    settings: 'M4 8h9M19 8h1M4 16h1M11 16h9M19 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM11 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    people: 'M12 8a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0zM2 20c0-4 3-6 6.500-6s6.500 2 6.500 6M15 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2.500.8 4 2.700 4 5.500',
    leave: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9',
    layers: 'M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5',
    check: 'M5 13l5 5 9-12',
    play: 'M7 4.5l12 7.5-12 7.5z',
    film: 'M4 5h16v14H4zM8 5v14M16 5v14M4 12h4M16 12h4',
    bookmark: 'M6 4h12v16l-6-4.5-6 4.5z',
    refresh: 'M20 12a8 8 0 1 1-2.5-5.8M20 3v4.5h-4.5',
    link: 'M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    shield: 'M12 3l8 3v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z',
    trouble: 'M12 4l9.5 16h-19zM12 10v4M12 17v.01',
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
