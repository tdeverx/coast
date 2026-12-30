<!--
  Whatever is in it is made of other materials than the rest of the page, like a small picture of a theme nobody has picked yet.
  Everything else about it stays the same. It draws nothing itself.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { scheme } from '../tokens/root';
  import { asAtNight, provideTheme, useTheme, type Theme } from './theme';
  let { theme, pictured = false, children }: {
    /** What the three materials are made of in here. Left out, the same as round it. */
    theme?: Theme;
    /** It stands on a picture with no `Shade` under it. By day what is plain is then as it is at night, or its dark words would be lost on a dark picture. */
    pictured?: boolean;
    children: Snippet;
  } = $props();
  const round = useTheme(), night = $derived(pictured && scheme.now === 'light');
  provideTheme(() => { const own = theme ?? round(); return night ? asAtNight(own) : own; });
</script>

{@render children()}
