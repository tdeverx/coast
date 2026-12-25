<!-- Something you can't take back stays red: at rest, a little stronger under the pointer, stronger still when pressed.
     The red lies on a darkened glass, and its words are at full strength, so they read on any picture. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte'; import Button from '../../components/Button.svelte';
  let props: ComponentProps<typeof Button> = $props();
</script>
<span class="red"><Button {...props} intent="destructive" /></span>
<style>
  .red { --red: 28%; --under: 84%; } .red :global([data-owned-button]) { --button-ink-opacity: 1 !important;
    --button-persistent-fill: rgb(from color-mix(in srgb, var(--danger) var(--red), black) r g b / var(--under)) !important;
    --button-hover-fill: rgb(from color-mix(in srgb, var(--danger) calc(var(--red) + var(--control-emphasized-hover-opacity)), black) r g b / var(--under)) !important;
    --button-pressed-fill: rgb(from color-mix(in srgb, var(--danger) calc(var(--red) + var(--control-pressed-opacity)), black) r g b / var(--under)) !important; }
  /* At full strength it no longer makes a layer of its own, and would lie under the red. */
  .red :global(.button-ink) { isolation: isolate; }
</style>
