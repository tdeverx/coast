<!--
  A place for one piece of the kit on a page that is not built with it, like a button on the site an app is replacing.
  The tokens count only in here, so nothing on that page looks different. What stands in it is drawn by the page itself, never by the renderer.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Themed from '../materials/Themed.svelte';
  import { untouched } from '../materials/theme';
  import corners from '../tokens/corners.css?raw';
  import ends from '../tokens/ends.css?raw';
  import ink from '../tokens/ink.css?raw';
  import parts from '../tokens/parts.css?raw';
  import tokens from '../tokens/tokens.css?raw';
  let { children }: {
    children: Snippet;
  } = $props();
  const plain = { ...untouched, kind: 'plain' as const };
  // `Frame` gives these to the whole page. Here the same files count only inside. The font is the one thing a page can only have for all of itself, and it does no harm there.
  const [fonts, values] = [/@font-face\s*{[^}]*}/g, /:root/g];
  const inside = `.coastal-apart {\n${[tokens, corners, parts, ends, ink].join('\n').replace(fonts, '').replace(values, '&')}\n}`;
  $effect.pre(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(inside);
    document.adoptedStyleSheets.push(sheet);
    return () => { document.adoptedStyleSheets = document.adoptedStyleSheets.filter((one) => one !== sheet); };
  });
</script>

<div class="coastal-apart"><Themed theme={{ primary: plain, secondary: plain, controls: plain }}>{@render children()}</Themed></div>

<style>
  .coastal-apart { width: max-content; color: var(--ink); font: var(--text-body); }
</style>
