<script lang="ts">
  import type { Component } from 'svelte';
  import FoundationsShowcase from '../../../src/lib/ui/materials/liquid-glass/FoundationsShowcase.svelte';
  import Material from '../../../src/lib/ui/materials/liquid-glass/Material.svelte';
  import MaterialScene from '../../../src/lib/ui/materials/liquid-glass/MaterialScene.svelte';
  import type { Appearance, MaterialKind, RadiusSpec } from '../../../src/lib/ui/materials/liquid-glass/vendor';
  import type { OpticalTuning } from '../../../src/lib/ui/materials/liquid-glass/vendor/core/material';
  import dunes from './photo-day.webp';
  import coastArtwork from '../../screenshots/the-magicians.jpg';

  const query = new URLSearchParams(location.search);
  const gallery = query.get('view') === 'components';
  const presentation = query.get('timing') === 'stock' ? undefined : 'direct';

  let backdrop = $state<'coast' | 'photo' | 'light' | 'dark'>('coast');
  const stageImage = $derived(backdrop === 'coast' ? coastArtwork : dunes);
  let tone = $state<'match' | Appearance>('match');
  const appearance: Appearance = $derived(tone === 'match' ? (backdrop === 'dark' || backdrop === 'coast' ? 'dark' : 'light') : tone);
  let kind = $state<MaterialKind>(query.get('material') === 'regular' ? 'regular' : 'clear');
  let corners = $state<'capsule' | '12' | '28'>('28');
  let continuous = $state(true);
  let floating = $state(false);
  let adaptive = $state(true);
  let specular = $state(false);
  let tintAmount = $state(0.5);
  let tint = $state(false);
  let stage = $state<HTMLDivElement>();
  let tuning = $state.raw<OpticalTuning | undefined>();
  const tuningControls = [
    { key: 'bezel', label: 'rim width', min: 1, max: 40, unit: ' px', scale: 1, original: () => 20 },
    { key: 'bend', label: 'bend strength', min: 0, max: 200, unit: '%', scale: 100, original: () => 100 },
    { key: 'dispersion', label: 'colour split', min: 0, max: 60, unit: '%', scale: 100, original: () => kind === 'clear' ? 22 : 0 },
    { key: 'shine', label: 'shine', min: 0, max: 200, unit: '%', scale: 100, original: () => 100 },
    { key: 'shadow', label: 'shadow strength', min: 0, max: 200, unit: '%', scale: 100, original: () => 100 },
  ] as const;
  function tune(key: keyof OpticalTuning, value: number) {
    tuning = { ...tuning, [key]: value };
  }
  const root = '../../../src/lib/ui/materials/liquid-glass/';
  const optional = import.meta.glob<Component>([
    '../../../src/lib/ui/materials/liquid-glass/controls/ControlsShowcase.svelte',
    '../../../src/lib/ui/materials/liquid-glass/overlays/OverlayShowcase.svelte',
    '../../../src/lib/ui/materials/liquid-glass/compositions/Showcase.svelte'
  ], { eager: true, import: 'default' });
  const examples = [
    { title: 'controls', component: optional[root + 'controls/ControlsShowcase.svelte'] },
    { title: 'overlays', component: optional[root + 'overlays/OverlayShowcase.svelte'] },
    { title: 'bars and fields', component: optional[root + 'compositions/Showcase.svelte'] },
  ];
  const radius: RadiusSpec = $derived(corners === 'capsule' ? 'capsule' : Number(corners));
</script>

<main>
  <header>
    <p>coast / material lab</p>
    <h1>liquid glass</h1>
    <span>{gallery ? 'isolated svelte implementations, ready to compare.' : 'drag the lens across the image. double-click to recenter.'}</span>
    <nav aria-label="lab views">
      <a href="?" aria-current={gallery ? undefined : 'page'}>material</a>
      <a href="?view=components" aria-current={gallery ? 'page' : undefined}>component gallery</a>
      {#if !gallery}
        <a href={presentation === 'direct' ? '?timing=stock' : '?'}>{presentation === 'direct' ? 'compare original timing' : 'return to synced timing'}</a>
      {/if}
    </nav>
  </header>

  {#if !gallery}
  <MaterialScene class="stage" data-backdrop={backdrop} style={'--demo-photo: ' + 'url("' + stageImage + '")'} {appearance} {adaptive} {tintAmount} options={{ presentation }}>
    <div class="stage-fill" bind:this={stage}>
      <Material
        dragWithin={stage}
        options={{ material: kind, radius, smoothing: continuous ? 1 : 0, tint: tint ? '#77b8ff40' : null, floating, specular, optics: tuning }}
        class="lens"
        role="region"
        aria-label="movable glass lens"
      />
    </div>
  </MaterialScene>

  <section aria-label="material controls">
    <label>material
      <select bind:value={kind}><option value="regular">regular</option><option value="clear">clear</option></select>
    </label>
    <label>backdrop
      <select bind:value={backdrop}><option value="coast">coast screenshot</option><option value="photo">dunes</option><option value="light">light</option><option value="dark">dark</option></select>
    </label>
    <label>appearance
      <select bind:value={tone}><option value="match">match backdrop</option><option value="dark">dark</option><option value="light">light</option></select>
    </label>
    <label>radius
      <select bind:value={corners}><option value="12">12 px</option><option value="28">28 px</option><option value="capsule">capsule</option></select>
    </label>
    <label>frost / tone
      <input type="range" min="0" max="1" step="0.05" bind:value={tintAmount} disabled={kind === 'clear'} />
    </label>
    <label class="toggle"><input type="checkbox" bind:checked={continuous} /> continuous corners</label>
    <label class="toggle"><input type="checkbox" bind:checked={floating} /> floating shadow</label>
    <label class="toggle"><input type="checkbox" bind:checked={adaptive} /> adaptive tone</label>
    <label class="toggle"><input type="checkbox" bind:checked={specular} /> pointer highlights</label>
    <label class="toggle"><input type="checkbox" bind:checked={tint} /> blue tint</label>
  </section>

  <fieldset class="optics">
    <legend>advanced optics</legend>
    {#each tuningControls as control (control.key)}
      {@const amount = tuning?.[control.key] === undefined ? control.original() : Math.round((tuning[control.key] ?? 0) * control.scale)}
      <label>
        <span>{control.label} <output>{amount}{control.unit}</output></span>
        <input aria-label={control.label} type="range" min={control.min} max={control.max} value={amount}
          oninput={(event) => tune(control.key, event.currentTarget.valueAsNumber / control.scale)} />
      </label>
    {/each}
    <button type="button" disabled={!tuning} onclick={() => tuning = undefined}>reset optics</button>
  </fieldset>

  {:else}
  <MaterialScene appearance="dark" adaptive>
    <div class="reference-gallery">
      <div>
        <h2>foundations</h2>
        <FoundationsShowcase />
      </div>
      {#each examples as { title, component: Example } (title)}
        {#if Example}
          <div>
            <h2>{title}</h2>
            <Example />
          </div>
        {/if}
      {/each}
    </div>
  </MaterialScene>
  {/if}
</main>

<style>
  :global(*) { box-sizing: border-box; }
  :global(body) { margin: 0; font: 15px/1.5 system-ui, sans-serif; color: #f3f5fa; background: #10131a; color-scheme: dark; }
  main { width: min(980px, 100%); margin-inline: auto; padding: clamp(16px, 4vw, 48px); }
  header { margin-block-end: 22px; }
  header p { margin: 0; color: #94acb8; letter-spacing: .12em; }
  h1 { font-size: clamp(32px, 5vw, 58px); letter-spacing: -.04em; line-height: 1.05; margin: 5px 0 10px; }
  header span { color: #adb7c4; }
  nav { display: flex; gap: 14px; margin-top: 12px; }
  nav a { color: #bfd9e6; text-underline-offset: 4px; }
  nav a[aria-current='page'] { color: #fff; font-weight: 650; }
  :global(.stage) { display: grid; place-items: center; position: relative; width: min(550px, 100%); height: 340px; overflow: hidden; border-radius: 10px; isolation: isolate; color-scheme: light; color: #111; }
  :global(.stage[data-backdrop="photo"]), :global(.stage[data-backdrop="coast"]) { background: var(--demo-photo) center / cover; }
  :global(.stage[data-backdrop="light"]) { background: #ecebe7; }
  :global(.stage[data-backdrop="dark"]) { background: #151515; color: #f5f5f4; color-scheme: dark; }
  @media (max-width: 560px) { :global(.stage) { height: 280px; } }
  :global(.stage[data-backdrop="coast"]) { width: 100%; height: clamp(350px, 65svh, 610px); }
  @media (max-width: 560px) { :global(.stage[data-backdrop="coast"]) { height: clamp(290px, 54svh, 450px); } }
  .stage-fill { position: relative; display: grid; place-items: center; width: 100%; height: 100%; }
  .stage-fill :global(.lens) { width: 200px; height: 120px; cursor: grab; touch-action: none; user-select: none; }
  .stage-fill :global(.lens[data-dragging]) { cursor: grabbing; }
  .reference-gallery { display: grid; gap: 28px; margin-block-start: 20px; }
  h2 { font: 600 22px/1.2 system-ui, sans-serif; margin: 0 0 14px; color: #f3f5fa; }
  .stage-fill :global(.lens:focus-visible) { outline: 2px solid #b7dbff; outline-offset: 4px; }
  section { display: flex; align-items: end; gap: 14px 22px; flex-wrap: wrap; margin-top: 20px; }
  label { display: grid; gap: 5px; color: #dbe4ef; }
  .optics { display: flex; flex-wrap: wrap; align-items: end; gap: 14px 22px; margin: 20px 0 0; padding: 12px 16px 16px; border: 1px solid #4a5463; border-radius: 10px; }
  .optics legend { color: #dbe4ef; padding: 0 5px; }
  .optics label span { display: flex; justify-content: space-between; gap: 10px; }
  .optics output { color: #a9b6c6; font-variant-numeric: tabular-nums; }
  .optics button { color: inherit; font: inherit; padding: 4px 9px; background: #202530; border: 1px solid #4a5463; border-radius: 6px; }
  .optics button:disabled { opacity: 0.5; }
  label.toggle { display: flex; align-items: center; gap: 7px; padding-block: 5px; }
  select, input { font: inherit; }
  select { padding: 5px 8px; border: 1px solid #4a5463; border-radius: 6px; background: #202530; }
</style>
