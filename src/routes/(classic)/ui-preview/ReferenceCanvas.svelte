<script lang="ts">
  import { untrack } from 'svelte';
  import { paintPattern, type CanvasAppearance } from './pattern';

  let { appearance, onpaint }: { appearance: CanvasAppearance; onpaint: (canvas: HTMLCanvasElement) => void } = $props();
  let canvas = $state<HTMLCanvasElement>();
  let width = $state(0), height = $state(0);

  $effect(() => {
    if (!canvas || !width || !height) return;
    paintPattern(canvas, width, height, appearance);
    untrack(() => onpaint(canvas!));
  });
</script>

<canvas class="page-canvas" bind:this={canvas} bind:clientWidth={width} bind:clientHeight={height} aria-hidden="true"></canvas>

<style>
  .page-canvas { position:absolute; inset:0; z-index:-1; width:100%; height:100%; pointer-events:none; }
</style>
