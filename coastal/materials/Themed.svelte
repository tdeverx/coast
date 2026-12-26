<!--
  Whatever is in it is made of other materials than the rest of the page, like a small picture of a theme nobody has picked yet.
  Everything else about it stays the same. It draws nothing itself.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { provideTheme, type Theme } from './theme';
  let { theme, children }: {
    /** What the three materials are made of in here. */
    theme: Theme;
    children: Snippet;
  } = $props();
  provideTheme(() => theme);
</script>

{@render children()}
