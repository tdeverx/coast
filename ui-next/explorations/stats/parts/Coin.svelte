<!-- The settled coin, struck by the live app's own award renderer and kept as two pictures, one a side. -->
<script lang="ts">
  import front from '../art/coin-front.webp'; import back from '../art/coin-back.webp'; let { live = false }: { live?: boolean } = $props(); let over = $state(false);
</script>
{#if live}<button type="button" class="coin live" class:over aria-label="Opening Night coin, turn it over" onclick={() => over = !over}><img src={back} alt="" /><img src={front} alt="" /></button>{:else}<span class="coin"><img src={back} alt="" /><img src={front} alt="" /></span>{/if}
<style>
  .coin { position: absolute; inset: 0; margin: auto; width: min(100cqw, 100cqh); height: min(100cqw, 100cqh); border: 0; padding: 0; background: none; transform-style: preserve-3d; transition: transform var(--move); filter: drop-shadow(0 8px 14px rgb(0 0 0 / .5)); border-radius: 50%; } .live { cursor: pointer; width: min(86cqw, 92cqh); height: min(86cqw, 92cqh); } img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; backface-visibility: hidden; } img + img { transform: rotateY(180deg); }
  .over { transform: rotateY(180deg); } .coin:not(.live):hover { transform: rotateY(-22deg); }
</style>
