<script lang="ts">
  import { onMount, tick } from 'svelte';
  import RimProfileControl from './material/RimProfileControl.svelte';
  import { labTint, tintCSS, type LabOpticalFrame } from './material/optics-motion';
  import { appearanceOptics, neutralFace, presets, type PresetName } from './material/finish-presets';
  import { animateLabPreview, baseShadow, opticalDefaults } from './material/animate-optics.svelte';
  import { surfaceTextures } from './material/texture-options';
  import Material from '../../../../src/lib/ui/materials/liquid-glass/Material.svelte';
  import MaterialScene from '../../../../src/lib/ui/materials/liquid-glass/MaterialScene.svelte';
  import type { Appearance } from '../../../../src/lib/ui/materials/liquid-glass/vendor';
  import { CLEAR_PANEL_FROST, type OpticalTuning } from '../../../../src/lib/ui/materials/liquid-glass/vendor/core/material';
  import { DEFAULT_REFLECTION_EDGE, REFLECTION_EDGES, type ReflectionEdge,
    type ReflectionEdgeName, type ReflectionEdges } from '../../../../src/lib/ui/materials/liquid-glass/vendor/protocol';
  import dunes from './assets/photo-day.webp';
  import coastArtwork from '../../../screenshots/the-magicians.jpg';

  const query = new URLSearchParams(location.search);
  const view = query.get('view');
  const progressiveBlur = view === 'blur';

  let backdrop = $state<'coast' | 'photo' | 'light' | 'dark'>('coast');
  const stageImage = $derived(backdrop === 'coast' ? coastArtwork : dunes);
  let tone = $state<'match' | Appearance>('match');
  const appearance: Appearance = $derived(tone === 'match' ? (backdrop === 'dark' || backdrop === 'coast' ? 'dark' : 'light') : tone);
  type Finish = PresetName | 'custom';
  const finishes = ['regular', 'clear', 'custom'] as const;
  let activePreset = $state<PresetName>(query.get('material') === 'clear' ? 'clear' : 'regular');
  let explicitlyCustom = $state(false);
  const clearFinish = $derived(activePreset === 'clear');
  const fixedClearAppearance = $derived(clearFinish && tone !== 'match');
  const modeDefaults = $derived(appearanceOptics(activePreset, tone, appearance));
  const advancedAnchors = new Set(['#rim', '#edge-lighting', '#reflection', '#surface', '#face-tone', '#blur-blend', '#advanced']);
  let advancedExpanded = $state(advancedAnchors.has(location.hash));
  async function revealAnchor() {
    const hash = location.hash;
    if (!advancedAnchors.has(hash)) return;
    advancedExpanded = true;
    await tick();
    document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }
  onMount(() => { void revealAnchor(); });
  let corners = $state<'capsule' | '12' | '28'>('28');
  let continuous = $state(true);
  let reflectionEnabled = $state(true);
  let reflectionEdges = $state.raw<ReflectionEdges>({});
  let edgeEnabled = $state<Record<ReflectionEdgeName, boolean>>({ top: true, bottom: true, left: false, right: false });
  const noReflection: ReflectionEdge = [0, 0, 1, 1];
  const renderedReflectionEdges = $derived.by(() => {
    const edges: ReflectionEdges = {};
    for (const side of REFLECTION_EDGES) {
      edges[side] = reflectionEnabled && edgeEnabled[side]
        ? reflectionEdges[side] ?? DEFAULT_REFLECTION_EDGE : noReflection;
    }
    return edges;
  });
  function tuneReflection(side: ReflectionEdgeName, index: 0 | 1 | 2 | 3, amount: number) {
    const edge = [...(reflectionEdges[side] ?? DEFAULT_REFLECTION_EDGE)] as [number, number, number, number];
    edge[index] = amount / 100;
    reflectionEdges = { ...reflectionEdges, [side]: edge };
  }
  let tintEnabled = $state(true);
  let surfaceEnabled = $state(true);
  let faceToneEnabled = $state(true);
  let shadowEnabled = $state(true);
  let adaptiveTintOverride = $state<boolean>();
  const adaptiveTint = $derived(!fixedClearAppearance && (adaptiveTintOverride ?? presets[activePreset].adaptiveTint));
  let adaptiveBlurOverride = $state<boolean>();
  const adaptiveBlur = $derived(adaptiveBlurOverride ?? presets[activePreset].adaptiveBlur);
  let lightSource = $state<'fixed' | 'pointer'>('fixed');
  const specular = $derived(lightSource === 'pointer');
  let tintColour = $state('#77b8ff');
  let tintStrength = $state(0);
  let stage = $state<HTMLDivElement>();
  let tuning = $state.raw<OpticalTuning | undefined>();
  const effectiveTuning: OpticalTuning = $derived({ ...modeDefaults, ...tuning });
  let coverage = $state(0);
  let maxBlur = $state(16);
  let texture = $state(1);
  let textureStrength = $state(100);
  let textureScale = $state(100);
  let followCoverage = $state(true);
  const minBlur = $derived(effectiveTuning.minimumFrost ?? 0);
  const useTexture = $derived(surfaceEnabled && texture !== 0 && textureStrength > 0 && (!followCoverage || coverage > 0));
  const target: LabOpticalFrame = $derived({
    tint: labTint(tintColour, tintEnabled ? tintStrength / 100 : 0),
    radius: corners === 'capsule' ? 60 : Number(corners),
    smoothing: continuous ? 1 : 0,
    specular,
    optics: {
      ...opticalDefaults, ...effectiveTuning,
      ...(!faceToneEnabled ? neutralFace : {}),
      minimumFrost: surfaceEnabled ? minBlur : 0,
      frostSpread: surfaceEnabled ? coverage / 100 : 0,
      cloudFrostMax: maxBlur,
      shadow: shadowEnabled ? effectiveTuning.shadow ?? 1 : 0,
      dimming: tintEnabled ? effectiveTuning.dimming ?? 0 : 0,
      reflectionEdges: renderedReflectionEdges,
      reflectionFrost: CLEAR_PANEL_FROST,
      textureFollowsFrost: followCoverage,
      frostTexture: useTexture ? textureStrength / 100 : 0,
      textureStyle: texture,
      textureScale: textureScale / 100,
      adaptiveTintWeight: tintEnabled && adaptiveTint ? 1 : 0,
      adaptiveBlurWeight: surfaceEnabled && adaptiveBlur ? 1 : 0,
    },
  });
  const motion = animateLabPreview(() => target, () => !progressiveBlur);
  const displayed = $derived(motion.frame());
  const tint = $derived(tintCSS(displayed.tint));
  const lensOptics: OpticalTuning = $derived({
    ...displayed.optics,
    lightAngle: displayed.specular ? undefined : displayed.optics.lightAngle,
  });
  const surfaceAdjusted = $derived(coverage !== 0 || maxBlur !== 16 || texture !== 1 ||
    textureStrength !== 100 || textureScale !== 100 || !followCoverage);
  function resetOptics() {
    tuning = undefined;
    reflectionEdges = {};
    lightSource = 'fixed';
    coverage = 0;
    maxBlur = 16;
    texture = 1;
    textureStrength = 100;
    textureScale = 100;
    followCoverage = true;
  }
  // Switching finishes only changes clarity-related controls. Shape, shadow,
  // rim geometry and reflection controls stay shared.
  const finishKeys = ['minimumFrost', 'dispersion', 'blackLift', 'contrast', 'highlightRolloff',
    'saturation', 'dimming'] as const;
  const finishKeySet = new Set<string>(finishKeys);
  type FinishSettings = {
    basis: PresetName;
    optics: Pick<OpticalTuning, typeof finishKeys[number]>;
    coverage: number;
    maxBlur: number;
    texture: number;
    textureStrength: number;
    textureScale: number;
    followCoverage: boolean;
    tintColour: string;
    tintStrength: number;
    tintEnabled: boolean;
    surfaceEnabled: boolean;
    faceToneEnabled: boolean;
    adaptiveTintOverride: boolean | undefined;
    adaptiveBlurOverride: boolean | undefined;
  };
  let lastCustom: FinishSettings | undefined;
  const manualFinish = $derived(explicitlyCustom || Object.keys(tuning ?? {}).some((key) => finishKeySet.has(key)) ||
    surfaceAdjusted || tintColour !== '#77b8ff' || tintStrength > 0 || !tintEnabled || !surfaceEnabled || !faceToneEnabled ||
    adaptiveTintOverride !== undefined || adaptiveBlurOverride !== undefined);
  const selectedFinish: Finish = $derived(manualFinish ? 'custom' : activePreset);

  function selectFinish(next: Finish) {
    if (next === selectedFinish) return;
    const entries = Object.entries(tuning ?? {});
    if (manualFinish) {
      lastCustom = {
        basis: activePreset,
        optics: Object.fromEntries(entries.filter(([key]) => finishKeySet.has(key))),
        coverage, maxBlur, texture, textureStrength, textureScale, followCoverage,
        tintColour, tintStrength, tintEnabled, surfaceEnabled, faceToneEnabled,
        adaptiveTintOverride, adaptiveBlurOverride,
      };
    }
    explicitlyCustom = next === 'custom';
    if (next === 'custom' && !lastCustom) return; // Start from the preset currently on screen.
    const restore = next === 'custom' ? lastCustom : undefined;
    const shared = Object.fromEntries(entries.filter(([key]) => !finishKeySet.has(key)));
    const nextTuning = { ...shared, ...restore?.optics };
    tuning = Object.keys(nextTuning).length ? nextTuning : undefined;
    coverage = restore?.coverage ?? 0;
    maxBlur = restore?.maxBlur ?? 16;
    texture = restore?.texture ?? 1;
    textureStrength = restore?.textureStrength ?? 100;
    textureScale = restore?.textureScale ?? 100;
    followCoverage = restore?.followCoverage ?? true;
    tintColour = restore?.tintColour ?? '#77b8ff';
    tintStrength = restore?.tintStrength ?? 0;
    tintEnabled = restore?.tintEnabled ?? true;
    surfaceEnabled = restore?.surfaceEnabled ?? true;
    faceToneEnabled = restore?.faceToneEnabled ?? true;
    adaptiveTintOverride = restore?.adaptiveTintOverride;
    adaptiveBlurOverride = restore?.adaptiveBlurOverride;
    activePreset = restore?.basis ?? (next === 'custom' ? activePreset : next);
  }

  const rimControls = [
    { key: 'bezel', label: 'width', min: 1, max: 40, unit: ' px', scale: 1, original: () => 20 },
    { key: 'bend', label: 'refraction', min: 0, max: 200, unit: '%', scale: 100, original: () => 100 },
    { key: 'dispersion', label: 'dispersion', min: 0, max: 60, unit: '%', scale: 100, original: () => 22 },
  ] as const;
  const edgeLightingControls = [
    { key: 'shine', label: 'shine', min: 0, max: 200, unit: '%', scale: 100, original: () => 100 },
    { key: 'sheen', label: 'sheen', min: 0, max: 200, unit: '%', scale: 100, original: () => 100 },
    { key: 'lightAngle', label: 'light angle', min: 0, max: 359, unit: '°', scale: 1, original: () => 0 },
  ] as const;
  const faceControls = [
    { key: 'blackLift', label: 'black lift', min: 0, max: 100, step: 0.1, unit: '%', scale: 100, original: () => 0 },
    { key: 'contrast', label: 'contrast', min: 0, max: 200, unit: '%', scale: 100, original: () => 100 },
    { key: 'highlightRolloff', label: 'highlight roll-off', min: 0, max: 100, step: 0.1, unit: '%', scale: 100, original: () => 0 },
    { key: 'saturation', label: 'saturation', min: 0, max: 200, unit: '%', scale: 100, original: () => 100 },
  ] as const;
  const dimmingControl = {
    key: 'dimming', label: 'dimming', min: 0, max: 60, unit: '%', scale: 100, original: () => 0,
  } as const;
  const blurBlendControl = {
    key: 'blurBlend', label: 'blur blend', min: -50, max: 80, unit: '%', scale: 100, original: () => 0,
  } as const;
  const outlineControls = [
    { key: 'outline', label: 'outline', min: 0, max: 100, unit: '%', scale: 100, original: () => 34 },
    { key: 'outlineCaps', label: 'outline top / bottom', min: 0, max: 100, unit: '%', scale: 100, original: () => 0 },
  ] as const;
  const reflectionControls = [
    { index: 2, label: 'shine spread', min: 25, max: 300 },
    { index: 0, label: 'shine opacity', min: 0, max: 200 },
    { index: 3, label: 'sheen spread', min: 25, max: 300 },
    { index: 1, label: 'sheen opacity', min: 0, max: 200 },
  ] as const;
  // The lab lens is 200 × 120 CSS px. Show its resting shadow defaults before adjustment.
  const shadowControls = [
    { key: 'shadow', label: 'shadow strength', min: 0, max: 500, unit: '%', scale: 100, original: () => 100 },
    { key: 'shadowBlur', label: 'blur', min: 0, max: 64, unit: ' px', scale: 1, original: () => Math.round(baseShadow?.blur ?? 0) },
    { key: 'shadowSpread', label: 'spread', min: -12, max: 32, unit: ' px', scale: 1, original: () => baseShadow?.spread ?? 0 },
    { key: 'shadowX', label: 'horizontal offset', min: -40, max: 40, unit: ' px', scale: 1, original: () => baseShadow?.x ?? 0 },
    { key: 'shadowY', label: 'vertical offset', min: -40, max: 40, unit: ' px', scale: 1, original: () => Math.round(baseShadow?.y ?? 0) },
  ] as const;
  type NumericOptic = {
    [K in keyof OpticalTuning]-?: NonNullable<OpticalTuning[K]> extends number ? K : never;
  }[keyof OpticalTuning];
  function tune(key: NumericOptic, value: number) {
    tuning = { ...tuning, [key]: value };
  }
</script>

<svelte:window onhashchange={revealAnchor} />

<a class="skip" href="#main-content">Skip to content</a>
<header class="top material-top">
  <span class="eyebrow">Coast · UI review</span>
  <nav id="modes" aria-label="Inventory views">
    <a href="/docs/audits/2026-12-14-ui/index.html?view=inventory">New UI</a>
    <a href="/docs/audits/2026-12-14-ui/migrations.html">Old UI</a>
    <a href="/docs/audits/2026-12-14-ui/register.html">Register</a>
    <a href="?" aria-current={!progressiveBlur ? 'page' : undefined}>Liquid glass</a>
    <a href="?view=blur" aria-current={progressiveBlur ? 'page' : undefined}>Progressive blur</a>
  </nav>
</header>

<main id="main-content" tabindex="-1">
  <header class="page-lead">
    <p class="eyebrow">{progressiveBlur ? 'effect' : 'new material'}</p>
    <h1>{progressiveBlur ? 'Progressive blur' : 'Liquid glass'}</h1>
    <p class="lede">{progressiveBlur ? 'Blur builds from a transparent edge over live content.' : 'Compare finishes and tune how the glass bends and catches light.'}</p>
  </header>

  {#if progressiveBlur}
    {#await import('./ProgressiveBlurPreview.svelte')}
      <p role="status">loading progressive blur…</p>
    {:then { default: ProgressiveBlurPreview }}
      <ProgressiveBlurPreview />
    {:catch}
      <p role="alert">the blur study couldn’t load. try refreshing.</p>
    {/await}
  {:else}
  {#snippet opticsSlider(control: (typeof rimControls | typeof edgeLightingControls | typeof shadowControls | typeof faceControls | typeof outlineControls)[number] | typeof blurBlendControl | typeof dimmingControl, disabled = false)}
    {@const amount = effectiveTuning[control.key] === undefined ? control.original() : Number(((effectiveTuning[control.key] ?? 0) * control.scale).toFixed(2))}
    <label>
      <span>{control.label} <output>{amount}{control.unit}</output></span>
      <input aria-label={control.label} type="range" min={control.min} max={control.max} step={'step' in control ? control.step : 1} value={amount} {disabled}
        oninput={(event) => tune(control.key, event.currentTarget.valueAsNumber / control.scale)} />
    </label>
  {/snippet}
  <div class="review-grid">
    <section id="viewer" class="stage" aria-labelledby="material-specimen-title">
      <div class="stage-bar">
        <h2 id="material-specimen-title"><span class="eyebrow">preview</span> Material specimen</h2>
        <span class="baseline-link">Drag the lens · double-click to recenter</span>
      </div>
  <MaterialScene class="material-specimen" data-backdrop={backdrop} style={'--demo-photo: ' + 'url("' + stageImage + '")'} appearance="dark" adaptiveTint={!!(target.optics.adaptiveTintWeight || displayed.optics.adaptiveTintWeight)}
    adaptiveBlur={!!(target.optics.adaptiveBlurWeight || displayed.optics.adaptiveBlurWeight)} options={{ presentation: 'direct' }}>
    <div class="stage-fill" bind:this={stage}>
      <Material
        dragWithin={stage}
        options={{ material: 'clear', radius: displayed.radius, smoothing: displayed.smoothing, tint, specular: displayed.specular, bleed: motion.bleed(), optics: lensOptics }}
        class="lens"
        role="region"
        aria-label="movable glass lens"
      />
    </div>
  </MaterialScene>


    </section>
    <aside class="review-controls" aria-label="Liquid glass settings">
  <div class="lab-toolbar">
    <div class="finish-controls" role="group" aria-label="finish">
      <span class="preview-label">Finish</span>
      <div class="preview-options finish-choices">
        {#each finishes as finish (finish)}
          <button type="button" aria-pressed={selectedFinish === finish} onclick={() => selectFinish(finish)}>{finish}</button>
        {/each}
      </div>
    </div>
    <div id="preview" class="preview-controls" role="group" aria-label="preview controls">
      <label>backdrop
        <select bind:value={backdrop}><option value="coast">coast screenshot</option><option value="photo">dunes</option><option value="light">light</option><option value="dark">dark</option></select>
      </label>
      <label>appearance
        <select bind:value={tone}><option value="match">automatic</option><option value="dark">dark</option><option value="light">light</option></select>
      </label>
    </div>
  </div>

  <fieldset class="optics shape" id="shape">
    <legend>shape</legend>
    <label>radius
      <select aria-label="radius" bind:value={corners}><option value="12">12 px</option><option value="28">28 px</option><option value="capsule">capsule</option></select>
    </label>
    <label class="toggle"><input type="checkbox" bind:checked={continuous} /> continuous corners</label>
  </fieldset>
  <fieldset class="optics tint" id="tint" aria-label="tint" disabled={!tintEnabled}>
    <legend>tint
      <label class="section-switch"><input type="checkbox" role="switch" aria-label="tint enabled" bind:checked={tintEnabled} /> <span>{tintEnabled ? 'on' : 'off'}</span></label>
    </legend>
    <label>colour
      <input aria-label="tint colour" type="color" bind:value={tintColour} />
    </label>
    <label>
      <span>strength <output>{tintStrength}%</output></span>
      <input aria-label="tint strength" type="range" min="0" max="100" step="1" bind:value={tintStrength} />
    </label>
    {@render opticsSlider(dimmingControl)}
    <label class="toggle"><input type="checkbox" checked={adaptiveTint} disabled={fixedClearAppearance}
      title={fixedClearAppearance ? 'Choose Automatic to let Clear adapt to the backdrop.' : undefined}
      onchange={(event) => adaptiveTintOverride = event.currentTarget.checked} /> adaptive tint</label>
    {#if clearFinish}
      <span class="tint-hint">{fixedClearAppearance ? 'clear tint is fixed in light and dark.' : 'dimming is the minimum when adaptive tint is on.'}</span>
    {/if}
  </fieldset>
  <fieldset class="optics" id="shadow" aria-label="shadow" disabled={!shadowEnabled}>
    <legend>shadow
      <label class="section-switch"><input type="checkbox" role="switch" aria-label="shadow enabled" bind:checked={shadowEnabled} /> <span>{shadowEnabled ? 'on' : 'off'}</span></label>
    </legend>
    {#each shadowControls as control (control.key)}
      {@render opticsSlider(control)}
    {/each}
  </fieldset>
    </aside>
  </div>


  <details class="advanced" id="advanced" bind:open={advancedExpanded}>
    <summary>advanced</summary>
    <fieldset class="optics rim" id="rim">
      <legend>rim</legend>
      {#each rimControls as control (control.key)}
        {@render opticsSlider(control)}
      {/each}
      <RimProfileControl value={Math.round((tuning?.rimProfile ?? 0) * 100)}
        oninput={(value) => tune('rimProfile', value / 100)} />
      <div class="rim-lighting" id="edge-lighting" role="group" aria-labelledby="rim-lighting-label">
        <span id="rim-lighting-label">edge lighting</span>
        {#each edgeLightingControls.slice(0, 2) as control (control.key)}
          {@render opticsSlider(control)}
        {/each}
        <label>light source
          <select aria-label="light source" bind:value={lightSource}>
            <option value="fixed">fixed angle</option>
            <option value="pointer">follow pointer</option>
          </select>
        </label>
        {@render opticsSlider(edgeLightingControls[2], specular)}
        {#each outlineControls as control (control.key)}
          {@render opticsSlider(control)}
        {/each}
      </div>
    </fieldset>
    <fieldset class="optics" id="reflection" aria-label="reflection" disabled={!reflectionEnabled}>
      <legend>reflection
        <label class="section-switch"><input type="checkbox" role="switch" aria-label="reflection enabled" bind:checked={reflectionEnabled} /> <span>{reflectionEnabled ? 'on' : 'off'}</span></label>
      </legend>
      <div class="reflection-edges">
        {#each REFLECTION_EDGES as side (side)}
          <div class="reflection-edge" role="group" aria-labelledby={'reflection-' + side} class:muted={!edgeEnabled[side]}>
            <div class="reflection-edge-heading">
              <span id={'reflection-' + side}>{side}</span>
              <label class="section-switch"><input type="checkbox" role="switch" aria-label={side + ' reflection enabled'}
                bind:checked={edgeEnabled[side]} /> <span>{edgeEnabled[side] ? 'on' : 'off'}</span></label>
            </div>
            {#each reflectionControls as control (control.index)}
              {@const value = Math.round((reflectionEdges[side] ?? DEFAULT_REFLECTION_EDGE)[control.index] * 100)}
              <label>
                <span>{control.label} <output>{value}%</output></span>
                <input aria-label={side + ' ' + control.label} type="range" min={control.min} max={control.max} step="1"
                  {value} disabled={!edgeEnabled[side]} oninput={(event) => tuneReflection(side, control.index, event.currentTarget.valueAsNumber)} />
              </label>
            {/each}
          </div>
        {/each}
      </div>
    </fieldset>
    <fieldset class="optics" id="face-tone" aria-label="face tone" disabled={!faceToneEnabled}>
      <legend>face tone
        <label class="section-switch"><input type="checkbox" role="switch" aria-label="face tone enabled" bind:checked={faceToneEnabled} /> <span>{faceToneEnabled ? 'on' : 'off'}</span></label>
      </legend>
      <div class="surface-hint">changes the image through the glass before any colour tint.</div>
      {#each faceControls as control (control.key)}
        {@render opticsSlider(control)}
      {/each}
    </fieldset>
    <fieldset class="optics" id="blur-blend">
      <legend>blur sampling</legend>
      {@render opticsSlider(blurBlendControl)}
      <span class="blur-blend-hint">negative favours shadows, positive favours highlights. applies to frost and coloured reflections.</span>
    </fieldset>
    <fieldset class="optics surface" id="surface" aria-label="surface" disabled={!surfaceEnabled}>
      <legend>surface
        <label class="section-switch"><input type="checkbox" role="switch" aria-label="surface enabled" bind:checked={surfaceEnabled} /> <span>{surfaceEnabled ? 'on' : 'off'}</span></label>
      </legend>
      <div class="surface-hint" role="note">cloud frost starts at 0%. minimum and adaptive blur still apply without clouds.</div>
      <label><span>coverage <output>{coverage}%</output></span>
        <input aria-label="coverage" type="range" min="0" max="100" bind:value={coverage} />
      </label>
      <label><span>min blur <output>{minBlur} px</output></span>
        <input aria-label="min blur" type="range" min="0" max={maxBlur} step="0.5" value={minBlur}
          oninput={(event) => tune('minimumFrost', event.currentTarget.valueAsNumber)} />
      </label>
      <label><span>max blur <output>{maxBlur} px</output></span>
        <input aria-label="max blur" type="range" min={minBlur} max="16" step="0.5" bind:value={maxBlur}
          title="The densest cloud blur. It never reduces the preset or adaptive base blur." />
      </label>
      <label class="toggle"><input type="checkbox" checked={adaptiveBlur} onchange={(event) => adaptiveBlurOverride = event.currentTarget.checked} /> adaptive blur</label>
      <div class="surface-texture" role="group" aria-label="texture">
        <label>texture
          <select aria-label="surface texture" bind:value={texture}>
            {#each surfaceTextures as item, id (item)}<option value={id}>{item}</option>{/each}
          </select>
        </label>
        <label><span>strength <output>{textureStrength}%</output></span>
          <input aria-label="texture strength" type="range" min="0" max="100" bind:value={textureStrength} disabled={texture === 0} />
        </label>
        <label><span>scale <output>{textureScale}%</output></span>
          <input aria-label="texture scale" type="range" min="50" max="250" step="5" bind:value={textureScale} disabled={texture === 0} />
        </label>
        <label class="toggle"><input type="checkbox" bind:checked={followCoverage} disabled={texture === 0} /> follow frost coverage</label>
      </div>
    </fieldset>
    <button class="reset-optics" type="button" disabled={!tuning && !specular && !surfaceAdjusted && !Object.keys(reflectionEdges).length} onclick={resetOptics}>reset optics</button>
  </details>

  {/if}
</main>

<style>
  .material-top { grid-template-columns: minmax(0,1fr) auto; }
  .material-top #modes { grid-area: 1 / 2; flex-wrap: wrap; }
  @media(max-width:700px) {
    .material-top { grid-template-columns: minmax(0,1fr); }
    .material-top #modes { grid-area: 2 / 1; justify-self: start; }
  }
  :global(.material-specimen) { display: grid; place-items: center; position: relative; width: 100%; height: clamp(310px, 51vh, 540px); overflow: hidden; isolation: isolate; color-scheme: light; color: #111; }
  :global(.material-specimen[data-backdrop="photo"]), :global(.material-specimen[data-backdrop="coast"]) { background: var(--demo-photo) center / cover; }
  :global(.material-specimen[data-backdrop="light"]) { background: #ecebe7; }
  :global(.material-specimen[data-backdrop="dark"]) { background: #151515; color: #f5f5f4; color-scheme: dark; }
  .stage-fill { position: relative; display: grid; place-items: center; width: 100%; height: 100%; }
  .stage-fill :global(.lens) { width: 200px; height: 120px; cursor: grab; touch-action: none; user-select: none; }
  .stage-fill :global(.lens[data-dragging]) { cursor: grabbing; }
  .stage-fill :global(.lens:focus-visible) { outline: 2px solid #b7dbff; outline-offset: 4px; }
  label { display: grid; gap: 5px; color: #dbe4ef; }
  .optics { display: flex; flex-wrap: wrap; align-items: end; gap: 14px 22px; margin: 20px 0 0; padding: 12px 16px 16px; border: 1px solid var(--line); border-radius: var(--r-md); }
  .optics label { min-width: 0; }
  .review-controls .optics { padding: 7px 10px 10px; margin-top: 12px; gap: 6px 12px; }
  .review-controls .optics input[type="range"] { width: 100%; min-width: 0; }
  .review-controls .optics label:has(input[type="range"]) { flex: 1 1 125px; }
  .optics { min-inline-size: 0; }
  .rim { align-items: start; }
  .reflection-edges { width: 100%; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr)); gap: 12px; }
  .reflection-edge { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; padding: 8px 12px 12px; min-inline-size: 0; margin: 0; border: 1px solid var(--line); border-radius: 8px; }
  .reflection-edge-heading { grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between;
    color: #a9b6c6; font-size: 13px; }
  .reflection-edge.muted > label { opacity: 0.48; }
  .reflection-edge input[type='range'] { width: 100%; min-width: 0; }
  .reflection-edge label span { font-size: 12px; gap: 4px; flex-wrap: wrap; }
  .rim-lighting, .surface-texture { display: flex; flex-wrap: wrap; align-items: end; gap: 12px 22px; flex-basis: 100%;
    min-width: 0; border-top: 1px solid var(--line); padding-top: 10px; }
  #rim-lighting-label, .surface-hint { flex-basis: 100%; color: #a9b6c6; font-size: 13px; }
  .tint-hint, .blur-blend-hint { color: #a9b6c6; font-size: 13px; }
  .tint input[type='color'] { width: 4.5em; height: 26px; border: 0; padding: 0; background: transparent; }
  .optics legend { color: #dbe4ef; padding: 0 5px; }
  .optics label span { display: flex; justify-content: space-between; gap: 10px; }
  .optics output { color: #a9b6c6; font-variant-numeric: tabular-nums; }
  .lab-toolbar { display: flex; flex-wrap: wrap; align-items: end; gap: 12px 24px; margin-top: 0; }
  .finish-controls { display: grid; gap: 5px; color: #dbe4ef; }
  @media (prefers-reduced-motion: no-preference) { .finish-choices button { transition: background 150ms, color 150ms; } }
  .preview-controls { display: flex; flex-wrap: wrap; align-items: end; gap: 8px 16px; }
  .advanced { margin-top: 20px; padding: 12px 16px; border: 1px solid var(--line); border-radius: var(--r-md); }
  .advanced summary { color: #dbe4ef; cursor: pointer; }
  .advanced fieldset, #shadow, #tint { scroll-margin-top: 12px; }
  .reset-optics { margin-top: 12px; color: inherit; font: inherit; padding: 4px 9px; background: #202530; border: 1px solid #4a5463; border-radius: 6px; }
  .reset-optics:disabled { opacity: 0.5; }
  .section-switch { display: inline-flex; align-items: center; vertical-align: middle; margin-left: 6px; font-size: 12px; }
  .section-switch input { margin: 0; }
  .optics:disabled > :not(legend) { opacity: 0.48; }
  label.toggle { display: flex; align-items: center; gap: 7px; padding-block: 5px; }
  select, input { font: inherit; }
</style>
