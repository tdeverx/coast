<script module lang="ts">
  // Every label uses the same texture. The filter maps it to 64 ink pixels
  // regardless of label width. Height, font loading and selection no longer
  // create a new image to decode or interrupt a running sweep.
  const bandPixels = 64;
  const gradientStops = Array.from({length:41}, (_, index) => {
    const t = index / 40;
    const opacity = Math.sin(Math.PI * t) ** 2;
    return `<stop offset="${t}" stop-opacity="${opacity.toFixed(4)}"/>`;
  }).join('');
  const strip = 'data:image/svg+xml,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 16">
      <defs><linearGradient id="sweep" gradientUnits="userSpaceOnUse" x1="5" y1="17" x2="59" y2="-1">
        ${gradientStops}
      </linearGradient></defs>
      <rect width="64" height="16" fill="url(#sweep)"/>
    </svg>`);
  let stripReady = $state(false);
  let stripImage: HTMLImageElement | undefined;
  function warmStrip() {
    if (stripImage || typeof Image === 'undefined') return;
    stripImage = new Image();
    stripImage.src = strip;
    stripImage.decode().then(() => { stripReady = true; })
      .catch(() => { /* Fall back to the exact state opacity without a sweep. */ });
  }
  if (typeof matchMedia === 'function' && !matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches)
    warmStrip();
</script>
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { artworkShimmerColour } from '#lib/ui/artwork-colour';
  import { observeVisibility } from '#lib/ui/visibility';

  let { children, colour, artwork = [], active = true }: { children: Snippet; colour?: string; artwork?: string[]; active?: boolean } = $props();
  const filterId = $props.id();
  let inkWidth = $state(0);
  const bandWidth = $derived(bandPixels / Math.max(inkWidth, 1));
  // Start with the soft band already inside the leading edge. A fixed negative
  // delay lands in different places on icon-only ink and wide labels.
  const sweepSeconds = 1.86;
  const firstX = $derived((Math.min(inkWidth * .18, 4) - bandPixels / 2) / Math.max(inkWidth, 1));
  const phase = $derived(sweepSeconds * (firstX + bandWidth) / (1 + bandWidth));

  let visible = $state(false);
  let definition = $state<SVGSVGElement>();
  const prepared = $derived(visible && inkWidth > 0);
  const sweeping = $derived(active && prepared && stripReady && !!definition);

  $effect(() => {
    if (!definition) return;
    if (sweeping) {
      definition.setCurrentTime(0);
      definition.unpauseAnimations();
    } else {
      definition.pauseAnimations();
    }
  });
  function watch(node: HTMLElement) {
    const motion = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    let near = false;
    const update = () => {
      visible = near && !motion.matches && document.visibilityState !== 'hidden';
      if (visible) warmStrip();
    };
    const stop = observeVisibility(node, value => { near = value; update(); });
    // Prepare visible ink before interaction, including menus just mounted.
    // Neither observer should be on the critical path of the first frame.
    if (!motion.matches) {
      const rect = node.getBoundingClientRect();
      near = rect.width > 0 && rect.height > 0 && rect.bottom > 0
        && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
      if (near) inkWidth = node.querySelector<HTMLElement>('.content-shimmer-ink')?.clientWidth ?? 0;
      update();
    }
    motion.addEventListener('change', update);
    return { destroy() { stop(); motion.removeEventListener('change', update); } };
  }
</script>

<span class="content-shimmer" use:watch use:artworkShimmerColour={active && visible ? artwork : []}
  style:--content-shimmer-tint={colour || 'currentColor'}
  style:--content-shimmer-filter={sweeping ? `url(#${filterId})` : 'none'}>
  {#if prepared}
    <svg bind:this={definition} class="shimmer-definition" width="0" height="0" aria-hidden="true">
      <defs>
        <filter id={filterId} x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">
          <feFlood class="shimmer-base-alpha" result="base-alpha" />
          <feComposite in="SourceGraphic" in2="base-alpha" operator="in" result="base-ink" />
          <feImage href={strip} x={firstX} y="0" width={bandWidth} height="1" preserveAspectRatio="none" result="shimmer">
            <animate attributeName="x" values={`${-bandWidth};1;1`} keyTimes="0;0.93;1"
              calcMode="linear" dur="2s" begin={`-${phase}s`} repeatCount="indefinite" />
          </feImage>
          <feFlood class="shimmer-colour" result="tint" />
          <feComposite in="tint" in2="shimmer" operator="in" result="band" />
          <feComposite in="band" in2="SourceGraphic" operator="in" result="shimmer-ink" />
          <!-- Add twenty opacity points in premultiplied colour; don't stack a second coat over the base. -->
          <feComposite in="base-ink" in2="shimmer-ink" operator="arithmetic" k2="1" k3="1" />
        </filter>
      </defs>
    </svg>
  {/if}
  <span class="content-shimmer-ink" class:sweeping={sweeping} bind:clientWidth={inkWidth}>{@render children()}</span>
</span>

<style>
  .content-shimmer,.content-shimmer-ink { display:inline-flex; min-width:0; align-items:center; justify-content:inherit; gap:inherit; }
  .content-shimmer-ink { filter:var(--content-shimmer-filter); }
  .shimmer-definition { position:absolute; pointer-events:none; }
  .shimmer-base-alpha { flood-opacity:var(--content-ink-opacity, var(--content-ink-fallback-opacity, 1)); }
  .shimmer-colour { flood-color:var(--content-shimmer-tint); flood-opacity:.2; }
  .content-shimmer-ink:not(.sweeping) { opacity:var(--content-ink-opacity, var(--content-ink-fallback-opacity, 1)); }
  @media(prefers-reduced-motion:reduce),(forced-colors:active){
    .content-shimmer-ink {
      filter:none;
      opacity:var(--content-ink-opacity, var(--content-ink-fallback-opacity, 1));
    }
  }
  :global(body[data-reduce]) .content-shimmer-ink {
    filter:none;
    opacity:var(--content-ink-opacity, var(--content-ink-fallback-opacity, 1));
  }
</style>
