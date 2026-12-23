<script lang="ts">
  import Material from '../../../../src/lib/ui/materials/liquid-glass/Material.svelte';
  import MaterialScene from '../../../../src/lib/ui/materials/liquid-glass/MaterialScene.svelte';
  import type { GlassScene } from '../../../../src/lib/ui/materials/liquid-glass/vendor';
  import { linkWheelScroll } from './linked-wheel-scroll';
  import dune from './assets/posters/dune-part-two.jpg';
  import andor from './assets/posters/andor.jpg';
  import interstellar from './assets/posters/interstellar.jpg';

  let scene = $state.raw<GlassScene>();
  let stage = $state<HTMLDivElement>();
  let strength = $state(24);
  let curve = $state(0);
  let direction = $state(90);
  let enabled = $state(true);
  const noReflection = [0, 0, 1, 1] as const;
  let target = $state<'edge' | 'posters'>('edge');
  const posters = [
    { src: dune, caption: 'Dune: Part Two' },
    { src: andor, caption: 'Andor' },
    { src: interstellar, caption: 'Interstellar' },
  ];
  $effect(() => {
    if (target === 'posters' && stage) return linkWheelScroll(stage, (scroller) => scene?.syncScroll([scroller]));
  });
</script>

<div class="review-grid">
  <div class="review-controls controls" aria-label="Progressive blur settings">
    <label><input type="checkbox" bind:checked={enabled} /> effect enabled</label>
    <label>max blur (σ): {strength}px <input type="range" min="0" max="32" step="1" bind:value={strength} /></label>
    <label class="curve">curve
      <input aria-label="blur curve" aria-valuetext={curve === 0 ? 'balanced' : curve < 0 ? `earlier ${-curve}%` : `later ${curve}%`}
        type="range" min="-100" max="100" step="1" bind:value={curve} />
      <output>{curve === 0 ? 'balanced' : curve < 0 ? 'earlier' : 'later'}</output>
    </label>
    <label>direction
      <select aria-label="blur direction" bind:value={direction}>
        <option value={90}>top to bottom</option><option value={270}>bottom to top</option>
        <option value={0}>left to right</option><option value={180}>right to left</option>
        <option value={45}>diagonal</option>
      </select>
    </label>
    <label>backdrop <select aria-label="blur backdrop" bind:value={target}><option value="edge">test edge</option><option value="posters">scrolling posters</option></select></label>
  </div>
  <section id="viewer" class="stage" aria-labelledby="blur-specimen-title">
    <div class="stage-bar">
      <h2 id="blur-specimen-title"><span class="eyebrow">preview</span> Blur specimen</h2>
      <span class="baseline-link">Drag the lens across the test edge</span>
    </div>
  <MaterialScene bind:scene appearance="dark" material="clear" adaptiveBlur={false} adaptiveTint={false} options={{ presentation: 'direct' }}>
    <div class="blur-specimen" bind:this={stage}>
      {#if target === 'edge'}
        <div class="test-edge" aria-label="High contrast edge for inspecting blur width"><div></div><div></div></div>
      {:else}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex (The overflowing region is keyboard-scrollable.) -->
        <div class="scroll poster-scroll" role="region" aria-label="vertical scroll test" tabindex="0">
          {#each ['continue watching', 'more to explore', 'because you watched'] as heading, row (heading)}
            <section>
              <h3>{heading}</h3>
              <!-- svelte-ignore a11y_no_noninteractive_tabindex (The overflowing region is keyboard-scrollable.) -->
              <div class="rail poster-rail" role="region" aria-label={heading} tabindex="0">
                {#each [...posters, ...posters] as poster, col (col)}
                  <figure>
                    <img src={posters[(col + row) % posters.length].src} alt="" />
                    <figcaption>{posters[(col + row) % posters.length].caption}</figcaption>
                  </figure>
                {/each}
              </div>
            </section>
          {/each}
        </div>
      {/if}
      <Material class="progressive-lens" role="region" aria-label="movable progressive blur lens"
        dragWithin={stage} dragInset={0}
        options={{
          material: 'clear', radius: 0, smoothing: 0, specular: false,
          optics: {
            frost: 0, bend: 0, dispersion: 0, shine: 0, sheen: 0, shadow: 0,
            outline: 0, outlineCaps: 0, dimming: 0, blackLift: 0, contrast: 1,
            highlightRolloff: 0, saturation: 1,
            reflectionEdges: { top: noReflection, right: noReflection, bottom: noReflection, left: noReflection },
            progressiveBlur: enabled ? strength : 0, progressiveAngle: direction, progressiveCurve: curve / 100,
          },
        }} />
    </div>
  </MaterialScene>
  </section>
</div>

<style>
  .controls { display:grid; gap:12px; color:var(--body); }
  .controls label { display:grid; gap:4px; min-width:0; }
  .controls label:has(input[type="checkbox"]) { display:flex; align-items:center; gap:8px; }
  .controls input { accent-color:var(--accent); }
  .curve output { min-width: 4.5em; }
  .blur-specimen { position: relative; height: clamp(370px, 53vh, 520px); overflow: hidden; background: #121522; }
  .test-edge { position: absolute; inset: 0; display: grid; grid-template-columns: 1fr 1fr; }
  .test-edge div:first-child { background: #101013; }
  .test-edge div:last-child { background: #f1eee6; }
  .scroll { position: absolute; inset: 0; overflow: auto; padding: 20px; }
  h3 { margin: 0 0 8px; }
  .scroll section { margin-bottom: 30px; }
  .rail { display: flex; gap: 12px; overflow: auto; }
  figure { flex: 0 0 145px; margin: 0; }
  figure img { display: block; width: 100%; aspect-ratio: 2 / 3; object-fit: cover; border-radius: 10px; }
  figcaption { padding: 6px 0; font-weight: 650; }
  .blur-specimen :global(.progressive-lens) {
    position: absolute; left: 50%; top: 50%; z-index: 2; translate: -50% -50%;
    width: min(72%, 490px); height: 352px;
    touch-action: none; cursor: grab;
  }
</style>
