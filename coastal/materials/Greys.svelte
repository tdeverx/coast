<!--
  Whether what is marked in here is in black and white, apart from what counts for the rest of the screen. The nearest one round a picture decides.
  It has no box of its own, so it changes nothing about where things stand.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { regreyed } from './grey';
  let { on, children }: {
    /** Off, everything in here has its colours. */
    on: boolean;
    children: Snippet;
  } = $props();
  $effect(() => { void on; regreyed(); });
</script>

<div class="greys" data-greys={on ? 'on' : 'off'}>{@render children()}</div>

<style>
  .greys { display: contents; }
</style>
