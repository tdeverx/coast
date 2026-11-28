<script lang="ts">
  import {useClient,reportFailure} from '#lib/ui/client-context.js';
  const delivery=useClient().feedback;
  import { onMount, type Snippet } from 'svelte';
  let { layout, picker, approval, radius = $bindable(100) }: { radius?: number; approval: 'approved' | 'unapproved'; layout: Snippet<[{title:string;canvas:Snippet;inspector:Snippet;browser:Snippet<[{heading:Snippet}]>}]>; picker:Snippet<[{heading:Snippet}]> } = $props();
  import Heading from '../components/Heading.svelte';
  import Button from '../components/Button.svelte';
  import { moveSpecimen } from './move-specimen';
  import { liquidGlass } from './glass';
  import PreviewSelect from '../cards/editor/PreviewSelect.svelte';
  import { blendOptions, glassPresets, type GlassVariant } from './presets';
  import { exportMaterialPreset } from './export';
  import { defaultMaterialDrafts, materialDraftOverrides, readMaterialDrafts, fillAndFilter, materialSurface, materialNames, sliderGroups, colorControls } from './tuning';
  const helpId = $props.id();
  const previewModes = ['materials', 'fallbacks'] as const;
  const storageKey = 'coast.material-drafts.v2';
  const legacyStorageKey = 'coast.material-drafts.v1';
  let drafts = $state(defaultMaterialDrafts());
  let variant = $state<GlassVariant>('clear');
  const variants = materialNames.map(({value, label}) => ({id: value, label}));
  const selected = $derived(materialSurface(drafts, variant));
  const sampleApproval = $derived(approval === 'approved' && Object.entries(glassPresets.materials[variant])
    .every(([key, value]) => selected[key as keyof typeof selected] === value) ? 'approved' : 'unapproved');
  let samples: Partial<Record<typeof previewModes[number], HTMLButtonElement>> = {};
  let loaded = $state(false);
  let failure = $state('');
  reportFailure(()=>failure);
  let exported = $state(false);
  const surface = $derived(drafts.clear);
  const fill = $derived(drafts[variant]);
  const title = $derived(variant === 'clear' ? 'Glass' : `Glass · ${variants.find(option => option.id === variant)?.label}`);
  let source = $state('');
  let supportedBlends = $state(blendOptions.map(option => option.value));
  let supportedTintBlends = $state(blendOptions.map(option => option.value));
  onMount(() => {
    supportedBlends = blendOptions.filter(option => CSS.supports('mix-blend-mode', option.value)).map(option => option.value);
    supportedTintBlends = blendOptions.filter(option => CSS.supports('background-blend-mode', option.value)).map(option => option.value);
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) drafts = readMaterialDrafts(JSON.parse(saved));
      else {
        const legacy = localStorage.getItem(legacyStorageKey);
        if (legacy) drafts = readMaterialDrafts(JSON.parse(legacy), { legacy: true });
      }
    }
    catch { failure = 'Saved drafts could not be loaded.'; }
    loaded = true;
  });
  $effect(() => {
    const current = JSON.stringify(materialDraftOverrides(drafts));
    if (loaded) try { localStorage.setItem(storageKey, current); } catch { failure = 'Browser storage is unavailable. Export your draft to keep it.'; }
  });
  function setColor(value: string, change: (value: string) => void) {
    if (CSS.supports('color', value)) { change(value); failure = ''; }
    else failure = 'Enter a valid CSS color or theme token.';
  }
  function reset(all = false) {
    const defaults = defaultMaterialDrafts();
    if (all) drafts = defaults;
    else {
      drafts.clear = { ...defaults.clear, ...fillAndFilter(surface) };
      Object.assign(drafts[variant], fillAndFilter(defaults[variant]));
    }
    exported = false;
    delivery.notify(all ? 'All drafts reset.' : `${title} reset.`);
  }
  function prepareExport() {
    const probe = document.createElement('span');
    probe.hidden = true;
    try {
      source = JSON.stringify(exportMaterialPreset(variant, selected, value => {
        if (!CSS.supports('color', value)) throw new Error('A draft contains an invalid color. Correct it before exporting.');
        const sample = samples.materials;
        if (!sample) throw new Error('Open the material preview before exporting.');
        if (probe.parentElement !== sample) sample.append(probe);
        probe.style.color = value;
        return getComputedStyle(probe).color;
      }), null, 2);
    } catch (error) {
      failure = error instanceof Error ? error.message : 'The preset could not be exported.';
      return false;
    } finally { probe.remove(); }
    exported = true;
    return true;
  }
  async function copy() {
    if (!prepareExport()) return;
    try { await navigator.clipboard.writeText(source); delivery.notify(`Copied ${title} with its fallback. All colors are resolved.`); }
    catch { failure = 'Clipboard unavailable. Select the export below to copy it.'; }
  }
  function download() {
    if (!prepareExport()) return;
    const url = URL.createObjectURL(new Blob([source], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = `coast-material-${variant}.json`; link.click(); URL.revokeObjectURL(url);
    delivery.notify(`Downloaded ${title} with its fallback. All colors are resolved.`);
  }
</script>

{#snippet canvas()}
<div class="material-board">
    <span class="sr-only" id={helpId}>Drag or use the arrow keys to move this sample. Home returns it to its starting position.</span>
      {#each previewModes as mode}
        <button type="button" class="sample glass material-specimen draggable" aria-describedby={helpId}
          aria-label={mode === 'materials' ? 'Move native Glass sample' : 'Move fallback Glass sample'}
          use:moveSpecimen={{slot: mode === 'materials' ? -1 : 1}} class:light={variant === 'glassLight'}
          data-material-sample={mode} bind:this={samples[mode]}
          use:liquidGlass={{ variant, preview: true, surface: selected, renderer: mode === 'fallbacks' ? 'css' : 'auto' }}>
          <strong>{title}</strong><span>{mode === 'materials' ? 'Material · native where supported' : 'Fallback · CSS blur'}</span>
          <span class="sample-detail" data-approval={sampleApproval}>{sampleApproval === 'approved' ? 'Approved' : 'Unapproved'}</span>
        </button>
      {/each}
  </div>
{/snippet}
{#snippet inspector()}
<Heading title="Material tweaker" description="Fill and filter are specific to each variant. Other edits apply to all variants. Both previews use the same settings.">
  {#snippet actions()}
    <Button emphasis="subtle" onclick={() => reset()}>Reset selected</Button>
    <Button emphasis="subtle" onclick={() => reset(true)}>Reset all</Button>
    <Button  onclick={copy}>Copy preset</Button>
    <Button  onclick={download}>Download</Button>
  {/snippet}
</Heading>
<div class="controls">
    <PreviewSelect label="Variant" options={variants} value={variant} topLayer onchange={value => { variant = value; exported = false; }} />
    <label class="field">Preview corner radius · {radius}px<input type="range" min="0" max="100" step="1" aria-valuetext={`${radius} pixels`} bind:value={radius} /></label>
    <p class="quiet">Native refraction depends on your browser. The CSS fallback has no refraction. Radius and canvas settings do not change presets.</p>
    <section>
      <Heading title="Colors" level={3} />
      <div class="control-grid">
        {#each colorControls.filter(control => control.key !== 'tint') as control}
          {@render colorControl(`material-${control.key}`, control.label, surface[control.key], value => surface[control.key] = value)}
        {/each}
        <label class="field">Stroke alignment<select bind:value={surface.strokeAlignment}><option value="internal">Internal</option><option value="external">External</option></select></label>
        <label class="field">Stroke blend<select aria-label="Stroke blend" bind:value={surface.strokeBlend}>{#each blendOptions as option}<option value={option.value} disabled={!supportedBlends.includes(option.value)}>{option.label}</option>{/each}</select></label>
        <label class="field">Shadow position<select bind:value={surface.shadowPosition}><option value="outer">Outer</option><option value="inner">Inner</option></select></label>
      </div>
      <p class="quiet">Use any CSS color, including var(--white), var(--canvas), var(--surface) and color-mix().</p>
    </section>
    {#each sliderGroups as group}
      {@const target = group.title === 'Fill and filter' ? fill : surface}
      <section>
        <Heading title={group.title} level={3} />
        {#if group.title === 'Texture'}
          <p class="quiet">Static monochrome grain sits beneath content. Amount zero keeps the current clean glass.</p>
          <div class="control-grid texture-options">
            <label class="field">Grain blend<select aria-label="Grain blend" bind:value={surface.noiseBlend}>{#each blendOptions as option}<option value={option.value} disabled={!supportedBlends.includes(option.value)}>{option.label}</option>{/each}</select></label>
            <label class="field">Grain tint blend<select aria-label="Grain tint blend" bind:value={surface.noiseTintBlend}>{#each blendOptions as option}<option value={option.value} disabled={!supportedTintBlends.includes(option.value)}>{option.label}</option>{/each}</select></label>
            <label class="field">Grain coverage<select aria-label="Grain coverage" bind:value={surface.noiseCoverage}><option value="uniform">Uniform</option><option value="edges">Stronger at edges</option></select></label>
          </div>
        {/if}
        <div class="control-grid">
          {#if group.title === 'Fill and filter'}
            {@render colorControl('material-tint', 'Fill tint', fill.tint, value => fill.tint = value)}
          {/if}
          {#each group.controls as control}
            <label class="field slider">
              <span>{control.label} <output>{target[control.key]}{control.unit}</output></span>
              <input type="range" aria-label={`${group.title}: ${control.label}`} min={control.min} max={control.max} step={control.step} aria-valuetext={`${target[control.key]}${control.unit}`} bind:value={target[control.key]} disabled={control.key === 'noiseEdgeStart' && surface.noiseCoverage !== 'edges'} />
            </label>
          {/each}
        </div>
      </section>
    {/each}
  </div>
{#if exported}<section class="export"><Heading title="Preset export" description="Complete snapshot of the selected treatment and its fallback, with resolved colors. Copy again after further edits." /><textarea aria-label="Preset export" readonly value={source} rows="12"></textarea></section>{/if}
{/snippet}
{#snippet browser({heading}:{heading:Snippet})}
  {@render picker({heading})}
{/snippet}
{@render layout({title,canvas,inspector,browser})}

{#snippet colorControl(id: string, label: string, value: string, change: (value: string) => void)}
  <div class="field"><label for={id}>{label}</label><div class="color-control"><span class="swatch" style:background={value}></span><input {id} {value} onchange={event => setColor(event.currentTarget.value, change)} />{#if loaded}<input type="color" aria-label={`${label} picker`} value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#ffffff'} oninput={event => setColor(event.currentTarget.value, change)} />{/if}</div></div>
{/snippet}

<style>
  .controls .control-grid {grid-template-columns:1fr;}
  .sample { appearance:none; font:inherit; padding: 8px min(6%, 24px); text-align:center; display: grid; align-content: center; gap: 8px; color: var(--white); }
  .sample.light { color: var(--canvas); }
  .sample strong { font-size: var(--text-xl); font-weight: var(--weight-bold); }
  .sample span { font-size: var(--text-md); }
  .sample .sample-detail { font-size: var(--text-sm); }
  .controls { min-width: 0; }
  section { padding-top: 24px; margin-top: 24px; border-top: 1px solid var(--line); }
  .control-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  .texture-options { margin-bottom: 20px; }
  .field { min-width: 0; }
  .color-control { display: flex; gap: 8px; align-items: center; }
  .color-control input:not([type='color']) { flex: 1; }
  .color-control input[type='color'] { width: 32px; height: 32px; padding: 2px; flex: none; cursor: pointer; }
  .swatch { width: 16px; height: 16px; border: 1px solid var(--line); border-radius: 50%; flex: none; }
  input { min-width: 0; width: 100%; }
  input[type='range'] { accent-color: var(--accent); padding: 0; height: 24px; cursor: pointer; }
  .slider span { display: flex; justify-content: space-between; gap: 8px; }
  output { color: var(--muted); white-space: nowrap; }
  .quiet { font-size: var(--text-sm); color: var(--muted); line-height: var(--leading-normal); }
  .export textarea { width: 100%; font-size: var(--text-sm); }
  @media (max-width: 480px) { .control-grid { grid-template-columns: 1fr; } }
</style>
