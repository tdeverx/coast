<!-- Right: the hub. One sidebar, its own pages, and the same soft edges wherever it scrolls. -->
<script lang="ts">
  import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte'; import Shell from '../../sidebar/parts/Shell.svelte'; import Pages from '../../../system/Pages.svelte'; import { setNav, type Nav } from '../../sidebar/system/hub.svelte'; import { useCoast } from '../coast.svelte'; import HubPage from '../hub/HubPage.svelte';
  let { phone }: { phone: boolean } = $props(); const coast = useCoast(); let top = $state(0);
  const nav = coast.side as unknown as Nav; setNav(nav);
  $effect(() => { if (!coast.right) { coast.unfolded = false; } });
  // Closed for good: next time it opens at the start.
  $effect(() => { if (!coast.right && coast.amount.right < .01 && coast.side.deep) { coast.side.home(); coast.side.still = true; } });
</script>
<Shell label="Your hub" pages={false} {nav}>
  <Pages trail={coast.side} onscroll={y => top = y}>{#snippet children(page)}<HubPage {page} {phone} />{/snippet}</Pages>
  {#if top > 6 && !(coast.take.home === 'now' && !coast.side.deep)}<div class="edge"><ProgressiveBlur edge="top" size="100%" radius={10} steps={3} /></div><div class="edge shade"></div>{/if}
  <div class="edge low"><ProgressiveBlur edge="bottom" size="100%" radius={6} steps={2} /></div><div class="edge low shade"></div>
</Shell>
<style>
  .edge { position: absolute; inset: 0 0 auto; height: 76px; pointer-events: none; z-index: 1; } .low { inset: auto 0 0; height: 72px; }
  .shade { background: linear-gradient(rgb(0 0 0 / .55), transparent); mask-image: linear-gradient(to left, #000 72%, transparent); } .shade.low { background: linear-gradient(transparent, rgb(0 0 0 / .5)); }
</style>
