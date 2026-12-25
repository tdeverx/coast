<!-- The sea, in one mood. Give it another mood and the light changes; it never starts over. -->
<script lang="ts">
  import { sky, type Mood } from './sky';
  let { mood, from, horizon }: { mood: Mood; from?: Mood; horizon?: number } = $props();
</script>
<canvas use:sky={{ mood, from, horizon }} style:--a={mood.top} style:--b={mood.mid} style:--c={mood.low}></canvas>
<style>canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; background: linear-gradient(var(--a), var(--b) 45%, var(--c) 63%, var(--a)); }</style>
