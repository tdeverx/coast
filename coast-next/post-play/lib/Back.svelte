<!-- A picture behind a whole idea or a part of it: sharp or only its colours, with a dark under words at its foot, or over all of it. -->
<script lang="ts">
  import { Blurred, Shade } from '../../../coastal';
  let { art, soft = false, foot = true, dark = false, focus = '50% 25%' }: { art: string; /** Only its colours. */ soft?: boolean; /** Words stand at its foot. */ foot?: boolean; /** Darker all over, for words anywhere on it. */ dark?: boolean; focus?: string } = $props();
</script>

<div class="back">
  {#if soft}<Blurred {art} />{:else}<img src={art} alt="" draggable="false" style:object-position={focus} />{/if}
  {#if dark}<Shade />{/if}
  {#if foot}<Shade edge="bottom" solid />{/if}
</div>

<style>
  .back { position: absolute; inset: 0; overflow: hidden; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
</style>
