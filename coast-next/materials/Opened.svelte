<!-- Shows nothing. Takes the look the address asks for, once. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Themes } from './themes.svelte';
  let { themes }: { themes: Themes } = $props();
  untrack(() => {
    const asked = location.hash.slice(1).split('-');
    if (asked.includes('light')) themes.mode = 'light';
    const plain = themes.all.find(({ id }) => id === 'plain');
    if (asked.includes('plain') && plain) themes.pick(plain);
  });
</script>
