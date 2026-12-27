<script lang="ts">
  import '#lib/ui/cards/editor/editor-options.css';
  import type { Snippet } from 'svelte';
  import { dockPreview } from '#lib/settings/dock-preview.js';
  import Button from '#lib/ui/components/Button.svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import SegmentedControl from '#lib/ui/components/SegmentedControl.svelte';
  import SettingsPanels from '#lib/ui/cards/editor/SettingsPanels.svelte';
  import Icon from '#lib/ui/components/Icon.svelte';
  import { defaultCanvas, gradients, palettes, patterns, type CanvasAppearance } from './pattern';
  import PreviewSelect from '#lib/ui/cards/editor/PreviewSelect.svelte';
  import type { WorkspaceParts } from './workspace';
  let { title, dock, specimenKey = title, canvas, inspector, browser, categories, panel = $bindable('browse'), appearance, updateCanvas }: WorkspaceParts & {
    dock?:HTMLDivElement; categories:Snippet; panel?:string; appearance: CanvasAppearance; updateCanvas:(values:Partial<CanvasAppearance>)=>void;
  } = $props();
  const panels = [{value:'browse',label:'Browse'}, {value:'controls',label:'Controls'}, {value:'canvas',label:'Canvas'}];
  let direction = $state<-1 | 1>(1);
  let canvasViewport: HTMLDivElement;
  $effect(() => {
    specimenKey;
    canvasViewport?.scrollTo({top:0, left:0, behavior:'instant'});
  });
  let carousel: ReturnType<typeof SegmentedControl>;
  const paletteId = $props.id();
</script>

<div class="workspace">
  <section use:dockPreview={dock} class="canvas-column" aria-label={`${title} preview`}>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (The bounded preview canvas must be keyboard-scrollable.) -->
    <div class="preview-canvas" bind:this={canvasViewport} role="region" aria-label={`${title} preview canvas`} tabindex="0">
      <div class="canvas-content">{@render canvas()}</div>
    </div>
  </section>
  <section class="editor-options settings-row-column" aria-label="Reference editor">
    <div class="editor-options-viewport"><SettingsPanels section={panel} {direction} liveBackdrop>
      {#snippet children(active)}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex (Panels scroll independently of the specimen.) -->
        <div class="editor-options-scroll" data-select-viewport role="region" aria-label={panels.find(item => item.value === active)?.label} tabindex="0">
          <div class="editor-options-body">
            {#if active === 'browse'}{@render browser({heading:categories})}
            {:else if active === 'controls'}<h2>{title}</h2>{@render inspector()}
            {:else}{@render canvasControls()}{/if}
          </div>
        </div>
      {/snippet}
    </SettingsPanels></div>
    <footer class="editor-options-footer">
      <AuthSurface anchor><Button size="segment" icon="arrowLeft" label="Previous section" onclick={() => carousel.step(-1)} /></AuthSurface>
      <div class="editor-options-rail"><AuthSurface anchor><SegmentedControl paged label="Settings section" bind:this={carousel} options={panels} value={panel}
        onchange={(next, step) => { direction = step; panel = next; }} /></AuthSurface></div>
      <AuthSurface anchor><Button size="segment" icon="arrow" label="Next section" onclick={() => carousel.step(1)} /></AuthSurface>
    </footer>
  </section>
</div>

{#snippet canvasControls()}
  <section class="canvas-controls" aria-label="Preview background">
    <h2>Canvas background</h2>
    <fieldset class="palettes">
      <legend>Palette</legend>
      <div class="swatches">
        {#each palettes as palette}
          <label>
            <input type="radio" name={paletteId} value={palette.id} checked={appearance.palette === palette.id}
              onchange={() => updateCanvas({palette: palette.id})} />
            <span class="swatch" style:background={`linear-gradient(135deg in oklab, ${palette.glow}, ${palette.base})`}>
              {#if appearance.palette === palette.id}<Icon name="check" size={16} />{/if}
            </span>
            <span>{palette.label}</span>
          </label>
        {/each}
      </div>
    </fieldset>
    <PreviewSelect topLayer label="Pattern" options={patterns} value={appearance.pattern} onchange={pattern => updateCanvas({pattern})} />
    <PreviewSelect topLayer label="Gradient" options={gradients} value={appearance.gradient} onchange={gradient => updateCanvas({gradient})} />
    <label class="spacing">
      <span>Pattern spacing <output>{appearance.spacing} px</output></span>
      <input type="range" min="16" max="72" step="1" value={appearance.spacing} aria-label="Pattern spacing"
        aria-valuetext={`${appearance.spacing} pixels`} oninput={event => updateCanvas({spacing: event.currentTarget.valueAsNumber})} />
    </label>
    <Button emphasis="subtle" disabled={appearance.pattern === defaultCanvas.pattern && appearance.gradient === defaultCanvas.gradient
      && appearance.palette === defaultCanvas.palette && appearance.spacing === defaultCanvas.spacing}
      onclick={() => updateCanvas(defaultCanvas)}>Reset canvas</Button>
  </section>
{/snippet}

<style>
  .workspace {display:grid;grid-template:minmax(0,1fr) / minmax(0,1fr);min-height:0;}
  .canvas-column {position:relative;min-width:0;min-height:0;}
  .preview-canvas {position:relative;height:100%;overflow:auto;overscroll-behavior:contain;}
  .canvas-content {min-height:100%;min-width:0;display:grid;grid-template-columns:minmax(0,1fr);align-content:safe center;justify-items:center;padding:var(--preview-inset);}
  .preview-canvas:has(:global(.material-board)) {overflow:visible;}
  .canvas-content:has(> :global(.material-board)), .canvas-content:has(> :global(.award-stage)) {display:block;height:100%;padding:0;}
  .canvas-content > :global(*) {width:100%;min-width:0;}
  .canvas-content :global(.reference-example > .demo) {padding:0;}
  .editor-options {--editor-segments-width:100%;grid-template-rows:minmax(0,1fr) auto;gap:var(--auth-gap);}
  .editor-options-viewport {grid-area:1 / 1;width:100%;}
  .editor-options-footer {grid-area:2 / 1;grid-template-columns:var(--settings-chrome-action-size) minmax(0,1fr) var(--settings-chrome-action-size);gap:var(--settings-chrome-gap);padding:0;}
  .editor-options-scroll {align-content:start;padding:0;}
  .editor-options-body {inline-size:100%;gap:var(--settings-group-gap);padding:0 0 var(--settings-group-gap);}
  h2,.editor-options-body :global(h2) {font-size:var(--text-sm);color:var(--menu-row-ink);line-height:var(--leading-menu);font-weight:var(--weight-semibold);margin:0;}
  .canvas-controls {display:grid;gap:var(--auth-gap);}
  .palettes {min-width:0;border:0;margin:0;padding:0;}
  .palettes legend,.spacing {font-size:var(--text-sm);}
  .palettes legend {padding:0;margin-bottom:var(--auth-action-gap);}
  .swatches {display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:var(--auth-action-gap);}
  .swatches label {position:relative;display:grid;gap:4px;text-align:center;font-size:var(--text-sm);cursor:pointer;}
  .swatches input {position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%;margin:0;}
  .swatch {display:grid;place-items:center;height:var(--control-height);border:1px solid var(--line);border-radius:var(--menu-row-radius,8px);color:var(--white);}
  .swatches input:checked + .swatch {border-color:var(--ink);}
  .swatches input:focus-visible + .swatch {outline:2px solid var(--accent);outline-offset:2px;}
  .spacing {display:grid;gap:var(--auth-action-gap);}
  .spacing > span {display:flex;justify-content:space-between;}
  .spacing output {color:var(--muted);font-variant-numeric:tabular-nums;}
  .editor-options-body :global(.field),.editor-options-body :global(input),.editor-options-body :global(select),.editor-options-body :global(textarea) {min-width:0;max-width:100%;}
  .editor-options-body :global(input[type=range]) {padding:0;accent-color:var(--accent);}
  @media(max-width:767px) {
    .canvas-content {padding:var(--auth-gap);}
  }
</style>
