<!--
  Coast's own reader, laid over the new interface as it is today. The reader and its buttons are drawn with the classic
  stylesheet, which the new interface does not load, so that stylesheet is handed to the reader alone: every rule of it is
  kept inside this element. It goes when reading gets pages of its own in the new interface.
-->
<script lang="ts">
  import classic from '../../../app.css?inline';
  import Reader from '#lib/reading/Reader.svelte';
  // What the stylesheet says about the whole page is said about this element instead.
  const kept = `<style>@scope (.classic-reader) {${classic.replaceAll(':root', ':scope').replace(/(^|[},\s])(html|body)(?=[\s,{:.[])/g, '$1:scope')}}</style>`;
</script>

<!-- It only carries the stylesheet: no box of its own, so the page colour that stylesheet gives it is never drawn. -->
<div class="classic-reader" style:display="contents">{@html kept}<Reader /></div>
