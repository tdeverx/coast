<!-- Shows nothing. Takes what was tried here before, and the look the address asks for, once. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Themes } from '../../src/next/settings/themes.svelte';
  import { tuned } from './tuned';
  let { themes }: { themes: Themes } = $props();
  untrack(() => {
    themes.all = tuned();
    const asked = location.hash.slice(1).split('-');
    if (asked.includes('light')) themes.mode = 'light';
    if (asked.includes('glass')) themes.pick({ id: 'glass' });
  });
</script>
