<!--
  How the new interface sits on a phone, in place of the line in app.html, which Classic keeps.
  Held upright it goes on under the camera and the bar along the bottom, and the kit keeps everything that is pressed clear of those. On its side the phone leaves room for its camera by itself.
-->
<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity';
  const aside = new MediaQuery('orientation: landscape', false);
  /** An iPhone zooms in on a line someone types in, and stays there. This stops that and nothing else: two fingers still zoom, which they would not on Android. An iPad says it is a Mac, one with fingers. */
  const apple = typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
  const content = $derived(['width=device-width', 'initial-scale=1', ...(apple ? ['maximum-scale=1'] : []), ...(aside.current ? [] : ['viewport-fit=cover'])].join(', '));
</script>

<svelte:head><meta name="viewport" {content} /></svelte:head>
