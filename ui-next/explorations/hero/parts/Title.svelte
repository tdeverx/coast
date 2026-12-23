<!-- The title slot. A logo if there is one, else the name in the largest of Coast's
     own sizes that fits in two lines. Past the smallest it ends in an ellipsis. -->
<script lang="ts">
  import type { Hero } from '../model';
  import { rules } from '../model';
  let { hero, sizes = [58, 34, 28, 20], logoHeight = 112, centre = false }: { hero: Hero; sizes?: number[]; logoHeight?: number; centre?: boolean } = $props();
  let broken = $state(false);
  $effect(() => { hero.logo; broken = false; });
  function fit(node: HTMLElement, _: unknown) {
    const run = () => {
      node.classList.remove('cut');
      for (const size of sizes) {
        node.style.fontSize = `${size}px`; node.style.setProperty('--lh', size > 40 ? '1' : '1.12');
        const lines = Math.round(node.scrollHeight / parseFloat(getComputedStyle(node).lineHeight));
        if (lines <= rules.titleLines && node.scrollWidth <= node.clientWidth + 1) return;
      }
      node.classList.add('cut');
    };
    run(); const watch = new ResizeObserver(run); watch.observe(node.parentElement!); document.fonts.ready.then(run);
    return { update: run, destroy: () => watch.disconnect() };
  }
</script>
{#if hero.logo && !broken}
  <h1 class="logo" class:centre style:--logo={`${logoHeight}px`}><img src={hero.logo} alt={hero.title} draggable="false" onerror={() => broken = true} /></h1>
{:else}<h1 class="name" class:centre title={hero.title} use:fit={[hero.title, sizes]}>{hero.title}</h1>{/if}
<style>
  .name { width: 100%; font: var(--title-weight) 58px/1 var(--font-sans); line-height: var(--lh, 1); letter-spacing: -.028em; text-wrap: balance; overflow-wrap: anywhere; padding-bottom: .08em; }
  .name:global(.cut) { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; text-wrap: wrap; }
  .logo { line-height: 0; } .logo img { display: block; max-width: min(100%, 440px); max-height: var(--logo); width: auto; height: auto; object-fit: contain; }
  .centre { text-align: center; } .centre img { margin-inline: auto; }
</style>
