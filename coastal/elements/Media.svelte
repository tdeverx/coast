<!-- The one media card. Same height everywhere, the shape sets the width. -->
<script lang="ts">
  let { art, name, shape = 'poster' }: { art?: string; name: string; shape?: 'poster' | 'wide' | 'square' } = $props();
</script>

<div class="media" data-shape={shape}>{#if art}<img src={art} alt={name} />{/if}</div>

<style>
  .media { height: var(--size-card); aspect-ratio: var(--shape-poster); border-radius: var(--outer-corner, var(--radius)); background: var(--fill-quiet); overflow: hidden; }
  [data-shape='wide'] { aspect-ratio: var(--shape-wide); }
  [data-shape='square'] { aspect-ratio: var(--shape-square); }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
</style>
